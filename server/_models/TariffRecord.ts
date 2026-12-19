import mongoose, { Schema } from 'mongoose';

export interface ITariffRecord {
  scope: 'STATION' | 'FEEDER';
  targetId: string;
  hour: number;
  effectiveFrom: Date;
  effectiveTo: Date;
  baseMinPricePerKwh: number;
  recommendedPricePerKwh: number;
  modelVersion: string;
  pricingInputs: {
    predictedLoadKw: number;
    bookedLoadKw: number;
    feederCapacityKw: number;
    demandRatio: number;
    solarIrradianceInput?: number;
  };
  createdAt: Date;
}

const TariffRecordSchema = new Schema<ITariffRecord>(
  {
    scope: { type: String, enum: ['STATION', 'FEEDER'], required: true, default: 'STATION' },
    targetId: { type: String, required: true, index: true },
    hour: { type: Number, required: true, min: 0, max: 23 },
    effectiveFrom: { type: Date, required: true, index: true },
    effectiveTo: { type: Date, required: true },
    baseMinPricePerKwh: { type: Number, required: true },
    recommendedPricePerKwh: { type: Number, required: true },
    modelVersion: { type: String, required: true, default: 'DQN-Tariff-v3' },
    pricingInputs: {
      predictedLoadKw: { type: Number, required: true },
      bookedLoadKw: { type: Number, required: true },
      feederCapacityKw: { type: Number, required: true },
      demandRatio: { type: Number, required: true },
      solarIrradianceInput: { type: Number },
    },
  },
  { timestamps: true, collection: 'tariff_records' }
);

TariffRecordSchema.index({ targetId: 1, hour: 1, effectiveFrom: -1 });

TariffRecordSchema.index({ targetId: 1, effectiveFrom: -1 });

export default (mongoose.models.TariffRecord as mongoose.Model<ITariffRecord> | undefined) ??
  mongoose.model<ITariffRecord>('TariffRecord', TariffRecordSchema);
