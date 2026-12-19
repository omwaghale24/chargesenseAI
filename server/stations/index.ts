import connectToDatabase from '../_utils/db.js';
import Station from '../_models/Station.js';
import User from '../_models/User.js';
import Charger from '../_models/Charger.js';
import Booking from '../_models/Booking.js';
import { requireRole } from '../_utils/auth.js';
import { getGnnNodes } from '../_utils/modelAdapters.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseFiniteNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

async function managedStationMetrics(req: any, res: any) {
  const manager = await requireRole(req, res, ['station_manager']);
  if (!manager) return;
  const account = await User.findOne(manager.clerkId ? { clerkId: manager.clerkId } : { _id: manager.userId }).lean();
  if (!account) return res.status(404).json({ message: 'Manager account not found' });

  const scope: Record<string, any>[] = [
    { id: { $in: account.managedStationIds || [] } },
    { managerClerkId: { $in: [manager.userId, ...(manager.clerkId ? [manager.clerkId] : [])] } },
  ];
  if (account.email === 'manager.indore@mppkvvcl.gov.in') {
    scope.push({ source: 'indore_gnn_siting_ranked_results.csv' });
  }
  const stations = await Station.find({ isRegistered: true, $or: scope }).lean();
  const stationIds = stations.map((station: any) => station.id);
  const now = Date.now();
  const dayMs = 86400000;
  const istOffset = 330 * 60000;
  const dayStart = Math.floor((now + istOffset) / dayMs) * dayMs - istOffset;
  const dayEnd = dayStart + dayMs;
  const [chargers, sessions] = await Promise.all([
    Charger.find({ stationId: { $in: stationIds } }).select('stationId operationalState').lean(),
    Booking.find({
      stationId: { $in: stationIds },
      status: { $in: ['CONFIRMED', 'ACTIVE', 'COMPLETED'] },
      startTime: { $lt: new Date(dayEnd) }, endTime: { $gt: new Date(dayStart) },
    }).select('stationId status startTime endTime sessionStartedAt sessionEndedAt chargerSpeedKw energyKwh').lean(),
  ]);
  const rank = new Map(getGnnNodes().map((node, i) => [node.ward_name, { index: i, tier: node.priority_tier }]));
  const metrics = stations.map((station: any) => {
    const stationChargers = chargers.filter((charger: any) => charger.stationId === station.id);
    const operationalPorts = stationChargers.filter((charger: any) => charger.operationalState === 'OPERATIONAL').length;
    const portCount = station.status === 'OFFLINE' ? 0 : operationalPorts;
    let dispensedKwh = 0;
    let reservedKwh = 0;
    let occupiedMs = 0;
    for (const booking of sessions.filter((session: any) => session.stationId === station.id) as any[]) {
      const scheduledStart = new Date(booking.startTime).getTime();
      const scheduledEnd = new Date(booking.endTime).getTime();
      const started = booking.sessionStartedAt ? new Date(booking.sessionStartedAt).getTime() : scheduledStart;
      const ended = booking.sessionEndedAt ? new Date(booking.sessionEndedAt).getTime() : Math.min(now, scheduledEnd);
      const actualMs = Math.max(0, Math.min(ended, dayEnd) - Math.max(started, dayStart));
      if (booking.status === 'COMPLETED') {
        const sessionMs = Math.max(0, ended - started);
        dispensedKwh += sessionMs > 0 ? (Number(booking.energyKwh) || 0) * actualMs / sessionMs : 0;
        occupiedMs += actualMs;
      } else {
        const reservedMs = Math.max(0, Math.min(scheduledEnd, dayEnd) - Math.max(scheduledStart, dayStart));
        occupiedMs += reservedMs;
        reservedKwh += reservedMs / 3600000 * (Number(booking.chargerSpeedKw) || 0);
        if (booking.status === 'ACTIVE' && booking.sessionStartedAt) {
          dispensedKwh += actualMs / 3600000 * (Number(booking.chargerSpeedKw) || 0);
        }
      }
    }
    return {
      id: station.id, name: station.name, operator: station.operator || 'MPPKVVCL EV Network',
      pincode: station.pincode, status: station.status, portCount,
      dailyEnergyKwh: Math.round(dispensedKwh * 100) / 100,
      reservedEnergyKwh: Math.round(reservedKwh * 100) / 100,
      dailyUtilization: stationChargers.length ? Math.min(1, occupiedMs / (stationChargers.length * dayMs)) : 0,
      category: rank.get(station.name)?.tier || 'Registered charging hub',
    };
  }).sort((a: any, b: any) => (rank.get(a.name)?.index ?? Infinity) - (rank.get(b.name)?.index ?? Infinity));
  return res.status(200).json(metrics);
}

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      if (req.query?.managedMetrics === 'true') return await managedStationMetrics(req, res);

      const {
        stationId,
        q,
        city,
        state,
        isRegistered,
        includeUnmapped,
        bounds,
        north,
        south,
        east,
        west,
        lat,
        lng,
        latitude,
        longitude,
        radiusKm,
        limit: rawLimit,
      } = req.query ?? {};

      const query: Record<string, any> = {};
      let usingNearSphere = false;
      if (typeof stationId === 'string' && stationId.trim()) {
        const id = stationId.trim();
        query.$or = [{ id }, ...(/^[0-9a-fA-F]{24}$/.test(id) ? [{ _id: id }] : [])];
      }

      if (typeof q === 'string' && q.trim()) {
        const regex = new RegExp(escapeRegex(q.trim()), 'i');
        query.$or = [
          { name: regex },
          { city: regex },
          { state: regex },
          { address: regex },
        ];
      }

      if (typeof city === 'string' && city.trim()) {
        query.city = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
      }

      if (typeof state === 'string' && state.trim()) {
        query.state = new RegExp(`^${escapeRegex(state.trim())}$`, 'i');
      }

      if (isRegistered === 'true') {
        query.isRegistered = true;
      } else if (isRegistered === 'false') {
        query.isRegistered = false;
      }

      let southNum = parseFiniteNumber(south);
      let westNum = parseFiniteNumber(west);
      let northNum = parseFiniteNumber(north);
      let eastNum = parseFiniteNumber(east);

      if (typeof bounds === 'string' && bounds.trim()) {
        const parts = bounds.split(',').map((p) => Number(p.trim()));
        if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
          [southNum, westNum, northNum, eastNum] = parts;
        } else {
          return res.status(400).json({ message: 'Invalid bounds parameter; expected south,west,north,east' });
        }
      }

      const latNum = parseFiniteNumber(lat ?? latitude);
      const lngNum = parseFiniteNumber(lng ?? longitude);

      if (
        southNum !== null ||
        westNum !== null ||
        northNum !== null ||
        eastNum !== null
      ) {
        if (
          southNum === null ||
          westNum === null ||
          northNum === null ||
          eastNum === null ||
          southNum > northNum ||
          westNum > eastNum
        ) {
          return res.status(400).json({ message: 'Invalid map bounds coordinates' });
        }
        query.hasValidCoordinates = true;
        query.location = {
          $geoWithin: {
            $box: [
              [westNum, southNum],
              [eastNum, northNum],
            ],
          },
        };
      } else if (latNum !== null || lngNum !== null) {
        if (
          latNum === null ||
          lngNum === null ||
          latNum < -90 ||
          latNum > 90 ||
          lngNum < -180 ||
          lngNum > 180
        ) {
          return res.status(400).json({ message: 'Invalid nearby coordinates' });
        }
        const radius = Math.min(Math.max(parseFiniteNumber(radiusKm) ?? 25, 0.1), 500);
        query.hasValidCoordinates = true;
        query.location = {
          $nearSphere: {
            $geometry: {
              type: 'Point',
              coordinates: [lngNum, latNum],
            },
            $maxDistance: radius * 1000,
          },
        };
        usingNearSphere = true;
      } else if (includeUnmapped !== 'true' && !stationId) {
        query.hasValidCoordinates = true;
      }

      const limit = Math.min(Math.max(Number(rawLimit) || 500, 1), 2000);

      let cursor = Station.find(query);
      if (!usingNearSphere) {
        cursor = cursor.sort({ name: 1 });
      }
      const stations = await cursor.limit(limit).lean();

      return res.status(200).json(stations);
    } catch (error: any) {
      return res.status(500).json({ message: 'Error fetching stations' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = { ...(req.body ?? {}) };
      const latNum = parseFiniteNumber(body.latitude ?? body.lat);
      const lngNum = parseFiniteNumber(body.longitude ?? body.lng);
      if (
        latNum !== null &&
        lngNum !== null &&
        latNum >= -90 &&
        latNum <= 90 &&
        lngNum >= -180 &&
        lngNum <= 180
      ) {
        body.latitude = latNum;
        body.longitude = lngNum;
        body.lat = latNum;
        body.lng = lngNum;
        body.hasValidCoordinates = true;
        body.location = { type: 'Point', coordinates: [lngNum, latNum] };
      } else {
        body.hasValidCoordinates = false;
        delete body.location;
      }

      const station = await Station.create(body);
      return res.status(201).json(station);
    } catch (error: any) {
      return res.status(500).json({ message: 'Error creating station' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
