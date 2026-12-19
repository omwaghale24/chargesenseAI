import mongoose, { Schema } from 'mongoose';

export interface IGnnRecommendation {
  recommendationId: string;
  locationName: string;
  ward: string;
  substationNode: string;
  latitude: number;
  longitude: number;
  suitabilityScore: number;
  suitabilityStatus: 'HIGHLY_SUITABLE' | 'SUITABLE' | 'MODERATE' | 'CONSTRAINED';
  rationale: string;
  estimatedCostInr: number;
  gridConnections: string;
  availabilityNotes: string;
  isIllustrative: boolean;
  modelVersion: string;
  createdAt: Date;
}

const GnnRecommendationSchema = new Schema<IGnnRecommendation>(
  {
    recommendationId: { type: String, required: true, unique: true, index: true },
    locationName: { type: String, required: true },
    ward: { type: String, required: true },
    substationNode: { type: String, required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    suitabilityScore: { type: Number, required: true, index: true },
    suitabilityStatus: {
      type: String,
      enum: ['HIGHLY_SUITABLE', 'SUITABLE', 'MODERATE', 'CONSTRAINED'],
      default: 'SUITABLE',
    },
    rationale: { type: String, required: true },
    estimatedCostInr: { type: Number, required: true },
    gridConnections: { type: String, required: true },
    availabilityNotes: { type: String, required: true },
    isIllustrative: { type: Boolean, default: false },
    modelVersion: { type: String, default: 'GNN-Place-v3' },
  },
  { timestamps: true, collection: 'gnn_recommendations' }
);

export default (mongoose.models.GnnRecommendation as mongoose.Model<IGnnRecommendation> | undefined) ??
  mongoose.model<IGnnRecommendation>('GnnRecommendation', GnnRecommendationSchema);
