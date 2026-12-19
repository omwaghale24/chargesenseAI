import mongoose, { Schema } from 'mongoose';

export interface IFeeder {
  feederId: string;
  name: string;
  substation: string;
  ratedCapacityKw: number;
  managerAlertThresholdKw: number;
  upperSafetyLimitKw: number;
  stationIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const FeederSchema = new Schema<IFeeder>(
  {
    feederId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    substation: { type: String, required: true },
    ratedCapacityKw: { type: Number, required: true, default: 950 },
    managerAlertThresholdKw: { type: Number, required: true, default: 810 },
    upperSafetyLimitKw: { type: Number, required: true, default: 902.5 },
    stationIds: { type: [String], default: [] },
  },
  { timestamps: true, collection: 'feeders' }
);

export default (mongoose.models.Feeder as mongoose.Model<IFeeder> | undefined) ?? mongoose.model<IFeeder>('Feeder', FeederSchema);
