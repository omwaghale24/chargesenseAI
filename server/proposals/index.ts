import connectToDatabase from '../_utils/db.js';
import Proposal from '../_models/Proposal.js';
import ProposalLike from '../_models/ProposalLike.js';
import { verifyRequestAuth } from '../_utils/auth.js';
import { evaluateProposalWithGnn } from '../_utils/modelAdapters.js';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    try {
      await connectToDatabase();
      const authUser = await verifyRequestAuth(req);
      const userId = authUser?.clerkId || authUser?.userId || null;
      const proposals = await Proposal.aggregate([
        { $lookup: {
          from: ProposalLike.collection.name,
          localField: 'proposalId',
          foreignField: 'proposalId',
          // Reduce votes in MongoDB without materializing each voter's document on the proposal.
          pipeline: [{ $group: {
            _id: null,
            count: { $sum: 1 },
            mine: { $max: { $eq: ['$userId', { $literal: userId }] } },
          } }],
          as: 'votes',
        } },
        { $set: {
          likesCount: { $ifNull: [{ $first: '$votes.count' }, 0] },
          likedByMe: { $ifNull: [{ $first: '$votes.mine' }, false] },
        } },
        { $unset: 'votes' },
        { $sort: { likesCount: -1, createdAt: -1 } },
        { $limit: 100 },
      ]);
      return res.status(200).json(proposals);
    } catch {
      return res.status(503).json({ message: 'Unable to load proposals from the database. Please try again.' });
    }
  }

  if (req.method === 'POST') {
    try {
      await connectToDatabase();
      const authUser = await verifyRequestAuth(req);
      const body = req.body ?? {};
      const title = String(body.title ?? '').trim();
      const targetArea = String(body.targetArea ?? '').trim();
      const substationNode = String(body.substationNode ?? 'SUB-IND-452001').trim();
      const proposedCapacityKw = Number(body.proposedCapacityKw) || 120;
      const chargerCount = Number(body.chargerCount) || 4;
      const latitude = body.latitude != null && body.latitude !== '' ? Number(body.latitude) : null;
      const longitude = body.longitude != null && body.longitude !== '' ? Number(body.longitude) : null;

      if (!title || !targetArea) {
        return res.status(400).json({ message: 'Title and targetArea are required' });
      }

      const gnnEval = evaluateProposalWithGnn({
        substationNode,
        targetArea,
        latitude,
        longitude,
        proposedCapacityKw,
        chargerCount,
      });

      const estimatedCostInr = Number(body.estimatedCostInr) || chargerCount * 650000 + 450000;
      const estimatedRevenueInrPerMonth =
        Number(body.estimatedRevenueInrPerMonth) || Math.round(proposedCapacityKw * 1850);
      const paybackMonths =
        Number(body.paybackMonths) ||
        Math.max(12, Math.round(estimatedCostInr / Math.max(1, estimatedRevenueInrPerMonth * 0.55)));
      const fiveYearProfitInr =
        Number(body.fiveYearProfitInr) ||
        Math.round(estimatedRevenueInrPerMonth * 60 * 0.55 - estimatedCostInr);

      const proposal = await Proposal.create({
        proposalId: body.proposalId || `PROP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title,
        pincodeId: body.pincodeId,
        substationNode: gnnEval.matchedSubstationId || substationNode,
        targetArea,
        latitude,
        longitude,
        proposedCapacityKw,
        chargerCount,
        chargerTypes: Array.isArray(body.chargerTypes) ? body.chargerTypes : ['CCS-2 60kW', 'Type-2 22kW'],
        estimatedCostInr,
        estimatedRevenueInrPerMonth,
        annualV2gRevenueInr: Number(body.annualV2gRevenueInr) || 0,
        paybackMonths,
        fiveYearProfitInr,
        status: 'PENDING',
        priorityScore: gnnEval.suitabilityScore,
        suitabilityStatus: gnnEval.suitabilityStatus,
        suitabilityScore: gnnEval.suitabilityScore,
        gnnEvaluation: gnnEval,
        likesCount: 0,
        submittedByClerkId: authUser?.clerkId || authUser?.userId,
        proposerName: String(body.proposerName || authUser?.name || 'Community Proposer'),
        proposerEmail: body.proposerEmail || authUser?.email,
        proposerPhone: body.proposerPhone,
        rationale: body.rationale || gnnEval.rationale,
      });

      return res.status(201).json(proposal);
    } catch {
      return res.status(500).json({ message: 'Error submitting proposal' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
