import axios from 'axios';

const API_BASE = '/api';

export interface BookingPayload {
  id?: string;
  bookingId?: string;
  userId: string;
  stationId: string;
  stationName: string;
  chargerId?: string;
  operator?: string;
  area?: string;
  pincode?: string;
  chargerType?: string;
  portType?: string;
  startTime?: string | Date;
  endTime?: string | Date;
  timeSlot?: string;
  date?: string;
  totalPrice: number;
  estimatedCost?: number;
  energyKwh: number;
  vehicleModel?: string;
  batterySizeKwh?: number;
  chargerSpeedKw?: number;
  chargeRequirementPct?: number;
  otp?: string;
  isOffPeak?: boolean;
  status?: string;
  holdPending?: boolean;
}

export interface DriverSyncPayload {
  clerkId?: string;
  username?: string;
  password?: string;
  email: string;
  name: string;
  phone?: string;
  selectedEvModelId?: string;
  vehicleBrand?: string;
  vehicleModel?: string;
  numberPlate?: string;
  chargerRequirement?: string;
  batteryCapacityKwh?: number;
  loginMethod?: 'CLERK' | 'EMAIL' | 'DEV_BYPASS' | 'LOCAL_REGISTER';
}

export interface ManagerLoginPayload {
  username: string;
  password?: string;
}

export interface ProposalPayload {
  proposalId?: string;
  title: string;
  pincodeId?: string;
  substationNode: string;
  targetArea: string;
  proposedCapacityKw: number;
  chargerCount: number;
  chargerTypes?: string[];
  estimatedCostInr: number;
  estimatedRevenueInrPerMonth: number;
  annualV2gRevenueInr?: number;
  paybackMonths: number;
  fiveYearProfitInr: number;
  status?: string;
  priorityScore?: number;
  proposerName: string;
  proposerEmail?: string;
  proposerPhone?: string;
  solarIntegrationKw?: number;
  rationale?: string;
}

export interface PredictionTelemetryPayload {
  modelType: 'PINN_FORECAST' | 'RL_DQN_TARIFF' | 'GNN_SITING' | 'FEEDER_TELEMETRY' | 'V2G_ARBITRAGE';
  timestamp?: Date | string;
  dateStr?: string;
  hour?: number;
  feederId?: string;
  substationName?: string;
  temperatureC?: number;
  actualLoadKw?: number;
  baselineLoadKw?: number;
  pinnForecastKw?: number;
  standardDnnKw?: number;
  solarGenerationKw?: number;
  thermalCapacityKw?: number;
  physicsResidualLoss?: number;
  thermalViolationFlag?: boolean;
  baseTariffInr?: number;
  solarDiscountInr?: number;
  peakSurgeInr?: number;
  finalDynamicTariffInr?: number;
  evLoadShiftedKw?: number;
  gridStressIndex?: number;
  nodeRank?: number;
  gnnSitingScore?: number;
  degreeCentrality?: number;
  connectivityScore?: number;
  trafficDensityIndex?: number;
  metadata?: Record<string, any>;
}

function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem('chargesense_auth_token');
    if (token) {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // ignore
  }
  return {};
}

// ── 0. EV Models API (MongoDB Atlas) ──
export interface EvModelRecord {
  _id?: string;
  brandModelKey: string;
  brand: string;
  model: string;
  price: number | null;
  range: number | null;
  power: number | null;
  battery: number | null;
  vehicleType?: string | null;
  connectorTypes?: string[];
  needsReview?: boolean;
  reviewFlags?: string[];
}

export async function searchEvModels(params?: {
  q?: string;
  brand?: string;
  limit?: number;
  skip?: number;
}): Promise<{ items: EvModelRecord[]; total: number }> {
  try {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.brand) qs.set('brand', params.brand);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.skip) qs.set('skip', String(params.skip));
    const url = `${API_BASE}/ev-models${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await axios.get(url, { timeout: 5000 });
    if (res.data && Array.isArray(res.data.items)) {
      return { items: res.data.items, total: res.data.total ?? res.data.items.length };
    }
  } catch (err) {
    console.warn('Error fetching EV models:', err);
  }
  return { items: [], total: 0 };
}

// ── 1. Stations API ──
export async function getStations(params?: {
  q?: string;
  city?: string;
  state?: string;
  isRegistered?: boolean;
  bounds?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  signal?: AbortSignal;
  limit?: number;
}) {
  try {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.city) qs.set('city', params.city);
    if (params?.state) qs.set('state', params.state);
    if (typeof params?.isRegistered === 'boolean') qs.set('isRegistered', String(params.isRegistered));
    if (params?.bounds) qs.set('bounds', params.bounds);
    if (params?.lat != null && params?.lng != null) {
      qs.set('lat', String(params.lat));
      qs.set('lng', String(params.lng));
      if (params.radiusKm != null) qs.set('radiusKm', String(params.radiusKm));
    }
    if (params?.limit) qs.set('limit', String(params.limit));
    const url = `${API_BASE}/stations${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await axios.get(url, { timeout: 10000, signal: params?.signal });
    if (Array.isArray(res.data)) {
      return res.data;
    }
  } catch (err) {
    if (axios.isCancel(err)) return [];
    console.info('Falling back to local station registry:', err);
  }
  if (params?.isRegistered !== undefined) return [];
  const { MOCK_DB } = await import('../data/mock-db');
  return MOCK_DB.stations;
}

export async function getManagedStationMetrics() {
  const res = await axios.get(`${API_BASE}/stations?managedMetrics=true`, { headers: getAuthHeaders(), timeout: 20000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function getStationById(stationId: string) {
  const res = await axios.get(`${API_BASE}/stations`, { params: { stationId, limit: 1 }, timeout: 20000 });
  return Array.isArray(res.data) ? res.data[0] || null : null;
}

export async function getRegisteredBookingStations() {
  const res = await axios.get(`${API_BASE}/stations`, { params: { isRegistered: true, limit: 2000 }, timeout: 20000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function registerStationInDb(payload: Record<string, any>) {
  const res = await axios.post(`${API_BASE}/stations/register`, payload, {
    headers: getAuthHeaders(),
    timeout: 6000,
  });
  return res.data;
}

export async function getChargersForStation(
  stationId: string,
  startTime?: string,
  endTime?: string
) {
  const qs = new URLSearchParams({ stationId });
  if (startTime) qs.set('startTime', startTime);
  if (endTime) qs.set('endTime', endTime);
  const res = await axios.get(`${API_BASE}/chargers?${qs.toString()}`, { timeout: 5000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function updateChargerState(
  chargerId: string,
  operationalState: 'OPERATIONAL' | 'MAINTENANCE' | 'OFFLINE'
) {
  const res = await axios.patch(
    `${API_BASE}/chargers`,
    { chargerId, operationalState },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  return res.data;
}

// ── 2. Bookings API (MongoDB Atlas) ──
export async function getBookings(userId?: string) {
  const url = userId ? `${API_BASE}/bookings?userId=${encodeURIComponent(userId)}` : `${API_BASE}/bookings`;
  const res = await axios.get(url, { headers: getAuthHeaders(), timeout: 20000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function getBookingStatus(bookingId: string) {
  const res = await axios.get(`${API_BASE}/bookings`, {
    params: { bookingId, statusOnly: true }, headers: getAuthHeaders(), timeout: 20000,
  });
  return Array.isArray(res.data) ? res.data[0] || null : null;
}

export async function createBooking(payload: BookingPayload) {
  const normalizedBooking = {
    _id: `BK-MONGO-${Date.now().toString().slice(-4)}`,
    id: payload.bookingId || payload.id || `BK-IND-${Math.floor(1000 + Math.random() * 9000)}`,
    bookingId: payload.bookingId || payload.id || `BK-IND-${Math.floor(1000 + Math.random() * 9000)}`,
    ...payload,
    portType: payload.portType || payload.chargerType || 'CCS-2',
    chargerType: payload.chargerType || payload.portType || 'CCS-2',
    estimatedCost: payload.estimatedCost || payload.totalPrice,
    totalPrice: payload.totalPrice || payload.estimatedCost || 0,
    timeSlot: payload.timeSlot || '21:30 - 22:30',
    date: payload.date || 'Today, 28 Aug 2026',
    status: payload.status || 'CONFIRMED',
    createdAt: new Date().toISOString()
  };

  try {
    const res = await axios.post(`${API_BASE}/bookings`, normalizedBooking, {
      headers: getAuthHeaders(),
      timeout: 20000,
    });
    if (res.data?.bookingId) {
      const serverBooking = {
        ...normalizedBooking,
        ...res.data,
        id: res.data.bookingId || res.data.id || normalizedBooking.id
      };
      saveToLocalBookings(serverBooking);
      return { success: true, data: serverBooking };
    }
  } catch (err: any) {
    const status = err?.response?.status;
    if (status && status >= 400 && status < 500) {
      return {
        success: false,
        status,
        error: err?.response?.data?.message || 'Booking rejected by server',
      };
    }
    return { success: false, status, error: err?.response?.data?.message || 'Unable to save the booking. Please retry.' };
  }

  return { success: false, error: 'The booking API did not confirm the reservation.' };
}

function saveToLocalBookings(booking: any) {
  try {
    const existing = JSON.parse(localStorage.getItem('chargesense_user_bookings') || '[]');
    const filtered = existing.filter((b: any) => (b.id !== booking.id && b._id !== booking._id && b.bookingId !== booking.id));
    localStorage.setItem('chargesense_user_bookings', JSON.stringify([booking, ...filtered]));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('chargesense_booking_created', { detail: booking }));
    }
  } catch (e) {
    console.error(e);
  }
}

// ── 3. Driver Auth Sync & Login (MongoDB Atlas) ──
export async function loginDriverWithCredentials(username: string, password: string) {
  const res = await axios.post(
    `${API_BASE}/auth/login`,
    { username, password },
    { timeout: 20000 }
  );
  if (typeof res.data?.token !== 'string' || !res.data?.user?.id) {
    throw new Error('The login API returned an invalid response.');
  }
  localStorage.setItem('chargesense_auth_token', res.data.token);
  return res.data;
}

export async function syncDriverLoginToDb(payload: DriverSyncPayload, clerkToken?: string) {
  const res = await axios.post(`${API_BASE}/auth/driver-sync`, payload, {
    timeout: 20000,
    ...(clerkToken ? { headers: { Authorization: `Bearer ${clerkToken}` } } : {}),
  });
  if (typeof res.data?.token !== 'string' || !res.data?.user?.id) throw new Error('The registration API returned an invalid response.');
  if (!clerkToken) localStorage.setItem('chargesense_auth_token', res.data.token);
  return res.data;
}

export async function recordManagerLoginToDb(payload: ManagerLoginPayload) {
  const res = await axios.post(`${API_BASE}/auth/manager-login`, payload, { timeout: 20000 });
  if (typeof res.data?.token !== 'string' || !res.data?.user?.id) throw new Error('The manager login API returned an invalid response.');
  localStorage.setItem('chargesense_auth_token', res.data.token);
  return res.data;
}

export async function getProposalsFromDb() {
  const res = await axios.get(`${API_BASE}/proposals`, {
    headers: getAuthHeaders(), timeout: 20000,
  });
  if (Array.isArray(res.data)) return res.data;
  throw new Error('Invalid proposal response from the server');
}

export async function createProposalInDb(payload: ProposalPayload) {
  const res = await axios.post(`${API_BASE}/proposals`, payload, {
    headers: getAuthHeaders(), timeout: 20000,
  });
  if (!res.data?.proposalId) throw new Error('The proposal API returned an invalid response.');
  return { success: true, data: res.data };
}

export async function likeProposalInDb(proposalId: string) {
  const res = await axios.post(`${API_BASE}/proposals/like`, { proposalId }, {
    headers: getAuthHeaders(), timeout: 20000,
  });
  if (res.data?.proposalId !== proposalId || typeof res.data.likesCount !== 'number' || res.data.likedByMe !== true) {
    throw new Error('The proposal like API returned an invalid response.');
  }
  return res.data;
}

export async function getArticlesFromDb(category?: 'EV_NEWS' | 'EV_GUIDE') {
  try {
    const url = category ? `${API_BASE}/articles?category=${category}` : `${API_BASE}/articles`;
    const res = await axios.get(url, { timeout: 5000 });
    if (Array.isArray(res.data)) return res.data;
  } catch (err) {
    console.warn('Error fetching articles:', err);
  }
  return [];
}

export async function getGnnRecommendations() {
  try {
    const res = await axios.get(`${API_BASE}/gnn/recommendations`, { timeout: 5000 });
    if (Array.isArray(res.data)) return res.data;
  } catch (err) {
    console.warn('Error fetching GNN recommendations:', err);
  }
  return [];
}

// ── 6. Driver Profile, Invoices, Grid Monitoring & RL Tariffs ──
export async function getDriverProfile() {
  const res = await axios.get(`${API_BASE}/users/profile`, {
    headers: getAuthHeaders(),
    timeout: 5000,
  });
  return res.data;
}

export async function updateDriverProfile(payload: Record<string, any>) {
  const res = await axios.put(`${API_BASE}/users/profile`, payload, {
    headers: getAuthHeaders(),
    timeout: 5000,
  });
  return res.data;
}

export async function updateBookingStatus(
  bookingId: string,
  status: 'CANCELLED' | 'COMPLETED' | 'ACTIVE',
  cancellationReason?: string
) {
  const res = await axios.patch(
    `${API_BASE}/bookings`,
    { bookingId, status, cancellationReason },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  return res.data;
}

export async function getChargerDaySchedule(
  stationId: string,
  chargerId: string,
  date: string
) {
  const qs = new URLSearchParams({
    availabilityOnly: 'true',
    stationId,
    chargerId,
    date,
  });
  const res = await axios.get(`${API_BASE}/bookings?${qs.toString()}`, { timeout: 5000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function completeDemoPayment(bookingId: string) {
  const res = await axios.patch(
    `${API_BASE}/bookings`,
    { bookingId, action: 'COMPLETE_DEMO_PAYMENT' },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  if (res.data?.bookingId) saveToLocalBookings({ ...res.data, id: res.data.bookingId });
  return res.data;
}

export async function verifyOtpAndStartSession(bookingId: string, otp: string) {
  const res = await axios.patch(
    `${API_BASE}/bookings`,
    { bookingId, action: 'VERIFY_OTP_START', otp },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  return res.data;
}

export async function stopChargingSession(bookingId: string, stopReason?: string) {
  const res = await axios.patch(
    `${API_BASE}/bookings`,
    { bookingId, action: 'STOP_SESSION', stopReason },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  return res.data;
}

export async function getInvoicesFromDb(bookingId?: string) {
  try {
    const res = await axios.get(`${API_BASE}/invoices`, {
      params: bookingId ? { bookingId } : undefined,
      headers: getAuthHeaders(),
      timeout: 20000,
    });
    if (Array.isArray(res.data)) return res.data;
  } catch (err) {
    console.warn('Error fetching invoices:', err);
  }
  return [];
}

export async function getGridMonitoring() {
  const res = await axios.get(`${API_BASE}/grid/monitoring`, {
    headers: getAuthHeaders(),
    timeout: 8000,
  });
  return res.data;
}

export async function updateGridAlertStatus(
  alertId: string,
  status: 'ACKNOWLEDGED' | 'RESOLVED',
  notes?: string
) {
  const res = await axios.patch(
    `${API_BASE}/grid/monitoring`,
    { alertId, status, notes },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  return res.data;
}

export async function getBookingPauses(activeOnly = false) {
  const res = await axios.get(`${API_BASE}/grid/pauses?activeOnly=${activeOnly}`, {
    headers: getAuthHeaders(),
    timeout: 5000,
  });
  return Array.isArray(res.data) ? res.data : [];
}

export async function createBookingPause(payload: {
  scope?: 'FEEDER' | 'STATION';
  targetId?: string;
  reason: string;
  durationMinutes?: number;
  startTime?: string;
  endTime?: string;
}) {
  const res = await axios.post(`${API_BASE}/grid/pauses`, payload, {
    headers: getAuthHeaders(),
    timeout: 5000,
  });
  return res.data;
}

export async function resumeBookingPause(pauseId: string) {
  const res = await axios.patch(
    `${API_BASE}/grid/pauses`,
    { pauseId, action: 'RESUME' },
    { headers: getAuthHeaders(), timeout: 5000 }
  );
  return res.data;
}

export async function getDynamicTariffs(stationId?: string) {
  const url = stationId
    ? `${API_BASE}/tariffs?stationId=${encodeURIComponent(stationId)}`
    : `${API_BASE}/tariffs`;
  const res = await axios.get(url, { timeout: 20000 });
  return res.data;
}

export async function refreshDynamicTariffs(stationId?: string) {
  const res = await axios.post(
    `${API_BASE}/tariffs`,
    { stationId },
    { headers: getAuthHeaders(), timeout: 6000 }
  );
  return res.data;
}

export async function getBookedSlotIntervals(stationId: string, chargerId?: string, date?: string) {
  const qs = new URLSearchParams({ availabilityOnly: 'true', stationId });
  if (chargerId) qs.set('chargerId', chargerId);
  if (date) qs.set('date', date);
  const res = await axios.get(`${API_BASE}/bookings?${qs.toString()}`, { timeout: 5000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function getChargingSessions(stationId?: string) {
  const res = await axios.get(`${API_BASE}/bookings`, {
    headers: getAuthHeaders(), params: { stationId }, timeout: 15000,
  });
  const filtered = Array.isArray(res.data) ? res.data : [];
  return filtered.map((b: any) => ({
    ...b,
    meter: b.liveMeter || (b.startingMeterKwh != null ? {
      startingMeterKwh: b.startingMeterKwh,
      currentMeterKwh: b.endingMeterKwh ?? b.startingMeterKwh,
      energyDeliveredKwh: b.energyKwh ?? 0,
    } : undefined),
  }));
}

export async function startChargingSession(bookingId: string, otp: string) {
  return verifyOtpAndStartSession(bookingId, otp);
}

// ── 6. Prediction Telemetry API for Next-Day Model Predictions (RL, PINN, GNN) ──
export async function logPredictionTelemetryToDb(telemetry: PredictionTelemetryPayload | PredictionTelemetryPayload[]) {
  try {
    const res = await axios.post(`${API_BASE}/telemetry`, telemetry, { timeout: 20000 });
    return res.data;
  } catch (err: any) {
    console.warn('Prediction telemetry DB logging fallback:', err.message);
    return { success: false, offline: true };
  }
}

export async function getPredictionTelemetryFromDb(modelType?: string) {
  try {
    const url = modelType ? `${API_BASE}/telemetry?modelType=${encodeURIComponent(modelType)}` : `${API_BASE}/telemetry`;
    const res = await axios.get(url, { timeout: 5000 });
    if (res.data?.success && Array.isArray(res.data?.data)) {
      return res.data.data;
    }
  } catch (err) {
    console.info('Telemetry fetch fallback:', err);
  }
  return [];
}
