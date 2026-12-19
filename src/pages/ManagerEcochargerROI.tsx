import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, BarChart, Bar, AreaChart, Area,
  PieChart, Pie, Cell, RadialBarChart, RadialBar
} from 'recharts'
import {
  Building2, Zap, IndianRupee, TrendingUp, Battery, Sun, 
  Clock, BatteryCharging, Target, Award, ArrowUpRight, 
  AlertCircle, CheckCircle2, MapPin, Activity, Cpu, 
  ChevronDown, ChevronUp, RefreshCw, BarChart3, Plug,
  ShieldCheck, Calendar, Calculator, Sparkles
} from 'lucide-react'
import { MOCK_DB } from '../data/mock-db'

const CHARGER_CONFIGS = {
  ac_7kw:   { name: '7.4 kW AC Wallbox',     capex: 55000,    avgKwh: 18, maxSessions: 8,  color: '#10b981', tag: 'Home' },
  ac_22kw:  { name: '22 kW Dual AC',          capex: 135000,   avgKwh: 25, maxSessions: 16, color: '#3b82f6', tag: 'Commercial' },
  dc_60kw:  { name: '60 kW CCS2 DC Fast',     capex: 580000,   avgKwh: 35, maxSessions: 24, color: '#8b5cf6', tag: 'Highway' },
  dc_120kw: { name: '120 kW Ultra-Fast DC',   capex: 1050000,  avgKwh: 45, maxSessions: 36, color: '#f59e0b', tag: 'Premium' },
}

type ChargerKey = keyof typeof CHARGER_CONFIGS

// Live station performance mock data keyed to manager's owned stations
const STATION_LIVE = [
  { name: 'Vijay Nagar DC Hub', revenue: 48200, sessions: 312, uptime: 97.2, status: 'online', chargers: 4, kwh: 10920 },
  { name: 'Palasia Fast Charge', revenue: 36800, sessions: 254, uptime: 94.6, status: 'online', chargers: 3, kwh: 8890 },
  { name: 'Super Corridor 120kW', revenue: 71400, sessions: 198, uptime: 99.1, status: 'online', chargers: 2, kwh: 8910 },
  { name: 'C21 Mall Parking', revenue: 28900, sessions: 187, uptime: 91.3, status: 'maintenance', chargers: 2, kwh: 6545 },
  { name: 'Bhanwarkua Express', revenue: 41600, sessions: 267, uptime: 96.8, status: 'online', chargers: 3, kwh: 9345 },
]

// Monthly revenue trend (last 8 months)
const MONTHLY_TREND = [
  { month: 'Feb', revenue: 1.84, sessions: 1210, v2g: 0.21 },
  { month: 'Mar', revenue: 2.01, sessions: 1340, v2g: 0.24 },
  { month: 'Apr', revenue: 2.18, sessions: 1460, v2g: 0.27 },
  { month: 'May', revenue: 2.45, sessions: 1620, v2g: 0.31 },
  { month: 'Jun', revenue: 2.72, sessions: 1790, v2g: 0.35 },
  { month: 'Jul', revenue: 2.58, sessions: 1710, v2g: 0.33 },
  { month: 'Aug', revenue: 2.89, sessions: 1910, v2g: 0.38 },
  { month: 'Sep', revenue: 3.12, sessions: 2070, v2g: 0.41 },
]

// Hourly revenue heatmap (0-23h)
const HOURLY_PATTERN = [
  { h: '00', rev: 1.2 }, { h: '01', rev: 0.8 }, { h: '02', rev: 0.5 },
  { h: '03', rev: 0.3 }, { h: '04', rev: 0.4 }, { h: '05', rev: 0.9 },
  { h: '06', rev: 2.1 }, { h: '07', rev: 4.8 }, { h: '08', rev: 6.2 },
  { h: '09', rev: 5.4 }, { h: '10', rev: 4.9 }, { h: '11', rev: 5.1 },
  { h: '12', rev: 5.8 }, { h: '13', rev: 6.4 }, { h: '14', rev: 6.1 },
  { h: '15', rev: 5.7 }, { h: '16', rev: 6.9 }, { h: '17', rev: 8.2 },
  { h: '18', rev: 9.4 }, { h: '19', rev: 9.1 }, { h: '20', rev: 8.6 },
  { h: '21', rev: 7.2 }, { h: '22', rev: 5.3 }, { h: '23', rev: 3.1 },
]

// Revenue split pie
const REVENUE_MIX = [
  { name: 'Charging Tariff', value: 75, color: '#059669' },
  { name: 'V2G Feed-in Credits', value: 15, color: '#8b5cf6' },
  { name: 'Amenity & Parking Fees', value: 10, color: '#3b82f6' },
]

export default function ManagerEcochargerROI() {
  const { user, managedStations } = useAuth()
  const { proposals } = MOCK_DB

  // ROI Calculator state
  const [chargerType, setChargerType] = useState<ChargerKey>('dc_60kw')
  const [sessionsPerDay, setSessionsPerDay] = useState(14)
  const [marginPerKwh, setMarginPerKwh] = useState(5.5)
  const [hasV2G, setHasV2G] = useState(true)
  const [applySubsidy, setApplySubsidy] = useState(true)
  const [openStation, setOpenStation] = useState<number | null>(null)
  const [activeScenario, setActiveScenario] = useState<'conservative' | 'base' | 'optimistic'>('base')

  const config = CHARGER_CONFIGS[chargerType]

  const roiCalc = useMemo(() => {
    const scenarioMultipliers = { conservative: 0.72, base: 1.0, optimistic: 1.35 }
    const m = scenarioMultipliers[activeScenario]
    const dailyKwh = sessionsPerDay * config.avgKwh * m
    const monthlyKwh = dailyKwh * 30
    let monthlyProfit = monthlyKwh * marginPerKwh
    if (hasV2G) monthlyProfit += sessionsPerDay * 30 * 8 * m
    const amenityBonus = sessionsPerDay * 30 * 15 * m
    const netMonthlyProfit = Math.round(monthlyProfit + amenityBonus)
    const annualProfit = netMonthlyProfit * 12

    // MP EV Policy 2026 State Capital Subsidy: 25% CapEx up to ₹1.5L for DC, ₹25K for AC
    const rawSubsidy = config.tag === 'Highway' || config.tag === 'Premium' 
      ? Math.min(150000, Math.round(config.capex * 0.25))
      : Math.min(25000, Math.round(config.capex * 0.20))
    const subsidyAmount = applySubsidy ? rawSubsidy : 0
    const netCapex = Math.max(10000, config.capex - subsidyAmount)

    const paybackMonths = Math.max(2, Math.round(netCapex / netMonthlyProfit))
    const roiPct = Math.round((annualProfit / netCapex) * 100)

    // 5-year projection
    const fiveYearData = Array.from({ length: 5 }, (_, i) => ({
      year: `Year ${i + 1}`,
      cumRevenue: Math.round(annualProfit * (i + 1) * 1.06 ** i / 100000) / 10,
      cumCost: i === 0 ? Math.round(netCapex / 100000) / 10 : 0,
      yearlyProfit: Math.round(annualProfit * 1.06 ** i / 100000) / 10,
    }))

    return { 
      monthlyKwh: Math.round(monthlyKwh), 
      netMonthlyProfit, 
      annualProfit, 
      paybackMonths, 
      roiPct, 
      fiveYearData,
      subsidyAmount,
      netCapex,
      grossCapex: config.capex
    }
  }, [chargerType, sessionsPerDay, marginPerKwh, hasV2G, applySubsidy, activeScenario, config])

  const totalMonthlyRevenue = STATION_LIVE.reduce((s, st) => s + st.revenue, 0)
  const totalSessions = STATION_LIVE.reduce((s, st) => s + st.sessions, 0)
  const avgUptime = (STATION_LIVE.reduce((s, st) => s + st.uptime, 0) / STATION_LIVE.length).toFixed(1)
  const onlineCount = STATION_LIVE.filter(s => s.status === 'online').length

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }
  const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 pb-16">

      {/* Page Header */}
      <motion.div variants={item} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1.5">
              <Building2 size={12} /> Station Manager Hub
            </span>
            <span className="text-xs text-slate-500 font-medium">Indore MPPKVVCL Smart Grid Network</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ecocharger Business & ROI Dashboard</h1>
          <p className="text-slate-500 text-sm mt-1">
            Live portfolio revenue, multi-scenario financial projections, and operational health for your {STATION_LIVE.length} charging hubs.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl font-bold">
          <RefreshCw size={13} className="animate-spin-slow" />
          Live · Updated just now
        </div>
      </motion.div>

      {/* Live Portfolio KPIs */}
      <motion.div variants={container} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Portfolio Revenue (Sep)',
            value: `₹${(totalMonthlyRevenue / 1000).toFixed(0)}K`,
            sub: '+12.4% vs Aug',
            icon: IndianRupee,
            color: 'text-emerald-700',
            bg: 'bg-emerald-50 border-emerald-200',
            trend: 'up',
          },
          {
            label: 'Total Sessions (Sep)',
            value: totalSessions.toLocaleString('en-IN'),
            sub: `${Math.round(totalSessions / 30)} sessions/day avg`,
            icon: BatteryCharging,
            color: 'text-blue-700',
            bg: 'bg-blue-50 border-blue-200',
            trend: 'up',
          },
          {
            label: 'Fleet Avg Uptime',
            value: `${avgUptime}%`,
            sub: `${onlineCount}/${STATION_LIVE.length} stations online`,
            icon: Activity,
            color: 'text-purple-700',
            bg: 'bg-purple-50 border-purple-200',
            trend: 'neutral',
          },
          {
            label: 'V2G Feed-in (Sep)',
            value: '₹41.2K',
            sub: '+8.6% MoM from grid dispatch',
            icon: Zap,
            color: 'text-amber-700',
            bg: 'bg-amber-50 border-amber-200',
            trend: 'up',
          },
        ].map(m => (
          <motion.div key={m.label} variants={item} className={`bg-white rounded-2xl p-5 border ${m.bg} shadow-sm`}>
            <div className="flex items-start justify-between mb-3">
              <div className={`p-2 rounded-xl border ${m.bg} ${m.color}`}><m.icon size={18} /></div>
              {m.trend === 'up' && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                  <ArrowUpRight size={10} /> UP
                </span>
              )}
            </div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{m.label}</div>
            <div className={`text-2xl font-black ${m.color} font-mono`}>{m.value}</div>
            <div className="text-[11px] text-slate-400 mt-1 font-medium">{m.sub}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Revenue Trend Chart + Pie Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div variants={item} className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Monthly Revenue Trend</h2>
              <p className="text-xs text-slate-500">Charging tariff + V2G feed-in credits across portfolio (₹L)</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={MONTHLY_TREND}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="v2gGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}L`} />
                <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,.1)' }} formatter={(v: any, n) => [`₹${v}L`, n]} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: '8px' }} />
                <Area type="monotone" dataKey="revenue" name="Charging Revenue" stroke="#059669" strokeWidth={2.5} fill="url(#revenueGrad)" />
                <Area type="monotone" dataKey="v2g" name="V2G Feed-in" stroke="#8b5cf6" strokeWidth={2} fill="url(#v2gGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <h2 className="font-bold text-slate-900 text-base mb-1">Revenue Mix Breakdown</h2>
          <p className="text-xs text-slate-500 mb-4">Share of income streams</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={REVENUE_MIX} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={68} paddingAngle={3} strokeWidth={0}>
                  {REVENUE_MIX.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem' }} formatter={(v: any) => [`${v}%`]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5">
            {REVENUE_MIX.map(r => (
              <div key={r.name} className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                  <span className="text-[11px] text-slate-600 font-medium">{r.name}</span>
                </div>
                <span className="text-xs font-bold text-slate-900">{r.value}%</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Hourly Revenue Heatmap Bar */}
      <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-bold text-slate-900 text-base">Hourly Revenue Pattern</h2>
            <p className="text-xs text-slate-500">Time-of-day charging demand intensity (relative utilization score)</p>
          </div>
          <div className="flex gap-1.5">
            {['Peak Hours', 'Off-Peak'].map((l, i) => (
              <span key={l} className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${i === 0 ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>{l}</span>
            ))}
          </div>
        </div>
        <div className="h-28">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={HOURLY_PATTERN} barCategoryGap="6%">
              <XAxis dataKey="h" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem' }} formatter={(v: any) => [`${v} (utilization)`, 'Score']} />
              <Bar dataKey="rev" radius={[3, 3, 0, 0]} name="Score">
                {HOURLY_PATTERN.map((e, i) => (
                  <Cell key={i} fill={e.rev >= 7 ? '#8b5cf6' : e.rev >= 4 ? '#059669' : '#94a3b8'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center gap-4 mt-2 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-purple-500 inline-block" /> Peak demand (18–21h)</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> Active (7–17h)</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-slate-300 inline-block" /> Low demand (0–6h)</span>
        </div>
      </motion.div>

      {/* Live Station Cards */}
      <motion.div variants={item}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-bold text-slate-900 text-base">Live Station Performance</h2>
            <p className="text-xs text-slate-500">Real-time revenue and health for each owned charging hub</p>
          </div>
        </div>
        <div className="space-y-3">
          {STATION_LIVE.map((station, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <button
                onClick={() => setOpenStation(openStation === idx ? null : idx)}
                className="w-full flex items-center gap-4 p-5 hover:bg-slate-50/60 transition-colors text-left"
              >
                {/* Status Dot */}
                <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${station.status === 'online' ? 'bg-emerald-500 shadow-[0_0_6px_2px_rgba(16,185,129,0.4)]' : 'bg-amber-500 shadow-[0_0_6px_2px_rgba(245,158,11,0.4)]'}`} />

                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm text-slate-900 truncate">{station.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{station.chargers} chargers · {station.sessions} sessions this month</div>
                </div>

                <div className="hidden sm:flex items-center gap-6 text-xs font-bold shrink-0">
                  <div className="text-center">
                    <div className="text-slate-400 text-[10px] uppercase font-semibold">Revenue</div>
                    <div className="text-emerald-700">₹{(station.revenue / 1000).toFixed(0)}K</div>
                  </div>
                  <div className="text-center">
                    <div className="text-slate-400 text-[10px] uppercase font-semibold">kWh Dispensed</div>
                    <div className="text-blue-700">{(station.kwh / 1000).toFixed(1)} MWh</div>
                  </div>
                  <div className="text-center">
                    <div className="text-slate-400 text-[10px] uppercase font-semibold">Uptime</div>
                    <div className={station.uptime >= 95 ? 'text-emerald-700' : 'text-amber-700'}>{station.uptime}%</div>
                  </div>
                </div>

                <span className={`ml-2 text-[10px] px-2 py-0.5 rounded-full font-bold border shrink-0 ${station.status === 'online' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                  {station.status === 'online' ? 'Online' : 'Maintenance'}
                </span>

                <div className="text-slate-400 shrink-0">
                  {openStation === idx ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </button>

              {openStation === idx && (
                <div className="px-5 pb-5 pt-1 border-t border-slate-100 bg-slate-50/40 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: 'Monthly Revenue', value: `₹${station.revenue.toLocaleString('en-IN')}`, color: 'text-emerald-700' },
                    { label: 'kWh Dispensed', value: `${station.kwh.toLocaleString('en-IN')} kWh`, color: 'text-blue-700' },
                    { label: 'Avg ₹/Session', value: `₹${Math.round(station.revenue / station.sessions)}`, color: 'text-purple-700' },
                    { label: 'Fleet Uptime', value: `${station.uptime}%`, color: station.uptime >= 95 ? 'text-emerald-700' : 'text-amber-700' },
                  ].map(m => (
                    <div key={m.label} className="bg-white rounded-xl p-3 border border-slate-200">
                      <div className="text-[10px] text-slate-500 font-semibold uppercase mb-1">{m.label}</div>
                      <div className={`text-sm font-black ${m.color}`}>{m.value}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </motion.div>

      {/* === INTERACTIVE ROI CALCULATOR === */}
      <motion.div variants={item} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Calculator Header */}
        <div className="bg-gradient-to-r from-purple-50 to-emerald-50 border-b border-slate-200 px-6 py-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center shadow-md shadow-purple-200">
            <Calculator size={18} className="text-white" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 text-base">Expansion ROI Calculator</h2>
            <p className="text-xs text-slate-500">Model financials for your next Indore charging site before committing CAPEX</p>
          </div>
          {/* Scenario Toggle */}
          <div className="ml-auto flex bg-white border border-slate-200 rounded-xl p-0.5 gap-0.5">
            {(['conservative', 'base', 'optimistic'] as const).map(s => (
              <button
                key={s}
                onClick={() => setActiveScenario(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${
                  activeScenario === s
                    ? s === 'conservative' ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : s === 'optimistic' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-purple-50 text-purple-700 border border-purple-200'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Controls Column */}
          <div className="space-y-5">
            {/* Charger Type Selector */}
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 block">1. Charger Type</label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.entries(CHARGER_CONFIGS) as [ChargerKey, typeof CHARGER_CONFIGS[ChargerKey]][]).map(([key, cfg]) => (
                  <button
                    key={key}
                    onClick={() => setChargerType(key)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      chargerType === key ? 'border-purple-300 bg-purple-50' : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <Plug size={12} style={{ color: cfg.color }} />
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full`} style={{ color: cfg.color, backgroundColor: cfg.color + '20' }}>{cfg.tag}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">{cfg.name}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">CAPEX: ₹{(cfg.capex / 100000).toFixed(1)}L</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 block">
                2. Sessions/Day: <span className="text-purple-700">{sessionsPerDay}</span>
              </label>
              <input type="range" min={2} max={config.maxSessions} value={sessionsPerDay}
                onChange={e => setSessionsPerDay(+e.target.value)}
                className="w-full accent-purple-600" />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>Low (2)</span><span>Max ({config.maxSessions})</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 block">
                3. Profit Margin/kWh: <span className="text-purple-700">₹{marginPerKwh}/kWh</span>
              </label>
              <input type="range" min={3} max={12} step={0.5} value={marginPerKwh}
                onChange={e => setMarginPerKwh(+e.target.value)}
                className="w-full accent-purple-600" />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>Competitive (₹3)</span><span>Premium (₹12)</span>
              </div>
            </div>

            {/* Toggle Features */}
            <div className="space-y-2">
              <div className="flex gap-2">
                {[
                  { label: 'BESS Battery Buffer (+10%)', val: hasV2G, set: setHasV2G },
                ].map(t => (
                  <button
                    key={t.label}
                    onClick={() => t.set(!t.val)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      t.val ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    <CheckCircle2 size={13} />
                    {t.label}
                  </button>
                ))}
              </div>

              {/* MP EV Policy 2026 State Capital Subsidy Toggle */}
              <button
                onClick={() => setApplySubsidy(!applySubsidy)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold border transition-all ${
                  applySubsidy 
                    ? 'bg-amber-50/80 text-amber-900 border-amber-300 shadow-sm' 
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles size={14} className={applySubsidy ? 'text-amber-600' : 'text-slate-400'} />
                  MP EV Policy 2026 Capital Subsidy (up to ₹1.5L)
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                  applySubsidy ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'
                }`}>
                  {applySubsidy ? `Active (-₹${(roiCalc.subsidyAmount / 1000).toFixed(0)}K)` : 'Disabled'}
                </span>
              </button>
            </div>
          </div>

          {/* Results Column */}
          <div className="space-y-4">
            {/* CapEx Breakdown Pill */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Gross CapEx</span>
                <span className="font-extrabold text-slate-700">₹{(roiCalc.grossCapex / 100000).toFixed(2)}L</span>
              </div>
              <div className="text-center">
                <span className="text-amber-600 text-[10px] uppercase font-bold block">MP Subsidy</span>
                <span className="font-extrabold text-amber-700">-₹{(roiCalc.subsidyAmount / 100000).toFixed(2)}L</span>
              </div>
              <div className="text-right">
                <span className="text-emerald-700 text-[10px] uppercase font-bold block">Net Effective CapEx</span>
                <span className="font-extrabold text-emerald-800 text-sm">₹{(roiCalc.netCapex / 100000).toFixed(2)}L</span>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Monthly Profit', value: `₹${(roiCalc.netMonthlyProfit / 1000).toFixed(1)}K`, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
                { label: 'Annual Profit', value: `₹${(roiCalc.annualProfit / 100000).toFixed(2)}L`, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
                { label: 'Payback Period', value: `${roiCalc.paybackMonths} mo.`, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
                { label: 'Annual ROI', value: `${roiCalc.roiPct}%`, color: roiCalc.roiPct >= 20 ? 'text-emerald-700' : 'text-amber-700', bg: roiCalc.roiPct >= 20 ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200' },
              ].map(k => (
                <div key={k.label} className={`bg-white rounded-xl p-3.5 border ${k.bg}`}>
                  <div className="text-[10px] text-slate-500 font-semibold uppercase">{k.label}</div>
                  <div className={`text-xl font-black ${k.color} mt-0.5`}>{k.value}</div>
                </div>
              ))}
            </div>

            {/* 5-Year Area Chart */}
            <div>
              <div className="text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">5-Year Revenue Projection (₹L)</div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={roiCalc.fiveYearData}>
                    <defs>
                      <linearGradient id="calcGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="year" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}L`} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem' }} formatter={(v: any) => [`₹${v}L`]} />
                    <Area type="monotone" dataKey="cumRevenue" name="Cumul. Revenue" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#calcGrad)" />
                    <Area type="monotone" dataKey="yearlyProfit" name="Yearly Profit" stroke="#059669" strokeWidth={2} fill="none" strokeDasharray="4 3" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Payback Progress Bar */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1.5">
                <span>CAPEX Recovery Progress</span>
                <span className="text-purple-700">{roiCalc.paybackMonths} months to break-even</span>
              </div>
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-emerald-500 rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(100, Math.round((12 / roiCalc.paybackMonths) * 100))}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 mt-1">{Math.round((12 / roiCalc.paybackMonths) * 100)}% recovered after first year</div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick Health Summary Cards */}
      <motion.div variants={container} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            icon: ShieldCheck,
            title: 'CEIG Compliance',
            status: 'All Clear',
            detail: '5/5 stations certified · Annual audit: Jan 2027',
            color: 'bg-emerald-50 border-emerald-200 text-emerald-700',
          },
          {
            icon: Calendar,
            title: 'Next Preventive Maintenance',
            status: 'Oct 8, 2026',
            detail: 'C21 Mall Parking → Connector replacement scheduled',
            color: 'bg-amber-50 border-amber-200 text-amber-700',
          },
          {
            icon: Sparkles,
            title: 'AI Recommendations',
            status: '2 Opportunities',
            detail: 'Super Corridor: Add 1 DC port · Palasia: TOU tariff reshaping',
            color: 'bg-purple-50 border-purple-200 text-purple-700',
          },
        ].map(c => (
          <motion.div key={c.title} variants={item} className={`bg-white rounded-2xl p-5 border shadow-sm`}>
            <div className={`inline-flex p-2 rounded-xl border mb-3 ${c.color}`}>
              <c.icon size={17} />
            </div>
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">{c.title}</div>
            <div className={`text-base font-black ${c.color.split(' ').find(s => s.startsWith('text'))}`}>{c.status}</div>
            <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{c.detail}</div>
          </motion.div>
        ))}
      </motion.div>

    </motion.div>
  )
}
