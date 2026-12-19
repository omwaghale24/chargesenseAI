import connectToDatabase from '../_utils/db.js';
import GnnRecommendation from '../_models/GnnRecommendation.js';
import { getGnnNodes } from '../_utils/modelAdapters.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const list = () => GnnRecommendation.find({}).sort({ suitabilityScore: -1 }).limit(25).lean();
    let recommendations = await list();
    if (!recommendations.length) {
      const nodes = getGnnNodes();
      const seedDocs = nodes.slice(0, 15).map((node) => {
        const score = Math.round(node.gnn_siting_score * 10) / 10;
        let suitabilityStatus: 'HIGHLY_SUITABLE' | 'SUITABLE' | 'MODERATE' | 'CONSTRAINED' = 'SUITABLE';
        if (score >= 80) suitabilityStatus = 'HIGHLY_SUITABLE';
        else if (score >= 65) suitabilityStatus = 'SUITABLE';
        else if (score >= 45) suitabilityStatus = 'MODERATE';
        else suitabilityStatus = 'CONSTRAINED';

        const estCostInr = Math.round((node.land_cost_inr_per_sqft ?? 6500) * 400 + 1850000);

        return {
          recommendationId: `gnn-rec-${node.substation_id.toLowerCase()}`,
          locationName: node.ward_name,
          ward: `${node.ward_name} (PIN ${node.pincode})`,
          substationNode: node.substation_id,
          latitude: node.latitude,
          longitude: node.longitude,
          suitabilityScore: score,
          suitabilityStatus,
          rationale: `GNN-Place-v3 ranked ${node.ward_name} (${node.priority_tier}) with spatial score ${node.gnn_spatial_siting_score} and ${node.active_ev_density_count} active EVs nearby.`,
          estimatedCostInr: estCostInr,
          gridConnections: `${node.substation_id} (${node.transformer_capacity_kva} kVA capacity, current peak ${node.current_peak_load_kw} kW)`,
          availabilityNotes: `Safety headroom: ${node.safety_headroom_kw} kW available for new fast-charging bays.`,
          isIllustrative: false,
          modelVersion: 'GNN-Place-v3',
        };
      });

      if (seedDocs.length > 0) {
        await GnnRecommendation.bulkWrite(seedDocs.map(doc => ({
          updateOne: { filter: { recommendationId: doc.recommendationId }, update: { $setOnInsert: doc }, upsert: true },
        })));
        recommendations = await list();
      }
    }

    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300');
    return res.status(200).json(recommendations);
  } catch {
    return res.status(500).json({ message: 'Error fetching GNN recommendations' });
  }
}
