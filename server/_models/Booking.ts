import mongoose, { Schema } from 'mongoose';

export interface ITariffSnapshot {
  ratePerKwh: number;
  tariffRecordId?: string;
  modelVersion?: string;
  lockedAt: Date;
}

export interface IBooking {
  bookingId?: string;
  userId: string;
  driverClerkId?: string;
  stationId: string;
  stationName: string;
  chargerId?: string;
  operator?: string;
  area?: string;
  pincode?: string;
  chargerType: string;
  portType?: string;
  startTime: Date;
  endTime: Date;
  timeSlot?: string;
  date?: string;
  vehicleModel?: string;
  batterySizeKwh?: number;
  chargerSpeedKw?: number;
  chargeRequirementPct?: number;
  status: 'PENDING' | 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED_NO_SHOW';
  totalPrice: number;
  estimatedCost?: number;
  energyKwh: number;
  prototypeBookingFeeInr?: number;
  driverName?: string;
  otpHash?: string;
  otpValidFrom?: Date;
  otpExpiresAt?: Date;
  otpAttempts?: number;
  otpConsumed?: boolean;
  sessionStartedAt?: Date;
  sessionEndedAt?: Date;
  startingMeterKwh?: number;
  endingMeterKwh?: number;
  sessionStatus?: 'NOT_STARTED' | 'CHARGING' | 'STOPPED';
  stoppedBy?: string;
  stopReason?: string;
  tariffSnapshot?: ITariffSnapshot;
  otp?: string;
  isOffPeak?: boolean;
  cancelledBy?: string;
  cancellationReason?: string;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    bookingId: { type: String, index: true },
    userId: { type: String, required: true, index: true },
    driverClerkId: { type: String, index: true },
    stationId: { type: String, required: true, index: true },
    stationName: { type: String, required: true },
    chargerId: { type: String, index: true },
    operator: { type: String, default: 'MPPKVVCL EV Network' },
    area: { type: String, default: 'Indore Urban' },
    pincode: { type: String, default: '452001' },
    chargerType: { type: String, required: true },
    portType: { type: String },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true, index: true },
    timeSlot: { type: String },
    date: { type: String },
    vehicleModel: { type: String, default: 'Tata Nexon EV Max' },
    batterySizeKwh: { type: Number, default: 40.5 },
    chargerSpeedKw: { type: Number, default: 50 },
    chargeRequirementPct: { type: Number, default: 60 },
    status: {
      type: String,
      enum: ['PENDING', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED_NO_SHOW'],
      default: 'CONFIRMED',
      index: true,
    },
    totalPrice: { type: Number, required: true },
    estimatedCost: { type: Number },
    energyKwh: { type: Number, required: true },
    prototypeBookingFeeInr: { type: Number, default: 50 },
    driverName: { type: String },
    otpHash: { type: String, select: false },
    otpValidFrom: { type: Date },
    otpExpiresAt: { type: Date, index: true },
    otpAttempts: { type: Number, default: 0 },
    otpConsumed: { type: Boolean, default: false },
    sessionStartedAt: { type: Date },
    sessionEndedAt: { type: Date },
    startingMeterKwh: { type: Number },
    endingMeterKwh: { type: Number },
    sessionStatus: {
      type: String,
      enum: ['NOT_STARTED', 'CHARGING', 'STOPPED'],
      default: 'NOT_STARTED',
    },
    stoppedBy: { type: String },
    stopReason: { type: String },
    tariffSnapshot: {
      ratePerKwh: { type: Number },
      tariffRecordId: { type: String },
      modelVersion: { type: String },
      lockedAt: { type: Date },
    },
    otp: { type: String },
    isOffPeak: { type: Boolean, default: false },
    cancelledBy: { type: String },
    cancellationReason: { type: String },
    cancelledAt: { type: Date },
  },
  { timestamps: true, collection: 'bookings' }
);

// Prevent two active bookings for the same independently bookable charger & fixed slot
BookingSchema.index(
  { chargerId: 1, startTime: 1, endTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['PENDING', 'CONFIRMED', 'ACTIVE'] },
      chargerId: { $type: 'string' },
    },
  }
);
BookingSchema.index({ userId: 1, createdAt: -1 });
BookingSchema.index({ stationId: 1, startTime: 1, endTime: 1 });

BookingSchema.index({ stationId: 1, date: 1, status: 1 });
BookingSchema.index({ status: 1, otpExpiresAt: 1 });
BookingSchema.index({ status: 1, startTime: 1 });
BookingSchema.index({ stationId: 1, createdAt: -1 });
BookingSchema.index({ createdAt: -1 });

export default (mongoose.models.Booking as mongoose.Model<IBooking> | undefined) ?? mongoose.model<IBooking>('Booking', BookingSchema);
