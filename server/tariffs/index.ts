import { stationHour, stationDayStart } from '../_utils/stationTime.js';
import connectToDatabase from '../_utils/db.js';
import TariffRecord from '../_models/TariffRecord.js';
import Station from '../_models/Station.js';
import Booking from '../_models/Booking.js';
import Feeder from '../_models/Feeder.js';
import { computeRlDynamicTariffs, getCsvHourlyBaseLoad } from '../_utils/modelAdapters.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET' || req.method === 'POST') {
    try {
      const stationId = String(req.query?.stationId || req.body?.stationId || 'FDR-IND-01');
      const now = new Date();
      const startOfDay = stationDayStart(now);
      const prev24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const [station, feeder, recentBookings, existing] = await Promise.all([
        stationId !== 'FDR-IND-01'
          ? Station.findOne({ id: stationId }).select('minPricePerKwh basePrice').lean()
          : null,
        Feeder.findOne({ feederId: 'FDR-IND-01' }).select('ratedCapacityKw').lean(),
        Booking.find({
          status: { $in: ['CONFIRMED', 'ACTIVE', 'COMPLETED'] },
          startTime: { $gte: prev24h, $lt: now },
        }).select('startTime chargerSpeedKw -_id').lean(),
        req.method === 'GET' ? TariffRecord.exists({
          targetId: stationId, effectiveFrom: { $gte: startOfDay, $lt: new Date(+startOfDay + 86400000) },
        }) : null,
      ]);
      const minPricePerKwh = (station as any)?.minPricePerKwh ?? (station as any)?.basePrice ?? 10;
      const feederCapacityKw = (feeder as any)?.ratedCapacityKw ?? 950;
      const hourlyBaseKw = getCsvHourlyBaseLoad();
      const hourlyBookedKw = new Array<number>(24).fill(0);
      for (const b of recentBookings as any[]) {
        const h = stationHour(b.startTime);
        hourlyBookedKw[h] += Number(b.chargerSpeedKw) || 50;
      }

      const schedule = computeRlDynamicTariffs({
        minPricePerKwh,
        hourlyBookedKw,
        hourlyBaseKw,
        feederCapacityKw,
      });

      // Persist effective tariff records when requested via POST or if none exist yet for today
      if (!existing) {
        const docs = schedule.map((row) => {
          const effectiveFrom = new Date(startOfDay.getTime() + row.hour * 3600 * 1000);
          const effectiveTo = new Date(effectiveFrom.getTime() + 3600 * 1000);
          return {
            scope: station ? 'STATION' : 'FEEDER',
            targetId: stationId,
            hour: row.hour,
            effectiveFrom,
            effectiveTo,
            baseMinPricePerKwh: row.baseMinPricePerKwh,
            recommendedPricePerKwh: row.recommendedPricePerKwh,
            modelVersion: row.modelVersion,
            pricingInputs: {
              predictedLoadKw: row.predictedLoadKw,
              bookedLoadKw: row.bookedLoadKw,
              feederCapacityKw: row.feederCapacityKw,
              demandRatio: row.demandRatio,
              solarIrradianceInput: row.solarIrradianceInput,
            },
          };
        });
        await TariffRecord.insertMany(docs, { ordered: false }).catch(() => {});
      }

      return res.status(200).json({
        targetId: stationId,
        minPricePerKwh,
        modelVersion: 'DQN-Tariff-v3',
        schedule,
      });
    } catch {
      return res.status(500).json({ message: 'Error computing RL dynamic tariffs' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
