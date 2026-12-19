import mongoose, { Schema } from 'mongoose';

export interface ICharger {
  chargerId: string;
  stationId: string;
  name: string;
  connectorType: string;
  powerKw: number;
  operationalState: 'OPERATIONAL' | 'MAINTENANCE' | 'OFFLINE';
  capabilities: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ChargerSchema = new Schema<ICharger>(
  {
    chargerId: { type: String, required: true, unique: true, index: true },
    stationId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    connectorType: { type: String, required: true, default: 'CCS2' },
    powerKw: { type: Number, required: true, default: 60 },
    operationalState: {
      type: String,
      enum: ['OPERATIONAL', 'MAINTENANCE', 'OFFLINE'],
      default: 'OPERATIONAL',
      index: true,
    },
    capabilities: { type: [String], default: ['Fast DC'] },
  },
  { timestamps: true, collection: 'chargers' }
);

ChargerSchema.index({ stationId: 1, operationalState: 1 });

export default (mongoose.models.Charger as mongoose.Model<ICharger> | undefined) ?? mongoose.model<ICharger>('Charger', ChargerSchema);
