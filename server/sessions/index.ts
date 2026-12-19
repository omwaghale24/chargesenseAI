import connectToDatabase from '../_utils/db.js';
import { requireRole } from '../_utils/auth.js';
import Booking from '../_models/Booking.js';
import {
  computeSimulatedMeter,
  expireNoShowBookings,
  finalizeSessionAndInvoice,
} from '../_utils/bookingLifecycle.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const manager = await requireRole(req, res, ['station_manager']);
    if (!manager) return;
    const scope = req.query?.stationId ? { stationId: String(req.query.stationId) } : {};
    await expireNoShowBookings(scope);
    const now = new Date();

    // Auto-complete active sessions whose booked slot endTime has elapsed
    const expiredActive = await Booking.find({
      ...scope,
      status: 'ACTIVE',
      endTime: { $lte: now },
    });

    for (const bk of expiredActive) {
      await finalizeSessionAndInvoice({
        booking: bk,
        stoppedBy: 'AUTO_SLOT_END',
        stopReason: 'Booked slot ended automatically',
        now: new Date(bk.endTime),
      });
    }

    const { stationId } = req.query ?? {};
    const query: Record<string, any> = {
      status: { $in: ['CONFIRMED', 'ACTIVE'] },
    };
    if (stationId) query.stationId = String(stationId);

    // Never return otpHash or plaintext otp
    const bookings = await Booking.find(query)
      .select('-otpHash -otp')
      .sort({ startTime: 1 })
      .limit(100)
      .lean();

    const enriched = bookings.map((b: any) => ({
      ...b,
      meter: b.status === 'ACTIVE' ? computeSimulatedMeter(b, now) : null,
    }));

    return res.status(200).json(enriched);
  } catch {
    return res.status(500).json({ message: 'Error fetching charging sessions' });
  }
}
