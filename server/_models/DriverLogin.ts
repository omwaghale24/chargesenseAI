import mongoose, { Schema } from 'mongoose';

export interface IDriverLogin {
  clerkId?: string;
  email: string;
  name: string;
  phone?: string;
  vehicleModel?: string;
  batteryCapacityKwh?: number;
  loginMethod: 'CLERK' | 'EMAIL' | 'DEV_BYPASS' | 'LOCAL_REGISTER';
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

const DriverLoginSchema = new Schema<IDriverLogin>({
  clerkId: { type: String },
  email: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String },
  vehicleModel: { type: String, default: 'Tata Nexon EV Max' },
  batteryCapacityKwh: { type: Number, default: 40.5 },
  loginMethod: { type: String, enum: ['CLERK', 'EMAIL', 'DEV_BYPASS', 'LOCAL_REGISTER'], default: 'CLERK' },
  ipAddress: { type: String },
  userAgent: { type: String },
  timestamp: { type: Date, default: Date.now },
});

export default (mongoose.models.DriverLogin as mongoose.Model<IDriverLogin> | undefined) ?? mongoose.model<IDriverLogin>('DriverLogin', DriverLoginSchema);
