import connectToDatabase from '../_utils/db.js';
import Proposal from '../_models/Proposal.js';
import ProposalLike from '../_models/ProposalLike.js';
import { requireAuth } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    await connectToDatabase();
    const authUser = await requireAuth(req, res);
    if (!authUser) return;

    const proposalId = String(req.body?.proposalId || '').trim();
    if (!proposalId) return res.status(400).json({ message: 'proposalId is required' });
    if (!await Proposal.exists({ proposalId })) {
      return res.status(404).json({ message: 'Proposal not found' });
    }

    const userId = authUser.clerkId || authUser.userId;
    await ProposalLike.init();
    try {
      await ProposalLike.updateOne({ proposalId, userId }, { $setOnInsert: { proposalId, userId } }, { upsert: true });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
    const likesCount = await ProposalLike.countDocuments({ proposalId });
    // Likes only increase. Keep the proposal's stored count in sync even when requests overlap.
    await Proposal.updateOne({ proposalId }, { $max: { likesCount } });
    return res.status(200).json({ proposalId, likesCount, likedByMe: true });
  } catch {
    return res.status(503).json({ message: 'Unable to save your like. Please try again.' });
  }
}
