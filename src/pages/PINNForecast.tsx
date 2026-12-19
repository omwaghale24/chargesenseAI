import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, ReferenceLine
} from 'recharts'
import {
  FlaskConical, Cpu, ShieldCheck, AlertTriangle, CheckCircle2, Building2
} from 'lucide-react'
import { runPILSTMInference } from '../services/pinnInference'
import { useAuth } from '../context/AuthContext'

export default function PINNForecast() {
  const { role } = useAuth()
  const isManager = role === 'station_manager'

  const [scenario, setScenario] = useState<'normal' | 'heatwave' | 'monsoon'>('heatwave')

  // Live PI-LSTM scenario inputs
  const [liveTemp, setLiveTemp] = useState<number>(42)
  const [liveEvs, setLiveEvs] = useState<number>(850)
  const [liveHour, setLiveHour] = useState<number>(18)

  // The PI-LSTM predicts from a 24-hour sequence, matching its training window.
  const liveInference = useMemo(() => {
    const sequence = Array.from({ length: 24 }, (_, i) => {
      const hour = (liveHour - 23 + i + 24 * 7) % 24
      return [Math.sin(2 * Math.PI * hour / 24), Math.cos(2 * Math.PI * hour / 24), 4, liveTemp, 65, hour >= 6 && hour <= 18 ? 0.45 : 0, liveEvs]
    })
    return runPILSTMInference(sequence)
  }, [liveHour, liveTemp, liveEvs])

  // 24-hour forecast using the imported PI-LSTM model
  const hourlyData = useMemo(() => {
    return Array.from({ length: 24 }, (_, h) => {
      const sequence = Array.from({ length: 24 }, (_, i) => {
        const sequenceHour = (h - 23 + i + 24 * 7) % 24
        const hourAngle = (sequenceHour - 8) / 12 * Math.PI
        const sequenceTemp = scenario === 'heatwave' ? 36 + 8 * Math.sin(hourAngle) : scenario === 'monsoon' ? 22 + 3 * Math.sin(hourAngle) : 28 + 6 * Math.sin(hourAngle)
        const sequenceHumidity = scenario === 'heatwave' ? 25 : scenario === 'monsoon' ? 88 : 45 - 10 * Math.sin(hourAngle)
        const sequenceSolar = sequenceHour >= 6 && sequenceHour <= 18 ? Math.max(0, Math.sin((sequenceHour - 6) / 12 * Math.PI) * (scenario === 'monsoon' ? 0.35 : 0.95)) : 0
        const sequenceEv = [120, 90, 70, 60, 80, 160, 380, 650, 780, 820, 800, 750, 730, 720, 760, 840, 920, 980, 940, 810, 620, 480, 320, 210][sequenceHour]
        return [Math.sin(2 * Math.PI * sequenceHour / 24), Math.cos(2 * Math.PI * sequenceHour / 24), 4, sequenceTemp, sequenceHumidity, sequenceSolar, sequenceEv]
      })
      const inf = runPILSTMInference(sequence)
      return {
        hour: `${h.toString().padStart(2, '0')}:00`,
        hourNum: h,
        rawForecast: inf.rawPredictedDemandKw,
        forecast: inf.predictedDemandKw,
        thermalLimit: inf.thermalLimitKw,
        headroomRemaining: inf.headroomRemainingKw,
        isTripRisk: inf.isThermalTripRisk
      }
    })
  }, [scenario])

  // Automatically sync 24h numerical predictions to MongoDB Atlas for next-day model retraining
  useState(() => {
    import('../services/apiService').then(({ logPredictionTelemetryToDb }) => {
      const records = hourlyData.map(d => ({
        modelType: 'PINN_FORECAST' as const,
        dateStr: new Date().toISOString().split('T')[0],
        hour: d.hourNum,
        feederId: 'FEEDER-IND-SS33KV',
        substationName: 'Vijay Nagar 33kV Feeder 04',
        pinnForecastKw: d.forecast,
        standardDnnKw: d.rawForecast,
        thermalCapacityKw: d.thermalLimit,
        thermalViolationFlag: d.isTripRisk
      }));
      logPredictionTelemetryToDb(records);
    });
  })

  const averageForecast = Math.round(hourlyData.reduce((sum, row) => sum + row.forecast, 0) / hourlyData.length)
  const maxUnclampedForecast = Math.round(Math.max(...hourlyData.map(row => row.rawForecast)))
  const clampedHours = hourlyData.filter(row => row.isTripRisk).length

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      
      {/* Header Banner */}
      <motion.div variants={item} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
              <FlaskConical size={12} className="text-emerald-600" /> Physics-Informed LSTM (PI-LSTM-v2)
            </span>
            <span className="text-xs text-slate-500 font-medium">MPPKVVCL SCADA Regularization Engine</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">PI-LSTM Extreme Weather Feeder Forecasting</h1>
          <p className="text-slate-600 mt-1 text-sm">Embedding Kirchhoff power balance and transformer thermal dissipation limits directly into deep learning loss functions.</p>
        </div>

        {isManager && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold shrink-0">
            <Building2 size={14} />
            <span>Manager SCADA Telemetry</span>
          </div>
        )}
      </motion.div>

      {/* Model KPI Stats */}
      <motion.div variants={container} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Average PI-LSTM Forecast', value: `${averageForecast} kW`, icon: CheckCircle2, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
          { label: 'Max Before Thermal Clamp', value: `${maxUnclampedForecast} kW`, icon: AlertTriangle, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
          { label: 'Pre-Clamp Breach Hours', value: `${clampedHours} / 24`, icon: ShieldCheck, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
          { label: 'Transformer Thermal Ceiling', value: '902.5 kW', icon: ShieldCheck, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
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

      {/* Weather Scenario & Physics Slider Controls */}
      <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-xs text-slate-500 block font-bold uppercase tracking-wider">1. Grid Weather Scenario</span>
            <div className="flex flex-wrap gap-2">
              {(['normal', 'heatwave', 'monsoon'] as const).map(s => (
                <button 
                  key={s} 
                  onClick={() => setScenario(s)} 
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    scenario === s 
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-500/20' 
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {s === 'heatwave' ? 'Heatwave Surge (36°C-44°C)' : s === 'monsoon' ? 'Monsoon Storm (88% Humidity)' : 'Normal Ambient (28°C)'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 max-w-md bg-emerald-50 p-4 rounded-xl border border-emerald-200 flex items-center gap-3 text-sm text-emerald-900">
            <ShieldCheck size={18} className="shrink-0" />
            <span>The trained PI-LSTM applies its 902.5 kW thermal ceiling during inference.</span>
          </div>
        </div>
      </motion.div>

      {/* Main 24h Prediction Forecast Chart */}
      <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="font-bold text-slate-900 text-base">24-Hour PI-LSTM Forecast and Thermal Ceiling</h2>
            <p className="text-xs text-slate-500">Forward pass uses the imported PI-LSTM weights and 24-hour feature windows.</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="flex items-center gap-1 text-emerald-700"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> PI-LSTM Forecast</span>
            <span className="flex items-center gap-1 text-red-600"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> PI-LSTM Before Thermal Clamp</span>
          </div>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={hourlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="hour" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} unit=" kW" domain={[300, 1150]} />
              <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', borderRadius: '0.75rem' }} />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <ReferenceLine y={902.5} stroke="#ef4444" strokeDasharray="5 5" label={{ value: 'Transformer Thermal Limit (902.5 kW)', fill: '#ef4444', fontSize: 10, position: 'top' }} />
              <Line type="monotone" dataKey="rawForecast" name="PI-LSTM Before Thermal Clamp" stroke="#ef4444" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="forecast" name="PI-LSTM Thermal-Limited Forecast" stroke="#059669" strokeWidth={2.5} dot={{ r: 3, fill: '#059669' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Model Forward Pass Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive Point Forward Pass */}
        <motion.div variants={item} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Cpu size={16} className="text-purple-600" />
              <h3 className="text-sm font-bold text-slate-900">PI-LSTM Forward Pass Inspector</h3>
            </div>
            <span className="text-xs font-mono text-purple-700 bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-200">
              54,081 Parameters · 24-hour window
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Hour of Day</label>
              <input
                type="number"
                min="0"
                max="23"
                value={liveHour}
                onChange={e => setLiveHour(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Ambient Temp (°C)</label>
              <input
                type="number"
                min="10"
                max="50"
                value={liveTemp}
                onChange={e => setLiveTemp(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500">Active EV Fleet</label>
              <input
                type="number"
                min="50"
                max="1200"
                value={liveEvs}
                onChange={e => setLiveEvs(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-600">PI-LSTM Prediction:</span>
              <strong className="text-emerald-700 text-sm font-black">{liveInference.predictedDemandKw} kW</strong>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-600">Before Thermal Clamp:</span>
              <strong className="text-red-600 text-sm font-black">{liveInference.rawPredictedDemandKw} kW</strong>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-600">Transformer Headroom Remaining:</span>
              <strong className={`text-xs font-bold ${liveInference.headroomRemainingKw > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {liveInference.headroomRemainingKw} kW
              </strong>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-600">Thermal Violation Risk:</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                liveInference.isThermalTripRisk
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}>
                {liveInference.isThermalTripRisk ? 'HIGH (Thermal Breach)' : 'SAFE (Within Limits)'}
              </span>
            </div>
          </div>
        </motion.div>

      </div>
    </motion.div>
  )
}
