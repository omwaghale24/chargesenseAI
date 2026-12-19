import { stationHour } from '../_utils/stationTime.js';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import connectToDatabase from '../_utils/db.js';
import Booking from '../_models/Booking.js';
import Station from '../_models/Station.js';
import Charger from '../_models/Charger.js';
import BookingPause from '../_models/BookingPause.js';
import TariffRecord from '../_models/TariffRecord.js';
import { requireAuth, verifyRequestAuth } from '../_utils/auth.js';
import {
  computeSimulatedMeter,
  expireNoShowBookings,
  finalizeSessionAndInvoice,
  hashBoundOtp,
} from '../_utils/bookingLifecycle.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      const { bookingId, userId, stationId, chargerId, date, status, availabilityOnly } = req.query ?? {};
      const query: Record<string, any> = {};

      if (availabilityOnly === 'true') {
        if (stationId) query.stationId = String(stationId);
        if (chargerId) query.chargerId = String(chargerId);
        if (date) query.date = String(date);
        query.status = { $in: ['PENDING', 'CONFIRMED', 'ACTIVE'] };
        // Availability polling is read-only. An expired unpaid hold must not block the next driver.
        query.$or = [{ status: 'ACTIVE' }, { otpConsumed: true }, { otpExpiresAt: null }, { otpExpiresAt: { $gte: new Date() } }];
        const slots = await Booking.find(query)
          .select('bookingId stationId chargerId startTime endTime status')
          .lean();
        return res.status(200).json(slots);
      }

      const authUser = await verifyRequestAuth(req);
      if (!authUser) return res.status(401).json({ message: 'Sign in to view bookings' });
      if (authUser.role !== 'station_manager') {
        query.userId = authUser.clerkId || authUser.userId;
      } else if (userId) {
        query.userId = String(userId);
      }
      if (typeof bookingId === 'string' && bookingId.trim()) {
        query.$or = [{ bookingId }, ...(/^[0-9a-fA-F]{24}$/.test(bookingId) ? [{ _id: bookingId }] : [])];
      }

      if (stationId) query.stationId = String(stationId);
      if (chargerId) query.chargerId = String(chargerId);
      if (status) query.status = String(status);

      const statusOnly = Boolean(bookingId) && req.query?.statusOnly === 'true';
      const list = () => Booking.find(query)
        .select(statusOnly ? 'bookingId status otpExpiresAt otpConsumed' : '-otpHash -otp')
        .sort({ createdAt: -1 })
        .limit(statusOnly ? 1 : 200)
        .lean();
      let bookings = await list();
      const now = Date.now();
      const expiredIds = bookings.filter((b: any) =>
        (b.status === 'PENDING' || b.status === 'CONFIRMED') && !b.otpConsumed && b.otpExpiresAt && +b.otpExpiresAt < now
      ).map((b: any) => b._id);
      if (expiredIds.length) {
        await expireNoShowBookings({ _id: { $in: expiredIds } });
        bookings = await list();
      }
      if (statusOnly) return res.status(200).json(bookings.map(({ bookingId, status }) => ({ bookingId, status })));
      const enriched = bookings.map((b: any) =>
        b.status === 'ACTIVE' && b.sessionStatus === 'CHARGING'
          ? { ...b, liveMeter: computeSimulatedMeter(b) }
          : b
      );
      return res.status(200).json(enriched);
    } catch {
      return res.status(500).json({ message: 'Error fetching bookings' });
    }
  }

  if (req.method === 'POST') {
    const authUser = await requireAuth(req, res);
    if (!authUser) return;

    const session = await mongoose.startSession();
    try {
      const body = req.body ?? {};
      const stationId = String(body.stationId ?? '').trim();
      const chargerId = body.chargerId ? String(body.chargerId).trim() : '';
      const startTime = new Date(body.startTime);
      const endTime = new Date(body.endTime);
      const energyKwh = Math.max(0.5, Number(body.energyKwh) || 16.67);

      if (
        !stationId ||
        Number.isNaN(startTime.getTime()) ||
        Number.isNaN(endTime.getTime()) ||
        startTime >= endTime
      ) {
        return res
          .status(400)
          .json({ message: 'Valid stationId, startTime, and endTime are required' });
      }

      await expireNoShowBookings({ stationId });

      let createdBooking: any = null;
      const plainOtp = String(crypto.randomInt(1000, 10000));

      await session.withTransaction(async () => {
        const station: any = await Station.findOne({ id: stationId }).session(session).lean();
        if (!station) {
          throw Object.assign(new Error('Station not found'), { statusCode: 404 });
        }

        if (!station.isRegistered) {
          throw Object.assign(new Error('This station is not registered.'), { statusCode: 403 });
        }

        const openStr = String(station.openingTime || '06:00');
        const closeStr = String(station.closingTime || '23:00');
        const toMins = (hhmm: string) => {
          const [h, m] = hhmm.split(':').map(Number);
          return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
        };
        const stationMinutes = (time: Date) => {
          const local = new Date(time.getTime() + 330 * 60000);
          return local.getUTCHours() * 60 + local.getUTCMinutes();
        };
        const startMins = stationMinutes(startTime);
        const endMins = stationMinutes(endTime);
        if (startMins < toMins(openStr) || endMins > toMins(closeStr)) {
          throw Object.assign(
            new Error(`Selected time must fall within station hours (${openStr} – ${closeStr}).`),
            { statusCode: 400 }
          );
        }

        const feederId = station.feederId || 'FDR-IND-01';
        const activePause = await BookingPause.findOne({
          cancelledAt: { $exists: false },
          startTime: { $lt: endTime },
          endTime: { $gt: startTime },
          $or: [
            { scope: 'STATION', targetId: stationId },
            { scope: 'FEEDER', targetId: feederId },
          ],
        })
          .session(session)
          .lean();

        if (activePause) {
          throw Object.assign(
            new Error(`Bookings are currently paused: ${(activePause as any).reason}`),
            { statusCode: 423 }
          );
        }

        let selectedCharger: any = null;
        if (chargerId) {
          selectedCharger = await Charger.findOne({ chargerId, stationId }).session(session).lean();
          if (!selectedCharger) {
            throw Object.assign(new Error('Charger not found at this station'), { statusCode: 404 });
          }
          if (selectedCharger.operationalState !== 'OPERATIONAL') {
            throw Object.assign(new Error('Selected charger is not operational'), { statusCode: 409 });
          }

          const conflict = await Booking.findOne({
            chargerId,
            status: { $in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
            startTime: { $lt: endTime },
            endTime: { $gt: startTime },
          })
            .session(session)
            .lean();

          if (conflict) {
            throw Object.assign(
              new Error('Selected charger and time slot are already booked'),
              { statusCode: 409 }
            );
          }
        } else {
          const chargers = await Charger.find({
            stationId,
            operationalState: 'OPERATIONAL',
          })
            .session(session)
            .lean();

          if (chargers.length > 0) {
            const conflicting = await Booking.find({
              stationId,
              status: { $in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
              startTime: { $lt: endTime },
              endTime: { $gt: startTime },
            })
              .select('chargerId')
              .session(session)
              .lean();
            const busyIds = new Set(conflicting.map((b: any) => b.chargerId).filter(Boolean));
            selectedCharger = chargers.find((c: any) => !busyIds.has(c.chargerId)) ?? null;
            if (!selectedCharger) {
              throw Object.assign(
                new Error('All operational chargers at this station are booked for this slot'),
                { statusCode: 409 }
              );
            }
          }
        }

        const slotHour = stationHour(startTime);
        const latestTariff: any = await TariffRecord.findOne({
          targetId: stationId,
          hour: slotHour,
        })
          .sort({ effectiveFrom: -1 })
          .session(session)
          .lean();

        const minFloor = station.minPricePerKwh ?? station.basePrice ?? 10;
        const acceptedRate = Math.max(
          minFloor,
          Number(body.acceptedRatePerKwh) || latestTariff?.recommendedPricePerKwh || minFloor
        );
        const totalPrice = Math.round(energyKwh * acceptedRate * 100) / 100;
        const bookingId = body.bookingId || `CSAI-${Date.now().toString().slice(-6)}`;
        const resolvedChargerId = selectedCharger?.chargerId || chargerId || `${station.id}-ch-1`;
        const holdPending = Boolean(body.holdPending);
        const bookingStatus = holdPending ? 'PENDING' : 'CONFIRMED';
        const otpExpiresAt = holdPending
          ? new Date(Date.now() + 10 * 60 * 1000)
          : new Date(startTime.getTime() + 15 * 60 * 1000);
        const otpHash = holdPending
          ? undefined
          : hashBoundOtp({
              bookingId,
              stationId: station.id,
              chargerId: resolvedChargerId,
              otp: plainOtp,
            });

        const [doc] = await Booking.create(
          [
            {
              bookingId,
              userId: authUser.clerkId || authUser.userId,
              driverClerkId: authUser.clerkId,
              driverName: authUser.name || body.driverName || 'EV Owner',
              stationId: station.id,
              stationName: station.name,
              chargerId: resolvedChargerId,
              operator: station.operator || 'MPPKVVCL EV Network',
              area: station.city || body.area || 'Indore',
              pincode: station.pincode || body.pincode,
              chargerType: selectedCharger?.connectorType || body.chargerType || 'CCS2',
              portType: selectedCharger?.name || body.portType,
              startTime,
              endTime,
              timeSlot: body.timeSlot,
              date: body.date,
              vehicleModel: body.vehicleModel,
              batterySizeKwh: Number(body.batterySizeKwh) || 40.5,
              chargerSpeedKw: selectedCharger?.powerKw || station.powerKw || 60,
              chargeRequirementPct: Number(body.chargeRequirementPct) || 60,
              status: bookingStatus,
              totalPrice,
              estimatedCost: totalPrice,
              energyKwh,
              prototypeBookingFeeInr: 50,
              ...(otpHash ? { otpHash } : {}),
              otpValidFrom: startTime,
              otpExpiresAt,
              otpAttempts: 0,
              otpConsumed: false,
              sessionStatus: 'NOT_STARTED',
              tariffSnapshot: {
                ratePerKwh: acceptedRate,
                tariffRecordId: latestTariff?._id ? String(latestTariff._id) : undefined,
                modelVersion: latestTariff?.modelVersion || 'DQN-Tariff-v3',
                lockedAt: new Date(),
              },
            },
          ],
          { session }
        );
        createdBooking = doc.toObject();
        delete createdBooking.otpHash;
      });

      return res.status(201).json({
        ...createdBooking,
        ...(createdBooking.status === 'CONFIRMED' ? { otp: plainOtp } : {}),
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        return res.status(409).json({ message: 'Selected charger and slot are already booked' });
      }
      const status = error?.statusCode || 500;
      return res.status(status).json({ message: error?.message || 'Error creating booking' });
    } finally {
      await session.endSession();
    }
  }

  if (req.method === 'PATCH') {
    const authUser = await requireAuth(req, res);
    if (!authUser) return;

    try {
      const { bookingId, status, action, otp, cancellationReason, stopReason } = req.body ?? {};
      if (!bookingId) {
        return res.status(400).json({ message: 'bookingId is required' });
      }

      const booking: any = await Booking.findOne({
        $or: [
          { bookingId: String(bookingId) },
          ...(String(bookingId).match(/^[0-9a-fA-F]{24}$/) ? [{ _id: bookingId }] : []),
        ],
      }).select('+otpHash');

      if (!booking) {
        return res.status(404).json({ message: 'Booking not found' });
      }

      const callerId = authUser.clerkId || authUser.userId;
      if (authUser.role !== 'station_manager' && booking.userId !== callerId) {
        return res.status(403).json({ message: 'Forbidden: cannot modify another driver booking' });
      }

      if (action === 'COMPLETE_DEMO_PAYMENT') {
        if (booking.status !== 'PENDING') {
          return res.status(409).json({ message: 'Only pending bookings can complete demo payment' });
        }
        if (booking.otpExpiresAt && +booking.otpExpiresAt < Date.now()) {
          await expireNoShowBookings({ _id: booking._id });
          return res.status(410).json({ message: 'The booking hold expired. Please select another time.' });
        }
        const plainOtp = String(crypto.randomInt(1000, 10000));
        const bId = booking.bookingId || String(booking._id);
        booking.status = 'CONFIRMED';
        booking.otpHash = hashBoundOtp({
          bookingId: bId,
          stationId: booking.stationId,
          chargerId: booking.chargerId || `${booking.stationId}-ch-1`,
          otp: plainOtp,
        });
        booking.otpValidFrom = booking.startTime;
        const slotWindowEnd = new Date(new Date(booking.startTime).getTime() + 15 * 60 * 1000);
        const minConfirmWindow = new Date(Date.now() + 15 * 60 * 1000);
        booking.otpExpiresAt = slotWindowEnd > minConfirmWindow ? slotWindowEnd : minConfirmWindow;
        booking.otpConsumed = false;
        booking.prototypeBookingFeeInr = 50;
        await booking.save();

        const obj = booking.toObject();
        delete obj.otpHash;
        return res.status(200).json({ ...obj, otp: plainOtp });
      }

      if (action === 'VERIFY_OTP_START') {
        if (authUser.role !== 'station_manager') {
          return res.status(403).json({ message: 'Only station managers can verify OTP and start charging' });
        }
        if (booking.status !== 'CONFIRMED' || booking.otpConsumed) {
          return res.status(409).json({ message: 'Booking is not eligible to start charging' });
        }
        const now = new Date();
        if (booking.otpExpiresAt && now > new Date(booking.otpExpiresAt)) {
          booking.status = 'EXPIRED_NO_SHOW';
          booking.otpConsumed = true;
          booking.cancellationReason = 'No-show: OTP expired 15 minutes after slot start';
          await booking.save();
          return res.status(410).json({ message: 'OTP expired (no-show). Slot released.' });
        }

        const expectedHash = hashBoundOtp({
          bookingId: booking.bookingId || String(booking._id),
          stationId: booking.stationId,
          chargerId: booking.chargerId || `${booking.stationId}-ch-1`,
          otp: String(otp ?? '').trim(),
        });
        if (!booking.otpHash || expectedHash !== booking.otpHash) {
          booking.otpAttempts = (booking.otpAttempts || 0) + 1;
          await booking.save();
          return res.status(401).json({ message: 'Invalid 4-digit OTP' });
        }

        booking.otpConsumed = true;
        booking.status = 'ACTIVE';
        booking.sessionStatus = 'CHARGING';
        booking.sessionStartedAt = now;
        booking.startingMeterKwh = 100;
        await booking.save();

        const obj = booking.toObject();
        delete obj.otpHash;
        return res.status(200).json({ ...obj, liveMeter: computeSimulatedMeter(booking, now) });
      }

      if (action === 'STOP_SESSION' || status === 'COMPLETED') {
        const result = await finalizeSessionAndInvoice({
          booking,
          stoppedBy: authUser.email || authUser.userId,
          stopReason: stopReason || cancellationReason || 'Stopped by manager',
        });
        return res.status(200).json(result);
      }

      if (!['CANCELLED', 'ACTIVE'].includes(status)) {
        return res.status(400).json({ message: 'Valid action or status required' });
      }

      booking.status = status;
      if (status === 'CANCELLED') {
        booking.cancelledBy = authUser.role === 'station_manager' ? 'MANAGER' : 'DRIVER';
        booking.cancellationReason = cancellationReason || 'Cancelled';
        booking.cancelledAt = new Date();
        booking.otpConsumed = true;
      }
      await booking.save();

      return res.status(200).json(booking);
    } catch {
      return res.status(500).json({ message: 'Error updating booking' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
