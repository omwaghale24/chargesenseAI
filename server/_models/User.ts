import mongoose, { Schema } from 'mongoose';

export interface IUser {
  clerkId?: string;
  username?: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: 'user' | 'station_manager' | 'USER' | 'DRIVER' | 'MANAGER' | 'ADMIN';
  phone?: string;
  selectedEvModelId?: string;
  vehicleModel?: string;
  vehicleBrand?: string;
  numberPlate?: string;
  chargerRequirement?: string;
  ward?: string;
  managedStationIds?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    clerkId: { type: String, unique: true, sparse: true, index: true },
    username: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    // Email is immutable via profile-edit API once created
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    role: {
      type: String,
      enum: ['user', 'station_manager', 'USER', 'DRIVER', 'MANAGER', 'ADMIN'],
      default: 'user',
      index: true,
    },
    phone: { type: String, trim: true },
    selectedEvModelId: { type: String, trim: true },
    vehicleModel: { type: String, trim: true },
    vehicleBrand: { type: String, trim: true },
    numberPlate: { type: String, trim: true, uppercase: true },
    chargerRequirement: { type: String, trim: true },
    ward: { type: String, trim: true },
    managedStationIds: { type: [String], default: [] },
  },
  { timestamps: true, collection: 'users' }
);

export default (mongoose.models.User as mongoose.Model<IUser> | undefined) ?? mongoose.model<IUser>('User', UserSchema);
