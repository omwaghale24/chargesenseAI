import connectToDatabase from '../_utils/db.js';
import Booking from '../_models/Booking.js';
import { requireRole } from '../_utils/auth.js';
import { finalizeSessionAndInvoice } from '../_utils/bookingLifecycle.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  return stopSession(req, res);
}

export async function stopSession(req: any, res: any) {
  const manager = await requireRole(req, res, ['station_manager']);
  if (!manager) return;

  try {
    const { bookingId, reason, stopReason, cancellationReason } = req.body ?? {};
    if (!bookingId) {
      return res.status(400).json({ message: 'bookingId is required' });
    }

    const booking: any = await Booking.findOne({
      $or: [
        { bookingId: String(bookingId) },
        ...(String(bookingId).match(/^[0-9a-fA-F]{24}$/) ? [{ _id: bookingId }] : []),
      ],
    });

    if (!booking) {
      return res.status(404).json({ message: 'Session booking not found' });
    }

    if (booking.status !== 'ACTIVE') {
      return res.status(409).json({ message: 'Only active charging sessions can be stopped' });
    }

    const { booking: finalized, invoice, meter } = await finalizeSessionAndInvoice({
      booking,
      stoppedBy: manager.email || manager.userId,
      stopReason: String(reason || stopReason || cancellationReason || 'Normal Completion'),
    });

    return res.status(200).json({
      message: 'Charging session stopped and final invoice generated',
      booking: finalized,
      invoice,
      meter,
    });
  } catch {
    return res.status(500).json({ message: 'Error stopping charging session' });
  }
}
