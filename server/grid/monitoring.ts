import { stationHour, stationDayStart, HOUR_MS } from '../_utils/stationTime.js';
import connectToDatabase from '../_utils/db.js';
import Feeder from '../_models/Feeder.js';
import GridLoadReading from '../_models/GridLoadReading.js';
import GridAlert from '../_models/GridAlert.js';
import Booking from '../_models/Booking.js';
import BookingPause from '../_models/BookingPause.js';
import { requireRole } from '../_utils/auth.js';
import { getCsvHourlyBaseLoad, runPiLstmForecast } from '../_utils/modelAdapters.js';

async function ensureDefaultFeeder() {
  const existing = await Feeder.findOne({ feederId: 'FDR-IND-01' }).lean();
  if (existing) return existing;
  return Feeder.findOneAndUpdate(
    { feederId: 'FDR-IND-01' },
    {
      $setOnInsert: {
        feederId: 'FDR-IND-01',
        name: 'Indore Primary EV Feeder 11kV',
        substation: 'SUB-IND-452001 (Vijay Nagar / Palasia)',
        ratedCapacityKw: 950,
        managerAlertThresholdKw: 810,
        upperSafetyLimitKw: 902.5,
        stationIds: [],
      },
    },
    { upsert: true, new: true }
  ).lean();
}

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      const hourlyBase = getCsvHourlyBaseLoad();

      const now = new Date();
      const startOfDay = stationDayStart(now);
      const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

      const [feeder, todaysBookings] = await Promise.all([
        ensureDefaultFeeder(),
        Booking.find({
          status: { $in: ['CONFIRMED', 'ACTIVE'] },
          startTime: { $lt: endOfDay },
          endTime: { $gt: startOfDay },
        }).select('startTime endTime chargerSpeedKw -_id').lean(),
      ]);

      const hourlyBookedKw = new Array<number>(24).fill(0);
      for (const b of todaysBookings as any[]) {
        const sHour = Math.max(0, Math.floor((+b.startTime - +startOfDay) / HOUR_MS));
        const eHour = Math.min(23, Math.ceil((+b.endTime - +startOfDay) / HOUR_MS) - 1);
        const kw = Number(b.chargerSpeedKw) || 50;
        for (let h = sHour; h <= eHour; h++) {
          hourlyBookedKw[h] += kw;
        }
      }

      // Build 24-hour sequence for PI-LSTM-v2 inference
      const sequence = Array.from({ length: 24 }, (_, hour) => {
        const angle = (2 * Math.PI * hour) / 24;
        const base = hourlyBase[hour] ?? 420;
        return [
          Math.sin(angle),
          Math.cos(angle),
          new Date(+startOfDay + 12 * HOUR_MS).getUTCDay(),
          32 + Math.sin(angle - 1.5) * 6,
          45,
          hour >= 7 && hour <= 17 ? 0.65 : 0,
          Math.max(120, Math.round(base * 0.45 + hourlyBookedKw[hour])),
        ];
      });

      const currentHour = stationHour(now);
      const currentForecast = runPiLstmForecast({
        sequence,
        bookedLoadKw: hourlyBookedKw[currentHour],
        baseLoadKw: hourlyBase[currentHour],
      });

      const readings = Array.from({ length: 24 }, (_, hour) => {
        const baseKw = hourlyBase[hour] ?? 420;
        const bookedKw = Math.round(hourlyBookedKw[hour] * 10) / 10;
        const predictedKw =
          hour === currentHour
            ? currentForecast.rawPredictedLoadKw
            : Math.round((baseKw + bookedKw) * 10) / 10;

        return {
          hour,
          timeSlot: `${String(hour).padStart(2, '0')}:00`,
          feederId: feeder.feederId,
          baseLoadKw: baseKw,
          bookedLoadKw: bookedKw,
          predictedLoadKw: predictedKw,
          modelName: currentForecast.modelName,
          modelVersion: currentForecast.modelVersion,
        };
      });

      // Persist latest hourly reading snapshot
      await GridLoadReading.create({
        feederId: feeder.feederId,
        timestamp: now,
        baseLoadKw: hourlyBase[currentHour],
        bookedLoadKw: hourlyBookedKw[currentHour],
        predictedLoadKw: currentForecast.rawPredictedLoadKw,
        modelName: currentForecast.modelName,
        modelVersion: currentForecast.modelVersion,
        headroomKw: currentForecast.headroomRemainingKw,
        isThermalTripRisk: currentForecast.isThermalTripRisk,
      });

      // Threshold 2: Upper safety limit -> auto-alert + automatic time-bounded booking pause
      if (currentForecast.rawPredictedLoadKw >= feeder.upperSafetyLimitKw) {
        const recentSafety = await GridAlert.findOne({
          feederId: feeder.feederId,
          thresholdType: 'UPPER_SAFETY_LIMIT',
          status: 'ACTIVE',
        }).lean();

        if (!recentSafety) {
          await GridAlert.create({
            alertId: `ALT-SAFE-${Date.now()}`,
            feederId: feeder.feederId,
            thresholdType: 'UPPER_SAFETY_LIMIT',
            readingKw: currentForecast.rawPredictedLoadKw,
            thresholdKw: feeder.upperSafetyLimitKw,
            status: 'ACTIVE',
            notes: 'Upper safety limit exceeded; automatic 60-minute booking pause triggered.',
          });

          await BookingPause.create({
            pauseId: `PAUSE-AUTO-${Date.now()}`,
            scope: 'FEEDER',
            targetId: feeder.feederId,
            reason: `Automatic safety pause: feeder load (${currentForecast.rawPredictedLoadKw} kW) reached upper safety limit (${feeder.upperSafetyLimitKw} kW).`,
            initiatedBy: 'AUTO_SAFETY',
            startTime: now,
            endTime: new Date(now.getTime() + 60 * 60 * 1000),
          });
        }
      } else if (currentForecast.rawPredictedLoadKw >= feeder.managerAlertThresholdKw) {
        // Threshold 1: Manager alert only, do not auto-stop bookings
        const recentWarn = await GridAlert.findOne({
          feederId: feeder.feederId,
          thresholdType: 'MANAGER_ALERT',
          status: 'ACTIVE',
        }).lean();

        if (!recentWarn) {
          await GridAlert.create({
            alertId: `ALT-MGR-${Date.now()}`,
            feederId: feeder.feederId,
            thresholdType: 'MANAGER_ALERT',
            readingKw: currentForecast.rawPredictedLoadKw,
            thresholdKw: feeder.managerAlertThresholdKw,
            status: 'ACTIVE',
            notes: 'Manager alert threshold reached; bookings remain open pending manual review.',
          });
        }
      }

      const [alerts, activePauses] = await Promise.all([
        GridAlert.find({ feederId: feeder.feederId }).sort({ triggeredAt: -1 }).limit(30).lean(),
        BookingPause.find({
          cancelledAt: { $exists: false },
          endTime: { $gt: now },
        })
          .sort({ startTime: -1 })
          .lean(),
      ]);

      return res.status(200).json({
        feeder,
        currentForecast,
        readings,
        alerts,
        activePauses,
      });
    } catch {
      return res.status(500).json({ message: 'Error loading grid monitoring data' });
    }
  }

  if (req.method === 'PATCH') {
    const manager = await requireRole(req, res, ['station_manager']);
    if (!manager) return;

    try {
      const { alertId, status, notes } = req.body ?? {};
      if (!alertId || !['ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
        return res.status(400).json({ message: 'Valid alertId and status required' });
      }
      const update: Record<string, any> = { status };
      if (status === 'ACKNOWLEDGED') {
        update.acknowledgedBy = manager.email || manager.userId;
        update.acknowledgedAt = new Date();
      } else if (status === 'RESOLVED') {
        update.resolvedAt = new Date();
      }
      if (notes) update.notes = String(notes);

      const updated = await GridAlert.findOneAndUpdate(
        { alertId: String(alertId) },
        { $set: update },
        { new: true }
      ).lean();

      if (!updated) return res.status(404).json({ message: 'Alert not found' });
      return res.status(200).json(updated);
    } catch {
      return res.status(500).json({ message: 'Error updating alert' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
