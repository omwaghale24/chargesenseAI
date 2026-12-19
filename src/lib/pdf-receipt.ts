import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'

export type InvoiceType = 'SLOT_BOOKING'

export interface ReceiptData {
  invoiceType?: InvoiceType
  bookingId: string
  invoiceNo?: string
  billingKind?: 'ESTIMATE' | 'FINAL'
  billingStatus?: string
  issuedAt?: string
  stationId?: string
  stationAddress?: string
  chargerId?: string
  connectorType?: string
  scheduledStart?: string
  scheduledEnd?: string
  sessionStartedAt?: string
  sessionEndedAt?: string
  durationMinutes?: number
  startingMeterKwh?: number
  endingMeterKwh?: number
  taxRatePct?: number
  bookingCreditInr?: number
  userName: string
  userEmail: string
  userId: string
  userPhone?: string
  vehicleModel: string
  vehicleRegNo?: string
  batterySizeKwh: number
  chargerSpeedKw: number
  portType: string
  chargeRequirementPct?: number
  stationName: string
  stationOperator: string
  stationArea: string
  stationPincode: string
  bayNumber?: string
  date: string
  timeSlot: string
  energyKwh: number
  baseRatePerKwh: number
  discountPct: number
  discountLabel?: string
  totalAmountInr: number
  gstInr: number
  grandTotalInr: number
  otp?: string
  paymentMode?: string
  transactionRef?: string
  carbonSavedKg?: number
  gridPeakReliefKw?: number
  vercelUrl?: string
  vercelDeploymentId?: string
  clerkUserId?: string
  clerkAuthStatus?: string
  mongoBookingRef?: string
}

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 12
const WIDTH = PAGE_W - MARGIN * 2
const GREEN = '#075746'
const INK = '#18252B'
const MUTED = '#50616B'
const BORDER = '#CBD5D8'
const SHADE = '#F3F6F6'

function money(value: number) {
  return `INR ${(Number.isFinite(value) ? value : 0).toFixed(2)}`
}

function numberToWordsINR(amount: number) {
  const ones = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const words = (n: number): string => {
    if (n < 20) return ones[n]
    if (n < 100) return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${words(n % 10)}` : ''}`
    for (const [value, label] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as const) {
      if (n >= value) return `${words(Math.floor(n / value))} ${label}${n % value ? ` ${words(n % value)}` : ''}`
    }
    return ''
  }
  const paise = Math.max(0, Math.round(amount * 100))
  const rupees = Math.floor(paise / 100)
  return `${words(rupees)} Rupees${paise % 100 ? ` and ${words(paise % 100)} Paise` : ''} Only`
}

function dateTime(value?: string) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function numeric(value?: number, unit = '', digits = 2) {
  return value == null || !Number.isFinite(Number(value)) ? 'Not recorded' : `${Number(value).toFixed(digits)}${unit}`
}

// Render standard-font-safe, wrapped text rather than clipping long station or invoice identifiers.
function plain(value?: string | number) {
  return String(value ?? 'Not recorded').replace(/₹/g, 'INR ').replace(/[–—−]/g, '-').replace(/•/g, '|') || 'Not recorded'
}

type Row = [string, string | number | undefined]

export async function generateBookingReceiptPdf(data: ReceiptData): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const final = data.billingKind === 'FINAL'
  const invoiceNo = data.invoiceNo || `MPPKVVCL/SLOT/${new Date().getFullYear()}/${data.bookingId}`
  const title = final ? 'Charging Session Invoice' : 'Charging Booking Estimate'
  const taxRate = data.taxRatePct ?? 18
  const credit = Math.max(0, Number(data.bookingCreditInr) || 0)
  const appliedCredit = Math.min(credit, Math.max(0, Math.round((data.totalAmountInr + data.gstInr - data.grandTotalInr) * 100) / 100))
  const cgst = Math.round(data.gstInr * 50) / 100
  const sgst = Math.round((data.gstInr - cgst) * 100) / 100
  const qr = await QRCode.toDataURL(JSON.stringify({ invoiceNo, bookingId: data.bookingId, stationId: data.stationId, billingStatus: data.billingStatus || (final ? 'ISSUED' : 'ESTIMATE'), totalInr: data.grandTotalInr, prototype: true }), { width: 220, margin: 1, errorCorrectionLevel: 'M' })
  let y = MARGIN

  function font(size = 8.4, bold = false, color = INK) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(color)
  }

  function header(continued = false) {
    doc.setFillColor(GREEN)
    doc.rect(MARGIN, y, WIDTH, 2, 'F')
    y += 7
    font(10, true, GREEN)
    doc.text('CHARGESENSE AI  |  MPPKVVCL SMART CHARGING', MARGIN, y)
    y += 6
    font(15, true)
    doc.text(continued ? `${title} (continued)` : title, MARGIN, y)
    y += 5
    font(8, false, MUTED)
    doc.text('M.P. Paschim Kshetra Vidyut Vitaran Company Ltd. - Indore', MARGIN, y)
    y += 4
    doc.text('Prototype / simulated charging system. No real payment collected. Amounts in INR.', MARGIN, y)
    y += 6
  }

  function ensureSpace(height: number) {
    if (y + height <= PAGE_H - MARGIN - 6) return
    doc.addPage()
    y = MARGIN
    header(true)
  }

  function section(label: string) {
    doc.setFillColor(GREEN)
    doc.rect(MARGIN, y, WIDTH, 6, 'F')
    font(8.6, true, '#FFFFFF')
    doc.text(label, MARGIN + 3, y + 4)
    y += 6
  }

  function rowHeight(row: Row, colW: number, labelW: number) {
    font(8.2)
    const labels = doc.splitTextToSize(plain(row[0]), labelW - 4) as string[]
    font(8.2, true)
    const vals = doc.splitTextToSize(plain(row[1]), colW - labelW - 5) as string[]
    return Math.max(6, 2.5 + Math.max(labels.length, vals.length) * 3.1)
  }

  function drawRow(row: Row, x: number, colW: number, labelW: number, h: number, shaded: boolean) {
    doc.setDrawColor(BORDER)
    doc.setFillColor(shaded ? SHADE : '#FFFFFF')
    doc.rect(x, y, colW, h, 'FD')
    if (!row[0]) return
    font(8.2, false, MUTED)
    const labels = doc.splitTextToSize(plain(row[0]), labelW - 4) as string[]
    doc.text(labels, x + 2, y + 3.9, { lineHeightFactor: 1.12 })
    font(8.2, true)
    const values = doc.splitTextToSize(plain(row[1]), colW - labelW - 5) as string[]
    doc.text(values, x + labelW, y + 3.9, { lineHeightFactor: 1.12 })
  }

  function paired(leftTitle: string, left: Row[], rightTitle: string, right: Row[]) {
    const colW = WIDTH / 2
    const labelW = 34
    const count = Math.max(left.length, right.length)
    const heights = Array.from({ length: count }, (_, i) => Math.max(rowHeight(left[i] || ['', ''], colW, labelW), rowHeight(right[i] || ['', ''], colW, labelW)))
    ensureSpace(6 + heights.reduce((sum, h) => sum + h, 0))
    doc.setFillColor(GREEN)
    doc.rect(MARGIN, y, WIDTH, 6, 'F')
    font(8.5, true, '#FFFFFF')
    doc.text(leftTitle, MARGIN + 3, y + 4)
    doc.text(rightTitle, MARGIN + colW + 3, y + 4)
    y += 6
    for (let i = 0; i < count; i++) {
      drawRow(left[i] || ['', ''], MARGIN, colW, labelW, heights[i], i % 2 === 0)
      drawRow(right[i] || ['', ''], MARGIN + colW, colW, labelW, heights[i], i % 2 === 0)
      y += heights[i]
    }
    y += 3
  }

  header()
  paired('INVOICE / BOOKING DETAILS', [
    ['Invoice / reference', invoiceNo],
    ['Booking ID', data.bookingId],
  ], 'BILL STATUS', [
    ['Issued', dateTime(data.issuedAt || new Date().toISOString())],
    ['Status', data.billingStatus || (final ? 'ISSUED' : 'ESTIMATE')],
  ])

  paired('CONSUMER / VEHICLE', [
    ['Name', data.userName], ['Consumer ID', data.userId], ['Email', data.userEmail],
    ['Mobile', data.userPhone], ['Vehicle model', data.vehicleModel], ['Registration no.', data.vehicleRegNo],
    ['Battery capacity', numeric(data.batterySizeKwh, ' kWh', 1)], ['Charge target', data.chargeRequirementPct == null ? undefined : `${data.chargeRequirementPct}%`],
  ], 'CHARGING STATION', [
    ['Station name', data.stationName], ['Operator', data.stationOperator], ['Station ID', data.stationId],
    ['Address / PIN', [data.stationAddress || data.stationArea, data.stationPincode].filter(Boolean).join(', ')],
    ['Charger / bay', data.bayNumber || data.portType], ['Charger ID', data.chargerId],
    ['Connector', data.connectorType || data.portType], ['Rated output', numeric(data.chargerSpeedKw, ' kW', 1)],
  ])

  paired('CHARGING WINDOW', [
    ['Booked date', data.date], ['Booked window', data.timeSlot],
    ['Session start', dateTime(data.sessionStartedAt || (!final ? data.scheduledStart : undefined))],
    ['Session end', dateTime(data.sessionEndedAt || (!final ? data.scheduledEnd : undefined))],
    ['Duration', data.durationMinutes == null ? undefined : `${data.durationMinutes} min`],
  ], 'ENERGY / METER', [
    ['Start meter', numeric(data.startingMeterKwh, ' kWh', 3)],
    ['End meter', numeric(data.endingMeterKwh, ' kWh', 3)],
    [final ? 'Energy delivered' : 'Energy reserved', numeric(data.energyKwh, ' kWh', 3)],
    ['Locked tariff', `${money(data.baseRatePerKwh)}/kWh`],
    ['Tariff window', data.discountLabel || 'Locked booking tariff'],
  ])

  ensureSpace(24)
  section('ITEMIZED ENERGY CHARGES')
  const widths = [72, 31, 37, 46]
  const values = ['Description', 'Energy (kWh)', 'Unit rate (INR)', 'Amount (INR)']
  let x = MARGIN
  values.forEach((label, i) => {
    doc.setFillColor(SHADE); doc.setDrawColor(BORDER); doc.rect(x, y, widths[i], 6, 'FD')
    font(8, true); doc.text(label, x + 2, y + 4); x += widths[i]
  })
  y += 6
  x = MARGIN
  const charges = ['EV charging energy', data.energyKwh.toFixed(3), data.baseRatePerKwh.toFixed(2), data.totalAmountInr.toFixed(2)]
  charges.forEach((value, i) => {
    doc.setDrawColor(BORDER); doc.rect(x, y, widths[i], 7, 'S')
    font(8.6, i === 3); doc.text(value, x + 2, y + 4.7); x += widths[i]
  })
  y += 10

  paired('PAYMENT PARTICULARS', [
    ['Mode', data.paymentMode || 'Prototype booking simulation'],
    ['Reference', data.transactionRef || data.bookingId],
    ['Total in words', numberToWordsINR(data.grandTotalInr)],
    ...(credit > appliedCredit ? [['Prototype hold', `${money(credit)}; applied ${money(appliedCredit)}`] as Row] : []),
  ], 'AMOUNT SUMMARY', [
    ['Energy subtotal', money(data.totalAmountInr)],
    [`CGST (${taxRate / 2}%)`, money(cgst)],
    [`SGST (${taxRate / 2}%)`, money(sgst)],
    ['Total GST', money(data.gstInr)],
    ['Booking credit', `- ${money(appliedCredit)}`],
    ['TOTAL PAYABLE', money(data.grandTotalInr)],
  ])

  ensureSpace(25)
  doc.setDrawColor(BORDER)
  doc.rect(MARGIN, y, WIDTH, 23, 'S')
  doc.addImage(qr, 'PNG', MARGIN + 2, y + 2, 19, 19)
  font(8.4, true, GREEN)
  doc.text('Scan for invoice and booking references', MARGIN + 25, y + 5)
  font(7.8, false, MUTED)
  const notes = [
    'Charging energy and meter readings are generated by the application simulator.',
    final ? 'Charges and credit are based on the saved completed-session invoice.' : 'Estimated charges are finalized after the charging session ends.',
    ...(data.mongoBookingRef ? [`Database reference: ${plain(data.mongoBookingRef)}`] : []),
  ]
  doc.text(doc.splitTextToSize(notes.join(' '), WIDTH - 29), MARGIN + 25, y + 10, { lineHeightFactor: 1.15 })

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    font(7, false, MUTED)
    doc.text(`ChargeSense AI | ${page} of ${pageCount}`, PAGE_W - MARGIN, PAGE_H - 7, { align: 'right' })
  }
  return doc
}

export async function downloadBookingReceiptPdf(data: ReceiptData) {
  const doc = await generateBookingReceiptPdf(data)
  doc.save(`MPPKVVCL_Charging_${data.bookingId}.pdf`)
}
