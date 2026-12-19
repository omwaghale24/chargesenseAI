import { useState } from 'react'
import { motion } from 'framer-motion'
import { MOCK_DB } from '../data/mock-db'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, PieChart, Pie, Cell } from 'recharts'
import { Activity, AlertTriangle, Gauge, BatteryCharging, Info, Sparkles, HelpCircle, TrendingUp, Building2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function GridAnalytics() {
  const { pincodes, stations } = MOCK_DB
  const { user, role } = useAuth()
  const managedStations = role === 'station_manager'
    ? stations.filter(s => user?.managedStationIds?.includes(s.id))
    : stations
  const isManager = role === 'station_manager'

  // Filter pincodes and stations strictly to manager's owned hubs
  const targetPincodes = isManager
    ? pincodes.filter(p => managedStations.some(s => s.pincodeId === p.id))
    : pincodes

  const targetStations = isManager
    ? managedStations
    : stations

  const displayPincodes = targetPincodes.length > 0 ? targetPincodes : pincodes
  const initialZone = displayPincodes[0]?.id || pincodes[0].id

  const [selectedZone, setSelectedZone] = useState(initialZone)
  const [addedEVLoad, setAddedEVLoad] = useState(250) // in kW
  const [activeGuideTab, setActiveGuideTab] = useState<'feeder' | 'gnn' | 'harmonics'>('feeder')
  
  const selectedPincode = displayPincodes.find(p => p.id === selectedZone) || displayPincodes[0]
  const selectedCapacityKw = Math.round(selectedPincode.availableCapacityMW * 1000)

  const zoneStressData = displayPincodes.map(p => {
    const peakForecast = p.forecasts.reduce((prev, c) => (prev.predictedDemandKw > c.predictedDemandKw) ? prev : c)
    const utilization = peakForecast.predictedDemandKw / (p.availableCapacityMW * 1000)
    return {
      id: p.id,
      zone: p.area.split('/')[0].trim().substring(0, 14),
      peakDemand: Math.round(peakForecast.predictedDemandKw),
      capacity: Math.round(p.availableCapacityMW * 1000),
      utilization: Math.round(utilization * 100),
      stressLevel: utilization > 0.8 ? 'Critical' : utilization > 0.6 ? 'Warning' : 'Normal',
    }
  }).sort((a, b) => b.utilization - a.utilization)

  const stressCounts = { Critical: 0, Warning: 0, Normal: 0 }
  zoneStressData.forEach(z => stressCounts[z.stressLevel as keyof typeof stressCounts]++)
  const pieData = [
    { name: 'Critical (>80% Stress)', value: stressCounts.Critical, color: '#ef4444' },
    { name: 'Warning (60-80% Stress)', value: stressCounts.Warning, color: '#f59e0b' },
    { name: 'Normal (<60% Stress)', value: stressCounts.Normal, color: '#10b981' },
  ]

  // Calculate simulated values for the selected zone
  const selectedBasePeak = zoneStressData.find(z => z.id === selectedZone)?.peakDemand || 0
  const simulatedPeakDemand = selectedBasePeak + addedEVLoad
  const simulatedUtilization = Math.round((simulatedPeakDemand / selectedCapacityKw) * 100)
  const simulatedStressLevel = simulatedUtilization > 80 ? 'Critical' : simulatedUtilization > 60 ? 'Warning' : 'Normal'

  // GNN Reliability Score (derived mock GNN prediction of stability)
  const gnnStabilityScore = Math.max(15, Math.round(100 - (simulatedUtilization * 0.8) - (selectedPincode.evAdoptionIndex * 10)))

  const hourlyData = selectedPincode.forecasts.map(f => {
    const baseDemand = Math.round(f.predictedDemandKw)
    return {
      hour: `${f.hour}:00`,
      baseDemand: baseDemand,
      simulatedDemand: baseDemand + addedEVLoad,
      capacity: selectedCapacityKw,
    }
  })

  const operatorCounts: Record<string, number> = {}
  targetStations.forEach(s => { operatorCounts[s.operator] = (operatorCounts[s.operator] || 0) + 1 })
  const operatorData = Object.entries(operatorCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)

  const totalCap = displayPincodes.reduce((s, p) => s + p.availableCapacityMW, 0)
  const avgUtil = zoneStressData.length 
    ? Math.round(zoneStressData.reduce((s, z) => s + z.utilization, 0) / zoneStressData.length) 
    : 0

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  const [viewMode, setViewMode] = useState<'station' | 'feeder'>('station')
  const [selectedStationId, setSelectedStationId] = useState<string>(targetStations[0]?.id || stations[0].id)
  const currentStation = targetStations.find(s => s.id === selectedStationId) || targetStations[0] || stations[0]
  const currentStationPincode = pincodes.find(p => p.id === currentStation.pincodeId) || pincodes[0]

  // Station specific telemetry mock computations
  const stationTransformerKva = currentStation.portCount * 60 + 100
  const stationCurrentLoadKw = Math.round(currentStation.dailyUtilization * stationTransformerKva * 0.85)
  const stationOilTemp = Math.round(48 + (stationCurrentLoadKw / stationTransformerKva) * 26)
  const stationTHD = Math.round((3.2 + (stationCurrentLoadKw / stationTransformerKva) * 4.8) * 10) / 10
  const stationVoltageSag = Math.round(415 - (stationCurrentLoadKw / stationTransformerKva) * 12)
  const stationPowerFactor = Math.round((0.99 - (stationCurrentLoadKw / stationTransformerKva) * 0.05) * 100) / 100

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <motion.div variants={item}>
          <div className="flex items-center gap-2 mb-2">
            {isManager ? (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-bold flex items-center gap-1">
                <Building2 size={13} /> Scoped strictly to your {managedStations.length} owned charging stations
              </span>
            ) : (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                MPPKVVCL SCADA Substation Telemetry
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">
            {isManager ? 'Owned Station Feeder Health & Telemetry' : 'Grid Feeder Health & Impact Analytics'}
          </h1>
          <p className="text-slate-600 text-sm mt-1 max-w-2xl">
            Audit transformer thermal load, bus voltage sag, harmonic distortion, and real-time SCADA telemetry for every charging hub.
          </p>
        </motion.div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 self-start sm:self-auto">
          <button
            onClick={() => setViewMode('station')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === 'station' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BatteryCharging size={14} /> Station Drilldown
          </button>
          <button
            onClick={() => setViewMode('feeder')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === 'feeder' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity size={14} /> Feeder Line Aggregate
          </button>
        </div>
      </div>

      {/* Station Selector Bar */}
      <motion.div variants={item} className="p-5 rounded-3xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-600 text-white rounded-2xl shadow-sm">
            <BatteryCharging size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Station Audit Target</span>
            <h3 className="font-extrabold text-slate-900 text-base">{currentStation.name}</h3>
            <span className="text-xs text-slate-500">{currentStation.operator} • {currentStationPincode.area} ({currentStationPincode.pincode})</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Select Station:</label>
          <select
            value={selectedStationId}
            onChange={(e) => {
              setSelectedStationId(e.target.value)
              const st = targetStations.find(s => s.id === e.target.value)
              if (st) setSelectedZone(st.pincodeId)
            }}
            className="px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 shadow-sm max-w-xs truncate"
          >
            {targetStations.map(s => (
              <option key={s.id} value={s.id}>{s.name} ({s.operator})</option>
            ))}
          </select>
        </div>
      </motion.div>

      {/* Station Unique Telemetry Dashboard */}
      <motion.div variants={container} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div variants={item} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-50 text-blue-600 border border-blue-200"><Activity size={20} /></div>
            <div>
              <div className="text-xs text-slate-500 font-bold">Live Transformer Load</div>
              <div className="text-xl font-extrabold text-slate-900 font-space mt-0.5">{stationCurrentLoadKw} kW / {stationTransformerKva} kVA</div>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-medium">Load Utilization: {Math.round((stationCurrentLoadKw/stationTransformerKva)*100)}%</div>
        </motion.div>

        <motion.div variants={item} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-amber-50 text-amber-600 border border-amber-200"><Gauge size={20} /></div>
            <div>
              <div className="text-xs text-slate-500 font-bold">Transformer Temp</div>
              <div className="text-xl font-extrabold text-amber-600 font-space mt-0.5">{stationOilTemp}°C</div>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-medium">Thermal Threshold: 85°C Max</div>
        </motion.div>

        <motion.div variants={item} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-purple-50 text-purple-600 border border-purple-200"><Sparkles size={20} /></div>
            <div>
              <div className="text-xs text-slate-500 font-bold">Harmonic THD %</div>
              <div className="text-xl font-extrabold text-purple-700 font-space mt-0.5">{stationTHD}%</div>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-medium">IEEE 519 Standard Limit: &lt;5.0%</div>
        </motion.div>

        <motion.div variants={item} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200"><BatteryCharging size={20} /></div>
            <div>
              <div className="text-xs text-slate-500 font-bold">Bus Voltage / PF</div>
              <div className="text-xl font-extrabold text-emerald-700 font-space mt-0.5">{stationVoltageSag}V / {stationPowerFactor}</div>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-medium">Nominal: 415V 3-Phase AC</div>
        </motion.div>
      </motion.div>

      {/* Grid Technical Explainer Tabs */}
      <motion.div variants={item} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-3xl p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <HelpCircle size={16} className="text-emerald-600" /> Technical Guide: MPPKVVCL Grid Integration
            </h3>
            <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              {(['feeder', 'gnn', 'harmonics'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveGuideTab(tab)}
                  className={`px-3 py-1 rounded-lg font-bold transition-all text-[11px] capitalize ${
                    activeGuideTab === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab === 'feeder' ? 'Feeder Stress' : tab === 'gnn' ? 'GNN Graph' : 'Harmonics'}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-[130px] text-xs">
            {activeGuideTab === 'feeder' && (
              <div className="space-y-2.5">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  Feeder Overloading & Transformer Thermal Stress
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  MPPKVVCL substation transformer feeders have strict power headroom limits. Continuous loading above 80% causes extreme winding heat, accelerating internal paper insulation aging by <strong>up to 7.2x</strong>.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                    <strong className="text-emerald-700 block">&lt;60% Loading</strong>
                    <span className="text-[10px] text-slate-600">Green zone. Safe for immediate DC Fast activation.</span>
                  </div>
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                    <strong className="text-amber-700 block">60% - 80% Loading</strong>
                    <span className="text-[10px] text-slate-600">Warning zone. Smart slot-shifting active.</span>
                  </div>
                  <div className="p-3 bg-red-50 rounded-xl border border-red-200">
                    <strong className="text-red-700 block">&gt;80% Loading</strong>
                    <span className="text-[10px] text-slate-600">Critical zone. Risk of thermal trip.</span>
                  </div>
                </div>
              </div>
            )}

            {activeGuideTab === 'gnn' && (
              <div className="space-y-2.5">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  Graph Neural Network (GNN) Cascade Analysis
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  Substations form an interconnected network topology across Indore. When one feeder is overloaded, its voltage sags, forcing adjacent lines to absorb the load differential.
                </p>
                <p className="text-slate-500 leading-relaxed">
                  Our GNN Stability Engine calculates real-time structural health indices to prevent cascading trips across local rings.
                </p>
              </div>
            )}

            {activeGuideTab === 'harmonics' && (
              <div className="space-y-2.5">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  Power Quality: Non-linear Rectifier Harmonics
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  EV fast chargers use high-frequency power electronics that introduce non-linear current waveforms, causing Total Harmonic Distortion (THD) and transformer humming.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-purple-200 bg-purple-50/50 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-purple-900 flex items-center gap-1.5 mb-2">
              <Sparkles size={16} className="text-purple-600" /> Grid Load Shifting Target
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              To avoid expensive substation transformer upgrades, MPPKVVCL incentivizes shifting <strong>30%</strong> of peak fleet charging to off-peak hours (11 PM - 6 AM).
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-purple-200 shadow-sm">
            <div className="flex justify-between items-center text-xs mb-1.5">
              <span className="text-slate-600 font-bold">Current Shifting Target</span>
              <span className="font-extrabold text-purple-700">30.0%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-purple-600" style={{ width: '30%' }}></div>
            </div>
            <span className="text-[10px] text-slate-500 mt-2 block">Protects local transformer assets from thermal aging.</span>
          </div>
        </div>
      </motion.div>

      {/* Main Analysis Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Feeder Health Chart */}
        <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-white border border-slate-200 shadow-sm">
          <h2 className="font-bold text-slate-900 text-sm mb-1">Feeder Health Status</h2>
          <p className="text-slate-500 text-xs mb-4">
            {isManager ? 'Stress risk for your station feeder lines' : 'District feeders classified by peak stress risk'}
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={5} strokeWidth={0}>
                  {pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* CPO Distribution */}
        <motion.div variants={item} className="lg:col-span-2 rounded-3xl p-6 sm:p-8 bg-white border border-slate-200 shadow-sm">
          <h2 className="font-bold text-slate-900 text-sm mb-1">
            {isManager ? 'My Charging Hub Portfolio' : 'Substation CPO Distribution'}
          </h2>
          <p className="text-slate-500 text-xs mb-4">
            {isManager ? 'Active hubs managed under your account' : 'Charging networks connected across the grid segment'}
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={operatorData} layout="vertical" margin={{ left: 80, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem', fontSize: '11px' }} />
                <Bar dataKey="count" fill="#7c3aed" radius={[0, 4, 4, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Interactive Feeder Stress Simulator */}
      <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-slate-50 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Sparkles className="text-emerald-600" size={18} /> Live Feeder Stress Simulator & GNN Predictor ({currentStation.name})
            </h2>
            <p className="text-slate-600 text-xs mt-1">
              Simulate dynamic EV load injections on {currentStationPincode.area} (Transformer capacity: {selectedCapacityKw} kW).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Select Feeder Zone</label>
              <select 
                value={selectedZone} 
                onChange={e => setSelectedZone(e.target.value)} 
                className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 w-56 shadow-sm"
              >
                {displayPincodes.map(p => (
                  <option key={p.id} value={p.id}>{p.area} ({p.pincode})</option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1 font-bold">
                <span className="text-slate-700">Added EV Load:</span>
                <span className="text-emerald-700 font-extrabold">{addedEVLoad} kW</span>
              </div>
              <input
                type="range"
                min="0"
                max="1000"
                step="50"
                value={addedEVLoad}
                onChange={e => setAddedEVLoad(Number(e.target.value))}
                className="w-44 accent-emerald-600 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Simulator Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 bg-white p-4 rounded-2xl border border-slate-200">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="baseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="simGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="hour" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `${v} kW`} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.5rem', fontSize: '11px' }} />
                <Area type="monotone" dataKey="baseDemand" stroke="#2563eb" strokeWidth={1.5} fill="url(#baseGrad)" name="Base Demand" />
                <Area type="monotone" dataKey="simulatedDemand" stroke="#059669" strokeWidth={2} fill="url(#simGrad)" name="Simulated (+EV Load)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">GNN STABILITY RATING</span>
              <div className="text-3xl font-extrabold text-slate-900 font-space mt-1">{gnnStabilityScore} / 100</div>
              <p className="text-xs text-slate-500 mt-1">
                Structural resilience index under simulated {addedEVLoad} kW injection for {currentStation.name}.
              </p>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 text-xs font-medium">
              <div className="flex justify-between">
                <span className="text-slate-600">Peak Load:</span>
                <span className="font-bold text-slate-900">{simulatedPeakDemand} kW</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Feeder Headroom:</span>
                <span className="font-bold text-emerald-700">{Math.max(0, selectedCapacityKw - simulatedPeakDemand)} kW</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Stress Status:</span>
                <span className={`font-bold ${simulatedStressLevel === 'Critical' ? 'text-red-600' : simulatedStressLevel === 'Warning' ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {simulatedStressLevel} ({simulatedUtilization}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
