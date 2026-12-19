import mongoose, { Schema } from 'mongoose';

export interface IProposal {
  proposalId: string;
  title: string;
  pincodeId?: string;
  substationNode: string;
  targetArea: string;
  latitude?: number | null;
  longitude?: number | null;
  proposedCapacityKw: number;
  chargerCount: number;
  chargerTypes: string[];
  estimatedCostInr: number;
  estimatedRevenueInrPerMonth: number;
  annualV2gRevenueInr: number;
  paybackMonths: number;
  fiveYearProfitInr: number;
  status: 'PENDING' | 'APPROVED' | 'IN_REVIEW' | 'REJECTED';
  priorityScore: number;
  suitabilityStatus: 'HIGHLY_SUITABLE' | 'SUITABLE' | 'MODERATE' | 'CONSTRAINED';
  suitabilityScore: number;
  gnnEvaluation?: {
    modelVersion: string;
    suitabilityStatus: string;
    suitabilityScore: number;
    rationale: string;
    gridConnections?: string;
    availabilityNotes?: string;
    isIllustrative?: boolean;
  };
  likesCount: number;
  submittedByClerkId?: string;
  proposerName: string;
  proposerEmail?: string;
  proposerPhone?: string;
  rationale?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProposalSchema = new Schema<IProposal>(
  {
    proposalId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    pincodeId: { type: String },
    substationNode: { type: String, required: true },
    targetArea: { type: String, required: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    proposedCapacityKw: { type: Number, required: true },
    chargerCount: { type: Number, required: true },
    chargerTypes: { type: [String], default: ['CCS-2 60kW', 'Type-2 22kW'] },
    estimatedCostInr: { type: Number, required: true },
    estimatedRevenueInrPerMonth: { type: Number, required: true },
    annualV2gRevenueInr: { type: Number, default: 0 },
    paybackMonths: { type: Number, required: true },
    fiveYearProfitInr: { type: Number, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'IN_REVIEW', 'REJECTED'],
      default: 'PENDING',
    },
    priorityScore: { type: Number, default: 85 },
    suitabilityStatus: {
      type: String,
      enum: ['HIGHLY_SUITABLE', 'SUITABLE', 'MODERATE', 'CONSTRAINED'],
      default: 'SUITABLE',
    },
    suitabilityScore: { type: Number, default: 85, index: true },
    gnnEvaluation: {
      modelVersion: { type: String, default: 'GNN-Place-v3' },
      suitabilityStatus: { type: String },
      suitabilityScore: { type: Number },
      rationale: { type: String },
      gridConnections: { type: String },
      availabilityNotes: { type: String },
      isIllustrative: { type: Boolean, default: false },
    },
    likesCount: { type: Number, default: 0, index: true },
    submittedByClerkId: { type: String, index: true },
    proposerName: { type: String, required: true },
    proposerEmail: { type: String },
    proposerPhone: { type: String },
    rationale: { type: String },
  },
  { timestamps: true, collection: 'proposals' }
);

ProposalSchema.index({ likesCount: -1, createdAt: -1 });

export default (mongoose.models.Proposal as mongoose.Model<IProposal> | undefined) ?? mongoose.model<IProposal>('Proposal', ProposalSchema);
