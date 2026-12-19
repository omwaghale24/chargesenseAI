import { useState } from 'react'
import { motion } from 'framer-motion'
import { MOCK_DB } from '../data/mock-db'
import { formatInr } from '../lib/utils'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, AreaChart, Area } from 'recharts'
import { IndianRupee, TrendingUp, Clock, BatteryCharging, Building2, Sparkles, CheckCircle2, ChevronRight, Zap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function ROIBenchmark() {
  const { proposals, stations, pincodes } = MOCK_DB
  const { user, role } = useAuth()
  const managedStations = role === 'station_manager'
    ? stations.filter(s => user?.managedStationIds?.includes(s.id))
    : stations
  const isManager = role === 'station_manager'

  const targetStations = isManager
    ? managedStations
    : stations

  const targetProposals = isManager
    ? proposals.filter(p => managedStations.some(s => s.pincodeId === p.pincodeId))
    : proposals

  const activeProposals = targetProposals.length > 0 ? targetProposals : proposals

  const [selectedStationId, setSelectedStationId] = useState<string>(targetStations[0]?.id || stations[0].id)
  const currentStation = targetStations.find(s => s.id === selectedStationId) || targetStations[0] || stations[0]
  const currentStationPincode = pincodes.find(p => p.id === currentStation.pincodeId) || pincodes[0]

  // Compute unique station-level financial metrics
  const stationPortCount = currentStation.portCount || 4
  const stationCapex = stationPortCount * 450000 + 350000 // 4.5L per DC gun + grid transformer hookup
  const stationDailyKwh = currentStation.dailyEnergyKwh || Math.round(stationPortCount * 140 * currentStation.dailyUtilization)
  const stationMonthlyKwh = stationDailyKwh * 30
  const stationTariffPerKwh = 16.5 // ₹/kWh charged to EV drivers
  const stationPowerCostPerKwh = 7.2 // ₹/kWh Discom TOD average wholesale
  const stationMonthlyGrossRev = Math.round(stationMonthlyKwh * stationTariffPerKwh)
  const stationMonthlyPowerCost = Math.round(stationMonthlyKwh * stationPowerCostPerKwh)
  const stationMonthlyOpex = stationMonthlyPowerCost + 28000 // Power + lease + Cloud AMC
  const stationMonthlyV2G = Math.round(stationPortCount * 18500)
  const stationNetMonthlyProfit = (stationMonthlyGrossRev + stationMonthlyV2G) - stationMonthlyOpex
  const stationPaybackMonths = Math.max(8, Math.round(stationCapex / Math.max(10000, stationNetMonthlyProfit)))
  const station5YrProfit = Math.max(0, (stationNetMonthlyProfit * 60) - stationCapex)
  const stationIRR = Math.min(48, Math.max(14, Math.round((stationNetMonthlyProfit * 12 / stationCapex) * 100)))

  // Station 5-Year Cumulative Projection
  const stationProjection = Array.from({ length: 11 }, (_, idx) => {
    const month = idx * 6
    const cumRev = Math.round(((stationMonthlyGrossRev + stationMonthlyV2G) * month) / 100000) / 10
    const cumCost = Math.round((stationCapex + (stationMonthlyOpex * month)) / 100000) / 10
    const netProfit = Math.round((cumRev - cumCost) * 10) / 10
    return {
      month: `M${month}`,
      monthNum: month,
      revenue: cumRev,
      cost: cumCost,
      netProfit: netProfit
    }
  })

  const avgPayback = Math.round(activeProposals.reduce((s, p) => s + p.paybackMonths, 0) / activeProposals.length)
  const totalRevYr1 = activeProposals.reduce((s, p) => s + p.estimatedRevenueInrPerMonth * 12, 0)
  const totalV2G = activeProposals.reduce((s, p) => s + p.annualV2gRevenueInr, 0)
  const totalProfit5Yr = activeProposals.reduce((s, p) => s + p.fiveYearProfitInr, 0)

  // 5-year cumulative projection across portfolio
  const projectionData = Array.from({ length: 60 }, (_, month) => {
    let cumRevenue = 0
    let cumCost = 0
    activeProposals.forEach(p => {
      cumRevenue += p.estimatedRevenueInrPerMonth + (p.annualV2gRevenueInr / 12)
      cumCost += month === 0 ? (p.fiveYearProfitInr / 60 + p.estimatedRevenueInrPerMonth) * 0.3 : 0
    })
    return {
      month: month + 1,
      revenue: Math.round(cumRevenue * (month + 1) / 10000000 * 100) / 100,
      cost: Math.round((totalRevYr1 * 1.2 / 12 * Math.min(month + 1, avgPayback)) / 10000000 * 100) / 100,
    }
  }).filter((_, i) => i % 6 === 0 || i === 59)

  // Per-proposal ROI bar chart
  const proposalROI = activeProposals.slice(0, 10).map(p => ({
    name: p.pincode.area.substring(0, 12),
    payback: Math.round(p.paybackMonths),
    monthlyRev: Math.round(p.estimatedRevenueInrPerMonth / 1000),
    v2g: Math.round(p.annualV2gRevenueInr / 12000),
  }))

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <motion.div variants={item}>
          <div className="flex items-center gap-2 mb-2">
            {isManager ? (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-bold flex items-center gap-1">
                <Building2 size={13} /> Scoped strictly to your {managedStations.length} owned charging stations
              </span>
            ) : (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                MPPKVVCL Infrastructure Economics & ROI
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">
            {isManager ? 'Owned Station ROI & V2G Revenue Benchmarking' : 'ROI & V2G Revenue Benchmarking'}
          </h1>
          <p className="text-slate-600 text-sm mt-1 max-w-2xl">
            Audit Capex, Opex, payback periods, and V2G arbitrage profits on a station-by-station basis or network aggregate.
          </p>
        </motion.div>
      </div>

      {/* Station Picker Section */}
      <motion.div variants={item} className="p-6 rounded-3xl bg-slate-50 border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-600 text-white rounded-2xl shadow-sm">
              <IndianRupee size={22} />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Station ROI Audit Target</span>
              <h3 className="font-extrabold text-slate-900 text-lg">{currentStation.name}</h3>
              <p className="text-xs text-slate-500">{currentStation.operator} • {currentStationPincode.area} • {currentStation.portCount} Fast Charging Guns</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Audit Station:</label>
            <select
              value={selectedStationId}
              onChange={(e) => setSelectedStationId(e.target.value)}
              className="px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500 shadow-sm max-w-xs truncate"
            >
              {targetStations.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.operator})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Station Unique Financial Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Station CapEx</span>
            <div className="text-xl font-extrabold text-slate-900 font-space mt-1">{formatInr(stationCapex)}</div>
            <span className="text-[10px] text-slate-500">{stationPortCount} Guns + 11kV Substation Hookup</span>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Monthly Net Profit</span>
            <div className="text-xl font-extrabold text-emerald-700 font-space mt-1">{formatInr(stationNetMonthlyProfit)}/mo</div>
            <span className="text-[10px] text-emerald-600 font-medium">Includes V2G Arbitrage</span>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Payback Horizon</span>
            <div className="text-xl font-extrabold text-blue-700 font-space mt-1">{stationPaybackMonths} Months</div>
            <span className="text-[10px] text-blue-600 font-medium">Target Breakeven</span>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Projected 5-Yr Net</span>
            <div className="text-xl font-extrabold text-purple-700 font-space mt-1">{formatInr(station5YrProfit)}</div>
            <span className="text-[10px] text-purple-600 font-medium">{stationIRR}% Project IRR</span>
          </div>
        </div>

        {/* Station-specific breakeven graph */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-slate-800">Station Breakeven & Cumulative Profit Trajectory ({currentStation.name})</span>
            <span className="text-slate-500 text-[11px]">Values in Lakh INR (₹L)</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stationProjection}>
                <defs>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}L`} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem', fontSize: '11px' }} formatter={(v: number) => `₹${v} Lakh`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="revenue" stroke="#059669" strokeWidth={2} fill="url(#profitGrad)" name="Cumulative Revenue" />
                <Line type="monotone" dataKey="cost" stroke="#ef4444" strokeWidth={2} name="Total CapEx + OpEx" strokeDasharray="4 4" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </motion.div>

      {/* Aggregate Overview Metrics */}
      <motion.div variants={container} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Avg Network Payback', value: `${avgPayback} months`, icon: Clock, color: 'text-emerald-700', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
          { label: 'Network Revenue Year 1', value: formatInr(totalRevYr1), icon: IndianRupee, color: 'text-blue-700', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
          { label: 'Network V2G Revenue', value: formatInr(totalV2G), icon: BatteryCharging, color: 'text-purple-700', bg: 'bg-purple-50 text-purple-700 border-purple-200' },
          { label: '5-Year Portfolio Net', value: formatInr(totalProfit5Yr), icon: TrendingUp, color: 'text-teal-700', bg: 'bg-teal-50 text-teal-700 border-teal-200' },
        ].map(m => (
          <motion.div key={m.label} variants={item} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className={`p-2.5 rounded-xl border ${m.bg}`}><m.icon size={20} /></div>
              <div className="text-xs text-slate-500 font-bold">{m.label}</div>
            </div>
            <div className={`text-2xl font-extrabold ${m.color} font-space`}>{m.value}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Cumulative Portfolio Chart */}
      <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-white border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-900 text-base mb-1">
          {isManager ? 'Cumulative Portfolio Revenue Projection (5 Years)' : 'Cumulative Revenue Projection (5 Years)'}
        </h2>
        <p className="text-xs text-slate-500 mb-6">Breakeven point at ~{avgPayback} months. Revenue includes charging tariff + V2G feed-in credits.</p>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={projectionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} label={{ value: 'Month', position: 'insideBottom', offset: -5, fill: '#64748b', fontSize: 11 }} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₹${v} Cr`} />
              <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem', fontSize: '11px' }} formatter={(v: number) => `₹${v.toFixed(2)} Cr`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="revenue" stroke="#059669" strokeWidth={2.5} name="Cumulative Revenue" dot={false} />
              <Line type="monotone" dataKey="cost" stroke="#ef4444" strokeWidth={2} name="CapEx Recovery Target" strokeDasharray="5 5" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Per-Proposal ROI bar chart */}
      <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-white border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-900 text-base mb-1">
          {isManager ? 'Per-Station Financial Performance' : 'Top 10 Proposals — Monthly Revenue vs V2G (₹k)'}
        </h2>
        <p className="text-xs text-slate-500 mb-6">Regular EV charging revenue vs V2G ancillary grid services compensation</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={proposalROI}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}k`} />
              <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem', fontSize: '11px' }} formatter={(v: number) => `₹${v}k/mo`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="monthlyRev" fill="#059669" name="EV Charging Revenue" radius={[4, 4, 0, 0]} />
              <Bar dataKey="v2g" fill="#7c3aed" name="V2G Grid Services" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </motion.div>
  )
}
