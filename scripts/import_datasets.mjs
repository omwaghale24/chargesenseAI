import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const envPath = path.join(ROOT_DIR, '.env.local');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

function parseCsv(content) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  const nonEmptyRows = rows.filter((r) => r.some((cell) => cell !== ''));
  if (nonEmptyRows.length === 0) {
    return { headers: [], records: [] };
  }

  const headers = nonEmptyRows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  const records = nonEmptyRows.slice(1).map((cells, idx) => {
    const obj = { __line: idx + 2 };
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (cells[c] ?? '').trim();
    }
    return obj;
  });

  return { headers, records };
}

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeKeyPart(value) {
  return normalizeText(value).toLowerCase();
}

function parseStrictNumber(raw) {
  const cleaned = normalizeText(raw);
  if (!cleaned) return { ok: false, reason: 'missing', value: null };
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(cleaned)) {
    return { ok: false, reason: 'malformed', value: null };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { ok: false, reason: 'malformed', value: null };
  }
  return { ok: true, reason: null, value: num };
}

async function importEvModels(db) {
  const csvPath = path.join(ROOT_DIR, 'data', 'imports', 'ev_car_India_dataset.csv');
  if (!fs.existsSync(csvPath)) {
    throw new Error(`Missing EV models CSV at ${csvPath}`);
  }

  const content = fs.readFileSync(csvPath, 'utf8');
  const { records } = parseCsv(content);
  const collection = db.collection('ev_models');

  await collection.createIndex({ brandModelKey: 1 }, { unique: true });
  await collection.createIndex({ brand: 1 });
  await collection.createIndex({ model: 1 });
  await collection.createIndex({ brand: 'text', model: 'text' });

  const seenKeys = new Set();
  const ops = [];
  const reviewSamples = [];
  let skipped = 0;
  let flaggedForReview = 0;

  for (const row of records) {
    const brand = normalizeText(row.Brand);
    const model = normalizeText(row.Model);
    if (!brand || !model) {
      skipped++;
      continue;
    }

    const brandModelKey = `${normalizeKeyPart(brand)}::${normalizeKeyPart(model)}`;
    if (seenKeys.has(brandModelKey)) {
      skipped++;
      continue;
    }
    seenKeys.add(brandModelKey);

    const priceRes = parseStrictNumber(row.Price);
    const rangeRes = parseStrictNumber(row.Range);
    const powerRes = parseStrictNumber(row.Power);
    const batteryRes = parseStrictNumber(row.Battery);

    const reviewFlags = [
      'missing_vehicle_type',
      'missing_connector_types',
    ];
    if (!priceRes.ok) reviewFlags.push(`price_${priceRes.reason}`);
    if (!rangeRes.ok) reviewFlags.push(`range_${rangeRes.reason}`);
    if (!powerRes.ok) reviewFlags.push(`power_${powerRes.reason}`);
    if (!batteryRes.ok) reviewFlags.push(`battery_${batteryRes.reason}`);

    const needsReview = reviewFlags.length > 0;
    if (needsReview) {
      flaggedForReview++;
      if (reviewSamples.length < 5) {
        reviewSamples.push({ brand, model, reviewFlags });
      }
    }

    ops.push({
      updateOne: {
        filter: { brandModelKey },
        update: {
          $set: {
            brand,
            model,
            price: priceRes.value,
            range: rangeRes.value,
            power: powerRes.value,
            battery: batteryRes.value,
            needsReview,
            reviewFlags,
            source: 'ev_car_India_dataset.csv',
          },
          $setOnInsert: {
            brandModelKey,
            importedAt: new Date(),
          },
        },
        upsert: true,
      },
    });
  }

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;

  if (ops.length > 0) {
    const result = await collection.bulkWrite(ops, { ordered: false });
    inserted = result.upsertedCount ?? 0;
    updated = result.modifiedCount ?? 0;
    unchanged = Math.max(0, (result.matchedCount ?? 0) - updated);
  }

  return {
    collection: 'ev_models',
    read: records.length,
    inserted,
    updated,
    skipped: skipped + unchanged,
    flaggedForReview,
    reviewSamples,
  };
}

async function importStations(db) {
  const csvPath = path.join(ROOT_DIR, 'data', 'imports', 'ev-charging-stations-india.csv');
  if (!fs.existsSync(csvPath)) {
    throw new Error(`Missing stations CSV at ${csvPath}`);
  }

  const content = fs.readFileSync(csvPath, 'utf8');
  const { records } = parseCsv(content);
  const collection = db.collection('stations');

  await collection.createIndex({ id: 1 }, { unique: true });
  await collection.createIndex({ sourceKey: 1 }, { unique: true, sparse: true });
  await collection.createIndex({ location: '2dsphere' }, { sparse: true });
  await collection.createIndex({ state: 1, city: 1 });
  await collection.createIndex({ hasValidCoordinates: 1 });

  const prepared = [];
  const seenSourceKeys = new Set();
  const nameCityCounts = new Map();
  let csvDuplicatesSkipped = 0;
  let missingNameSkipped = 0;

  for (const row of records) {
    const name = normalizeText(row.name);
    if (!name) {
      missingNameSkipped++;
      continue;
    }

    const state = normalizeText(row.state);
    const city = normalizeText(row.city);
    const address = normalizeText(row.address);
    const rawLat = normalizeText(row.lattitude ?? row.latitude);
    const rawLng = normalizeText(row.longitude);
    const rawType = normalizeText(row.type);

    const fingerprint = [
      normalizeKeyPart(name),
      normalizeKeyPart(state),
      normalizeKeyPart(city),
      normalizeKeyPart(address),
      rawLat,
      rawLng,
      rawType,
    ].join('|');

    const sourceKey =
      'csv:' + crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 24);

    if (seenSourceKeys.has(sourceKey)) {
      csvDuplicatesSkipped++;
      continue;
    }
    seenSourceKeys.add(sourceKey);

    const nameCityKey = `${normalizeKeyPart(name)}::${normalizeKeyPart(city)}`;
    nameCityCounts.set(nameCityKey, (nameCityCounts.get(nameCityKey) ?? 0) + 1);

    prepared.push({
      line: row.__line,
      sourceKey,
      nameCityKey,
      name,
      state,
      city,
      address,
      rawLat,
      rawLng,
      rawType,
    });
  }

  const candidateKeys = prepared.map((item) => item.sourceKey);
  const registeredDocs = await collection
    .find(
      { sourceKey: { $in: candidateKeys }, isRegistered: true },
      { projection: { sourceKey: 1 } }
    )
    .toArray();
  const registeredKeys = new Set(registeredDocs.map((d) => d.sourceKey));

  const ops = [];
  const reviewSamples = [];
  let registeredSkipped = 0;
  let flaggedForReview = 0;
  let validCoordinateCount = 0;

  for (const item of prepared) {
    if (registeredKeys.has(item.sourceKey)) {
      registeredSkipped++;
      continue;
    }

    const reviewFlags = [];
    const latRes = parseStrictNumber(item.rawLat);
    const lngRes = parseStrictNumber(item.rawLng);

    let latitude = null;
    let longitude = null;
    let hasValidCoordinates = false;

    if (!latRes.ok || !lngRes.ok) {
      if (latRes.reason === 'missing' || lngRes.reason === 'missing') {
        reviewFlags.push('missing_coordinates');
      }
      if (latRes.reason === 'malformed' || lngRes.reason === 'malformed') {
        reviewFlags.push('malformed_coordinates');
      }
    } else {
      const lat = latRes.value;
      const lng = lngRes.value;
      const inWorldRange = lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
      const inIndiaBounds = lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98;

      if (!inWorldRange) {
        reviewFlags.push('malformed_coordinates_out_of_range');
      } else if (!inIndiaBounds) {
        latitude = lat;
        longitude = lng;
        reviewFlags.push('suspicious_or_swapped_coordinates');
      } else {
        latitude = lat;
        longitude = lng;
        hasValidCoordinates = true;
        validCoordinateCount++;
      }
    }

    if (!item.address) {
      reviewFlags.push('missing_address');
    }

    const typeRes = parseStrictNumber(item.rawType);
    const sourceTypeCode = typeRes.ok ? typeRes.value : null;
    if (!typeRes.ok) {
      reviewFlags.push(`source_type_${typeRes.reason}`);
    }

    if ((nameCityCounts.get(item.nameCityKey) ?? 0) > 1) {
      reviewFlags.push('ambiguous_duplicate_name_city');
    }

    const needsReview = reviewFlags.length > 0;
    if (needsReview) {
      flaggedForReview++;
      if (reviewSamples.length < 10) {
        reviewSamples.push({
          line: item.line,
          name: item.name,
          city: item.city,
          reviewFlags,
        });
      }
    }

    const setFields = {
      name: item.name,
      state: item.state,
      city: item.city,
      address: item.address,
      latitude,
      longitude,
      lat: latitude,
      lng: longitude,
      hasValidCoordinates,
      sourceTypeCode,
      needsReview,
      reviewFlags,
      source: 'ev-charging-stations-india.csv',
    };

    const updateDoc = {
      $set: setFields,
      $setOnInsert: {
        id: `st-${item.sourceKey.slice(4, 16)}`,
        sourceKey: item.sourceKey,
        isRegistered: false,
        status: 'ONLINE',
        createdAt: new Date(),
      },
    };

    if (hasValidCoordinates) {
      setFields.location = {
        type: 'Point',
        coordinates: [longitude, latitude],
      };
    } else {
      updateDoc.$unset = { location: '' };
    }

    ops.push({
      updateOne: {
        filter: { sourceKey: item.sourceKey },
        update: updateDoc,
        upsert: true,
      },
    });
  }

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;

  if (ops.length > 0) {
    const result = await collection.bulkWrite(ops, { ordered: false });
    inserted = result.upsertedCount ?? 0;
    updated = result.modifiedCount ?? 0;
    unchanged = Math.max(0, (result.matchedCount ?? 0) - updated);
  }

  return {
    collection: 'stations',
    read: records.length,
    inserted,
    updated,
    skipped: missingNameSkipped + csvDuplicatesSkipped + registeredSkipped + unchanged,
    skippedBreakdown: {
      missingName: missingNameSkipped,
      exactCsvDuplicates: csvDuplicatesSkipped,
      registeredProtected: registeredSkipped,
      unchangedExisting: unchanged,
    },
    validCoordinateCount,
    flaggedForReview,
    reviewSamples,
  };
}

async function main() {
  loadLocalEnv();
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'chargesense';

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not configured.');
  }

  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);

  await mongoose.connect(uri, {
    dbName,
    bufferCommands: false,
    serverSelectionTimeoutMS: 15000,
  });

  try {
    const db = mongoose.connection.db;
    const evModelsReport = await importEvModels(db);
    const stationsReport = await importStations(db);
    console.log(
      JSON.stringify(
        {
          database: dbName,
          evModels: evModelsReport,
          stations: stationsReport,
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Import failed:', err.message);
  process.exit(1);
});
