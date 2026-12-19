import { useState, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import {
  createBookingPause,
  getGridMonitoring,
  resumeBookingPause,
  updateGridAlertStatus,
} from '../services/apiService';

export default function ManagerGridMonitoring() {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [pauseDuration, setPauseDuration] = useState('60');
  const [pauseReason, setPauseReason] = useState('Preventive evening peak feeder protection');
  const [submitting, setSubmitting] = useState(false);

  const loadMonitoring = async () => {
    setLoading(true);
    try {
      const res = await getGridMonitoring();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMonitoring();
  }, []);

  const handleManualPause = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createBookingPause({
        scope: 'FEEDER',
        targetId: data?.feeder?.feederId || 'FDR-IND-01',
        reason: pauseReason,
        durationMinutes: Number(pauseDuration) || 60,
      });
      await loadMonitoring();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResumePause = async (pauseId: string) => {
    await resumeBookingPause(pauseId);
    await loadMonitoring();
  };

  const handleAlertAction = async (alertId: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    await updateGridAlertStatus(alertId, status);
    await loadMonitoring();
  };

  if (loading && !data) {
    return <div className="text-sm text-slate-500 p-6">Loading Grid Feeder Health &amp; Alerts...</div>;
  }

  const feeder = data?.feeder;
  const forecast = data?.currentForecast;
  const readings = data?.readings || [];
  const alerts = data?.alerts || [];
  const activePauses = data?.activePauses || [];

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-space flex items-center gap-2">
            <Activity className="w-6 h-6 text-emerald-600" />
            Grid Feeder Health &amp; Feeder Alerts
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {feeder?.name} ({feeder?.feederId}) · Model: {forecast?.modelName} ({forecast?.modelVersion})
          </p>
        </div>
        <button
          onClick={loadMonitoring}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer self-start"
        >
          Refresh Telemetry
        </button>
      </div>

      {forecast?.architectureNote && (
        <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
          <span className="font-bold">Model Metadata:</span> {forecast.architectureNote}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Current Estimated Load</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {forecast?.rawPredictedLoadKw ?? 0} kW
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Base CSV + active booked kW</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Manager Alert Threshold</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {feeder?.managerAlertThresholdKw ?? 810} kW
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Notifies manager; bookings stay open</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Upper Safety Limit</div>
          <div className="text-2xl font-extrabold text-red-600 mt-1">
            {feeder?.upperSafetyLimitKw ?? 902.5} kW
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Auto-triggers timed booking pause</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-semibold">Headroom Remaining</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            {forecast?.headroomRemainingKw ?? 0} kW
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Active pauses: {activePauses.length}
          </div>
        </div>
      </div>

      {/* Health Graph */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          24-Hour Feeder Load Profile (CSV Base + Booked Charging Load)
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={readings}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="timeSlot" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit=" kW" />
              <Tooltip />
              <ReferenceLine
                y={feeder?.managerAlertThresholdKw || 810}
                stroke="#d97706"
                strokeDasharray="4 4"
                label={{ value: 'Manager Alert', position: 'insideTopRight', fontSize: 10 }}
              />
              <ReferenceLine
                y={feeder?.upperSafetyLimitKw || 902.5}
                stroke="#dc2626"
                strokeDasharray="4 4"
                label={{ value: 'Safety Limit', position: 'insideTopRight', fontSize: 10 }}
              />
              <Area
                type="monotone"
                dataKey="predictedLoadKw"
                name="Predicted Total (kW)"
                stroke="#059669"
                fill="#10b98133"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="baseLoadKw"
                name="CSV Base Load (kW)"
                stroke="#64748b"
                fill="#94a3b822"
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Manual Booking Pause Controls & Alert History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Booking Pauses */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <PauseCircle className="w-4 h-4 text-amber-600" />
            Feeder Booking Pauses
          </h2>

          <form onSubmit={handleManualPause} className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="font-bold text-slate-800">Schedule Manual Booking Pause</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={pauseDuration}
                onChange={(e) => setPauseDuration(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="30">30 minutes</option>
                <option value="60">1 hour</option>
                <option value="120">2 hours</option>
                <option value="240">4 hours</option>
              </select>
              <input
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300"
                placeholder="Reason for pause"
                required
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
            >
              Pause Feeder Bookings
            </button>
          </form>

          <div className="space-y-2">
            {activePauses.length === 0 ? (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                No active booking pauses. Bookings are open.
              </div>
            ) : (
              activePauses.map((p: any) => (
                <div
                  key={p.pauseId}
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-red-900">
                      {p.initiatedBy} · {p.scope} ({p.targetId})
                    </div>
                    <div className="text-red-800 mt-0.5">{p.reason}</div>
                    <div className="text-[10px] text-red-700 mt-0.5">
                      Ends: {new Date(p.endTime).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleResumePause(p.pauseId)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-700 font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Resume
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Alert History */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            Threshold Alert History
          </h2>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <div className="text-xs text-slate-500">No threshold alerts triggered yet.</div>
            ) : (
              alerts.map((a: any) => (
                <div
                  key={a.alertId}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 ${
                          a.thresholdType === 'UPPER_SAFETY_LIMIT' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                      {a.thresholdType.replaceAll('_', ' ')} · {a.readingKw} kW
                    </div>
                    <div className="text-slate-600 mt-0.5">{a.notes}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(a.triggeredAt).toLocaleString()} · Status: {a.status}
                    </div>
                  </div>
                  {a.status === 'ACTIVE' && (
                    <button
                      onClick={() => handleAlertAction(a.alertId, 'ACKNOWLEDGED')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer shrink-0"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
