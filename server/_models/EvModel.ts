import mongoose, { Schema } from 'mongoose';

export interface IEvModel {
  brandModelKey: string;
  brand: string;
  model: string;
  price: number | null;
  range: number | null;
  power: number | null;
  battery: number | null;
  vehicleType?: string | null;
  connectorTypes?: string[];
  needsReview: boolean;
  reviewFlags: string[];
  source: string;
  importedAt: Date;
  updatedAt: Date;
}

const EvModelSchema = new Schema<IEvModel>(
  {
    brandModelKey: { type: String, required: true, unique: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    model: { type: String, required: true, trim: true, index: true },
    price: { type: Number, default: null },
    range: { type: Number, default: null },
    power: { type: Number, default: null },
    battery: { type: Number, default: null },
    // Do not invent vehicleType or connectorTypes when unavailable in source CSV
    vehicleType: { type: String, default: undefined },
    connectorTypes: { type: [String], default: undefined },
    needsReview: { type: Boolean, default: true, index: true },
    reviewFlags: { type: [String], default: [] },
    source: { type: String, default: 'ev_car_India_dataset.csv' },
    importedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    collection: 'ev_models',
  }
);

EvModelSchema.index({ brand: 'text', model: 'text' });

EvModelSchema.index({ brand: 1, model: 1 });

export default (mongoose.models.EvModel as mongoose.Model<IEvModel> | undefined) ?? mongoose.model<IEvModel>('EvModel', EvModelSchema);
