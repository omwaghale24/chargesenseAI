import mongoose, { Schema, Document } from 'mongoose';

export interface IManagerLogin extends Document {
  username: string;
  role: 'station_manager' | 'MANAGER' | 'ADMIN';
  authMethod: 'CREDENTIALS' | 'SESSION';
  success: boolean;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

const ManagerLoginSchema = new Schema<IManagerLogin>({
  username: { type: String, required: true },
  role: { type: String, default: 'station_manager' },
  authMethod: { type: String, default: 'CREDENTIALS' },
  success: { type: Boolean, default: true },
  ipAddress: { type: String },
  userAgent: { type: String },
  timestamp: { type: Date, default: Date.now },
});

export default mongoose.models.ManagerLogin || mongoose.model<IManagerLogin>('ManagerLogin', ManagerLoginSchema);
