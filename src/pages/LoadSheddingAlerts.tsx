import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MOCK_DB } from '../data/mock-db'
import { AlertTriangle, Shield, Siren, Radio, CheckCircle, Sparkles, Loader2, Cpu, Activity, Thermometer, Building2 } from 'lucide-react'
import { askGemini } from '../lib/gemini'
import { useAuth } from '../context/AuthContext'

interface Alert { 
  id: string 
  zone: string 
  pincode: string 
  level: '90%' | '95%' 
  timestamp: Date 
  message: string 
  resolved: boolean 
  telemetry: {
    current: number
    voltage: number
    powerFactor: number
    thermalDegradation: number
    thd: number
  }
}

function generateAlerts(pincodes: any[]): Alert[] {
  const alerts: Alert[] = []
  pincodes.forEach(p => {
    const peakF = p.forecasts.reduce((a: any, b: any) => a.predictedDemandKw > b.predictedDemandKw ? a : b)
    const util = peakF.predictedDemandKw / (p.availableCapacityMW * 1000)
    
    const currentBase = Math.round(util * 400)
    const voltageSag = Math.round(415 - util * 20)
    const pf = Math.round((0.95 - util * 0.08) * 100) / 100
    const theta = Math.round((1.0 + util * 0.4) * 100) / 100
    const thdVal = Math.round((5 + util * 10) * 10) / 10

    if (util > 0.9) {
      alerts.push({ 
        id: `a-${p.id}-95`, 
        zone: p.area, 
        pincode: p.pincode, 
        level: '95%', 
        timestamp: new Date(Date.now() - Math.random() * 3600000), 
        message: `CRITICAL: Auto-prioritize emergency-route chargers, throttle residential loads in ${p.area}`, 
        resolved: false,
        telemetry: { current: currentBase + 50, voltage: voltageSag - 5, powerFactor: pf - 0.02, thermalDegradation: theta + 0.1, thd: thdVal + 1.5 }
      })
    }
    if (util > 0.8) {
      alerts.push({ 
        id: `a-${p.id}-90`, 
        zone: p.area, 
        pincode: p.pincode, 
        level: '90%', 
        timestamp: new Date(Date.now() - Math.random() * 7200000), 
        message: `WARNING: Send SMS to EV users on feeder ${p.pincode} — unplug non-essential vehicles`, 
        resolved: Math.random() > 0.5,
        telemetry: { current: currentBase, voltage: voltageSag, powerFactor: pf, thermalDegradation: theta, thd: thdVal }
      })
    }
  })
  return alerts.sort((a, b) => (a.level === '95%' ? 0 : 1) - (b.level === '95%' ? 0 : 1))
}

export default function LoadSheddingAlerts() {
  const { pincodes, stations } = MOCK_DB
  const { user, role } = useAuth()
  const managedStations = role === 'station_manager'
    ? stations.filter(s => user?.managedStationIds?.includes(s.id))
    : stations
  const isManager = role === 'station_manager'

  const targetStations = isManager
    ? managedStations
    : stations

  const [selectedStationId, setSelectedStationId] = useState<string>(targetStations[0]?.id || stations[0].id)
  const currentStation = targetStations.find(s => s.id === selectedStationId) || targetStations[0] || stations[0]
  const currentStationPincode = pincodes.find(p => p.id === currentStation.pincodeId) || pincodes[0]

  const allAlerts = generateAlerts(pincodes)
  const targetAlerts = isManager
    ? allAlerts.filter(a => managedStations.some(s => {
        const pinObj = pincodes.find(p => p.id === s.pincodeId)
        return pinObj && a.pincode === pinObj.pincode
      }))
    : allAlerts

  const [alerts, setAlerts] = useState<Alert[]>(targetAlerts.length > 0 ? targetAlerts : allAlerts)
  const [stationFilter, setStationFilter] = useState<'all' | 'selected'>('selected')

  // Station specific alert status
  const stationAlert = alerts.find(a => a.pincode === currentStationPincode.pincode)

  // Alert Explanation States
  const [activeReportId, setActiveReportId] = useState<string | null>(null)
  const [reports, setReports] = useState<Record<string, string>>({})
  const [loadingReport, setLoadingReport] = useState<Record<string, boolean>>({})
  const [showTelemetryId, setShowTelemetryId] = useState<string | null>(null)

  async function handleAIReport(alert: Alert) {
    if (activeReportId === alert.id) {
      setActiveReportId(null)
      return
    }
    setActiveReportId(alert.id)
    if (reports[alert.id]) return

    setLoadingReport(prev => ({ ...prev, [alert.id]: true }))
    try {
      const prompt = `Write a formal, detailed MPPKVVCL incident report for a power load alert in ${alert.zone} (${alert.pincode}), Indore.
The alert details are:
- Level: ${alert.level} capacity utilization on local feeder.
- Initial Trigger: ${alert.message}
- Feeder Telemetry: Current ${alert.telemetry.current}A, Voltage ${alert.telemetry.voltage}V (nom: 415V), THD-I ${alert.telemetry.thd}%, Pf ${alert.telemetry.powerFactor}, Thermal Aging factor ${alert.telemetry.thermalDegradation}x.
Include:
1. Executive Summary & Root Cause Analysis
2. Feeder Physical Impact Evaluation
3. Actionable Mitigation Protocol (sub-second throttling, emergency circuit isolation, transformer load-shifting).
Keep the response under 150 words and professional.`
      const reply = await askGemini(prompt)
      setReports(prev => ({ ...prev, [alert.id]: reply }))
    } catch (e) {
      setReports(prev => ({ ...prev, [alert.id]: 'Failed to generate incident report.' }))
    } finally {
      setLoadingReport(prev => ({ ...prev, [alert.id]: false }))
    }
  }

  function resolveAlert(id: string) {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, resolved: true } : a))
  }

  const critical = alerts.filter(a => a.level === '95%' && !a.resolved).length
  const warnings = alerts.filter(a => a.level === '90%' && !a.resolved).length
  const resolved = alerts.filter(a => a.resolved).length

  const displayedAlerts = stationFilter === 'selected'
    ? alerts.filter(a => a.pincode === currentStationPincode.pincode)
    : alerts

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <motion.div variants={item}>
          <div className="flex items-center gap-2 mb-2">
            {isManager ? (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-bold flex items-center gap-1">
                <Building2 size={13} /> Scoped strictly to your {managedStations.length} owned charging station feeders
              </span>
            ) : (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold">
                MPPKVVCL Automated Grid Protection
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">
            {isManager ? 'Owned Station Feeder Load Alerts' : 'Dynamic Load Shedding Alerts'}
          </h1>
          <p className="text-slate-600 text-sm mt-1 max-w-2xl">
            Monitor real-time feeder warnings, transformer thermal trips, and trigger dynamic throttling per charging station.
          </p>
        </motion.div>
      </div>

      {/* Station Specific Alert Inspector */}
      <motion.div variants={item} className="p-6 rounded-3xl bg-slate-50 border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-2xl text-white shadow-sm ${stationAlert && !stationAlert.resolved ? (stationAlert.level === '95%' ? 'bg-red-600' : 'bg-amber-600') : 'bg-emerald-600'}`}>
              <Siren size={22} />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Station Telemetry & Alert Target</span>
              <h3 className="font-extrabold text-slate-900 text-lg">{currentStation.name}</h3>
              <p className="text-xs text-slate-500">{currentStation.operator} • Feeder: {currentStationPincode.area} ({currentStationPincode.pincode})</p>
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

        {/* Station Alert Details */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                stationAlert && !stationAlert.resolved
                  ? (stationAlert.level === '95%' ? 'bg-red-100 text-red-700 border border-red-300' : 'bg-amber-100 text-amber-700 border border-amber-300')
                  : 'bg-emerald-100 text-emerald-700 border border-emerald-300'
              }`}>
                {stationAlert && !stationAlert.resolved ? `Feeder Overload Alert (${stationAlert.level})` : 'Feeder Normal (Safe Operations)'}
              </span>
              <span className="text-xs text-slate-500">Live SCADA Sampling</span>
            </div>

            {stationAlert && !stationAlert.resolved && (
              <button
                onClick={() => resolveAlert(stationAlert.id)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors self-start sm:self-auto flex items-center gap-1.5"
              >
                <CheckCircle size={14} /> Trigger Load Mitigation & Mark Resolved
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Feeder Current</span>
              <span className="text-base font-extrabold text-slate-900 font-space">{stationAlert ? stationAlert.telemetry.current : 240} A</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Line Voltage</span>
              <span className="text-base font-extrabold text-slate-900 font-space">{stationAlert ? stationAlert.telemetry.voltage : 412} V</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Harmonic THD-I</span>
              <span className="text-base font-extrabold text-slate-900 font-space">{stationAlert ? stationAlert.telemetry.thd : 3.8}%</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Power Factor</span>
              <span className="text-base font-extrabold text-slate-900 font-space">{stationAlert ? stationAlert.telemetry.powerFactor : 0.98}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Thermal Aging (θ)</span>
              <span className="text-base font-extrabold text-amber-600 font-space">{stationAlert ? `${stationAlert.telemetry.thermalDegradation}x` : '1.0x'}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={container} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Critical (≥95%)', value: critical, icon: Siren, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' },
          { label: 'Warning (≥90%)', value: warnings, icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
          { label: 'Resolved', value: resolved, icon: CheckCircle, color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
        ].map(m => (
          <motion.div key={m.label} variants={item} className={`p-5 rounded-2xl bg-white border ${m.border} shadow-sm`}>
            <div className="flex items-center gap-3 mb-3">
              <div className={`p-2.5 rounded-xl ${m.bg} ${m.color}`}><m.icon size={18} /></div>
              <span className="text-xs text-slate-500 font-bold">{m.label}</span>
            </div>
            <div className={`text-3xl font-extrabold ${m.color} font-space`}>{m.value}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Grid Protection & Dynamics Tutorial Card */}
      <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-slate-50 border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
          <Shield size={18} className="text-emerald-600" /> Smart Grid Protection & Coincidence Safeguards
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-xs font-bold text-emerald-700 block">Grid Voltage Sags</span>
            <p className="text-slate-600 leading-relaxed">
              When multiple fast chargers draw power simultaneously on a single feeder circuit, the grid voltage drops below nominal 415V. Automated load-shifting protects power quality.
            </p>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-xs font-bold text-amber-700 block">Harmonic Distortion (THD-I)</span>
            <p className="text-slate-600 leading-relaxed">
              EV fast-charging hubs use large non-linear rectifiers that introduce current harmonics into the feeder. THD exceeding 5% triggers Active Power Filter (APF) recommendations.
            </p>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-xs font-bold text-purple-700 block">Thermal Accelerated Aging</span>
            <p className="text-slate-600 leading-relaxed">
              Substation transformers operating under heavy peak coincident loads experience accelerated thermal breakdown of paper insulation, monitored in real-time via theta telemetry.
            </p>
          </div>
        </div>
      </motion.div>

      {/* Alert Feed with Filter */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 text-base">
              {isManager ? 'Live Incident Alerts for Owned Station Feeders' : 'Live Incident Alerts'}
            </h2>
            <span className="text-xs text-slate-500 font-medium">{displayedAlerts.length} Active / Monitored Incidents</span>
          </div>

          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              onClick={() => setStationFilter('selected')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all text-xs ${
                stationFilter === 'selected' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              This Station ({currentStation.name.substring(0, 14)}...)
            </button>
            <button
              onClick={() => setStationFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all text-xs ${
                stationFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              All Grid Feeders ({alerts.length})
            </button>
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500 text-xs">
            No active feeder alerts. Grid load is within safe operational thresholds.
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map(a => {
              const isCrit = a.level === '95%'
              return (
                <div
                  key={a.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    a.resolved 
                      ? 'bg-slate-50 border-slate-200 opacity-70' 
                      : isCrit 
                        ? 'bg-red-50/40 border-red-200 shadow-sm' 
                        : 'bg-amber-50/40 border-amber-200 shadow-sm'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                          a.resolved 
                            ? 'bg-slate-200 text-slate-700' 
                            : isCrit 
                              ? 'bg-red-100 text-red-800 border border-red-300' 
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}>
                          {a.resolved ? 'RESOLVED' : `${a.level} Capacity Alert`}
                        </span>
                        <span className="font-bold text-sm text-slate-900">{a.zone} ({a.pincode})</span>
                      </div>
                      <p className="text-xs text-slate-700 font-medium">{a.message}</p>
                      <span className="text-[11px] text-slate-400 block">
                        Logged: {a.timestamp.toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      <button
                        onClick={() => setShowTelemetryId(showTelemetryId === a.id ? null : a.id)}
                        className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                      >
                        <Activity size={13} className="text-blue-600" />
                        {showTelemetryId === a.id ? 'Hide Telemetry' : 'Telemetry'}
                      </button>

                      <button
                        onClick={() => handleAIReport(a)}
                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                      >
                        <Sparkles size={13} className="text-emerald-600" />
                        {activeReportId === a.id ? 'Hide Report' : 'AI Incident Report'}
                      </button>

                      {!a.resolved && (
                        <button
                          onClick={() => resolveAlert(a.id)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Telemetry Drawer */}
                  {showTelemetryId === a.id && (
                    <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs bg-white p-3.5 rounded-xl border border-slate-200 font-mono">
                      <div>
                        <span className="text-slate-400 text-[10px] block font-bold">CURRENT</span>
                        <span className="font-bold text-slate-900">{a.telemetry.current} A</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] block font-bold">VOLTAGE</span>
                        <span className="font-bold text-slate-900">{a.telemetry.voltage} V</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] block font-bold">POWER FACTOR</span>
                        <span className="font-bold text-slate-900">{a.telemetry.powerFactor}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] block font-bold">THD-I</span>
                        <span className="font-bold text-amber-600">{a.telemetry.thd}%</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] block font-bold">THERMAL AGING</span>
                        <span className="font-bold text-red-600">{a.telemetry.thermalDegradation}x</span>
                      </div>
                    </div>
                  )}

                  {/* AI Report Drawer */}
                  {activeReportId === a.id && (
                    <div className="mt-4 p-4 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1.5 shadow-sm">
                      {loadingReport[a.id] ? (
                        <div className="flex items-center gap-2 text-emerald-700 font-medium">
                          <Loader2 size={14} className="animate-spin text-emerald-600" />
                          Generating official MPPKVVCL incident analysis via Gemini...
                        </div>
                      ) : (
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-1 text-emerald-800">
                            <Sparkles size={13} className="text-emerald-600" /> Formal MPPKVVCL Incident Analysis
                          </div>
                          <p className="whitespace-pre-line leading-relaxed text-slate-600">{reports[a.id]}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </motion.div>
  )
}
