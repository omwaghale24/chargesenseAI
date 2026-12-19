import mongoose, { Schema } from 'mongoose';

export interface IGridLoadReading {
  feederId: string;
  timestamp: Date;
  baseLoadKw: number;
  bookedLoadKw: number;
  predictedLoadKw: number;
  actualLoadKw?: number | null;
  modelName: string;
  modelVersion: string;
  headroomKw?: number;
  isThermalTripRisk: boolean;
  createdAt: Date;
}

const GridLoadReadingSchema = new Schema<IGridLoadReading>(
  {
    feederId: { type: String, required: true, index: true },
    timestamp: { type: Date, required: true, index: true },
    baseLoadKw: { type: Number, required: true },
    bookedLoadKw: { type: Number, required: true, default: 0 },
    predictedLoadKw: { type: Number, required: true },
    actualLoadKw: { type: Number, default: null },
    modelName: { type: String, required: true, default: 'PI-LSTM' },
    modelVersion: { type: String, required: true, default: 'PI-LSTM-v2' },
    headroomKw: { type: Number },
    isThermalTripRisk: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'grid_load_readings' }
);

GridLoadReadingSchema.index({ feederId: 1, timestamp: -1 });

export default (mongoose.models.GridLoadReading as mongoose.Model<IGridLoadReading> | undefined) ??
  mongoose.model<IGridLoadReading>('GridLoadReading', GridLoadReadingSchema);
