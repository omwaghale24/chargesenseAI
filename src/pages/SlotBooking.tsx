import { pollVisible } from '../lib/poll'
import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MOCK_DB } from '../data/mock-db'
import gnnStations from '../data/gnn_siting_results.json'
import { 
  Calendar, Clock, Zap, Sparkles, AlertCircle, 
  Award, Download, Car, FileText, X,
  CheckCircle2, ArrowRight, Lock
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import QRCode from 'qrcode'
import type { ReceiptData } from '../lib/pdf-receipt'
import { Link, useSearchParams } from 'react-router-dom'
import { createBooking, getRegisteredBookingStations, getStationById, getBookingStatus, getChargersForStation, getDynamicTariffs, getBookedSlotIntervals, completeDemoPayment } from '../services/apiService'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Preset vehicle models
const POPULAR_VEHICLES = [
  { name: 'Tata Nexon EV Max', battery: 40.5, port: 'CCS-2 (DC Fast)', maxKw: 50 },
  { name: 'Tata Curvv EV 55', battery: 55.0, port: 'CCS-2 (DC Fast)', maxKw: 70 },
  { name: 'Mahindra XEV 9e', battery: 79.0, port: 'CCS-2 (DC Ultra)', maxKw: 150 },
  { name: 'MG Windsor EV', battery: 38.0, port: 'CCS-2 (DC Fast)', maxKw: 45 },
  { name: 'Hyundai Ioniq 5', battery: 72.6, port: 'CCS-2 (Ultra 350kW)', maxKw: 150 },
  { name: 'Ather 450 Apex', battery: 3.7, port: 'Ather Grid Port', maxKw: 7.4 },
  { name: 'Ola S1 Pro Gen 3', battery: 4.0, port: 'Hypercharger Port', maxKw: 7.4 }
]

function getSlotStatus(hour: number, dayIdx: number) {
  const isSuperOffPeak = hour >= 11 && hour <= 15
  const isPeak = hour >= 18 && hour <= 22 && dayIdx < 5
  const isNight = (hour >= 0 && hour <= 6) || hour === 23
  
  if (isSuperOffPeak) {
    return { 
      status: 'super_offpeak' as const, 
      price: 5.80, 
      color: '#f59e0b', 
      label: 'Super Off-Peak Saver (₹5.80/kWh)', 
      discount: 47.3,
      desc: 'Midday off-peak window 11:00 AM–3:00 PM. Maximum green discount window.' 
    }
  }
  if (isPeak) {
    return { 
      status: 'premium' as const, 
      price: 17.80, 
      color: '#ef4444', 
      label: 'Critical Peak Surge (₹17.80/kWh)', 
      discount: -61.8,
      desc: 'High domestic peak load (18:00–22:00). Discouraged peak charging window.' 
    }
  }
  if (isNight) {
    return { 
      status: 'discount' as const, 
      price: 8.20, 
      color: '#059669', 
      label: 'Off-Peak Saver (₹8.20/kWh)', 
      discount: 25.5,
      desc: 'Off-peak grid baseline window. Highly encouraged overnight charging.' 
    }
  }
  return { 
    status: 'normal' as const, 
    price: 11.00, 
    color: '#2563eb', 
    label: 'Standard Baseline (₹11.00/kWh)', 
    discount: 0,
    desc: 'Normal grid load baseline tariff.' 
  }
}

function suggestedIndoreWindow() {
  const istNow = new Date(Date.now() + 330 * 60000)
  const next = new Date(Math.ceil(istNow.getTime() / 3600000) * 3600000)
  if (next.getUTCHours() >= 23) {
    next.setUTCDate(next.getUTCDate() + 1)
    next.setUTCHours(6, 0, 0, 0)
  }
  const end = new Date(next.getTime() + 3600000)
  return { date: next.toISOString().slice(0, 10), start: next.toISOString().slice(11, 16), end: end.toISOString().slice(11, 16) }
}

export default function SlotBooking() {
  const { pincodes } = MOCK_DB
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedStationId = searchParams.get('stationId')
  
  const [stations, setStations] = useState<any[]>([])
  const [selectedStation, setSelectedStation] = useState<any>(null)
  const [stationLoading, setStationLoading] = useState(true)
  const [stationError, setStationError] = useState('')
  const [chargers, setChargers] = useState<any[]>([])
  const [selectedChargerId, setSelectedChargerId] = useState<string>('')
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [selectedVehicle, setSelectedVehicle] = useState(POPULAR_VEHICLES[0])
  const [batterySize, setBatterySize] = useState(selectedVehicle.battery)
  const [chargeAmount, setChargeAmount] = useState(60)
  const [chargerPower, setChargerPower] = useState(50)
  const [booked, setBooked] = useState<Set<string>>(new Set(['4-12', '4-13']))
  const [calcBatteryInput, setCalcBatteryInput] = useState<string>('40.5')
  const [calcBeforePct, setCalcBeforePct] = useState<string>('20')
  const [calcAfterPct, setCalcAfterPct] = useState<string>('80')
  const [tariffRates, setTariffRates] = useState<Record<number, number>>({})
  const [holding, setHolding] = useState(false)
  const [calcResult, setCalcResult] = useState<{
    energyKwh: number
    ratePerKwh: number
    totalCostInr: number
  } | null>(null)
  const [initialWindow] = useState(suggestedIndoreWindow)
  const [selectedDate, setSelectedDate] = useState(initialWindow.date)
  const [startTimeStr, setStartTimeStr] = useState(initialWindow.start)
  const [endTimeStr, setEndTimeStr] = useState(initialWindow.end)
  const [bookedIntervals, setBookedIntervals] = useState<any[]>([])
  const [pendingBooking, setPendingBooking] = useState<{
    bookingId: string
    stationName: string
    chargerName: string
    slotLabel: string
    lockedRate: number
    holdExpiresAt: Date
  } | null>(null)
  const [payingDemo, setPayingDemo] = useState(false)
  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingId: string
    stationName: string
    chargerName: string
    slotLabel: string
    otp: string
    otpValidFrom: Date
    otpExpiresAt: Date
    lockedRate: number
    status: 'CONFIRMED' | 'ACTIVE'
  } | null>(null)
  const [nowTick, setNowTick] = useState<number>(() => Date.now())

  const countdown = confirmedBooking?.status === 'CONFIRMED'
  useEffect(() => {
    const stop = pollVisible(async () => setNowTick(Date.now()), countdown ? 1000 : 15000)
    return stop
  }, [countdown])

  useEffect(() => {
    if (!pendingBooking || payingDemo) return
    const timer = window.setTimeout(() => {
      setPendingBooking(null)
      setBookingError('The hold expired. Please choose a new time.')
    }, Math.max(0, pendingBooking.holdExpiresAt.getTime() - Date.now()))
    return () => window.clearTimeout(timer)
  }, [pendingBooking, payingDemo])

  // Poll the active reservation so the OTP cannot remain visible after session completion.
  useEffect(() => {
    if (!confirmedBooking?.bookingId) return
    const bookingId = confirmedBooking.bookingId
    let active = true
    const checkStatus = async () => {
      try {
        const booking = await getBookingStatus(bookingId)
        if (!active || !booking) return
        if (booking.status === 'ACTIVE') {
          setConfirmedBooking(prev => prev?.bookingId === bookingId && prev.status !== 'ACTIVE' ? { ...prev, status: 'ACTIVE' } : prev)
        } else if (booking.status !== 'CONFIRMED') {
          setConfirmedBooking(prev => prev?.bookingId === bookingId ? null : prev)
        }
      } catch { /* retry while the booking remains visible */ }
    }
    const stop = pollVisible(checkStatus, 3000)
    return () => { active = false; stop() }
  }, [confirmedBooking?.bookingId])

  useEffect(() => {
    if (!selectedStation?.id || selectedStation.isRegistered === false) {
      setBookedIntervals([])
      return
    }
    let active = true
    setBookedIntervals([])
    const refresh = () => getBookedSlotIntervals(selectedStation.id, undefined, selectedDate)
      .then(rows => { if (active) setBookedIntervals(rows) })
      .catch(() => {})
    const stop = pollVisible(refresh, 10000)
    return () => { active = false; stop() }
  }, [selectedStation?.id, selectedStation?.isRegistered, selectedDate, pendingBooking, confirmedBooking])

  const slotByCharger = useMemo(() => {
    const byPort = new Map<string, Map<number, any>>()
    const midnight = new Date(`${selectedDate}T00:00:00+05:30`).getTime()
    for (const interval of bookedIntervals) {
      const first = Math.max(0, Math.floor((Date.parse(interval.startTime) - midnight) / 3600000))
      const end = Math.min(24, Math.ceil((Date.parse(interval.endTime) - midnight) / 3600000))
      const id = interval.chargerId || '*'
      const hours = byPort.get(id) ?? new Map()
      for (let h = first; h < end; h++) if (!hours.has(h)) hours.set(h, interval)
      byPort.set(id, hours)
    }
    return byPort
  }, [selectedDate, bookedIntervals])
  const midnightMs = Date.parse(`${selectedDate}T00:00:00+05:30`)
  const openTime = selectedStation?.openingTime || '06:00'
  const closeTime = selectedStation?.closingTime || '23:00'
  const startDateObj = new Date(`${selectedDate}T${startTimeStr}:00+05:30`)
  const endDateObj = new Date(`${selectedDate}T${endTimeStr}:00+05:30`)
  const toMins = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number)
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
  }
  const withinStationHours =
    toMins(startTimeStr) >= toMins(openTime) &&
    toMins(endTimeStr) <= toMins(closeTime) &&
    toMins(startTimeStr) < toMins(endTimeStr)
  const isPastWindow = startDateObj.getTime() <= nowTick
  const overlapsExisting = bookedIntervals.some((b: any) => {
    if (selectedChargerId && b.chargerId && b.chargerId !== selectedChargerId) return false
    const bStart = new Date(b.startTime).getTime()
    const bEnd = new Date(b.endTime).getTime()
    return bStart < endDateObj.getTime() && bEnd > startDateObj.getTime()
  })
  const durationMinutes = Math.max(0, Math.round((endDateObj.getTime() - startDateObj.getTime()) / 60000))
  const openHour = Math.floor(toMins(openTime) / 60)
  const closeHour = Math.ceil(toMins(closeTime) / 60)
  const scheduleHours = Array.from(
    { length: Math.max(1, closeHour - openHour) },
    (_, i) => openHour + i
  )

  useEffect(() => {
    if (!selectedStation?.id) return
    let active = true
    setTariffRates({})
    getDynamicTariffs(selectedStation.id)
      .then(res => {
        if (active && Array.isArray(res?.schedule)) {
          setTariffRates(Object.fromEntries(res.schedule.map((r: any) => [r.hour, Number(r.recommendedPricePerKwh)])))
        }
      })
      .catch(() => {})
    return () => { active = false }
  }, [selectedStation?.id])
  const rlRatePerKwh = tariffRates[Number(startTimeStr.split(':')[0])] ?? 11

  const handleCalculateChargeCost = (e: React.FormEvent) => {
    e.preventDefault()
    const cap = Math.max(0, Number(calcBatteryInput) || 0)
    const before = Math.min(100, Math.max(0, Number(calcBeforePct) || 0))
    const after = Math.min(100, Math.max(before, Number(calcAfterPct) || 0))
    const deltaPct = after - before
    const energyKwh = Math.round(((cap * deltaPct) / 100) * 100) / 100
    const totalCostInr = Math.round(energyKwh * rlRatePerKwh * 100) / 100

    setBatterySize(cap || 40.5)
    setChargeAmount(deltaPct || 60)
    setCalcResult({
      energyKwh,
      ratePerKwh: rlRatePerKwh,
      totalCostInr,
    })
  }

  useEffect(() => {
    let active = true
    const known = requestedStationId ? stations.find(s => s.id === requestedStationId) : stations.find(s => s.isRegistered)
    if (known) {
      setSelectedStation(known)
      setStationError('')
      setStationLoading(false)
      return
    }
    setStationLoading(true)
    setStationError('')
    setSelectedStation(null)
    setChargers([])
    setSelectedChargerId('')
    const rank = new Map(gnnStations.map((station, index) => [station.ward_name, index]))
    getRegisteredBookingStations()
      .then(async rows => {
        const requested = requestedStationId
          ? rows.find(s => s.id === requestedStationId) ?? await getStationById(requestedStationId)
          : null
        if (!active) return
        const sorted = [...rows].sort((a, b) => (rank.get(a.name) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.name) ?? Number.MAX_SAFE_INTEGER))
        setStations(requested && !sorted.some(s => s.id === requested.id) ? [requested, ...sorted] : sorted)
        if (requestedStationId && !requested) {
          setStationError('The selected charging station could not be found. Choose another station.')
          return
        }
        setSelectedStation(requested || sorted[0] || null)
        if (!requested && sorted.length === 0) setStationError('No registered charging stations are currently available.')
      })
      .catch(() => { if (active) setStationError('Unable to load the charging station. Please retry.') })
      .finally(() => { if (active) setStationLoading(false) })
    return () => { active = false }
  }, [requestedStationId])

  useEffect(() => {
    setChargers([])
    setSelectedChargerId('')
    if (!selectedStation?.id || !selectedStation.isRegistered) return
    let active = true
    getChargersForStation(selectedStation.id)
      .then(list => {
        if (!active) return
        setChargers(list)
        setSelectedChargerId(list.find((c: any) => c.operationalState === 'OPERATIONAL')?.chargerId || '')
      })
      .catch(() => { if (active) setBookingError('Unable to load chargers for this station.') })
    return () => { active = false }
  }, [selectedStation?.id, selectedStation?.isRegistered])

  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false)
  const [activeReceiptData, setActiveReceiptData] = useState<ReceiptData | null>(null)
  const [modalQrDataUrl, setModalQrDataUrl] = useState<string | null>(null)
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)

  // Battery config: energy needed for the session (for planning display only)
  const energyRequiredKwh = (batterySize * chargeAmount) / 100
  const estimatedHours = Number((energyRequiredKwh / (chargerPower || 50)).toFixed(1))
  // Single-session rate estimates (for the planning readout panel)
  const estimatedCostNormal = energyRequiredKwh * 11.00
  const estimatedCostOffPeak = energyRequiredKwh * 5.80
  const estimatedCostPeak = energyRequiredKwh * 17.80
  const maxSavings = Math.max(0, estimatedCostPeak - estimatedCostOffPeak)
  const peakGridReliefKw = chargerPower
  const sessionCarbonSavedKg = energyRequiredKwh * 0.37

  function toggleBook(key: string) {
    setBooked(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const bookedSlots = Array.from(booked)

  // Each booked slot = chargerPower kW × 1 hour × that slot's tariff rate (₹/kWh)
  // This is the correct model: booking a slot reserves 1 hour of charging at chargerPower kW
  const slotEnergyCostDetails = bookedSlots.map(key => {
    const [d, h] = key.split('-').map(Number)
    const slotInfo = getSlotStatus(h, d)
    const energyKwh = chargerPower * 1 // 1 hour slot
    const cost = energyKwh * (slotInfo?.price || 11.00)
    return { key, h, d, energyKwh, tariff: slotInfo?.price || 11.00, cost, status: slotInfo?.status }
  })

  const totalSlotEnergyKwh = slotEnergyCostDetails.reduce((s, d) => s + d.energyKwh, 0)
  const totalCost = slotEnergyCostDetails.reduce((s, d) => s + d.cost, 0)
  const baseCost = bookedSlots.length * chargerPower * 11.00 // baseline at standard tariff
  const totalSavings = baseCost - totalCost

  const offPeakSlotsBookedCount = slotEnergyCostDetails.filter(
    d => d.status === 'super_offpeak' || d.status === 'discount'
  ).length

  const handleVehicleSelect = (v: typeof POPULAR_VEHICLES[0]) => {
    setSelectedVehicle(v)
    setBatterySize(v.battery)
    setChargerPower(v.maxKw >= 50 ? 50 : 7.4)
  }

  const handleConfirmAndGenerateReceipt = async () => {
    setBookingError(null)
    if (selectedStation?.isRegistered === false) {
      setBookingError('This station is not registered.')
      return
    }
    const pinObj = pincodes.find(p => p.id === selectedStation.pincodeId)
    const bookingId = `BK-IND-${Math.floor(1000 + Math.random() * 9000)}`
    const otp = `${Math.floor(1000 + Math.random() * 9000)}`

    const isOffPeak = offPeakSlotsBookedCount > 0
    // Each booked slot is chargerPower kW × 1 hour
    // totalCost already accumulates each slot's energy cost correctly
    const actualEnergyKwh = bookedSlots.length > 0 ? totalSlotEnergyKwh : energyRequiredKwh
    const netEnergyCost = bookedSlots.length > 0 ? totalCost : energyRequiredKwh * 11.00
    const avgTariff = actualEnergyKwh > 0 ? netEnergyCost / actualEnergyKwh : 11.00
    const discountPct = avgTariff < 11.00 ? Math.round((1 - avgTariff / 11.00) * 100 * 10) / 10 : 0
    const baseRate = 11.00
    const gstInr = netEnergyCost * 0.18
    const grandTotalInr = netEnergyCost + gstInr

    const receipt: ReceiptData = {
      invoiceType: 'SLOT_BOOKING',
      bookingId,
      invoiceNo: `MPPKVVCL/SLOT/2026/${bookingId}`,
      userName: user?.name || 'Palash Sharma',
      userEmail: user?.email || 'palash.sharma@example.com',
      userId: user?.id || 'USR-MP09-8821',
      userPhone: '+91 98260 41189',
      vehicleModel: selectedVehicle.name,
      vehicleRegNo: 'MP 09 CZ 4482',
      batterySizeKwh: batterySize,
      chargerSpeedKw: chargerPower,
      portType: selectedVehicle.port,
      bayNumber: 'Bay #03 (150kW Ultra-Fast CCS-2)',
      chargeRequirementPct: chargeAmount,
      stationName: selectedStation.name,
      stationOperator: selectedStation.operator,
      stationArea: pinObj?.area || 'Indore Urban',
      stationPincode: pinObj?.pincode || '452001',
      date: 'Today, 28 Aug 2026',
      timeSlot: bookedSlots.length > 0 ? `${bookedSlots.map(s => `${s.split('-')[1]}:00`).join(', ')}` : '21:30 - 22:30 (Off-Peak)',
      energyKwh: actualEnergyKwh,
      baseRatePerKwh: baseRate,
      discountPct,
      discountLabel: discountPct > 0 ? `Off-Peak Smart Tariff (−${discountPct}%)` : 'Standard Feeder Tariff',
      totalAmountInr: netEnergyCost,
      gstInr,
      grandTotalInr,
      paymentMode: 'ChargeSense FastPay / Instant UPI Escrow',
      transactionRef: `RES-${bookingId}-MPPKVVCL-GATEWAY`,
      otp,
      carbonSavedKg: sessionCarbonSavedKg,
      gridPeakReliefKw: peakGridReliefKw,
      vercelUrl: typeof window !== 'undefined' ? window.location.origin : 'https://chargesense-ai.vercel.app',
      vercelDeploymentId: 'dpl_chargesense_v2_prod',
      clerkUserId: user?.id || 'clerk_driver_usr_01',
      clerkAuthStatus: 'CLERK_SESSION_VERIFIED',
      mongoBookingRef: `MDB_COLL_BK_${bookingId}`
    }

    // Persist to MongoDB via Vercel Serverless Function & Local Storage
    const timeSlotStr = bookedSlots.length > 0 ? `${bookedSlots.map(s => `${s.split('-')[1]}:00`).join(', ')}` : '21:30 - 22:30'
    const bookingRes = await createBooking({
      id: bookingId,
      bookingId,
      userId: user?.id || 'usr_driver_01',
      stationId: selectedStation.id,
      stationName: selectedStation.name,
      chargerId: selectedChargerId || undefined,
      operator: selectedStation.operator,
      area: selectedStation.city || pinObj?.area || 'Indore Urban',
      pincode: pinObj?.pincode || '452001',
      chargerType: selectedVehicle.port,
      portType: selectedVehicle.port,
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 3600000).toISOString(),
      timeSlot: timeSlotStr,
      date: 'Today, 28 Aug 2026',
      totalPrice: grandTotalInr,
      estimatedCost: grandTotalInr,
      energyKwh: actualEnergyKwh,
      vehicleModel: selectedVehicle.name,
      batterySizeKwh: batterySize,
      chargerSpeedKw: chargerPower,
      chargeRequirementPct: chargeAmount,
      otp,
      isOffPeak,
      status: 'CONFIRMED'
    })

    if (!bookingRes.success) {
      setBookingError(bookingRes.error || 'Unable to confirm booking for this slot.')
      return
    }

    setActiveReceiptData(receipt)
    setIsReceiptModalOpen(true)

    const qrPayload = JSON.stringify({
      authority: 'MPPKVVCL-INDORE-DISCOM',
      service: 'ChargeSense-AI-SmartGrid',
      docType: 'TAX_INVOICE_AND_EV_PASS',
      invoiceNo: `MPPKVVCL/EV/2026/${bookingId}`,
      bookingId,
      driver: { id: user?.id || 'usr_driver_01', name: user?.name || 'Palash Sharma', email: user?.email || 'palash.sharma@example.com' },
      vehicle: { model: selectedVehicle.name, pack: `${batterySize} kWh`, connector: selectedVehicle.port, target: `+${chargeAmount}% SoC` },
      station: { name: selectedStation.name, operator: selectedStation.operator, pincode: pinObj?.pincode || '452001', bay: 'Bay #03 (150kW FastCharge)' },
      slot: { date: 'Today, 28 Aug 2026', time: bookedSlots.length > 0 ? `${bookedSlots.map(s => `${s.split('-')[1]}:00`).join(', ')}` : '21:30 - 22:30 (Off-Peak)', otp },
      billing: { grandTotal: `INR ${grandTotalInr.toFixed(2)}`, hsnSacCode: '998714' },
      digitalSignature: `SHA256:MPPKVVCL${bookingId}VERIFIED`,
      issuedAt: new Date().toISOString(),
    })

    QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'H',
      margin: 1,
      width: 280,
      color: { dark: '#064e3b', light: '#ffffff' }
    }).then(url => setModalQrDataUrl(url)).catch(err => console.error(err))
  }

  const handleDownloadPdf = async () => {
    if (!activeReceiptData) return
    setIsDownloadingPdf(true)
    try {
      const { downloadBookingReceiptPdf } = await import('../lib/pdf-receipt')
      await downloadBookingReceiptPdf(activeReceiptData)
    } catch (e) {
      console.error(e)
    } finally {
      setIsDownloadingPdf(false)
    }
  }

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  if (!selectedStation || stationLoading) {
    return <div className="p-8 border border-slate-200 rounded-2xl bg-white space-y-3">
      <p className="text-sm font-semibold text-slate-700">{stationLoading ? 'Loading selected charging station…' : stationError}</p>
      {!stationLoading && <Link to="/booking" className="text-sm text-emerald-700 font-bold">Choose another charging station</Link>}
    </div>
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      
      {/* Header */}
      <motion.div variants={item} className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold uppercase tracking-wider">
              MPPKVVCL Green Demand Response
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space flex items-center gap-2">
            <Calendar className="text-emerald-600" /> Smart Slot Booking & Tax Invoices
          </h1>
          <p className="text-slate-600 text-sm mt-1 max-w-2xl">
            Configure vehicle battery specifications, reserve guaranteed charging slots in Indore, and generate downloadable official PDF receipts with digital QR passes.
          </p>
        </div>
        
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 max-w-sm flex gap-2.5 shadow-sm">
          <AlertCircle className="shrink-0 text-amber-600 mt-0.5" size={16} />
          <span>
            <strong>MPPKVVCL Dynamic RL Protocol:</strong> Peak surge (₹17.80/kWh) active 6:00 PM – 10:00 PM. Midday super off-peak window (11:00 AM – 3:00 PM) gives <strong>47.3% discount (₹5.80/kWh)</strong>.
          </span>
        </div>
      </motion.div>

      {/* Main Grid: Left Interactive Calendar + Right Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Slot Grid (2 cols) */}
        <motion.div variants={item} className="lg:col-span-2 rounded-3xl p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Book Flexible Charging Window</h2>
              <p className="text-slate-500 text-xs mt-0.5">
                Station hours: {openTime} – {closeTime} · Choose any non-overlapping start &amp; end time
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <select
                disabled={holding || payingDemo}
                value={selectedStation.id}
                onChange={e => {
                  setSearchParams({ stationId: e.target.value })
                  setPendingBooking(null)
                  setBookingError(null)
                }}
                className="px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 font-bold shadow-sm max-w-xs"
              >
                {stations.filter(s => s.isRegistered !== false || s.id === selectedStation.id).map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.isRegistered === false ? '(Unregistered)' : `(${s.totalChargers ?? s.portCount ?? 4} Chargers)`}
                  </option>
                ))}
              </select>

              {selectedStation?.isRegistered !== false && chargers.length > 0 && (
                <select
                  value={selectedChargerId}
                  onChange={e => {
                    setSelectedChargerId(e.target.value)
                    setPendingBooking(null)
                  }}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-semibold shadow-sm"
                >
                  {chargers.map((c: any) => (
                    <option key={c.chargerId} value={c.chargerId} disabled={c.operationalState !== 'OPERATIONAL'}>
                      {c.name} · {c.powerKw}kW ({c.operationalState})
                    </option>
                  ))}
                </select>
              )}

              <input
                type="date"
                value={selectedDate}
                min={new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)}
                onChange={e => {
                  setSelectedDate(e.target.value)
                  setPendingBooking(null)
                }}
                className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-semibold shadow-sm"
              />
            </div>
          </div>

          {bookingError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{bookingError}</span>
            </div>
          )}

          {selectedStation?.isRegistered === false ? (
            <div className="relative rounded-2xl border border-slate-200 p-10 text-center bg-slate-100/80 backdrop-blur-md">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">This station is not registered.</h3>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
                Slot booking is locked for unregistered directory stations. Please choose a registered partner station.
              </p>
            </div>
          ) : (
            <>
              {/* Charger availability grid (2-slot tall squares per charger) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800">
                    Charger Availability Grid ({selectedDate} · {openTime} – {closeTime})
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Available
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> P = Pending
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> ✓ = Confirmed
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-60 overflow-y-auto pr-1">
                  <div className="inline-block min-w-full space-y-2">
                    {/* Hour Headers */}
                    <div className="flex items-center gap-2 sticky top-0 bg-slate-50 py-1 z-10">
                      <div className="w-36 shrink-0 text-[10px] font-bold uppercase text-slate-500">
                        Charger (Watts)
                      </div>
                      {scheduleHours.map((h) => (
                        <div
                          key={h}
                          className="w-16 shrink-0 text-center text-[10px] font-mono font-bold text-slate-500"
                        >
                          {String(h).padStart(2, '0')}:00
                        </div>
                      ))}
                    </div>

                    {/* Charger Rows */}
                    {chargers.length === 0 && <p className="text-xs text-slate-500 py-3">No charger details are available for this station.</p>}
                    {chargers.map((ch: any) => {
                      const isMaint = ch.operationalState !== 'OPERATIONAL'
                      return (
                        <div key={ch.chargerId} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => !isMaint && setSelectedChargerId(ch.chargerId)}
                            className={`w-36 shrink-0 text-left px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                              selectedChargerId === ch.chargerId
                                ? 'bg-emerald-600 border-emerald-700 text-white'
                                : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-300'
                            }`}
                          >
                            <div className="truncate">{ch.name}</div>
                            <div className="text-[10px] opacity-80 font-mono">
                              {ch.powerKw} kW {isMaint ? '· MAINT' : ''}
                            </div>
                          </button>

                          {scheduleHours.map((h) => {
                            const isPast = midnightMs + (h + 1) * 3600000 <= nowTick
                            const match = slotByCharger.get(ch.chargerId)?.get(h) ?? slotByCharger.get('*')?.get(h)

                            const isPending = match?.status === 'PENDING'
                            const isConfirmed = match && match.status !== 'PENDING'
                            const isSelectedCell =
                              selectedChargerId === ch.chargerId &&
                              toMins(startTimeStr) < (h + 1) * 60 &&
                              toMins(endTimeStr) > h * 60 &&
                              withinStationHours &&
                              !overlapsExisting

                            const disabled = isMaint || isPast || Boolean(match)
                            const slotRate = Math.max(selectedStation?.minPricePerKwh ?? 10, tariffRates[h] ?? 11)

                            return (
                              <button
                                key={h}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                  setSelectedChargerId(ch.chargerId)
                                  setStartTimeStr(`${String(h).padStart(2, '0')}:00`)
                                  const nextH = Math.min(closeHour, h + 1)
                                  setEndTimeStr(nextH >= 24 ? '23:59' : `${String(nextH).padStart(2, '0')}:00`)
                                  setBookingError(null)
                                  setPendingBooking(null)
                                  setConfirmedBooking(null)
                                }}
                                className={`w-16 h-14 shrink-0 rounded-xl border flex flex-col items-center justify-center text-[11px] font-mono font-bold transition-all ${
                                  isConfirmed
                                    ? 'bg-blue-50 border-blue-200 text-blue-700 cursor-not-allowed'
                                    : isPending
                                      ? 'bg-amber-50 border-amber-200 text-amber-700 cursor-not-allowed'
                                      : disabled
                                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                        : isSelectedCell
                                          ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm cursor-pointer'
                                          : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50 cursor-pointer'
                                }`}
                                title={
                                  isConfirmed
                                    ? 'Confirmed Booking'
                                    : isPending
                                      ? 'Pending Hold'
                                      : isPast
                                        ? 'Past Slot'
                                        : `Select ${ch.name} (${String(h).padStart(2, '0')}:00–${String(h + 1).padStart(2, '0')}:00)`
                                }
                              >
                                {isConfirmed ? (
                                  <span className="text-sm font-black">✓</span>
                                ) : isPending ? (
                                  <span className="text-sm font-black">P</span>
                                ) : (
                                  <>
                                    <span
                                      className={`w-2 h-2 rounded-full mb-0.5 ${
                                        isSelectedCell ? 'bg-white' : isPast ? 'bg-slate-300' : 'bg-emerald-500'
                                      }`}
                                    />
                                    <span>₹{Math.round(slotRate)}</span>
                                  </>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Flexible Start & End Time Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Start Time (within {openTime} – {closeTime})
                  </label>
                  <input
                    type="time"
                    value={startTimeStr}
                    min={openTime}
                    max={closeTime}
                    onChange={(e) => setStartTimeStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    End Time (flexible duration)
                  </label>
                  <input
                    type="time"
                    value={endTimeStr}
                    min={openTime}
                    max={closeTime}
                    onChange={(e) => setEndTimeStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              {!pendingBooking && (!withinStationHours || isPastWindow || overlapsExisting) && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                  {!withinStationHours
                    ? `Selected time must be within station hours (${openTime} – ${closeTime}) with End Time after Start Time.`
                    : isPastWindow
                      ? 'Selected time window has already passed.'
                      : 'Selected time overlaps an existing reservation on this charger.'}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-600 space-y-1">
                  <div>
                    <strong>Prototype Booking Amount:</strong>{' '}
                    <span className="text-emerald-700 font-extrabold">₹50</span>{' '}
                    <span className="text-[11px] text-slate-500">(Simulated prototype hold — no real money collected)</span>
                  </div>
                  <div>
                    Duration: <strong>{durationMinutes} min</strong> · Locked Tariff:{' '}
                    <strong>₹{Math.max(selectedStation.minPricePerKwh ?? 10, rlRatePerKwh).toFixed(2)}/kWh</strong>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={holding || !selectedChargerId || !withinStationHours || isPastWindow || overlapsExisting || Boolean(pendingBooking)}
                  onClick={async () => {
                    setBookingError(null)
                    const chargerObj = chargers.find((c: any) => c.chargerId === selectedChargerId)
                    const powerKw = chargerObj?.powerKw || selectedStation.powerKw || 60
                    const lockedRate = Math.max(selectedStation.minPricePerKwh ?? 10, rlRatePerKwh)
                    const estEnergy = Math.max(1, Math.round(powerKw * (durationMinutes / 60) * 100) / 100)
                    const bookingId = `CSAI-${Date.now()}`
                    setHolding(true)
                    const res = await createBooking({
                      bookingId,
                      userId: user?.id || 'usr_driver_01',
                      stationId: selectedStation.id,
                      stationName: selectedStation.name,
                      chargerId: selectedChargerId || undefined,
                      operator: selectedStation.operator,
                      area: selectedStation.city || 'Indore',
                      pincode: selectedStation.pincode,
                      batterySizeKwh: batterySize,
                      chargeRequirementPct: chargeAmount,
                      chargerType: chargerObj?.connectorType || 'CCS2',
                      portType: chargerObj?.name || 'Charger #1',
                      startTime: startDateObj.toISOString(),
                      endTime: endDateObj.toISOString(),
                      timeSlot: `${startTimeStr}–${endTimeStr}`,
                      date: selectedDate,
                      totalPrice: Math.round(estEnergy * lockedRate * 100) / 100,
                      energyKwh: estEnergy,
                      vehicleModel: user?.vehicleModel || selectedVehicle.name,
                      chargerSpeedKw: powerKw,
                      holdPending: true,
                    }).finally(() => setHolding(false))
                    if (!res.success) {
                      setBookingError(res.error || 'Time window could not be held.')
                      return
                    }
                    const bk = res.data
                    setConfirmedBooking(null)
                    setPendingBooking({
                      bookingId: bk.bookingId || bookingId,
                      stationName: selectedStation.name,
                      chargerName: chargerObj?.name || 'Charger #1',
                      slotLabel: `${selectedDate} · ${startTimeStr}–${endTimeStr}`,
                      lockedRate: Number(bk.tariffSnapshot?.ratePerKwh) || lockedRate,
                      holdExpiresAt: new Date(bk.otpExpiresAt || Date.now() + 10 * 60 * 1000),
                    })
                  }}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Clock size={15} /> Reserve &amp; Hold Time
                </button>
              </div>

              {pendingBooking && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-amber-900">
                      Pending Hold Created: {pendingBooking.bookingId} ({pendingBooking.chargerName})
                    </span>
                    <span className="text-[11px] font-semibold text-amber-800">
                      {pendingBooking.slotLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Prototype Demo Booking Amount: <strong>₹50</strong> (Simulates payment for prototype; no real money is collected). Complete demo payment to confirm your booking and receive your 4-digit OTP.
                  </p>
                  <button
                    type="button"
                    disabled={payingDemo}
                    onClick={async () => {
                      setBookingError(null)
                      setPayingDemo(true)
                      try {
                        const confirmed = await completeDemoPayment(pendingBooking.bookingId)
                        setConfirmedBooking({
                          bookingId: confirmed.bookingId || pendingBooking.bookingId,
                          stationName: pendingBooking.stationName,
                          chargerName: pendingBooking.chargerName,
                          slotLabel: pendingBooking.slotLabel,
                          otp: confirmed.otp || '----',
                          otpValidFrom: new Date(confirmed.otpValidFrom || startDateObj),
                          otpExpiresAt: new Date(confirmed.otpExpiresAt || startDateObj.getTime() + 15 * 60 * 1000),
                          lockedRate: Number(confirmed.tariffSnapshot?.ratePerKwh) || pendingBooking.lockedRate,
                          status: 'CONFIRMED',
                        })
                        setPendingBooking(null)
                      } catch (err: any) {
                        setBookingError(err?.response?.data?.message || 'Unable to complete demo payment.')
                      } finally {
                        setPayingDemo(false)
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                  >
                    {payingDemo ? 'Completing Demo Payment...' : 'Complete Demo Payment (₹50)'}
                  </button>
                </div>
              )}

              {confirmedBooking && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900">
                      {confirmedBooking.status === 'ACTIVE' ? 'Charging in progress' : 'Booking Confirmed'}: {confirmedBooking.bookingId} ({confirmedBooking.stationName} · {confirmedBooking.chargerName})
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-800">
                      {confirmedBooking.slotLabel} · Locked ₹{confirmedBooking.lockedRate.toFixed(2)}/kWh
                    </span>
                  </div>
                  {confirmedBooking.status === 'CONFIRMED' && <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-200/80">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-emerald-700">One-Time Session Start OTP</div>
                      <div className="text-2xl font-black tracking-[0.35em] text-slate-900 font-mono mt-0.5">
                        {confirmedBooking.otp}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase font-bold text-emerald-700">OTP Validity</div>
                      <div className="font-bold text-slate-800 mt-0.5">
                        {nowTick < confirmedBooking.otpValidFrom.getTime()
                          ? `Activates at ${confirmedBooking.otpValidFrom.toLocaleTimeString()}`
                          : nowTick <= confirmedBooking.otpExpiresAt.getTime()
                            ? `Expires in ${Math.floor((confirmedBooking.otpExpiresAt.getTime() - nowTick) / 60000)}m ${Math.floor(((confirmedBooking.otpExpiresAt.getTime() - nowTick) % 60000) / 1000)}s`
                            : 'Expired (15-min no-show window elapsed)'}
                      </div>
                    </div>
                  </div>}
                </div>
              )}
            </>
          )}
        </motion.div>

        {/* Right Hand: EV Charge Cost Calculator */}
        <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-slate-50 border border-slate-200 shadow-sm space-y-5 flex flex-col justify-between">
          <form onSubmit={handleCalculateChargeCost} className="space-y-4">
            <div>
              <h2 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
                <Sparkles size={18} className="text-emerald-600" /> EV Charge Cost Calculator
              </h2>
              <p className="text-slate-500 text-xs mt-0.5">
                Estimate charging cost using live RL-predicted per-unit rate
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Battery Capacity (kWh)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  required
                  value={calcBatteryInput}
                  onChange={(e) => setCalcBatteryInput(e.target.value)}
                  placeholder="e.g. 40.5"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Battery Before (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={calcBeforePct}
                    onChange={(e) => setCalcBeforePct(e.target.value)}
                    placeholder="20"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Battery After (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={calcAfterPct}
                    onChange={(e) => setCalcAfterPct(e.target.value)}
                    placeholder="80"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Per-Unit Rate (₹/kWh · RL Predicted)
                </label>
                <input
                  type="text"
                  readOnly
                  value={`₹${rlRatePerKwh.toFixed(2)} / kWh (DQN-Tariff-v3)`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 font-bold cursor-default"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
            >
              Calculate
            </button>
          </form>

          {calcResult && (
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 space-y-2 text-xs shadow-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Energy Required:</span>
                <span className="font-bold text-slate-900">{calcResult.energyKwh.toFixed(2)} kWh</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">RL Per-Unit Rate:</span>
                <span className="font-bold text-slate-900">₹{calcResult.ratePerKwh.toFixed(2)} / kWh</span>
              </div>
              <div className="border-t border-slate-100 pt-2 flex justify-between text-sm font-extrabold text-emerald-700">
                <span>Estimated Total Cost:</span>
                <span>₹{calcResult.totalCostInr.toFixed(2)}</span>
              </div>
            </div>
          )}
        </motion.div>

      </div>

      {/* Official Booking Receipt & Tax Invoice Modal */}
      <AnimatePresence>
        {isReceiptModalOpen && activeReceiptData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="w-full max-w-2xl bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-2xl">
                    <CheckCircle2 size={22} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                      Official Booking Receipt & Tax Invoice
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">
                        VERIFIED
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">Issued by MPPKVVCL Smart EV Infrastructure Hub, Indore</p>
                  </div>
                </div>
                
                <button
                  onClick={() => setIsReceiptModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                
                {/* Booking ID & Fast-Entry Banner with QR Pass */}
                <div className="p-5 bg-emerald-50/60 rounded-3xl border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="space-y-1.5 text-left w-full sm:w-auto">
                    <span className="text-[10px] text-emerald-700 uppercase font-bold tracking-wider flex items-center gap-1">
                      <Sparkles size={11} /> MPPKVVCL Verified Booking
                    </span>
                    <div className="text-xl font-extrabold text-slate-900 font-mono">{activeReceiptData.bookingId}</div>
                    <div className="text-slate-600 text-xs">{activeReceiptData.stationName}</div>
                    <div className="text-emerald-700 font-bold text-xs">{activeReceiptData.timeSlot} • {activeReceiptData.date}</div>
                  </div>

                  {modalQrDataUrl && (
                    <div className="p-3 bg-white rounded-2xl flex flex-col items-center justify-center gap-1.5 shadow-md border border-slate-200 shrink-0">
                      <img 
                        src={modalQrDataUrl} 
                        alt="Scannable QR Pass" 
                        className="w-28 h-28 rounded-lg"
                      />
                      <span className="text-[10px] text-slate-900 font-bold font-mono">OTP: {activeReceiptData.otp}</span>
                    </div>
                  )}
                </div>

                {/* Identity & Vehicle Config Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Driver Identity */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                      Driver Identity Details
                    </span>
                    <div className="space-y-1 text-slate-700">
                      <div>Name: <strong className="text-slate-900">{activeReceiptData.userName}</strong></div>
                      <div>Email: <span className="text-slate-500">{activeReceiptData.userEmail}</span></div>
                      <div>Driver ID: <span className="text-slate-500 font-mono">{activeReceiptData.userId}</span></div>
                    </div>
                  </div>

                  {/* Vehicle Configuration */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                      Vehicle & Charger Specs
                    </span>
                    <div className="space-y-1 text-slate-700">
                      <div>Model: <strong className="text-slate-900">{activeReceiptData.vehicleModel}</strong></div>
                      <div>Battery: <span className="text-slate-500">{activeReceiptData.batterySizeKwh} kWh</span></div>
                      <div>Connector: <span className="text-emerald-700 font-bold">{activeReceiptData.portType}</span></div>
                    </div>
                  </div>
                </div>

                {/* Station & Billing Details */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                    Station Location & Financial Invoice
                  </span>
                  
                  <div className="grid grid-cols-2 gap-2 text-slate-700 pb-3 border-b border-slate-200 font-mono text-[11px]">
                    <div>Station: <strong className="text-slate-900 block">{activeReceiptData.stationName}</strong></div>
                    <div>Area / Pincode: <span className="text-slate-500 block">{activeReceiptData.stationArea} ({activeReceiptData.stationPincode})</span></div>
                    <div>Date: <span className="text-slate-500 block">{activeReceiptData.date}</span></div>
                    <div>Allocated Bay: <span className="text-emerald-700 block font-bold">Bay #03 (150kW FastCharge)</span></div>
                  </div>

                  <div className="space-y-1.5 pt-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Energy Quota ({activeReceiptData.energyKwh.toFixed(1)} kWh):</span>
                      <span className="text-slate-900 font-mono font-bold">₹{activeReceiptData.totalAmountInr.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>MPPKVVCL TOU Rebate Discount:</span>
                      <span className="font-bold font-mono">−20% Applied</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">GST (18%):</span>
                      <span className="text-slate-900 font-mono font-bold">₹{activeReceiptData.gstInr.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200">
                      <span className="text-slate-900">Total Amount Paid:</span>
                      <span className="text-emerald-700 font-mono font-extrabold text-base">₹{activeReceiptData.grandTotalInr.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Modal Footer Actions */}
              <div className="p-5 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
                <Link
                  to="/user/bookings"
                  onClick={() => setIsReceiptModalOpen(false)}
                  className="text-xs text-emerald-700 hover:underline flex items-center gap-1 font-bold"
                >
                  View My Passes & Bookings <ArrowRight size={13} />
                </Link>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => setIsReceiptModalOpen(false)}
                    className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold"
                  >
                    Close
                  </button>

                  <button
                    onClick={handleDownloadPdf}
                    disabled={isDownloadingPdf}
                    className="flex-1 sm:flex-none px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm flex items-center justify-center gap-2"
                  >
                    <Download size={15} />
                    {isDownloadingPdf ? 'Generating PDF Receipt...' : 'Download Official PDF Receipt'}
                  </button>
                </div>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  )
}
