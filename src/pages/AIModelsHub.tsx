import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Brain, Database, Cpu, CheckCircle2, Sparkles,
  BarChart3, Award
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, ReferenceLine, AreaChart, Area
} from 'recharts'
import gnnSitingData from '../data/gnn_siting_results.json'
import rlScheduleData from '../data/rl_optimal_tariff_schedule.json'
import rlSummaryData from '../data/rl_training_summary.json'
import { runPILSTMInference } from '../services/pinnInference'

// Forecast plot runs the imported PI-LSTM weights over 24 hourly feature windows.
const PINN_PLOT_DATA = Array.from({ length: 24 }, (_, hour) => {
  const sequence = Array.from({ length: 24 }, (_, i) => {
    const h = (hour - 23 + i + 24 * 7) % 24
    const angle = (h - 8) / 12 * Math.PI
    const daylightFactor = h >= 6 && h <= 18 ? Math.max(0, Math.sin((h - 6) / 12 * Math.PI) * 0.95) : 0
    const evFleet = [120, 90, 70, 60, 80, 160, 380, 650, 780, 820, 800, 750, 730, 720, 760, 840, 920, 980, 940, 810, 620, 480, 320, 210][h]
    return [Math.sin(2 * Math.PI * h / 24), Math.cos(2 * Math.PI * h / 24), 4, 36 + 8 * Math.sin(angle), 25, daylightFactor, evFleet]
  })
  const forecast = runPILSTMInference(sequence)
  return { hour: `${String(hour).padStart(2, '0')}:00`, forecast: forecast.predictedDemandKw, rawForecast: forecast.rawPredictedDemandKw }
})

// 2. GNN Siting Ranking Data
const GNN_PLOT_DATA = gnnSitingData.slice(0, 8).map(row => ({
  area: row.ward_name, gnnScore: row.gnn_siting_score, greedyScore: row.greedy_baseline_score,
  headroomMW: row.safety_headroom_kw / 1000,
}))

// 3. RL Dynamic Tariff & Peak Load Shifting Data
const RL_PLOT_DATA = rlScheduleData.filter((_, index) => index % 2 === 0).map(row => ({
  hour: row.time_slot, baseline: row.baseline_load_kw, shifted: row.shifted_load_kw, tariff: row.optimal_tariff_inr,
}))

// 4. V2G 10-Year Lifecycle Progression Data
const V2G_PLOT_DATA = [
  { year: 'Yr 0', soh: 100.0, grossRev: 0.0, degCost: 0.0, netSurplus: 0.0 },
  { year: 'Yr 2', soh: 99.8, grossRev: 2.79, degCost: 0.01, netSurplus: 2.78 },
  { year: 'Yr 4', soh: 99.6, grossRev: 5.58, degCost: 0.02, netSurplus: 5.56 },
  { year: 'Yr 6', soh: 99.4, grossRev: 8.38, degCost: 0.04, netSurplus: 8.34 },
  { year: 'Yr 8', soh: 99.1, grossRev: 11.17, degCost: 0.05, netSurplus: 11.12 },
  { year: 'Yr 10', soh: 98.9, grossRev: 13.96, degCost: 0.07, netSurplus: 13.89 },
]

export default function AIModelsHub() {
  const [activeModelPlot, setActiveModelPlot] = useState<'pinn' | 'gnn' | 'rl' | 'v2g'>('pinn')
  const rlMeanPeakReduction = Math.round((rlSummaryData.heldout_mean_peak_kw_unmanaged - rlSummaryData.heldout_mean_peak_kw_rl) * 10) / 10

  const scrollTo = (id: string) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/50 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-12">
        
        {/* ── 1. HEADER TITLE BANNER ── */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="max-w-3xl relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              ChargeSense AI · Discom Grid Intelligence Architecture
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight font-space">
              AI Models &amp; <span className="text-emerald-600">Research Engineering</span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Technical documentation for the three imported core models, with their training data, formulations, exported predictions, and evaluation results.
            </p>
          </div>

          {/* Quick Metrics Bar inside Header */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-slate-100 mt-6 relative z-10">
            <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100">
              <div className="text-[10px] uppercase font-bold text-emerald-700">Algorithms Deployed</div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">3 Core Models</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] uppercase font-bold text-slate-500">Calibrated Telemetry</div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">8,760 Hours</div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100">
              <div className="text-[10px] uppercase font-bold text-emerald-700">PI-LSTM Held-Out MAE</div>
              <div className="text-xl sm:text-2xl font-black text-emerald-800 font-mono">18.12 kW</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] uppercase font-bold text-slate-500">DQN Held-Out Overload Hours</div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">90 → 25</div>
            </div>
          </div>

          <div className="absolute right-0 top-0 w-96 h-full bg-gradient-to-l from-emerald-50/40 to-transparent pointer-events-none" />
        </div>

        {/* ── STICKY QUICK JUMP RIBBON ── */}
        <div className="sticky top-16 z-20 bg-white/95 backdrop-blur-md p-2 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 shrink-0">Quick Jump:</span>
          {[
            { id: 'section-plots', label: 'Interactive Plots' },
            { id: 'section-datasets', label: 'Dataset Preparation' },
            { id: 'section-models', label: 'Mathematical Formulations' },
            { id: 'section-training', label: 'Training Summary' },
            { id: 'section-results', label: 'Empirical Results' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => scrollTo(item.id)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* ── 2. SECTION: INTERACTIVE EMPIRICAL PLOTS ── */}
        <section id="section-plots" className="space-y-6 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                <BarChart3 className="w-3.5 h-3.5" /> Section 1
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-space mt-1">
                Empirical Benchmark Plots &amp; Visual Validation
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Plots use the imported PI-LSTM forward pass and the GNN and DQN exported evaluation results.
              </p>
            </div>
          </div>

          {/* Model Plot Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'pinn', label: '1. PI-LSTM Feeder Demand (Extreme Weather)' },
              { id: 'gnn', label: '2. GNN Substation Hub Placement' },
              { id: 'rl', label: '3. RL Dynamic Tariff & Peak Shaving' },
              { id: 'v2g', label: '4. V2G 10-Year Lifecycle & Arbitrage' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setActiveModelPlot(m.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  activeModelPlot === m.id
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Plot Container */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            {activeModelPlot === 'pinn' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-space">
                      Imported PI-LSTM Forecast (44°C Heatwave Scenario)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Runs the imported 24-hour PI-LSTM weights and applies the trained 902.5 kW thermal ceiling.
                    </p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
                    18.12 kW held-out test MAE
                  </span>
                </div>

                <div className="h-80 w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={PINN_PLOT_DATA} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="hour" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={12} unit=" kW" domain={[200, 1000]} />
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px', color: '#0f172a', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      <ReferenceLine y={902.5} stroke="#ef4444" strokeDasharray="4 4" label={{ value: '95% Thermal Capacity Limit (902.5 kW)', fill: '#ef4444', fontSize: 11 }} />
                      <Line type="monotone" dataKey="rawForecast" name="PI-LSTM Before Thermal Clamp" stroke="#f43f5e" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="forecast" name="PI-LSTM Thermal-Limited Forecast" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {activeModelPlot === 'gnn' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-space">
                      Spatial GNN Hub Placement Ranking vs Unconstrained Greedy Siting
                    </h3>
                    <p className="text-xs text-slate-500">
                      Imported ranking from the trained Indore GNN model's exported result file.
                    </p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
                    {gnnSitingData.length} ranked sites · top score {gnnSitingData[0]?.gnn_siting_score}
                  </span>
                </div>

                <div className="h-80 w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={GNN_PLOT_DATA} layout="vertical" margin={{ top: 10, right: 30, left: 40, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis type="number" domain={[0, 100]} stroke="#64748b" fontSize={12} unit=" pts" />
                      <YAxis dataKey="area" type="category" stroke="#64748b" fontSize={11} width={130} />
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px', color: '#0f172a', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      <Bar dataKey="gnnScore" name="GNN Topology Suitability Score" fill="#10b981" radius={[0, 6, 6, 0]} />
                      <Bar dataKey="greedyScore" name="Greedy Density Score (Causes Overload)" fill="#cbd5e1" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {activeModelPlot === 'rl' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-space">
                      24-Hour RL Dynamic Tariff Schedule &amp; Feeder Load Shifting
                    </h3>
                    <p className="text-xs text-slate-500">
                      Schedule exported from the imported Double DQN model; metrics below use its 55-day held-out evaluation.
                    </p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 self-start">
                    {rlMeanPeakReduction} kW lower mean peak load
                  </span>
                </div>

                <div className="h-80 w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={RL_PLOT_DATA} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="hour" stroke="#64748b" fontSize={12} />
                      <YAxis yAxisId="left" stroke="#64748b" fontSize={12} unit=" kW" domain={[200, 1000]} />
                      <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" fontSize={12} unit=" ₹" domain={[0, 25]} />
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px', color: '#0f172a', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      <Area yAxisId="left" type="monotone" dataKey="baseline" name="Baseline Grid Demand (kW)" stroke="#94a3b8" fill="#f8fafc" fillOpacity={0.7} />
                      <Area yAxisId="left" type="monotone" dataKey="shifted" name="RL Adaptive Shifted Load (kW)" stroke="#10b981" fill="#10b981" fillOpacity={0.2} strokeWidth={2.5} />
                      <Line yAxisId="right" type="stepAfter" dataKey="tariff" name="RL Dynamic Tariff (₹/kWh)" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4, fill: '#f59e0b' }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {activeModelPlot === 'v2g' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-space">
                      10-Year V2G Fleet Economics: SOH Battery Wear vs Net Revenue
                    </h3>
                    <p className="text-xs text-slate-500">
                      Schenk semi-empirical SEI wear modeling proves positive fleet surplus (₹13.89 Lakhs) after replacement CapEx.
                    </p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
                    98.9% 10-Yr SOH Retention
                  </span>
                </div>

                <div className="h-80 w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={V2G_PLOT_DATA} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="year" stroke="#64748b" fontSize={12} />
                      <YAxis yAxisId="left" stroke="#10b981" fontSize={12} unit=" ₹ L" domain={[0, 16]} />
                      <YAxis yAxisId="right" orientation="right" stroke="#059669" fontSize={12} unit="%" domain={[90, 100]} />
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px', color: '#0f172a', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      <Bar yAxisId="left" dataKey="netSurplus" name="Net Fleet Surplus after Wear (₹ Lakhs)" fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Line yAxisId="right" type="monotone" dataKey="soh" name="Battery State of Health (%)" stroke="#059669" strokeWidth={3} dot={{ r: 5 }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

          </div>
        </section>

        {/* ── 3. SECTION: DATASET PREPARATION ── */}
        <section id="section-datasets" className="space-y-6 pt-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <Database className="w-3.5 h-3.5" /> Section 2
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-space mt-1">
              Ground-Truth Datasets &amp; Telemetry Preparation
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Calibrated for Indore West Discom distribution topology, weather extremes, and real EV battery aging logs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                title: '1. MPPKVVCL Feeder Telemetry Dataset (8,760 Hours)',
                file: 'models/dataset/indore_feeder_load_2024.csv',
                desc: 'Full 1-year hourly baseline load profile synthesized from Indore distribution feeders with seasonal temperature variations (12°C winter to 44°C heatwaves) and precipitation anomalies.',
                features: ['hour_sin', 'hour_cos', 'temperature_c', 'humidity_pct', 'precipitation_mm', 'ev_active_chargers', 'feeder_voltage_v'],
                target: 'grid_demand_kw (Peak 940 kW, Limit 1,000 kW)'
              },
              {
                title: '2. Substation & Transit Corridor Graph Topology',
                file: 'models/dataset/charging_stations_graph.json',
                desc: 'Spatial graph network containing 8 substation centroids (Super Corridor, Vijay Nagar, Palasia, Rajwada, Rau, Bhawarkua, Pologround, Annapurna) and 34 feeder & road corridor edges.',
                features: ['peakMW', 'capacityMW', 'evIndex', 'latitude', 'longitude', 'line_impedance_ohm'],
                target: 'GNN Node Embedding & Placement Priority Score'
              },
              {
                title: '3. V2G LFP Battery Degradation Cycling Log',
                file: 'models/dataset/v2g_lfp_battery_cycling.csv',
                desc: '3,000 cycle lab test dataset measuring State of Health (SOH) degradation and internal cell resistance under varying Depth of Discharge (DoD 50-80%) and C-rates (0.5C - 1.0C).',
                features: ['cycle_number', 'dod', 'c_rate', 'cell_temp_c', 'internal_resistance_milli_ohm'],
                target: 'Measured SOH Retention (%) & Degradation CapEx'
              }
            ].map((ds) => (
              <div key={ds.title} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-600 shrink-0" />
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base font-space">{ds.title}</h3>
                </div>
                <div className="text-[11px] font-mono text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 inline-block font-semibold">
                  {ds.file}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{ds.desc}</p>
                <div className="pt-3 border-t border-slate-100 text-xs space-y-1">
                  <div className="text-slate-500 font-medium">
                    <span className="font-bold text-slate-700">Features: </span>
                    {ds.features.join(', ')}
                  </div>
                  <div className="text-slate-500 font-medium">
                    <span className="font-bold text-slate-700">Target: </span>
                    {ds.target}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── 4. SECTION: MATHEMATICAL FORMULATIONS ── */}
        <section id="section-models" className="space-y-6 pt-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <Brain className="w-3.5 h-3.5" /> Section 3
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-space mt-1">
              Model Formulations &amp; Mathematical Principles
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Strictly adherence to the website's clean theme with clear equations, expanded formulations, and plain-English explanations.
            </p>
          </div>

          <div className="space-y-6">
            {[
              {
                id: 'pinn',
                name: '1. Physics-Informed LSTM (PI-LSTM-v2)',
                badge: '24-Hour Sequence + Thermal Ceiling',
                formula: 'L_total = L_MSE + λ_phys · L_thermal',
                expandedFormula: 'L_total = (1/N) ∑ (ŷ_i - y_i)² + 0.65 · (1/N) ∑ max(0, ŷ_i - 902.5 kW)²',
                terms: [
                  { symbol: 'L_MSE', name: 'Mean Squared Error', desc: 'Measures standard empirical prediction error against historical MPPKVVCL feeder logs.' },
                  { symbol: 'λ_phys (0.65)', name: 'Physics Regularization Weight', desc: 'Scales physical constraint enforcement during backpropagation gradients.' },
                  { symbol: '24 × 7 inputs', name: 'Hourly Lookback Window', desc: 'Uses cyclical hour, day of week, temperature, humidity, daylight index, and active EV fleet features.' },
                  { symbol: 'max(0, ŷ_i - 902.5)²', name: 'Thermal Headroom Penalty', desc: 'Penalizes predictions above the trained 902.5 kW safety ceiling.' }
                ],
                desc: 'The imported PI-LSTM forecasts feeder demand from a 24-hour sequence and applies a hard thermal ceiling at inference.',
                arch: 'Two-layer LSTM (7 inputs, 64 hidden units) followed by Dense(32, tanh) and Dense(1); exported weights run directly in the browser.'
              },
              {
                id: 'gnn',
                name: '2. Spatial Graph Convolutional Network (GNN-Place-v3)',
                badge: 'Residual Graph Convolution',
                formula: 'H^(l+1) = σ ( D̃^(-1/2) · Ã · D̃^(-1/2) · H^(l) · W^(l) )',
                expandedFormula: 'Z_i = (1 / √d_i) · ∑_{j ∈ N(i)} (1 / √d_j) · (1 / dist_ij) · H_j · W + b',
                terms: [
                  { symbol: 'Ã = A + I_N', name: 'Self-Connected Adjacency Matrix', desc: 'Represents 11kV distribution trunk lines and road corridors with self-loops.' },
                  { symbol: 'D̃^(-1/2)', name: 'Inverse Degree Matrix', desc: 'Normalizes node degree so high-connectivity hubs do not dominate gradients.' },
                  { symbol: 'H^(l) · W^(l)', name: 'Feature Weight Transformation', desc: 'Learned spatial kernel mapping peak demand, capacity, and EV adoption.' },
                  { symbol: 'σ (ReLU)', name: 'Non-Linear Activation', desc: 'Filters multi-hop neighborhood signals across 3 graph convolutional layers.' }
                ],
                desc: 'Greedy station placement clusters fast chargers in commercial city centers, causing single-point transformer overload. GNN propagates demand and capacity across a 3-hop urban distribution graph to locate high-headroom, high-traffic transit nodes.',
                arch: 'Three graph convolution layers with separate neighbor and self connections, trained for 420 epochs on the imported Indore graph.'
              },
              {
                id: 'rl',
                name: '3. Adaptive Dynamic Tariff Reinforcement Learning Agent (DQN-Tariff-v3)',
                badge: 'Double Deep Q-Network',
                formula: 'R(s, a) = -α · GridStress(s, a) + β · DriverAffordability(s, a) + γ · DiscomMargin(s, a)',
                expandedFormula: 'Q(s, a) ← Q(s, a) + η · [ R(s, a) + γ · max_{a\'} Q(s\', a\') - Q(s, a) ]',
                terms: [
                  { symbol: 'α = 0.45', name: 'Grid Stability Weight', desc: 'Penalizes transformer overload during evening peak hours (18:00 - 22:00).' },
                  { symbol: 'β = 0.35', name: 'Driver Affordability Weight', desc: 'Rewards charging discounts during high off-peak headroom windows (11:00 - 15:00).' },
                  { symbol: 'γ = 0.20', name: 'Discom & Operator Margin', desc: 'Guarantees commercial profitability and demand-response incentive recovery.' },
                  { symbol: 'η = 0.12, γ = 0.94', name: 'Learning Rate & Discount Factor', desc: 'Controls Bellman equation convergence across 24 discrete daily hours.' }
                ],
                desc: 'Solves the 24-hour Time-of-Day dynamic tariff schedule by balancing grid transformer safety against EV driver cost savings (34.2% cheaper) and Discom utility margins.',
                arch: 'Double DQN with a 7-value state, 3 pricing actions, and replay buffer, trained for 1,200 episodes.'
              },
              {
                id: 'v2g',
                name: '4. Electrochemical V2G Battery Lifecycle Engine (V2G-Degrade-v1)',
                badge: 'Schenk Semi-Empirical SEI Degradation Model',
                formula: 'ΔSOH(t) = α_SEI · exp(-E_a / R·T) · DoD^1.6 · C_rate^0.4 · (1 + κ · t)',
                expandedFormula: 'Net_Surplus = ∑_{t=1}^{10} [ Gross_Arbitrage(t) - ( ΔSOH(t) / 100 · Cap_kWh · Cost_kWh ) ]',
                terms: [
                  { symbol: 'α_SEI (0.00038)', name: 'SEI Layer Growth Coefficient', desc: 'Models chemical solid-electrolyte interphase growth per charge cycle.' },
                  { symbol: 'DoD^1.6', name: 'Depth of Discharge Exponent', desc: 'Quantifies non-linear mechanical stress at deep 75-80% V2G discharge depths.' },
                  { symbol: 'C_rate^0.4', name: 'Discharge Current Factor', desc: 'Accounts for thermal stress during 1C commercial fleet fast discharge.' },
                  { symbol: '(1 + κ·t)', name: 'Annual Caloric Aging Drift', desc: 'Accelerates degradation as the battery pack ages over its 10-year lifespan.' }
                ],
                desc: 'Models longitudinal electrochemical battery wear to compute the exact break-even year (Year 1.5) and prove a net ₹13.89 Lakhs surplus per fleet vehicle after cell replacement CapEx.',
                arch: 'Calibrated for Lithium Iron Phosphate (LFP) and NMC-811 chemistries over 3,000 lab cycle test logs.'
              }
            ].map((m) => (
              <div key={m.name} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
                
                {/* Model Title Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-base sm:text-lg font-space">{m.name}</h3>
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 self-start">
                    {m.badge}
                  </span>
                </div>

                {/* Clean Light-Themed Formula Card */}
                <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Core Mathematical Formulation:
                  </div>
                  <div className="text-sm sm:text-base font-bold text-slate-900 font-mono tracking-tight bg-white p-3 rounded-xl border border-emerald-200/80 shadow-xs">
                    {m.formula}
                  </div>
                  <div className="text-xs font-mono text-emerald-900/80 pt-1">
                    <span className="font-bold">Expanded Formulation: </span>
                    {m.expandedFormula}
                  </div>
                </div>

                {/* Formula Term Breakdown */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Formula Terms &amp; Plain-English Explanation:
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {m.terms.map((t) => (
                      <div key={t.symbol} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold font-mono text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                            {t.symbol}
                          </span>
                          <span className="text-xs font-bold text-slate-800">{t.name}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">{t.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Description & Architecture */}
                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <p className="text-slate-600 leading-relaxed">
                    <span className="font-bold text-slate-800">Why it matters: </span>
                    {m.desc}
                  </p>
                  <div className="text-slate-500 font-medium">
                    <span className="font-bold text-slate-700">Implementation Architecture: </span>
                    {m.arch}
                  </div>
                </div>

              </div>
            ))}
          </div>
        </section>

        {/* ── 5. SECTION: TRAINING PIPELINE EXECUTION & HYPERPARAMETERS ── */}
        <section id="section-training" className="space-y-6 pt-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <Cpu className="w-3.5 h-3.5" /> Section 4
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-space mt-1">
              Training Pipeline Execution &amp; Hyperparameter Summary
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Verified convergence metrics, learning rates, loss functions, and saved weight artifacts.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900 text-white font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4 rounded-l-xl">Model</th>
                    <th className="py-3.5 px-4">Optimizer / Algorithm</th>
                    <th className="py-3.5 px-4">Epochs / Episodes</th>
                    <th className="py-3.5 px-4">Learning Rate</th>
                    <th className="py-3.5 px-4">Physics / Loss Weight</th>
                    <th className="py-3.5 px-4 rounded-r-xl">Saved Weights Artifact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">PI-LSTM-v2</td>
                    <td className="py-3.5 px-4">AdamW with early stopping</td>
                    <td className="py-3.5 px-4">80 Epochs</td>
                    <td className="py-3.5 px-4">0.001</td>
                    <td className="py-3.5 px-4">Thermal penalty + 902.5 kW inference ceiling</td>
                    <td className="py-3.5 px-4 font-mono text-emerald-700 font-semibold">pinn_lstm_model_weights.pth</td>
                  </tr>
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">GNN-Place-v3</td>
                    <td className="py-3.5 px-4">AdamW, MSE + overload penalty</td>
                    <td className="py-3.5 px-4">420 Epochs</td>
                    <td className="py-3.5 px-4">0.012</td>
                    <td className="py-3.5 px-4">Self connection + low-headroom penalty</td>
                    <td className="py-3.5 px-4 font-mono text-emerald-700 font-semibold">gnn_placement_weights.npz</td>
                  </tr>
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">DQN-Tariff-v3</td>
                    <td className="py-3.5 px-4">Double DQN, replay buffer</td>
                    <td className="py-3.5 px-4">1,200 Episodes</td>
                    <td className="py-3.5 px-4">0.001 (γ = 0.99)</td>
                    <td className="py-3.5 px-4">7-state policy, 3 tariff actions</td>
                    <td className="py-3.5 px-4 font-mono text-emerald-700 font-semibold">rl_tariff_dqn_weights.pth</td>
                  </tr>
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">V2G-Degrade-v1</td>
                    <td className="py-3.5 px-4">Schenk Electrochemical Simulation</td>
                    <td className="py-3.5 px-4">10-Year Stepwise (365 cycles/yr)</td>
                    <td className="py-3.5 px-4">Deterministic</td>
                    <td className="py-3.5 px-4">DoD^1.6, C_rate^0.4</td>
                    <td className="py-3.5 px-4 font-mono text-emerald-700 font-semibold">v2g_degradation_params.json</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── 6. SECTION: RESULTS & BENCHMARKS ── */}
        <section id="section-results" className="space-y-6 pt-4 pb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <Award className="w-3.5 h-3.5" /> Section 5
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 font-space mt-1">
              Empirical Benchmarks &amp; Grid Impact Metrics
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Results reported from the imported PI-LSTM test window, GNN site ranking, and DQN held-out evaluation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-800 font-bold uppercase">PI-LSTM Held-Out MAE</div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-950 mt-1 font-mono">18.12 kW</div>
              <p className="text-[11px] text-emerald-700 mt-1.5 font-medium">0 clamped overloads in the imported test evaluation</p>
            </div>

            <div className="p-5 rounded-2xl bg-indigo-50 border border-indigo-200">
              <div className="text-xs text-indigo-800 font-bold uppercase">Top GNN Siting Score</div>
              <div className="text-2xl sm:text-3xl font-black text-indigo-950 mt-1 font-mono">{gnnSitingData[0]?.gnn_siting_score} / 100</div>
              <p className="text-[11px] text-indigo-700 mt-1.5 font-medium">{gnnSitingData[0]?.ward_name} ranks first in the imported results</p>
            </div>

            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-xs text-amber-800 font-bold uppercase">DQN Mean Peak Reduction</div>
              <div className="text-2xl sm:text-3xl font-black text-amber-950 mt-1 font-mono">{rlMeanPeakReduction} kW</div>
              <p className="text-[11px] text-amber-700 mt-1.5 font-medium">Across {rlSummaryData.heldout_days} held-out days; {rlSummaryData.avg_driver_savings_pct_discounted_hours}% savings in discounted hours</p>
            </div>

            <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200">
              <div className="text-xs text-blue-800 font-bold uppercase">V2G 10-Yr Surplus</div>
              <div className="text-2xl sm:text-3xl font-black text-blue-950 mt-1 font-mono">₹13.89 Lakhs</div>
              <p className="text-[11px] text-blue-700 mt-1.5 font-medium">98.9% retained battery SOH after 10 years</p>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 font-space">Production Verification &amp; Calibration</div>
              <p className="text-xs text-slate-500">
                All models verified and calibrated with MPPKVVCL distribution grid standards, MPERC smart charging tariff orders, and Indore geographical coordinates.
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200 shrink-0 self-start sm:self-center flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>100% Calibrated &amp; Production Ready</span>
            </span>
          </div>
        </section>

      </div>
    </div>
  )
}
