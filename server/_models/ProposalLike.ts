import mongoose, { Schema } from 'mongoose';

export interface IProposalLike {
  proposalId: string;
  userId: string;
  createdAt: Date;
}

const ProposalLikeSchema = new Schema<IProposalLike>(
  {
    proposalId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'proposal_likes' }
);

// Prevent duplicate likes per user per proposal
ProposalLikeSchema.index({ proposalId: 1, userId: 1 }, { unique: true });

export default (mongoose.models.ProposalLike as mongoose.Model<IProposalLike> | undefined) ??
  mongoose.model<IProposalLike>('ProposalLike', ProposalLikeSchema);
