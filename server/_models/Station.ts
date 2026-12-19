import mongoose, { Schema } from 'mongoose';

export interface IStationLocation {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface IStation {
  id: string;
  sourceKey?: string;
  name: string;
  operator?: string;
  state?: string;
  city?: string;
  address?: string;
  nearby?: string;
  pincode?: string;
  latitude?: number | null;
  longitude?: number | null;
  lat?: number | null;
  lng?: number | null;
  location?: IStationLocation;
  hasValidCoordinates: boolean;
  sourceTypeCode?: number | null;
  isRegistered: boolean;
  stationUsername?: string;
  stationPasswordHash?: string;
  managerClerkId?: string;
  feederId?: string;
  needsReview: boolean;
  reviewFlags: string[];
  source?: string;
  totalChargers?: number;
  availableChargers?: number;
  powerKw?: number;
  basePrice?: number;
  minPricePerKwh?: number;
  openingTime?: string;
  closingTime?: string;
  imageUrl?: string;
  chargerSummary?: string;
  status: 'ONLINE' | 'OFFLINE' | 'BUSY';
  createdAt: Date;
  updatedAt: Date;
}

const StationSchema = new Schema<IStation>(
  {
    id: { type: String, required: true, unique: true },
    sourceKey: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    operator: { type: String, trim: true },
    state: { type: String, trim: true, index: true },
    city: { type: String, trim: true, index: true },
    address: { type: String, trim: true },
    nearby: { type: String, trim: true },
    pincode: { type: String, trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
      },
    },
    hasValidCoordinates: { type: Boolean, default: false, index: true },
    sourceTypeCode: { type: Number, default: null },
    isRegistered: { type: Boolean, default: false, index: true },
    stationUsername: { type: String, trim: true, unique: true, sparse: true, index: true },
    stationPasswordHash: { type: String, select: false },
    managerClerkId: { type: String, index: true },
    feederId: { type: String, default: 'FDR-IND-01', index: true },
    needsReview: { type: Boolean, default: false, index: true },
    reviewFlags: { type: [String], default: [] },
    source: { type: String },
    totalChargers: { type: Number, default: 0 },
    availableChargers: { type: Number, default: 0 },
    powerKw: { type: Number },
    basePrice: { type: Number },
    minPricePerKwh: { type: Number },
    openingTime: { type: String, default: '06:00' },
    closingTime: { type: String, default: '23:00' },
    imageUrl: { type: String },
    chargerSummary: { type: String },
    status: { type: String, enum: ['ONLINE', 'OFFLINE', 'BUSY'], default: 'ONLINE' },
  },
  {
    timestamps: true,
    collection: 'stations',
  }
);

StationSchema.index({ location: '2dsphere' }, { sparse: true });
StationSchema.index({ isRegistered: 1, city: 1, state: 1 });
StationSchema.index({ name: 'text', city: 'text', state: 'text', address: 'text' });

StationSchema.index({ hasValidCoordinates: 1, name: 1 });
StationSchema.index({ isRegistered: 1, hasValidCoordinates: 1, name: 1 });

export default (mongoose.models.Station as mongoose.Model<IStation> | undefined) ?? mongoose.model<IStation>('Station', StationSchema);
