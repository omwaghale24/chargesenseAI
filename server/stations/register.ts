import bcrypt from 'bcryptjs';
import connectToDatabase from '../_utils/db.js';
import Station from '../_models/Station.js';
import Charger from '../_models/Charger.js';
import { verifyRequestAuth } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const authUser = await verifyRequestAuth(req);
    const isManager = authUser?.role === 'station_manager';

    const {
      existingStationId,
      name,
      operator,
      state,
      city,
      address,
      latitude,
      longitude,
      powerKw = 60,
      totalChargers = 4,
      minPricePerKwh = 10,
      openingTime = '06:00',
      closingTime = '23:00',
      imageUrl,
      connectorType = 'CCS2',
      feederId = 'FDR-IND-01',
      stationUsername,
      stationPassword,
    } = req.body ?? {};

    if (!isManager && (!stationPassword || String(stationPassword).length < 6)) {
      return res.status(400).json({
        message: 'Station login password (minimum 6 characters) is required to register a station.',
      });
    }

    const numChargers = Math.max(1, Math.min(32, Number(totalChargers) || 4));
    const numPower = Math.max(3.3, Number(powerKw) || 60);
    const numMinPrice = Math.max(4, Number(minPricePerKwh) || 10);

    const trimmedUsername = stationUsername ? String(stationUsername).trim() : undefined;
    const passwordHash = stationPassword
      ? await bcrypt.hash(String(stationPassword), 10)
      : undefined;

    let station: any = null;

    if (existingStationId) {
      station = await Station.findOne({
        $or: [
          { id: String(existingStationId) },
          ...(String(existingStationId).match(/^[0-9a-fA-F]{24}$/) ? [{ _id: existingStationId }] : []),
        ],
      });

      if (!station) {
        return res.status(404).json({ message: 'Selected imported station not found' });
      }

      if (station.isRegistered && !isManager) {
        return res.status(403).json({ message: 'Station is already registered. Manager login required.' });
      }

      if (name) station.name = String(name).trim();
      if (operator) station.operator = String(operator).trim();
      if (state) station.state = String(state).trim();
      if (city) station.city = String(city).trim();
      if (address) station.address = String(address).trim();
      if (latitude != null && longitude != null) {
        const lat = Number(latitude);
        const lng = Number(longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          station.latitude = lat;
          station.longitude = lng;
          station.lat = lat;
          station.lng = lng;
          station.hasValidCoordinates = true;
          station.location = { type: 'Point', coordinates: [lng, lat] };
        }
      }

      station.isRegistered = true;
      station.stationUsername = trimmedUsername || station.stationUsername || station.id;
      if (passwordHash) station.stationPasswordHash = passwordHash;
      if (authUser) station.managerClerkId = authUser.clerkId || authUser.userId;
      station.powerKw = numPower;
      station.totalChargers = numChargers;
      station.availableChargers = numChargers;
      station.minPricePerKwh = numMinPrice;
      station.basePrice = numMinPrice;
      station.openingTime = String(openingTime);
      station.closingTime = String(closingTime);
      if (imageUrl) station.imageUrl = String(imageUrl);
      station.feederId = String(feederId);
      station.chargerSummary = `${numChargers} x ${numPower} kW (${connectorType})`;
      station.status = 'ONLINE';
      await station.save();
    } else {
      if (!name || !city || !state) {
        return res.status(400).json({ message: 'Station name, city, and state are required' });
      }

      const lat = Number(latitude);
      const lng = Number(longitude);
      const hasValid =
        Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

      const stationId = `st-mgr-${Date.now()}`;
      station = await Station.create({
        id: stationId,
        name: String(name).trim(),
        operator: operator ? String(operator).trim() : 'ChargeSense Partner',
        state: String(state).trim(),
        city: String(city).trim(),
        address: address ? String(address).trim() : '',
        latitude: hasValid ? lat : null,
        longitude: hasValid ? lng : null,
        lat: hasValid ? lat : null,
        lng: hasValid ? lng : null,
        ...(hasValid ? { location: { type: 'Point', coordinates: [lng, lat] } } : {}),
        hasValidCoordinates: hasValid,
        isRegistered: true,
        stationUsername: trimmedUsername || stationId,
        ...(passwordHash ? { stationPasswordHash: passwordHash } : {}),
        ...(authUser ? { managerClerkId: authUser.clerkId || authUser.userId } : {}),
        feederId: String(feederId),
        powerKw: numPower,
        totalChargers: numChargers,
        availableChargers: numChargers,
        minPricePerKwh: numMinPrice,
        basePrice: numMinPrice,
        openingTime: String(openingTime),
        closingTime: String(closingTime),
        imageUrl: imageUrl ? String(imageUrl) : undefined,
        chargerSummary: `${numChargers} x ${numPower} kW (${connectorType})`,
        status: 'ONLINE',
        source: 'manager_portal',
      });
    }

    const existingChargers = await Charger.countDocuments({ stationId: station.id });
    if (existingChargers === 0) {
      const chargerDocs = Array.from({ length: numChargers }, (_, i) => ({
        chargerId: `${station.id}-ch-${i + 1}`,
        stationId: station.id,
        name: `Charger #${i + 1}`,
        connectorType: String(connectorType),
        powerKw: numPower,
        operationalState: 'OPERATIONAL',
        capabilities: [numPower >= 30 ? 'Fast DC' : 'AC Type-2', String(connectorType)],
      }));
      await Charger.insertMany(chargerDocs);
    }

    const safeStation = station.toObject ? station.toObject() : { ...station };
    delete safeStation.stationPasswordHash;
    return res.status(200).json(safeStation);
  } catch (error: any) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'Station login username is already in use.' });
    }
    return res.status(500).json({ message: 'Error registering station' });
  }
}
