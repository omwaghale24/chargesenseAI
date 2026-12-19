import { pollVisible } from '../lib/poll'
import { useState, useEffect, useRef } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getChargersForStation,
  getChargingSessions,
  getManagedStationMetrics,
  startChargingSession,
  stopChargingSession,
  updateBookingStatus,
  updateChargerState,
} from '../services/apiService';

export default function SlotBookingVerification() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<any[]>([]);
  const dbBookings = sessions;
  const requestId = useRef(0);
  const [otpDigits, setOtpDigits] = useState<Record<string, string[]>>({});
  const [sessionMsg, setSessionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [registeredStations, setRegisteredStations] = useState<any[]>([]);
  const [selectedHubId, setSelectedHubId] = useState<string>(
    () => user?.managedStationIds?.[0] || ''
  );
  const [chargers, setChargers] = useState<any[]>([]);

  const filterRealStationRows = (rows: any[], hubId: string) =>
    rows.filter((r) => {
      if (r.userId === 'seed_demo_driver' || String(r.bookingId || '').startsWith('SEED-')) {
        return false;
      }
      return hubId ? r.stationId === hubId : true;
    });

  useEffect(() => {
    let active = true;
    getManagedStationMetrics().then(stations => {
      if (!active) return;
      setRegisteredStations(stations);
      setSelectedHubId(prev => stations.some(s => s.id === prev) ? prev : stations[0]?.id || '');
    }).catch(() => {
      if (active) setSessionMsg({ type: 'err', text: 'Unable to load managed stations.' });
    });
    return () => { active = false; };
  }, [user?.id]);

  const loadLiveOps = async () => {
    if (!selectedHubId) return;
    const id = ++requestId.current;
    try {
      const rows = await getChargingSessions(selectedHubId);
      if (id === requestId.current) setSessions(filterRealStationRows(rows, selectedHubId));
    } catch {
      if (id === requestId.current) setSessionMsg({ type: 'err', text: 'Unable to load charging operations.' });
    }
  };

  useEffect(() => {
    setSessions([]);
    if (!selectedHubId) return;
    const stop = pollVisible(loadLiveOps, 5000);
    return () => { requestId.current++; stop(); };
  }, [selectedHubId]);

  useEffect(() => {
    setChargers([]);
    if (!selectedHubId) return;
    let active = true;
    const nowIso = new Date().toISOString();
    const nextIso = new Date(Date.now() + 3600000).toISOString();
    getChargersForStation(selectedHubId, nowIso, nextIso)
      .then(list => { if (active) setChargers(list); })
      .catch(() => { if (active) setChargers([]); });
    return () => { active = false; };
  }, [selectedHubId]);

  const handleOtpDigitChange = (bookingId: string, idx: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    setOtpDigits((prev) => {
      const next = [...(prev[bookingId] || ['', '', '', ''])];
      next[idx] = clean;
      return { ...prev, [bookingId]: next };
    });
  };

  const handleStartSession = async (bookingId: string) => {
    setSessionMsg(null);
    const digits = otpDigits[bookingId] || ['', '', '', ''];
    const otp = digits.join('');
    if (otp.length !== 4) {
      setSessionMsg({ type: 'err', text: 'Enter all 4 OTP digits to start charging.' });
      return;
    }
    try {
      await startChargingSession(bookingId, otp);
      setSessionMsg({ type: 'ok', text: `Session ${bookingId} verified & started.` });
      await loadLiveOps();
    } catch (err: any) {
      setSessionMsg({ type: 'err', text: err?.response?.data?.message || 'OTP verification failed.' });
    }
  };

  const handleStopSession = async (bookingId: string, reason: string) => {
    setSessionMsg(null);
    try {
      const res = await stopChargingSession(bookingId, reason);
      setSessionMsg({
        type: 'ok',
        text: `Stopped ${bookingId}: ${res.meter?.energyDeliveredKwh} kWh delivered. Final invoice ${res.invoice?.invoiceNumber} (₹${res.invoice?.totalInr}) generated.`,
      });
      await loadLiveOps();
    } catch (err: any) {
      setSessionMsg({ type: 'err', text: err?.response?.data?.message || 'Unable to stop session.' });
    }
  };

  const handleToggleCharger = async (charger: any) => {
    const nextState = charger.operationalState === 'OPERATIONAL' ? 'MAINTENANCE' : 'OPERATIONAL';
    const updated = await updateChargerState(charger.chargerId, nextState);
    setChargers((prev) => prev.map((c) => (c.chargerId === charger.chargerId ? { ...c, ...updated } : c)));
  };

  const handleCancel = async (bookingId: string) => {
    try {
      await updateBookingStatus(bookingId, 'CANCELLED', 'Cancelled by Station Manager');
      await loadLiveOps();
    } catch (err: any) {
      setSessionMsg({ type: 'err', text: err?.response?.data?.message || 'Unable to cancel booking.' });
    }
  };

  return (
    <div className="space-y-6 bg-white text-slate-900 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-space flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-purple-600" />
          Slot Booking Verification &amp; Live Sessions
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage charger bay status, review station bookings, verify 4-digit driver OTPs, and control active metered sessions.
        </p>
      </div>

      {/* 1. Live Charger Grid & 2. Current & Historical Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl p-6 bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Live Charger Grid (Busy / Available)</h2>
              <p className="text-xs text-slate-500">Toggle operational state or inspect active slot occupancy</p>
            </div>
            {registeredStations.length > 0 && (
              <select
                value={selectedHubId}
                onChange={(e) => setSelectedHubId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white max-w-[180px]"
              >
                {registeredStations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
          </div>

          {chargers.length === 0 ? (
            <div className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
              No registered station chargers loaded yet. Register a station to manage individual bays.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {chargers.map((ch) => {
                const isBusy = Boolean(ch.isBusyInSlot);
                const isOp = ch.operationalState === 'OPERATIONAL';
                return (
                  <div
                    key={ch.chargerId}
                    className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                      !isOp
                        ? 'bg-slate-100 border-slate-300 text-slate-600'
                        : isBusy
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{ch.name}</span>
                      <span>{!isOp ? 'MAINT' : isBusy ? 'BUSY' : 'FREE'}</span>
                    </div>
                    <div className="text-[11px] opacity-80">{ch.connectorType} · {ch.powerKw} kW</div>
                    <button
                      type="button"
                      onClick={() => handleToggleCharger(ch)}
                      className="w-full py-1 rounded-lg bg-white/90 border border-slate-300 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      {isOp ? 'Set Maintenance' : 'Set Operational'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-3xl p-6 bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Current &amp; Historical Bookings</h2>
              <p className="text-xs text-slate-500">Cancel active reservations or mark charging completed</p>
            </div>
            <span className="text-xs font-bold text-slate-500">{dbBookings.length} total</span>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {dbBookings.length === 0 ? (
              <div className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
                No bookings recorded in MongoDB yet.
              </div>
            ) : (
              dbBookings.slice(0, 5).map((bk) => {
                const bkId = bk.bookingId || bk._id;
                const isActive = bk.status === 'CONFIRMED' || bk.status === 'ACTIVE' || bk.status === 'PENDING';
                return (
                  <div
                    key={bkId}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {bk.stationName} · <span className="text-purple-700">{bk.status}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {bk.driverName || 'EV Owner'} · {bk.portType || bk.chargerId || 'Charger'} · {bk.energyKwh} kWh · ₹{bk.totalPrice}
                      </div>
                    </div>
                    {isActive && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {bk.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => handleStopSession(bkId, 'Completed by Station Manager')}
                          className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Complete & Issue Invoice"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Complete
                        </button>
                        ) : (
                        <button
                          type="button"
                          onClick={() => handleCancel(bkId)}
                          className="px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Cancel Booking"
                        >
                          <XCircle className="w-3 h-3" /> Cancel
                        </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 3. OTP Session Verification & Live Metered Sessions */}
      <div className="rounded-3xl p-6 bg-white border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-900 text-base">
              OTP Session Verification &amp; Live Metered Sessions
            </h2>
            <p className="text-xs text-slate-500">
              Enter the driver&apos;s 4-digit OTP to start charging, monitor simulated server meters, and stop sessions to issue invoices
            </p>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            Meter Readings: Demo / Simulated
          </span>
        </div>

        {sessionMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold ${
              sessionMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {sessionMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Awaiting OTP */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Awaiting OTP Start ({sessions.filter((s) => s.status === 'CONFIRMED').length})
            </h3>
            {sessions.filter((s) => s.status === 'CONFIRMED').length === 0 ? (
              <div className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
                No confirmed bookings awaiting OTP start.
              </div>
            ) : (
              sessions
                .filter((s) => s.status === 'CONFIRMED')
                .map((s) => {
                  const id = s.bookingId || s._id;
                  const digits = otpDigits[id] || ['', '', '', ''];
                  return (
                    <div key={id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-slate-900">
                            {id} · {s.driverName || 'EV Owner'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {s.portType || s.chargerId} · {s.timeSlot || new Date(s.startTime).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {[0, 1, 2, 3].map((idx) => (
                          <input
                            key={idx}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digits[idx]}
                            onChange={(e) => handleOtpDigitChange(id, idx, e.target.value)}
                            className="w-9 h-9 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 bg-white"
                            aria-label={`OTP digit ${idx + 1}`}
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() => handleStartSession(id)}
                          className="ml-auto px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                        >
                          Verify &amp; Start
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>

          {/* Active Metered Sessions */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active Charging Sessions ({sessions.filter((s) => s.status === 'ACTIVE').length})
            </h3>
            {sessions.filter((s) => s.status === 'ACTIVE').length === 0 ? (
              <div className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
                No active charging sessions running.
              </div>
            ) : (
              sessions
                .filter((s) => s.status === 'ACTIVE')
                .map((s) => {
                  const id = s.bookingId || s._id;
                  const m = s.meter;
                  return (
                    <div key={id} className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {id} · {s.driverName || 'EV Owner'} ({s.portType || s.chargerId})
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                          {s.sessionStatus || 'CHARGING'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-white p-2.5 rounded-lg border border-emerald-200/80">
                        <div>
                          <div className="text-slate-400">Start Meter</div>
                          <div className="font-bold text-slate-900">{m?.startingMeterKwh?.toFixed(2) ?? '100.00'} kWh</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Current (Demo)</div>
                          <div className="font-bold text-emerald-700">{m?.currentMeterKwh?.toFixed(2) ?? '100.00'} kWh</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Delivered</div>
                          <div className="font-bold text-slate-900">{m?.energyDeliveredKwh?.toFixed(3) ?? '0.000'} kWh</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStopSession(id, 'Normal Stop by Manager')}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Stop &amp; Issue Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStopSession(id, 'Emergency Stop')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Emergency Stop
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
