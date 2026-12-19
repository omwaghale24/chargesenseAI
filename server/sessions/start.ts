import connectToDatabase from '../_utils/db.js';
import Booking from '../_models/Booking.js';
import Station from '../_models/Station.js';
import Charger from '../_models/Charger.js';
import BookingPause from '../_models/BookingPause.js';
import { requireRole } from '../_utils/auth.js';
import { computeSimulatedMeter, hashBoundOtp } from '../_utils/bookingLifecycle.js';

const MAX_OTP_ATTEMPTS = 5;

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  return startSession(req, res);
}

export async function startSession(req: any, res: any, bookingResponse = false) {
  const manager = await requireRole(req, res, ['station_manager']);
  if (!manager) return;

  try {
    const { bookingId, otp } = req.body ?? {};
    const cleanOtp = String(otp ?? '').trim();
    if (!bookingId || !/^\d{4}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'Valid bookingId and 4-digit OTP are required' });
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

    if (booking.status === 'EXPIRED_NO_SHOW') {
      return res.status(410).json({ message: 'Booking expired as no-show (15-minute window elapsed)' });
    }

    if (booking.status !== 'CONFIRMED' || booking.otpConsumed) {
      return res.status(409).json({ message: 'OTP already consumed or booking is not active for start' });
    }

    if ((booking.otpAttempts ?? 0) >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({ message: 'Maximum OTP verification attempts exceeded' });
    }

    const now = new Date();
    const validFrom = booking.otpValidFrom ? new Date(booking.otpValidFrom) : new Date(booking.startTime);
    const expiresAt = booking.otpExpiresAt
      ? new Date(booking.otpExpiresAt)
      : new Date(new Date(booking.startTime).getTime() + 15 * 60 * 1000);

    if (now < validFrom) {
      return res.status(409).json({
        message: `OTP becomes usable at the booked slot start time (${validFrom.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })})`,
      });
    }

    if (now > expiresAt || now >= booking.endTime) {
      booking.status = 'EXPIRED_NO_SHOW';
      booking.otpConsumed = true;
      await booking.save();
      return res.status(410).json({ message: 'OTP expired 15 minutes after slot start' });
    }

    const expectedHash = hashBoundOtp({
      bookingId: booking.bookingId || String(booking._id),
      stationId: booking.stationId,
      chargerId: booking.chargerId || `${booking.stationId}-ch-1`,
      otp: cleanOtp,
    });

    if (!booking.otpHash || expectedHash !== booking.otpHash) {
      await Booking.updateOne({ _id: booking._id }, { $inc: { otpAttempts: 1 } });
      return res.status(401).json({ message: 'Invalid OTP' });
    }

    // Recheck station, charger operational state, and active pauses before starting
    const [station, charger] = await Promise.all([
      Station.findOne({ id: booking.stationId }).select('isRegistered feederId status').lean(),
      booking.chargerId
        ? Charger.findOne({ chargerId: booking.chargerId, stationId: booking.stationId }).select('operationalState').lean()
        : null,
    ]);
    if (!station?.isRegistered || station.status === 'OFFLINE') {
      return res.status(409).json({ message: 'Station is unavailable' });
    }
    if (booking.chargerId && charger?.operationalState !== 'OPERATIONAL') {
      return res.status(409).json({ message: 'Charger is not operational' });
    }

    const activePause = await BookingPause.findOne({
      cancelledAt: { $exists: false },
      startTime: { $lte: now },
      endTime: { $gt: now },
      $or: [
        { scope: 'STATION', targetId: booking.stationId },
        { scope: 'FEEDER', targetId: station.feederId || 'FDR-IND-01' },
      ],
    }).lean();

    if (activePause) {
      return res.status(423).json({
        message: `Cannot start charging during active pause: ${(activePause as any).reason}`,
      });
    }

    // Atomic one-time OTP consumption
    const started: any = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        status: 'CONFIRMED',
        otpConsumed: { $ne: true },
      },
      {
        $set: {
          otpConsumed: true,
          status: 'ACTIVE',
          sessionStatus: 'CHARGING',
          sessionStartedAt: now,
          startingMeterKwh: 100.0,
        },
      },
      { new: true }
    )
      .select('-otpHash -otp')
      .lean();

    if (!started) {
      return res.status(409).json({ message: 'OTP already consumed' });
    }

    if (bookingResponse) {
      return res.status(200).json({ ...started, liveMeter: computeSimulatedMeter(started, now) });
    }
    return res.status(200).json({
      message: 'Charging session started',
      session: started,
    });
  } catch {
    return res.status(500).json({ message: 'Error verifying OTP and starting session' });
  }
}
