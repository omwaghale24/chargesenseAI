import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const envPath = path.join(ROOT_DIR, '.env.local');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

const CHARGER_TEMPLATES = [
  { name: 'Charger #1', powerKw: 7.4, connectorType: 'Type-2', capabilities: ['AC Slow', 'Type-2'] },
  { name: 'Charger #2', powerKw: 11, connectorType: 'Type-2', capabilities: ['AC Standard', 'Type-2'] },
  { name: 'Charger #3', powerKw: 22, connectorType: 'Type-2', capabilities: ['AC Fast', 'Type-2'] },
  { name: 'Charger #4', powerKw: 30, connectorType: 'Bharat DC-001', capabilities: ['DC', 'Bharat DC-001'] },
  { name: 'Charger #5', powerKw: 50, connectorType: 'CCS2', capabilities: ['Fast DC', 'CCS2'] },
  { name: 'Charger #6', powerKw: 60, connectorType: 'CCS2', capabilities: ['Fast DC', 'CCS2'] },
  { name: 'Charger #7', powerKw: 90, connectorType: 'CCS2', capabilities: ['Fast DC', 'CCS2'] },
  { name: 'Charger #8', powerKw: 120, connectorType: 'CCS2', capabilities: ['Ultra-Fast DC', 'CCS2'] },
  { name: 'Charger #9', powerKw: 150, connectorType: 'CCS2', capabilities: ['Ultra-Fast DC', 'CCS2'] },
  { name: 'Charger #10', powerKw: 240, connectorType: 'CCS2', capabilities: ['Hypercharger', 'CCS2'] },
];

function parseSimpleCsv(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = (cols[i] ?? '').trim();
    });
    return obj;
  });
}

async function main() {
  loadLocalEnv();
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'chargesense';
  if (!uri) throw new Error('MONGODB_URI is not configured');

  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
  await mongoose.connect(uri, { dbName, bufferCommands: false, serverSelectionTimeoutMS: 15000 });

  try {
    const db = mongoose.connection.db;
    const stationsCol = db.collection('stations');
    const chargersCol = db.collection('chargers');

    const csvPath = path.join(ROOT_DIR, 'model_model', 'trained', 'gnn', 'indore_gnn_siting_ranked_results.csv');
    const rows = parseSimpleCsv(csvPath);

    const credentials = [];
    let stationsUpserted = 0;
    let chargersUpserted = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const lat = Number(r.latitude);
      const lng = Number(r.longitude);
      const uid = r.substation_uid || r.substation_id || `GNN-${i + 1}`;
      const stationId = `st-gnn-${uid.toLowerCase()}`;
      const sourceKey = `gnn:${uid}`;
      const isAccountStation = i < 11;

      const idxStr = String(i + 1).padStart(2, '0');
      const stationUsername = `gnn_st_${idxStr}`;
      const existingAccount = isAccountStation ? await stationsCol.findOne({ id: stationId }, { projection: { stationPasswordHash: 1 } }) : null;
      const plainPassword = isAccountStation && !existingAccount?.stationPasswordHash ? crypto.randomBytes(15).toString('base64url') : undefined;
      const stationPasswordHash = existingAccount?.stationPasswordHash || (plainPassword ? await bcrypt.hash(plainPassword, 10) : undefined);

      const setFields = {
        id: stationId,
        sourceKey,
        name: r.ward_name,
        state: 'Madhya Pradesh',
        city: 'Indore',
        address: `${r.ward_name}, Substation ${r.substation_id}`,
        pincode: r.pincode,
        latitude: lat,
        longitude: lng,
        lat,
        lng,
        location: { type: 'Point', coordinates: [lng, lat] },
        hasValidCoordinates: true,
        feederId: 'FDR-IND-01',
        source: 'indore_gnn_siting_ranked_results.csv',
        needsReview: false,
        reviewFlags: [],
        status: 'ONLINE',
      };

      if (isAccountStation) {
        Object.assign(setFields, {
          isRegistered: true,
          operator: 'MPPKVVCL GNN Smart Hub',
          stationUsername,
          stationPasswordHash,
          totalChargers: 10,
          availableChargers: 10,
          powerKw: 150,
          minPricePerKwh: 10,
          basePrice: 10,
          openingTime: '00:00',
          closingTime: '23:59',
          chargerSummary: '10 Bays (7.4 kW – 240 kW AC/DC)',
        });
      } else {
        Object.assign(setFields, {
          isRegistered: false,
          operator: 'GNN Candidate Site',
        });
      }

      await stationsCol.updateOne(
        { id: stationId },
        {
          $set: setFields,
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true }
      );
      stationsUpserted++;

      if (isAccountStation) {
        for (let c = 0; c < CHARGER_TEMPLATES.length; c++) {
          const tpl = CHARGER_TEMPLATES[c];
          const chargerId = `${stationId}-ch-${c + 1}`;
          await chargersCol.updateOne(
            { chargerId },
            {
              $set: {
                chargerId,
                stationId,
                name: tpl.name,
                connectorType: tpl.connectorType,
                powerKw: tpl.powerKw,
                operationalState: 'OPERATIONAL',
                capabilities: tpl.capabilities,
              },
              $setOnInsert: { createdAt: new Date() },
            },
            { upsert: true }
          );
          chargersUpserted++;
        }

        credentials.push({
          no: i + 1,
          stationName: r.ward_name,
          stationId,
          username: stationUsername,
          password: plainPassword,
          chargers: 10,
        });
      }
    }

    console.log(JSON.stringify({ stationsUpserted, chargersUpserted, credentials }, null, 2));

    // Set 24/7 timing on all registered stations and seed initial 2 Confirmed + 2 Pending slots
    await stationsCol.updateMany(
      { isRegistered: true },
      { $set: { openingTime: '00:00', closingTime: '23:59' } }
    );
    const bookingsCol = db.collection('bookings');
    const allRegistered = await stationsCol.find({ isRegistered: true }).toArray();
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const farExpiry = new Date(Date.now() + 7 * 86400000);
    let bookingsSeeded = 0;

    for (const st of allRegistered) {
      const chId = `${st.id}-ch-1`;
      for (const d of [today, tomorrow]) {
        const slotDefs = [
          { h: 0, status: 'CONFIRMED' },
          { h: 1, status: 'CONFIRMED' },
          { h: 2, status: 'PENDING' },
          { h: 3, status: 'PENDING' },
        ];
        for (const sl of slotDefs) {
          const s = new Date(`${d}T${String(sl.h).padStart(2, '0')}:00:00`);
          const e = new Date(`${d}T${String(sl.h + 1).padStart(2, '0')}:00:00`);
          const bkId = `SEED-${st.id.slice(-8)}-${d.replace(/-/g, '')}-H${sl.h}`;
          await bookingsCol.updateOne(
            { bookingId: bkId },
            {
              $set: {
                bookingId: bkId,
                userId: 'seed_demo_driver',
                driverName: 'Reserved Slot',
                stationId: st.id,
                stationName: st.name,
                chargerId: chId,
                chargerType: 'CCS2',
                portType: 'Charger #1',
                startTime: s,
                endTime: e,
                timeSlot: `${String(sl.h).padStart(2, '0')}:00-${String(sl.h + 1).padStart(2, '0')}:00`,
                date: d,
                status: sl.status,
                totalPrice: 74,
                energyKwh: 7.4,
                chargerSpeedKw: 7.4,
                otpExpiresAt: farExpiry,
                otpConsumed: false,
                sessionStatus: 'NOT_STARTED',
              },
              $setOnInsert: { createdAt: new Date() },
            },
            { upsert: true }
          );
          bookingsSeeded++;
        }
      }
    }
    console.log(JSON.stringify({ registeredStations24x7: allRegistered.length, bookingsSeeded }));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
