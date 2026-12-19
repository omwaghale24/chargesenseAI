import connectToDatabase from '../_utils/db.js';
import Charger from '../_models/Charger.js';
import Booking from '../_models/Booking.js';
import Station from '../_models/Station.js';
import { requireRole } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      const { stationId, startTime, endTime } = req.query ?? {};
      if (!stationId) {
        return res.status(400).json({ message: 'stationId is required' });
      }

      const station = await Station.findOne({ id: String(stationId) }).lean();
      if (!station) {
        return res.status(404).json({ message: 'Station not found' });
      }

      let chargers = await Charger.find({ stationId: String(stationId) }).sort({ name: 1 }).lean();

      // If a registered station has no explicit charger docs yet, initialize them from totalChargers
      if (chargers.length === 0 && (station as any).isRegistered) {
        const count = Math.max(1, (station as any).totalChargers || 4);
        const power = (station as any).powerKw || 60;
        const docs = Array.from({ length: count }, (_, idx) => ({
          chargerId: `${stationId}-ch-${idx + 1}`,
          stationId: String(stationId),
          name: `Charger #${idx + 1}`,
          connectorType: 'CCS2',
          powerKw: power,
          operationalState: 'OPERATIONAL',
          capabilities: [power >= 30 ? 'Fast DC' : 'AC Type-2', 'CCS2'],
        }));
        await Charger.insertMany(docs, { ordered: false }).catch(() => {});
        chargers = await Charger.find({ stationId: String(stationId) }).sort({ name: 1 }).lean();
      }

      let busyChargerIds = new Set<string>();
      if (startTime && endTime) {
        const start = new Date(String(startTime));
        const end = new Date(String(endTime));
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
          const activeBookings = await Booking.find({
            stationId: String(stationId),
            status: { $in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
            startTime: { $lt: end },
            endTime: { $gt: start },
          })
            .select('chargerId')
            .lean();
          busyChargerIds = new Set(activeBookings.map((b: any) => b.chargerId).filter(Boolean));
        }
      }

      const enriched = chargers.map((c: any) => ({
        ...c,
        isBusyInSlot: busyChargerIds.has(c.chargerId),
      }));

      return res.status(200).json(enriched);
    } catch {
      return res.status(500).json({ message: 'Error fetching chargers' });
    }
  }

  if (req.method === 'PATCH') {
    const manager = await requireRole(req, res, ['station_manager']);
    if (!manager) return;

    try {
      const { chargerId, operationalState } = req.body ?? {};
      if (!chargerId || !['OPERATIONAL', 'MAINTENANCE', 'OFFLINE'].includes(operationalState)) {
        return res.status(400).json({ message: 'Valid chargerId and operationalState required' });
      }
      const updated = await Charger.findOneAndUpdate(
        { chargerId: String(chargerId) },
        { $set: { operationalState } },
        { new: true }
      ).lean();
      if (!updated) return res.status(404).json({ message: 'Charger not found' });
      return res.status(200).json(updated);
    } catch {
      return res.status(500).json({ message: 'Error updating charger' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
