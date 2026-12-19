import connectToDatabase from '../_utils/db.js';
import BookingPause from '../_models/BookingPause.js';
import { requireRole } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      const { activeOnly } = req.query ?? {};
      const query: Record<string, any> = {};
      if (activeOnly === 'true') {
        query.cancelledAt = { $exists: false };
        query.endTime = { $gt: new Date() };
      }
      const pauses = await BookingPause.find(query).sort({ startTime: -1 }).limit(50).lean();
      return res.status(200).json(pauses);
    } catch {
      return res.status(500).json({ message: 'Error fetching booking pauses' });
    }
  }

  if (req.method === 'POST') {
    const manager = await requireRole(req, res, ['station_manager']);
    if (!manager) return;

    try {
      const {
        scope = 'FEEDER',
        targetId = 'FDR-IND-01',
        reason = 'Manual grid load management pause',
        durationMinutes = 60,
        startTime: rawStart,
        endTime: rawEnd,
      } = req.body ?? {};

      const startTime = rawStart ? new Date(rawStart) : new Date();
      const endTime = rawEnd
        ? new Date(rawEnd)
        : new Date(startTime.getTime() + Math.max(15, Number(durationMinutes) || 60) * 60 * 1000);

      if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || startTime >= endTime) {
        return res.status(400).json({ message: 'Invalid pause time window' });
      }

      const pause = await BookingPause.create({
        pauseId: `PAUSE-MGR-${Date.now()}`,
        scope: scope === 'STATION' ? 'STATION' : 'FEEDER',
        targetId: String(targetId),
        reason: String(reason),
        initiatedBy: 'MANAGER',
        managerId: manager.clerkId || manager.userId,
        startTime,
        endTime,
      });

      return res.status(201).json(pause);
    } catch {
      return res.status(500).json({ message: 'Error creating booking pause' });
    }
  }

  if (req.method === 'PATCH') {
    const manager = await requireRole(req, res, ['station_manager']);
    if (!manager) return;

    try {
      const { pauseId, action, endTime } = req.body ?? {};
      if (!pauseId) return res.status(400).json({ message: 'pauseId required' });

      const update: Record<string, any> = {};
      if (action === 'RESUME') {
        update.cancelledAt = new Date();
      } else if (endTime) {
        const parsedEnd = new Date(endTime);
        if (Number.isNaN(parsedEnd.getTime())) {
          return res.status(400).json({ message: 'Invalid endTime' });
        }
        update.endTime = parsedEnd;
      }

      const updated = await BookingPause.findOneAndUpdate(
        { pauseId: String(pauseId) },
        { $set: update },
        { new: true }
      ).lean();

      if (!updated) return res.status(404).json({ message: 'Booking pause not found' });
      return res.status(200).json(updated);
    } catch {
      return res.status(500).json({ message: 'Error updating booking pause' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
