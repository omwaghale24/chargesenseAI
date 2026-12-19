import mongoose, { Schema, Document } from 'mongoose';

export interface IInvoice extends Document {
  invoiceNumber: string;
  bookingId: string;
  driverId: string;
  stationId: string;
  stationName: string;
  energyKwh: number;
  unitPriceInr: number;
  subtotalInr: number;
  taxRatePct: number;
  taxInr: number;
  demoBookingCreditInr?: number;
  totalInr: number;
  status: 'ISSUED' | 'PAID';
  issuedAt: Date;
  createdAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    bookingId: { type: String, required: true, unique: true, index: true },
    driverId: { type: String, required: true, index: true },
    stationId: { type: String, required: true },
    stationName: { type: String, required: true },
    energyKwh: { type: Number, required: true },
    unitPriceInr: { type: Number, required: true },
    subtotalInr: { type: Number, required: true },
    taxRatePct: { type: Number, default: 18 },
    taxInr: { type: Number, required: true },
    demoBookingCreditInr: { type: Number, default: 50 },
    totalInr: { type: Number, required: true },
    status: { type: String, enum: ['ISSUED', 'PAID'], default: 'ISSUED' },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'invoices' }
);

export default mongoose.models.Invoice || mongoose.model<IInvoice>('Invoice', InvoiceSchema);
