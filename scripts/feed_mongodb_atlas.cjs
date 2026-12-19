const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (e) {}

const mongoose = require('mongoose');

if (typeof process.loadEnvFile === 'function') {
  const envPath = require('node:path').join(__dirname, '..', '.env.local');
  if (require('node:fs').existsSync(envPath)) process.loadEnvFile(envPath);
}
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error('MONGODB_URI is not configured');

async function feedMongoDB() {
  console.log('Connecting to MongoDB Atlas at Cluster97...');
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected successfully!\n');

  const db = mongoose.connection.db;

  // 1. Seed Driver Logins
  console.log('Feeding Driver Logins...');
  const driverLoginsColl = db.collection('driverlogins');
  await driverLoginsColl.deleteMany({});
  const driverLogins = [
    {
      clerkId: 'user_2xyzClerkPalash01',
      email: 'driver.indore@chargesense.ai',
      name: 'Palash Sharma (EV Driver)',
      phone: '+91 98260 41189',
      vehicleModel: 'Tata Nexon EV Max (40.5 kWh)',
      batteryCapacityKwh: 40.5,
      loginMethod: 'CLERK',
      ipAddress: '103.21.124.5',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      timestamp: new Date()
    },
    {
      clerkId: 'user_2abcClerkIndore02',
      email: 'rohit.verma@indore-ev.org',
      name: 'Rohit Verma',
      phone: '+91 94250 88219',
      vehicleModel: 'Tata Curvv EV 55',
      batteryCapacityKwh: 55.0,
      loginMethod: 'CLERK',
      ipAddress: '103.21.124.12',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      timestamp: new Date(Date.now() - 3600000)
    }
  ];
  await driverLoginsColl.insertMany(driverLogins);
  console.log(` Inserted ${driverLogins.length} driver logins.`);

  // 2. Seed Manager Logins
  console.log('Feeding Manager Logins...');
  const managerLoginsColl = db.collection('managerlogins');
  await managerLoginsColl.deleteMany({});
  const managerLogins = [
    {
      username: 'dodothecat97',
      role: 'station_manager',
      authMethod: 'CREDENTIALS',
      success: true,
      ipAddress: '103.21.124.1',
      userAgent: 'ChargeSense Grid Manager Portal / Vercel Edge',
      timestamp: new Date()
    }
  ];
  await managerLoginsColl.insertMany(managerLogins);
  console.log(` Inserted ${managerLogins.length} manager logins.`);

  // 3. Seed Slot Bookings
  console.log('Feeding Slot Bookings...');
  const bookingsColl = db.collection('bookings');
  await bookingsColl.deleteMany({});
  const bookings = [
    {
      bookingId: 'BK-IND-9021',
      userId: 'usr_driver_palash',
      stationId: 'stn-ind-01',
      stationName: 'Tata Power Old Palasia Fast Hub',
      operator: 'Tata Power EZ Charge',
      area: 'MG Road / Old Palasia, Indore',
      pincode: '452001',
      chargerType: 'CCS-2 (DC Fast 150kW)',
      portType: 'CCS-2 (DC Fast 150kW)',
      startTime: new Date(),
      endTime: new Date(Date.now() + 3600000),
      timeSlot: '21:30 - 22:30 (Off-Peak Night Incentive)',
      date: 'Today, 28 Aug 2026',
      vehicleModel: 'Tata Nexon EV Max (40.5 kWh)',
      batterySizeKwh: 40.5,
      chargerSpeedKw: 50,
      chargeRequirementPct: 60,
      status: 'CONFIRMED',
      totalPrice: 360,
      estimatedCost: 360,
      energyKwh: 30,
      otp: '7842',
      isOffPeak: true,
      createdAt: new Date()
    },
    {
      bookingId: 'BK-IND-8412',
      userId: 'usr_driver_rohit',
      stationId: 'stn-ind-02',
      stationName: 'Jio-bp Pulse Vijay Nagar Super Station',
      operator: 'Jio-bp Pulse',
      area: 'Vijay Nagar, Indore',
      pincode: '452010',
      chargerType: 'CCS-2 (DC Fast 120kW)',
      portType: 'CCS-2 (DC Fast 120kW)',
      startTime: new Date(Date.now() + 86400000),
      endTime: new Date(Date.now() + 90000000),
      timeSlot: '22:00 - 23:00 (Solar Surplus / Off-Peak)',
      date: 'Tomorrow, 29 Aug 2026',
      vehicleModel: 'Tata Curvv EV 55 (55 kWh)',
      batterySizeKwh: 55,
      chargerSpeedKw: 60,
      chargeRequirementPct: 70,
      status: 'CONFIRMED',
      totalPrice: 440,
      estimatedCost: 440,
      energyKwh: 38.5,
      otp: '3190',
      isOffPeak: true,
      createdAt: new Date()
    }
  ];
  await bookingsColl.insertMany(bookings);
  console.log(` Inserted ${bookings.length} slot bookings.`);

  // 4. Seed Proposals
  console.log('Feeding Proposals...');
  const proposalsColl = db.collection('proposals');
  await proposalsColl.deleteMany({});
  const proposals = [
    {
      proposalId: 'PROP-IND-01',
      title: 'Pithampur Industrial SEZ Mega Fast-Charging Hub',
      pincodeId: '454775',
      substationNode: 'SUB-IND-454775 (Pithampur SEZ 33kV)',
      targetArea: 'Sector 3 Industrial Corridor, Pithampur',
      proposedCapacityKw: 480,
      chargerCount: 8,
      chargerTypes: ['CCS-2 150kW Dual Gun', 'Type-2 22kW AC'],
      estimatedCostInr: 3600000,
      estimatedRevenueInrPerMonth: 285000,
      annualV2gRevenueInr: 120000,
      paybackMonths: 13,
      fiveYearProfitInr: 9800000,
      status: 'APPROVED',
      priorityScore: 97,
      proposerName: 'Palash Sharma (MPPKVVCL Station Manager)',
      proposerEmail: 'manager.indore@mppkvvcl.gov.in',
      proposerPhone: '+91 98260 41189',
      solarIntegrationKw: 120,
      rationale: 'Top #1 GNN sited hub with 620 active fleet EVs and 480kW transformer headroom.',
      createdAt: new Date()
    },
    {
      proposalId: 'PROP-IND-02',
      title: 'Vijay Nagar MR-10 Commercial Hub Expansion',
      pincodeId: '452010',
      substationNode: 'SUB-IND-452010 (Vijay Nagar SS)',
      targetArea: 'MR-10 Junction, Vijay Nagar',
      proposedCapacityKw: 300,
      chargerCount: 6,
      chargerTypes: ['CCS-2 120kW', 'Type-2 22kW'],
      estimatedCostInr: 2400000,
      estimatedRevenueInrPerMonth: 195000,
      annualV2gRevenueInr: 75000,
      paybackMonths: 15,
      fiveYearProfitInr: 6400000,
      status: 'IN_REVIEW',
      priorityScore: 91,
      proposerName: 'ChargeSense Smart Grid AI',
      proposerEmail: 'ops@chargesense.ai',
      solarIntegrationKw: 80,
      rationale: 'High daytime solar synergy potential and dense commercial commuter traffic.',
      createdAt: new Date()
    }
  ];
  await proposalsColl.insertMany(proposals);
  console.log(` Inserted ${proposals.length} proposals.`);

  // 5. Seed Next-Day Prediction Telemetry (RL, PINN, GNN)
  console.log('Feeding Next-Day AI Prediction Telemetry (RL, PINN, GNN)...');
  const telemetryColl = db.collection('predictiontelemetries');
  await telemetryColl.deleteMany({});
  
  // 24-hour PINN & RL Telemetry
  const telemetryRecords = [];
  const gnnSitingData = require('../src/data/gnn_siting_results.json');
  const rlScheduleData = require('../src/data/rl_optimal_tariff_schedule.json');

  // Add GNN records
  gnnSitingData.forEach((node, idx) => {
    telemetryRecords.push({
      modelType: 'GNN_SITING',
      dateStr: new Date().toISOString().split('T')[0],
      hour: 12,
      feederId: `SUBSTATION-NODE-${node.substation_id}`,
      substationName: node.ward_name,
      nodeRank: idx + 1,
      gnnSitingScore: node.gnn_siting_score,
      degreeCentrality: node.solar_rooftop_potential_index,
      thermalCapacityKw: node.safety_headroom_kw,
      trafficDensityIndex: node.active_ev_density_count,
      createdAt: new Date()
    });
  });

  // Add RL Dynamic Tariff records
  rlScheduleData.forEach((item) => {
    telemetryRecords.push({
      modelType: 'RL_DQN_TARIFF',
      dateStr: new Date().toISOString().split('T')[0],
      hour: item.hour,
      feederId: 'INDORE_FEEDER_04_33KV',
      substationName: 'Vijay Nagar Feeder 04',
      baselineLoadKw: item.baseline_load_kw,
      finalDynamicTariffInr: item.optimal_tariff_inr,
      evLoadShiftedKw: item.load_delta_kw,
      thermalCapacityKw: item.thermal_limit_kw,
      gridStressIndex: Math.round(((item.baseline_load_kw + item.load_delta_kw) / item.thermal_limit_kw) * 100),
      createdAt: new Date()
    });
  });

  // Add 24h PINN Forecast records
  for (let h = 0; h < 24; h++) {
    const ambientTemp = 36 + Math.round(8 * Math.sin((h - 8) / 12 * Math.PI));
    const baseline = Math.round(450 + 280 * Math.sin((h - 6) / 12 * Math.PI));
    const pinnKw = Math.min(885, baseline + 120);
    const standardDnn = baseline + 210;
    telemetryRecords.push({
      modelType: 'PINN_FORECAST',
      dateStr: new Date().toISOString().split('T')[0],
      hour: h,
      feederId: 'INDORE_FEEDER_04_33KV',
      substationName: 'Vijay Nagar 33kV Feeder',
      temperatureC: ambientTemp,
      actualLoadKw: pinnKw - 15,
      pinnForecastKw: pinnKw,
      standardDnnKw: standardDnn,
      thermalCapacityKw: 902.5,
      physicsResidualLoss: Number((0.0025 + Math.random() * 0.001).toFixed(4)),
      thermalViolationFlag: standardDnn > 902.5 && pinnKw <= 902.5,
      createdAt: new Date()
    });
  }

  await telemetryColl.insertMany(telemetryRecords);
  console.log(` Inserted ${telemetryRecords.length} next-day AI prediction telemetry records.`);

  console.log('\n=============================================');
  console.log('ALL DATA SUCCESSFULLY FED TO MONGODB ATLAS!');
  console.log('=============================================');

  const collections = await db.listCollections().toArray();
  for (const c of collections) {
    const count = await db.collection(c.name).countDocuments();
    console.log(` • Collection: ${c.name.padEnd(25)} Count: ${count}`);
  }

  await mongoose.disconnect();
  process.exit(0);
}

feedMongoDB().catch(err => {
  console.error('Fatal error feeding MongoDB:', err);
  process.exit(1);
});
