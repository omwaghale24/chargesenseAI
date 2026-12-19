import { useState } from 'react'
import { motion } from 'framer-motion'
import { MOCK_DB } from '../data/mock-db'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area } from 'recharts'
import { Battery, TrendingDown, DollarSign, AlertTriangle } from 'lucide-react'

function simulateDegradation(annualV2gCycles: number, years: number) {
  const data = []
  let soh = 100 // State of Health
  let cumGrossRev = 0, cumNetRev = 0, cumDegCost = 0
  const cycleDepthFactor = 0.0004 // SOH loss per V2G cycle (Schenk et al. 2023)
  const batteryCapKwh = 60
  const replacementCostPerKwh = 120 // USD/kWh proxy for India
  const v2gRevenuePerCycle = 45 // INR per cycle

  for (let y = 0; y <= years; y++) {
    const cyclesThisYear = y === 0 ? 0 : annualV2gCycles
    const sohLoss = cyclesThisYear * cycleDepthFactor * (1 + y * 0.05) // accelerating degradation
    soh = Math.max(soh - sohLoss, 60)
    const grossRev = cyclesThisYear * v2gRevenuePerCycle
    const degradationCost = sohLoss / 100 * batteryCapKwh * replacementCostPerKwh * 83 // USD to INR
    cumGrossRev += grossRev
    cumDegCost += degradationCost
    cumNetRev = cumGrossRev - cumDegCost
    data.push({
      year: `Year ${y}`,
      soh: +soh.toFixed(1),
      grossRevenue: Math.round(cumGrossRev / 100000),
      netRevenue: Math.round(cumNetRev / 100000),
      degradationCost: Math.round(cumDegCost / 100000),
    })
  }
  return data
}

export default function V2GDegradation() {
  const [cyclesPerYear, setCyclesPerYear] = useState(365)
  const data = simulateDegradation(cyclesPerYear, 10)

  const finalSoh = data[data.length - 1].soh
  const finalNet = data[data.length - 1].netRevenue
  const finalGross = data[data.length - 1].grossRevenue
  const finalDeg = data[data.length - 1].degradationCost
  const breakEvenYear = data.findIndex(d => d.netRevenue < 0 && d.year !== 'Year 0')

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }
  const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
      <motion.div variants={item}>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            Bidirectional Grid Support
          </span>
          <span className="text-xs text-slate-500 font-medium">Schenk Semi-Empirical Battery Wear Model</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">V2G Fleet Simulation & Battery Degradation</h1>
        <p className="text-slate-600 mt-1 text-sm">Longitudinal cycle wear economics modeling gross V2G arbitrage vs replacement capital expenditure for commercial fleets.</p>
      </motion.div>

      <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <p className="text-xs text-slate-600 font-mono mb-4 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
          Economic Net Balance: Net_V2G_Revenue = Gross_Discharge_Arbitrage − (SOH_Loss × Battery_Capacity × Cell_Replacement_Cost)
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Annual V2G Cycles:</label>
          <input type="range" min={100} max={730} step={10} value={cyclesPerYear} onChange={e => setCyclesPerYear(+e.target.value)} className="w-52 accent-emerald-600" />
          <span className="text-sm text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
            {cyclesPerYear} cycles/yr ({(cyclesPerYear / 365).toFixed(1)}/day)
          </span>
        </div>
      </motion.div>

      <motion.div variants={container} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Battery SOH @ 10yr', value: `${finalSoh}%`, icon: Battery, color: finalSoh > 75 ? 'text-emerald-700' : 'text-rose-700', bg: finalSoh > 75 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200' },
          { label: 'Gross V2G Revenue', value: `₹${finalGross} L`, icon: DollarSign, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
          { label: 'Degradation CapEx Cost', value: `₹${finalDeg} L`, icon: TrendingDown, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
          { label: 'Net 10-Yr Surplus', value: `₹${finalNet} L`, icon: AlertTriangle, color: finalNet > 0 ? 'text-emerald-700' : 'text-rose-700', bg: finalNet > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200' },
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Battery State of Health Trajectory</h2>
              <p className="text-xs text-slate-500">Predicted capacity retention over a 10-year service lifetime</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="sohGradLight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="year" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} domain={[60, 100]} tickFormatter={v => `${v}%`} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Area type="monotone" dataKey="soh" name="SOH Retention %" stroke="#059669" strokeWidth={2.5} fill="url(#sohGradLight)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Cumulative Gross vs Net Arbitrage</h2>
              <p className="text-xs text-slate-500">Gross peak discharge income adjusted for cell replacement costs</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="year" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}L`} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: '8px' }} />
                <Line type="monotone" dataKey="grossRevenue" name="Gross Revenue (₹L)" stroke="#2563eb" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="netRevenue" name="Net Revenue (₹L)" stroke="#059669" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="degradationCost" name="Degradation Cost (₹L)" stroke="#dc2626" strokeWidth={2} dot={false} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
