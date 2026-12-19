import { pollVisible } from '../lib/poll'
import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Calendar, Clock, Zap, MapPin, QrCode, CheckCircle2, 
  ArrowRight, IndianRupee, ShieldCheck, Car, AlertCircle, Trash2,
  Download, FileText, Loader2, Copy, Check, Sparkles
} from 'lucide-react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { useAuth } from '../context/AuthContext'
import type { ReceiptData } from '../lib/pdf-receipt'
import { getBookings, getDriverProfile, getInvoicesFromDb, getStationById, updateBookingStatus } from '../services/apiService'

interface BookingPass {
  id: string
  stationId: string
  chargerId?: string
  chargerType?: string
  stationName: string
  operator: string
  area: string
  pincode: string
  date: string
  timeSlot: string
  startTime?: string
  endTime?: string
  sessionStartedAt?: string
  sessionEndedAt?: string
  startingMeterKwh?: number
  endingMeterKwh?: number
  lockedRate: number
  vehicleModel: string
  batterySizeKwh: number
  chargerSpeedKw: number
  portType: string
  chargeRequirementPct: number
  estimatedCost: number
  energyKwh: number
  status: 'PENDING' | 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED_NO_SHOW'
  otp: string
  isOffPeak: boolean
  prototypeBookingFeeInr: number
  mongoBookingRef?: string
}

export default function UserBookings() {
  const { user } = useAuth()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null)
  const [copiedOtp, setCopiedOtp] = useState(false)
  const [isLoadingBookings, setIsLoadingBookings] = useState(true)
  const [dbInvoices, setDbInvoices] = useState<any[]>([])

  const [bookingError, setBookingError] = useState('')
  const [bookings, setBookings] = useState<BookingPass[]>([])
  const [selectedPass, setSelectedPass] = useState<BookingPass | null>(null)

  const requestId = useRef(0)
  const loadAllBookings = async () => {
    const id = ++requestId.current
    try {
      const [remote, invoices] = await Promise.all([getBookings(user?.id), getInvoicesFromDb()])
      if (id !== requestId.current) return
      const invoiceById = new Map<string, any>(invoices.map((inv: any) => [inv.bookingId, inv]))
      let cached: any[] = []
      try { cached = JSON.parse(localStorage.getItem('chargesense_user_bookings') || '[]') } catch { /* optional OTP cache */ }
      const normalized: BookingPass[] = remote.map((b: any) => {
        const id = b.bookingId || b.id || String(b._id)
        const invoice = invoiceById.get(id)
        const local = cached.find(c => (c.bookingId || c.id) === id && c.userId === b.userId)
        const otp = b.status === 'CONFIRMED' && !b.otpConsumed && (!b.otpExpiresAt || new Date(b.otpExpiresAt).getTime() > Date.now()) ? (local?.otp || '') : ''
        return {
          id, stationId: b.stationId, chargerId: b.chargerId, chargerType: b.chargerType,
          stationName: b.stationName, operator: b.operator || 'MPPKVVCL EV Network', area: b.area || 'Indore', pincode: b.pincode || '',
          date: b.date || (b.startTime ? new Date(b.startTime).toLocaleDateString('en-IN') : ''), timeSlot: b.timeSlot || '',
          startTime: b.startTime, endTime: b.endTime, sessionStartedAt: b.sessionStartedAt, sessionEndedAt: b.sessionEndedAt,
          startingMeterKwh: b.startingMeterKwh, endingMeterKwh: b.endingMeterKwh,
          lockedRate: Number(invoice?.unitPriceInr ?? b.tariffSnapshot?.ratePerKwh ?? (b.energyKwh > 0 ? b.totalPrice / b.energyKwh : 0)),
          vehicleModel: b.vehicleModel || user?.vehicleModel || '', batterySizeKwh: Number(b.batterySizeKwh) || 0,
          chargerSpeedKw: Number(b.chargerSpeedKw) || 0, portType: b.portType || b.chargerType || '',
          chargeRequirementPct: Number(b.chargeRequirementPct) || 0, estimatedCost: Number(invoice?.totalInr ?? b.totalPrice ?? b.estimatedCost ?? 0),
          energyKwh: Number(invoice?.energyKwh ?? b.energyKwh ?? 0), status: b.status,
          otp, isOffPeak: Boolean(b.isOffPeak), prototypeBookingFeeInr: Number(b.prototypeBookingFeeInr ?? 0),
          mongoBookingRef: b._id ? String(b._id) : undefined,
        }
      })
      setBookings(normalized)
      setDbInvoices(invoices)
      setSelectedPass(prev => {
        const next = normalized.find(b => b.id === prev?.id) || normalized[0] || null
        // Keep the QR code intact when a poll returned the same pass.
        return JSON.stringify(prev) === JSON.stringify(next) ? prev : next
      })
      setBookingError('')
    } catch {
      if (id === requestId.current) setBookingError('Unable to load your bookings. Please retry.')
    } finally {
      if (id === requestId.current) setIsLoadingBookings(false)
    }
  }

  useEffect(() => {
    setIsLoadingBookings(true)
    setBookings([])
    setSelectedPass(null)
    const stop = pollVisible(loadAllBookings, 5000)
    window.addEventListener('chargesense_booking_created', loadAllBookings)
    return () => {
      requestId.current++
      stop()
      window.removeEventListener('chargesense_booking_created', loadAllBookings)
    }
  }, [user?.id])

  useEffect(() => {
    if (!selectedPass || selectedPass.status !== 'CONFIRMED' || !selectedPass.otp) {
      setQrCodeDataUrl(null)
      return
    }

    const payload = JSON.stringify({
      authority: 'MPPKVVCL-INDORE-DISCOM',
      service: 'ChargeSense-AI-SmartGrid',
      docType: 'TAX_INVOICE_AND_EV_PASS',
      invoiceNo: `MPPKVVCL/SLOT/${new Date().getFullYear()}/${selectedPass.id}`,
      bookingId: selectedPass.id,
      driver: {
        id: user?.id, name: user?.name, email: user?.email,
      },
      vehicle: {
        model: selectedPass.vehicleModel,
        pack: `${selectedPass.batterySizeKwh} kWh`,
        connector: selectedPass.portType,
        target: `+${selectedPass.chargeRequirementPct}% SoC`,
      },
      station: {
        name: selectedPass.stationName,
        operator: selectedPass.operator,
        pincode: selectedPass.pincode,
        bay: selectedPass.portType,
        chargerId: selectedPass.chargerId,
      },
      slot: {
        date: selectedPass.date,
        time: selectedPass.timeSlot,
        otp: selectedPass.otp,
      },
      billing: {
        energyBooked: `${selectedPass.energyKwh} kWh`,
        grandTotal: `INR ${selectedPass.estimatedCost}`,
        hsnSacCode: '998714',
      },
      issuedAt: new Date().toISOString(),
    })

    QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'H',
      margin: 1,
      width: 320,
      color: {
        dark: '#064e3b',
        light: '#ffffff'
      }
    }).then(url => {
      setQrCodeDataUrl(url)
    }).catch(err => {
      console.error('Failed to generate visual QR code:', err)
    })
  }, [selectedPass, user])

  const handleCopyOtp = (otp: string) => {
    navigator.clipboard.writeText(otp)
    setCopiedOtp(true)
    setTimeout(() => setCopiedOtp(false), 2000)
  }

  const cancelBooking = async (id: string) => {
    try {
      await updateBookingStatus(id, 'CANCELLED', 'Cancelled by driver')
      await loadAllBookings()
    } catch (error: any) {
      setBookingError(error?.response?.data?.message || 'Unable to cancel the booking.')
    }
  }

  const handleDownloadReceipt = async (b: BookingPass) => {
    setDownloadingId(b.id)
    setBookingError('')
    try {
      const [profile, station, invoices] = await Promise.all([
        getDriverProfile().catch(() => null),
        b.stationId ? getStationById(b.stationId).catch(() => null) : Promise.resolve(null),
        getInvoicesFromDb(b.id),
      ])
      const invoice = invoices.find((inv: any) => inv.bookingId === b.id)
      const final = b.status === 'COMPLETED'
      if (final && !invoice) throw new Error('The completed-session invoice is not available yet. Please retry.')
      const subtotal = Number(invoice?.subtotalInr ?? b.estimatedCost)
      const taxRate = Number(invoice?.taxRatePct ?? 18)
      const tax = Number(invoice?.taxInr ?? Math.round(subtotal * taxRate) / 100)
      const credit = Number(invoice?.demoBookingCreditInr ?? (b.status === 'CONFIRMED' || b.status === 'ACTIVE' ? b.prototypeBookingFeeInr : 0))
      const total = Number(invoice?.totalInr ?? Math.max(0, Math.round((subtotal + tax - credit) * 100) / 100))
      const start = final ? b.sessionStartedAt : b.startTime
      const end = final ? b.sessionEndedAt : b.endTime
      const duration = start && end ? Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000)) : undefined
      const receipt: ReceiptData = {
        invoiceType: 'SLOT_BOOKING', billingKind: final ? 'FINAL' : 'ESTIMATE', billingStatus: invoice?.status || b.status,
        bookingId: b.id, invoiceNo: invoice?.invoiceNumber, issuedAt: invoice?.issuedAt,
        userName: profile?.name || user?.name || '', userEmail: profile?.email || user?.email || '', userId: user?.id || '',
        userPhone: profile?.phone, vehicleModel: b.vehicleModel, vehicleRegNo: profile?.numberPlate,
        batterySizeKwh: b.batterySizeKwh, chargerSpeedKw: b.chargerSpeedKw, portType: b.portType, chargerId: b.chargerId, connectorType: b.chargerType,
        bayNumber: b.portType, chargeRequirementPct: b.chargeRequirementPct, stationId: b.stationId,
        stationName: b.stationName, stationOperator: b.operator, stationArea: b.area,
        stationAddress: station?.address, stationPincode: station?.pincode || b.pincode,
        date: b.date, timeSlot: b.timeSlot, scheduledStart: b.startTime, scheduledEnd: b.endTime,
        sessionStartedAt: b.sessionStartedAt, sessionEndedAt: b.sessionEndedAt, durationMinutes: duration,
        startingMeterKwh: b.startingMeterKwh, endingMeterKwh: b.endingMeterKwh,
        energyKwh: Number(invoice?.energyKwh ?? b.energyKwh), baseRatePerKwh: Number(invoice?.unitPriceInr ?? b.lockedRate),
        discountPct: 0, discountLabel: 'Locked booking tariff', totalAmountInr: subtotal,
        gstInr: tax, taxRatePct: taxRate, bookingCreditInr: credit, grandTotalInr: total,
        paymentMode: 'Prototype payment simulation', transactionRef: b.id, mongoBookingRef: b.mongoBookingRef,
      }
      const { downloadBookingReceiptPdf } = await import('../lib/pdf-receipt')
      await downloadBookingReceiptPdf(receipt)
    } catch (error: any) {
      setBookingError(error?.message || 'Unable to create invoice.')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <div className="space-y-6 bg-white text-slate-900 pb-16">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-slate-50 border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold flex items-center gap-1">
              <ShieldCheck size={13} className="text-emerald-600" /> Driver Pass & Tax Invoices
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">
            My Charging Passes & Slot Bookings
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
            Active reservations, scannable QR identity passes, and official MPPKVVCL Discom GST Tax Invoices.
          </p>
        </div>

        <Link
          to="/booking"
          className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm shrink-0"
        >
          <Zap size={15} /> Book New Charging Slot
        </Link>
      </div>

      {/* Grid: Passes List + Digital QR Pass Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Bookings List (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar size={16} className="text-emerald-600" /> All Charging Reservations
          </h3>

          {bookingError && <div role="alert" className="text-xs text-red-700 bg-red-50 p-3 rounded-xl">{bookingError}</div>}
          {isLoadingBookings ? <p className="text-sm text-slate-500">Loading your bookings…</p> : bookings.length === 0 ? (
            <div className="p-12 text-center bg-slate-50 border border-slate-200 rounded-3xl space-y-3">
              <Car size={36} className="mx-auto text-slate-400" />
              <h4 className="text-sm font-bold text-slate-900">No Active Bookings</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                You have not booked any charging sessions. Find the nearest station in Indore and reserve a slot.
              </p>
              <Link
                to="/user/nearest"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs"
              >
                Find Nearest Charger <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            bookings.map((b) => {
              const isSelected = selectedPass?.id === b.id
              const isDownloading = downloadingId === b.id

              return (
                <div
                  key={b.id}
                  onClick={() => setSelectedPass(b)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isSelected
                      ? 'bg-emerald-50/50 border-emerald-500 shadow-md ring-1 ring-emerald-500'
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        b.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {b.status}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">{b.id}</span>
                      {b.isOffPeak && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 font-bold">
                          -20% Off-Peak Rebate
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-slate-900">{b.stationName}</h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin size={12} className="text-slate-400 shrink-0" />
                      {b.area}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1 font-medium">
                      <span className="flex items-center gap-1">
                        <Clock size={12} className="text-emerald-600" /> {b.timeSlot} ({b.date})
                      </span>
                      <span className="flex items-center gap-1">
                        <Zap size={12} className="text-amber-500" /> {b.energyKwh} kWh
                      </span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2.5 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] text-slate-400 uppercase font-bold">Total Cost</span>
                      <div className="text-base font-extrabold text-emerald-700 flex items-center gap-0.5 font-space">
                        <IndianRupee size={14} /> {b.estimatedCost}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDownloadReceipt(b)
                        }}
                        disabled={isDownloading}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold rounded-lg border border-slate-200 flex items-center gap-1.5 transition-all shadow-sm"
                      >
                        {isDownloading ? <Loader2 size={12} className="animate-spin text-emerald-600" /> : <Download size={12} className="text-emerald-600" />}
                        {b.status === 'COMPLETED' ? 'PDF Invoice' : 'Booking Estimate'}
                      </button>

                      {b.status === 'CONFIRMED' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            cancelBooking(b.id)
                          }}
                          className="text-[10px] text-red-600 hover:text-red-700 flex items-center gap-1 hover:underline p-1 font-medium"
                        >
                          <Trash2 size={11} /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Digital QR Entry Pass (5 cols) */}
        <div className="lg:col-span-5">
          <div className="sticky top-6">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <QrCode size={16} className="text-emerald-600" /> Fast-Entry Pass & Scannable QR Identity
            </h3>

            {selectedPass ? (
              <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4 relative overflow-hidden">
                {/* Card Header */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-[10px] text-emerald-700 font-bold tracking-wider uppercase flex items-center gap-1">
                      <Sparkles size={11} /> MPPKVVCL Official Digital EV Pass
                    </span>
                    <h4 className="text-base font-extrabold text-slate-900 mt-0.5">{selectedPass.stationName}</h4>
                  </div>
                  <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                    <ShieldCheck size={20} />
                  </div>
                </div>

                {/* Real Scannable High-Res QR Code Card */}
                {selectedPass.status === 'CONFIRMED' && selectedPass.otp ? <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-col items-center justify-center gap-2 shadow-sm relative">
                  {qrCodeDataUrl ? (
                    <img 
                      src={qrCodeDataUrl} 
                      alt="Verified MPPKVVCL QR Pass" 
                      className="w-44 h-44 rounded-xl"
                    />
                  ) : (
                    <div className="w-44 h-44 flex items-center justify-center text-slate-400">
                      <Loader2 size={24} className="animate-spin text-emerald-600" />
                    </div>
                  )}

                  <div className="text-center space-y-0.5">
                    <span className="text-[10px] text-slate-900 font-mono font-bold block">
                      BOOKING: {selectedPass.id}
                    </span>
                    <span className="text-[9px] text-emerald-700 font-bold block">
                      Scan at Charger Scanner for Instant Gun Unlock
                    </span>
                  </div>
                </div> : <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-3">{selectedPass.status === 'COMPLETED' ? 'Charging completed. Download the final invoice below.' : selectedPass.status === 'ACTIVE' ? 'Charging is in progress. The start OTP has been consumed.' : 'The start OTP is only available for an active confirmed reservation.'}</p>}

                {/* Pass Details Box */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-white p-4 rounded-2xl border border-slate-200 font-mono shadow-sm">
                  {selectedPass.status === 'CONFIRMED' && selectedPass.otp && <div>
                    <span className="text-slate-400 text-[10px] block font-bold">FAST-ENTRY PIN / OTP</span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-base font-extrabold text-emerald-700 tracking-widest">{selectedPass.otp}</span>
                      <button
                        onClick={() => handleCopyOtp(selectedPass.otp)}
                        className="text-slate-400 hover:text-slate-600 p-1 rounded"
                        title="Copy PIN"
                      >
                        {copiedOtp ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>}

                  <div>
                    <span className="text-slate-400 text-[10px] block font-bold">ALLOCATED BAY</span>
                    <span className="text-xs font-bold text-slate-900 mt-0.5 block">{selectedPass.portType || selectedPass.chargerId}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] block font-bold">REGISTERED VEHICLE</span>
                    <span className="text-[11px] font-semibold text-slate-700 truncate block mt-0.5">{selectedPass.vehicleModel}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] block font-bold">{selectedPass.status === 'COMPLETED' ? 'ENERGY DELIVERED' : 'ENERGY RESERVED'}</span>
                    <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block">{selectedPass.energyKwh} kWh</span>
                  </div>
                </div>

                {/* Instant Download PDF Invoice Action */}
                <button
                  onClick={() => handleDownloadReceipt(selectedPass)}
                  disabled={downloadingId === selectedPass.id}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <Download size={14} />
                  {downloadingId === selectedPass.id ? 'Generating PDF…' : selectedPass.status === 'COMPLETED' ? 'Download Final Charging Invoice' : 'Download Booking Estimate'}
                </button>

                <div className="text-[10px] text-slate-400 text-center flex items-center justify-center gap-1 font-mono">
                  <ShieldCheck size={12} className="text-emerald-600" />
                  <span>Prototype charging system · Simulated payment</span>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-400 text-xs">
                Select a booking to view its digital pass.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Database Tax Invoices (from completed charging sessions) */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              Issued Tax Invoices (MongoDB `invoices`)
            </h2>
            <p className="text-xs text-slate-500">Generated automatically from completed charging bookings using locked booking tariffs</p>
          </div>
          <span className="text-xs font-bold text-slate-500">{dbInvoices.length} invoices</span>
        </div>

        {dbInvoices.length === 0 ? (
          <div className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
            No completed-session tax invoices issued yet. Once a booking is marked COMPLETED, its GST tax invoice appears here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dbInvoices.map((inv) => (
              <div key={inv.invoiceNumber} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>{inv.invoiceNumber}</span>
                  <span className="text-emerald-700">₹{inv.totalInr}</span>
                </div>
                <div className="text-slate-600 font-semibold">{inv.stationName}</div>
                <div className="text-[11px] text-slate-500">
                  {inv.energyKwh} kWh @ ₹{inv.unitPriceInr}/kWh (Subtotal ₹{inv.subtotalInr}) + {inv.taxRatePct}% GST (₹{inv.taxInr})
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold">
                  Demo Booking Credit Applied: −₹{inv.demoBookingCreditInr ?? 50}
                </div>
                <div className="text-[10px] text-slate-400">
                  Issued: {new Date(inv.issuedAt).toLocaleString()} · {inv.status}
                </div>
                {bookings.some(b => b.id === inv.bookingId) && <button type="button" className="text-xs font-bold text-emerald-700 flex gap-1 items-center" onClick={() => { const booking = bookings.find(b => b.id === inv.bookingId); if (booking) void handleDownloadReceipt(booking) }}><Download size={12} /> Download invoice</button>}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  )
}
