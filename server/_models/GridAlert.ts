import mongoose, { Schema } from 'mongoose';

export interface IGridAlert {
  alertId: string;
  feederId: string;
  thresholdType: 'MANAGER_ALERT' | 'UPPER_SAFETY_LIMIT';
  readingKw: number;
  thresholdKw: number;
  triggeredAt: Date;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  notes?: string;
}

const GridAlertSchema = new Schema<IGridAlert>(
  {
    alertId: { type: String, required: true, unique: true, index: true },
    feederId: { type: String, required: true, index: true },
    thresholdType: {
      type: String,
      enum: ['MANAGER_ALERT', 'UPPER_SAFETY_LIMIT'],
      required: true,
    },
    readingKw: { type: Number, required: true },
    thresholdKw: { type: Number, required: true },
    triggeredAt: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'ACKNOWLEDGED', 'RESOLVED'],
      default: 'ACTIVE',
      index: true,
    },
    acknowledgedBy: { type: String },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
    notes: { type: String },
  },
  { timestamps: true, collection: 'grid_alerts' }
);

GridAlertSchema.index({ feederId: 1, triggeredAt: -1 });

export default (mongoose.models.GridAlert as mongoose.Model<IGridAlert> | undefined) ?? mongoose.model<IGridAlert>('GridAlert', GridAlertSchema);
