import mongoose, { Schema } from 'mongoose';

export interface IBookingPause {
  pauseId: string;
  scope: 'FEEDER' | 'STATION';
  targetId: string;
  reason: string;
  initiatedBy: 'MANAGER' | 'AUTO_SAFETY';
  managerId?: string;
  startTime: Date;
  endTime: Date;
  cancelledAt?: Date;
  createdAt: Date;
}

const BookingPauseSchema = new Schema<IBookingPause>(
  {
    pauseId: { type: String, required: true, unique: true, index: true },
    scope: { type: String, enum: ['FEEDER', 'STATION'], required: true, index: true },
    targetId: { type: String, required: true, index: true },
    reason: { type: String, required: true },
    initiatedBy: { type: String, enum: ['MANAGER', 'AUTO_SAFETY'], required: true },
    managerId: { type: String },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true, index: true },
    cancelledAt: { type: Date },
  },
  { timestamps: true, collection: 'booking_pauses' }
);

BookingPauseSchema.index({ scope: 1, targetId: 1, startTime: 1, endTime: 1 });

export default (mongoose.models.BookingPause as mongoose.Model<IBookingPause> | undefined) ??
  mongoose.model<IBookingPause>('BookingPause', BookingPauseSchema);
