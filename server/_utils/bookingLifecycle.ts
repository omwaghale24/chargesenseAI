import crypto from 'node:crypto';
import Booking from '../_models/Booking.js';
import Invoice from '../_models/Invoice.js';

function getOtpSecret() {
  return process.env.JWT_SECRET || process.env.CLERK_SECRET_KEY || 'chargesense-otp-binding-secret';
}

export function hashBoundOtp(params: {
  bookingId: string;
  stationId: string;
  chargerId: string;
  otp: string;
}): string {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${params.bookingId}:${params.stationId}:${params.chargerId}:${params.otp}`)
    .digest('hex');
}

export async function expireNoShowBookings(extraFilter: Record<string, any> = {}) {
  const now = new Date();
  await Booking.updateMany(
    {
      ...extraFilter,
      status: { $in: ['PENDING', 'CONFIRMED'] },
      otpConsumed: { $ne: true },
      otpExpiresAt: { $lt: now },
    },
    {
      $set: {
        status: 'EXPIRED_NO_SHOW',
        otpConsumed: true,
        cancellationReason: 'No-show: charging not started within 15 minutes of slot start',
      },
    }
  );
}

export function computeSimulatedMeter(booking: any, now = new Date()) {
  const start = booking.sessionStartedAt ? new Date(booking.sessionStartedAt) : now;
  const endCap = booking.endTime ? new Date(booking.endTime) : now;
  const effectiveNow = now > endCap && booking.sessionStatus === 'CHARGING' ? endCap : now;
  const elapsedHours = Math.max(0, (effectiveNow.getTime() - start.getTime()) / 3600000);
  const powerKw = Number(booking.chargerSpeedKw) || 50;
  const startingMeterKwh = Number(booking.startingMeterKwh) || 100;
  const energyDeliveredKwh = Math.round(elapsedHours * powerKw * 1000) / 1000;
  const currentMeterKwh = Math.round((startingMeterKwh + energyDeliveredKwh) * 1000) / 1000;

  return {
    startingMeterKwh,
    currentMeterKwh,
    energyDeliveredKwh,
    powerKw,
    isSimulated: true,
    meterLabel: 'Demo / Simulated',
  };
}

export async function finalizeSessionAndInvoice(params: {
  booking: any;
  stoppedBy: string;
  stopReason: string;
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const { booking } = params;
  const meter = computeSimulatedMeter(booking, now);
  const lockedRate = Number(booking.tariffSnapshot?.ratePerKwh) ||
    (Number(booking.energyKwh) > 0 ? Number(booking.totalPrice) / Number(booking.energyKwh) : 0) || 10;

  booking.endingMeterKwh = meter.currentMeterKwh;
  booking.energyKwh = meter.energyDeliveredKwh;
  booking.sessionEndedAt = now;
  booking.sessionStatus = 'STOPPED';
  booking.status = 'COMPLETED';
  booking.stoppedBy = params.stoppedBy;
  booking.stopReason = params.stopReason;

  const energyChargeInr = Math.round(meter.energyDeliveredKwh * lockedRate * 100) / 100;
  booking.totalPrice = energyChargeInr;
  await booking.save();

  const taxRatePct = 18;
  const taxInr = Math.round(energyChargeInr * (taxRatePct / 100) * 100) / 100;
  const demoBookingCreditInr = Number(booking.prototypeBookingFeeInr) || 50;
  const totalInr = Math.max(
    0,
    Math.round((energyChargeInr + taxInr - demoBookingCreditInr) * 100) / 100
  );

  const invoice = await Invoice.findOneAndUpdate(
    { bookingId: booking.bookingId || String(booking._id) },
    {
      $setOnInsert: {
        invoiceNumber: `INV-${Date.now().toString().slice(-7)}`,
        bookingId: booking.bookingId || String(booking._id),
        driverId: booking.userId,
        stationId: booking.stationId,
        stationName: booking.stationName,
        energyKwh: meter.energyDeliveredKwh,
        unitPriceInr: lockedRate,
        subtotalInr: energyChargeInr,
        taxRatePct,
        taxInr,
        demoBookingCreditInr,
        totalInr,
        status: 'ISSUED',
        issuedAt: now,
      },
    },
    { upsert: true, new: true }
  );

  return { booking, invoice, meter };
}
