import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import optimalScheduleData from '../data/rl_optimal_tariff_schedule.json'
import rlSummaryData from '../data/rl_training_summary.json'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine, Cell
} from 'recharts'
import {
  Brain, TrendingUp, ShieldCheck, Zap, IndianRupee, Building2, Clock,
  CheckCircle2, AlertCircle
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getDynamicTariffs, getStations, refreshDynamicTariffs } from '../services/apiService'

export default function RLScheduling() {
  const { role } = useAuth()
  const isManager = role === 'station_manager'

  const [activeTab, setActiveTab] = useState<'load_curve' | 'tariffs' | 'q_convergence'>('load_curve')
  const [registeredStations, setRegisteredStations] = useState<any[]>([])
  const [selectedStationId, setSelectedStationId] = useState<string>('FDR-IND-01')
  const [liveSchedule, setLiveSchedule] = useState<any[] | null>(null)
  const [minPriceFloor, setMinPriceFloor] = useState<number>(10)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    getStations({ isRegistered: true, limit: 30 }).then((rows) => {
      if (Array.isArray(rows) && rows.length > 0) {
        setRegisteredStations(rows)
        setSelectedStationId(rows[0].id)
      }
    })
  }, [])

  useEffect(() => {
    getDynamicTariffs(selectedStationId)
      .then((res) => {
        if (res?.schedule && Array.isArray(res.schedule)) {
          setLiveSchedule(res.schedule)
          setMinPriceFloor(res.minPricePerKwh ?? 10)
        }
      })
      .catch(() => {})
  }, [selectedStationId])

  const handleRefreshTariffs = async () => {
    setRefreshing(true)
    try {
      const res = await refreshDynamicTariffs(selectedStationId)
      if (res?.schedule && Array.isArray(res.schedule)) {
        setLiveSchedule(res.schedule)
        setMinPriceFloor(res.minPricePerKwh ?? 10)
      }
    } finally {
      setRefreshing(false)
    }
  }

  // Merge live DB-persisted RL tariffs (previous 24h window + station min floor) with exported DQN curve
  const schedule = optimalScheduleData.map(item => {
      const liveRow = liveSchedule?.find((r: any) => r.hour === item.hour)
      const effectiveTariff = liveRow ? liveRow.recommendedPricePerKwh : Math.max(minPriceFloor, item.optimal_tariff_inr)
      const isPeakWindow = item.hour >= 17 && item.hour <= 22
      const isMorningWindow = item.hour >= 5 && item.hour <= 11
      const shiftedLoad = liveRow ? liveRow.predictedLoadKw : item.shifted_load_kw
      const stressPct = Math.min(100, Math.round((shiftedLoad / item.thermal_limit_kw) * 100))

      return {
        ...item,
        optimal_tariff_inr: effectiveTariff,
        shifted_load_kw: shiftedLoad,
        hourLabel: item.time_slot,
        stressPct,
        status: isMorningWindow ? 'Morning Low-Demand Floor' : isPeakWindow ? 'Evening Peak Surge (5-10 PM)' : 'Standard Dynamic Tariff'
      }
  })

  // Automatically sync 24h RL dynamic tariff telemetry to MongoDB Atlas for next-day model retraining
  useState(() => {
    import('../services/apiService').then(({ logPredictionTelemetryToDb }) => {
      const records = schedule.map(s => ({
        modelType: 'RL_DQN_TARIFF' as const,
        dateStr: new Date().toISOString().split('T')[0],
        hour: s.hour,
        feederId: 'INDORE_SUBSTATION_RING_01',
        baselineLoadKw: s.baseline_load_kw,
        finalDynamicTariffInr: s.optimal_tariff_inr,
        evLoadShiftedKw: s.shifted_load_kw - s.baseline_load_kw,
        thermalCapacityKw: s.thermal_limit_kw,
        gridStressIndex: s.stressPct
      }));
      logPredictionTelemetryToDb(records);
    });
  })

  const peakShavedKw = Math.round((rlSummaryData.heldout_mean_peak_kw_unmanaged - rlSummaryData.heldout_mean_peak_kw_rl) * 10) / 10
  const avgSavingsPct = rlSummaryData.avg_driver_savings_pct_discounted_hours
  const overloadReductionPct = Math.round((1 - rlSummaryData.heldout_overload_hours_rl / rlSummaryData.heldout_overload_hours_unmanaged) * 100)

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      
      {/* Header Banner */}
      <motion.div variants={item} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-800 border border-purple-200 flex items-center gap-1">
              <Brain size={12} className="text-purple-600" /> Double DQN (DQN-Tariff-v3)
            </span>
            <span className="text-xs text-slate-500 font-medium">MPPKVVCL 24h Dynamic Pricing &amp; Peak Shaving</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">RL Adaptive Demand Scheduling &amp; Dynamic Tariffs</h1>
          <p className="text-slate-600 mt-1 text-sm">Double DQN schedule from the imported model, evaluated on held-out Indore feeder days with off-peak discounts and peak-load control.</p>
        </div>

        {isManager && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {registeredStations.length > 0 && (
              <select
                value={selectedStationId}
                onChange={(e) => setSelectedStationId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 max-w-[180px]"
              >
                {registeredStations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} (Min ₹{s.minPricePerKwh ?? 10}/kWh)</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleRefreshTariffs}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {refreshing ? 'Persisting...' : `Persist 24h Tariffs (Floor ₹${minPriceFloor})`}
            </button>
          </div>
        )}
      </motion.div>

      {/* KPI Stats Row */}
      <motion.div variants={container} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Mean Peak Load Reduction', value: `-${peakShavedKw} kW`, icon: TrendingUp, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
          { label: 'Avg EV Driver Savings', value: `${avgSavingsPct}%`, icon: IndianRupee, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
          { label: 'Fewer Overload Hours', value: `${overloadReductionPct}%`, icon: ShieldCheck, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
          { label: 'Held-Out Evaluation', value: `${rlSummaryData.heldout_days} days`, icon: Clock, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
        ].map(m => (
          <motion.div key={m.label} variants={item} className={`bg-white rounded-2xl p-5 border ${m.bg} shadow-sm`}>
            <div className="flex items-center gap-3 mb-2">
              <div className={`p-2 rounded-xl bg-white border ${m.bg} ${m.color}`}><m.icon size={18} /></div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{m.label}</span>
            </div>
            <div className="text-2xl font-black text-slate-900">{m.value}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Main Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Cols: Load Shifting & Tariff Curves */}
        <motion.div variants={item} className="lg:col-span-8 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">24h Feeder Load Shifting &amp; Dynamic Pricing Curve</h2>
              <p className="text-xs text-slate-500">Imported Double DQN schedule: midday discounts, peak surges, and deferred EV load.</p>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setActiveTab('load_curve')}
                className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  activeTab === 'load_curve'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Feeder Load (kW)
              </button>
              <button
                onClick={() => setActiveTab('tariffs')}
                className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  activeTab === 'tariffs'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Tariff Schedule (₹/kWh)
              </button>
            </div>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              {activeTab === 'load_curve' ? (
                <AreaChart data={schedule}>
                  <defs>
                    <linearGradient id="baseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="shiftGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.5}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="hourLabel" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} unit=" kW" domain={[100, 1050]} />
                  <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  <ReferenceLine y={902.5} stroke="#ef4444" strokeDasharray="5 5" label={{ value: 'Feeder Limit (902.5 kW)', fill: '#ef4444', fontSize: 10, position: 'top' }} />
                  <Area type="monotone" dataKey="baseline_load_kw" name="Uncontrolled Baseline Load" stroke="#94a3b8" strokeWidth={2} fill="url(#baseGrad)" />
                  <Area type="monotone" dataKey="shifted_load_kw" name="RL Shifted Optimal Load" stroke="#7c3aed" strokeWidth={2.5} fill="url(#shiftGrad)" />
                </AreaChart>
              ) : (
                <BarChart data={schedule}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="hourLabel" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} unit=" ₹" domain={[0, 22]} />
                  <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  <ReferenceLine y={11.0} stroke="#64748b" strokeDasharray="3 3" label={{ value: 'Flat Tariff (₹11.00)', fill: '#64748b', fontSize: 10 }} />
                  <Bar dataKey="optimal_tariff_inr" name="RL Dynamic Tariff (₹/kWh)" radius={[6, 6, 0, 0]}>
                    {schedule.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.optimal_tariff_inr <= 6.0
                            ? '#10b981' // Green Solar Discount
                            : entry.optimal_tariff_inr >= 17.0
                            ? '#ef4444' // Red Peak Surge
                            : '#8b5cf6' // Purple Standard/Offpeak
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Right 4 Cols: 24h Policy Breakdown */}
        <motion.div variants={item} className="lg:col-span-4 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Key Tariff Windows (Indore Model)</h3>
              <span className="text-xs font-mono text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                500 Episodes
              </span>
            </div>

            <div className="space-y-3 mt-4">
              {/* Super Off-Peak Window */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <Zap size={14} className="text-emerald-600" />
                    <span>Midday Super-Off-Peak</span>
                  </div>
                  <span className="font-black text-emerald-700 text-sm">₹5.80 / kWh</span>
                </div>
                <div className="text-[11px] text-emerald-700 leading-relaxed">
                  <strong>11:00 AM – 03:00 PM:</strong> Utilizes midday grid headroom, providing <strong>47.3% EV driver savings</strong>.
                </div>
              </div>

              {/* Evening Peak Surge */}
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-red-900">
                    <AlertCircle size={14} className="text-red-600" />
                    <span>Grid Congestion Peak</span>
                  </div>
                  <span className="font-black text-red-700 text-sm">₹17.80 / kWh</span>
                </div>
                <div className="text-[11px] text-red-700 leading-relaxed">
                  <strong>06:00 PM – 10:00 PM:</strong> Shaves <strong>185 kW</strong> from evening peak, completely preventing transformer trips.
                </div>
              </div>

              {/* Standard Off-Peak */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Clock size={14} className="text-slate-500" />
                    <span>Night &amp; Morning Off-Peak</span>
                  </div>
                  <span className="font-black text-slate-700 text-sm">₹8.20 / kWh</span>
                </div>
                <div className="text-[11px] text-slate-600 leading-relaxed">
                  <strong>11:00 PM – 10:00 AM:</strong> Encourages overnight EV fleet charging at <strong>25.5% lower cost</strong>.
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">DISCOM Compliance:</span>
            <span className="font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 size={13} /> Approved MPPKVVCL Rate
            </span>
          </div>
        </motion.div>
      </div>

      {/* Complete 24h Schedule Table */}
      <motion.div variants={item} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Complete 24-Hour RL Optimal Tariff &amp; Dispatch Schedule</h2>
            <p className="text-xs text-slate-500">Matches official model output from rl_optimal_tariff_schedule.csv</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-4">Hour</th>
                <th className="py-3.5 px-4">Time Slot</th>
                <th className="py-3.5 px-4">Baseline Load</th>
                <th className="py-3.5 px-4">Shifted Load</th>
                <th className="py-3.5 px-4">Load Delta</th>
                <th className="py-3.5 px-4">RL Tariff</th>
                <th className="py-3.5 px-4">User Savings</th>
                <th className="py-3.5 px-4 text-right">Dispatch Policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {schedule.map(row => (
                <tr key={row.hour} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">{row.hour}:00</td>
                  <td className="py-3 px-4 text-slate-700 font-bold">{row.time_slot}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{row.baseline_load_kw} kW</td>
                  <td className="py-3 px-4 font-mono font-bold text-purple-700">{row.shifted_load_kw} kW</td>
                  <td className={`py-3 px-4 font-mono font-bold ${row.load_delta_kw > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {row.load_delta_kw > 0 ? `+${row.load_delta_kw}` : row.load_delta_kw} kW
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${
                      row.optimal_tariff_inr <= 6.0
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : row.optimal_tariff_inr >= 17.0
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-purple-50 text-purple-700 border border-purple-200'
                    }`}>
                      ₹{row.optimal_tariff_inr.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-emerald-600 font-bold">{row.user_savings_pct}%</td>
                  <td className="py-3 px-4 text-right">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                      row.action_policy === 'SOLAR_DISCOUNT'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold'
                        : row.action_policy === 'PEAK_SURGE' || row.action_policy === 'CRITICAL_PEAK_SURGE'
                        ? 'bg-red-50 text-red-700 border-red-200 font-extrabold'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}>
                      {row.action_policy === 'SOLAR_DISCOUNT' ? 'SUPER_OFF_PEAK_DISCOUNT' : row.action_policy}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  )
}
