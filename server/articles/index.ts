import connectToDatabase from '../_utils/db.js';
import Article, { type IArticle } from '../_models/Article.js';
import { requireRole } from '../_utils/auth.js';

const INITIAL_ARTICLES: Omit<IArticle, 'publishedAt'>[] = [
  {
    slug: 'indore-grid-smart-charging-corridor-2026',
    title: 'MPPKVVCL Expands Smart Feeder Monitoring Across Indore EV Corridors',
    category: 'EV_NEWS',
    summary: 'Real-time transformer headroom tracking and dynamic tariff scheduling help prevent evening peak overloads across high-density urban feeders.',
    content: 'Distribution utilities in Madhya Pradesh are integrating feeder-level load forecasting with EV fast-charging hubs to keep transformer utilization within safe thermal limits during the 5 PM to 10 PM evening peak.',
    author: 'ChargeSense Grid Desk',
    tags: ['MPPKVVCL', 'Smart Grid', 'Indore'],
    readTimeMinutes: 4,
    status: 'PUBLISHED',
  },
  {
    slug: 'india-public-dc-fast-charging-standards',
    title: 'CCS-2 & Bharat DC-001: Choosing the Right Public Charger for Your EV',
    category: 'EV_GUIDE',
    summary: 'A practical guide to connector standards, rated kW speeds, and off-peak booking windows for daily commuters.',
    content: 'Understanding your EV onboard charger limit and DC fast-charging curve helps minimize wait times and energy costs. Always verify station registration and connector compatibility before booking a slot.',
    author: 'ChargeSense Mobility Team',
    tags: ['CCS-2', 'Charging Guide', 'Drivers'],
    readTimeMinutes: 5,
    status: 'PUBLISHED',
  },
  {
    slug: 'gnn-substation-siting-urban-india',
    title: 'How Graph Neural Networks Identify High-Headroom EV Station Sites',
    category: 'EV_NEWS',
    summary: 'Spatial graph models evaluate transformer capacity, nearby EV density, and feeder topology before capital is committed.',
    content: 'By modeling urban substations as a spatial graph, operators avoid congested feeders and prioritize zones where charging demand and electrical headroom align.',
    author: 'ChargeSense AI Research',
    tags: ['GNN', 'Infrastructure', 'Planning'],
    readTimeMinutes: 4,
    status: 'PUBLISHED',
  },
  {
    slug: 'battery-health-20-to-80-charging-guide',
    title: 'Preserving LFP & NMC Battery Health During High-Power Fast Charging',
    category: 'EV_GUIDE',
    summary: 'Best practices for target state-of-charge selection, thermal preconditioning, and avoiding unnecessary 100% DC top-offs.',
    content: 'Charging between 20% and 80% on DC fast chargers keeps cell temperatures lower and speeds up turnaround times at busy urban hubs.',
    author: 'ChargeSense Mobility Team',
    tags: ['Battery Health', 'EV Guide'],
    readTimeMinutes: 3,
    status: 'PUBLISHED',
  },
];

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method === 'GET') {
    try {
      const { category, limit: rawLimit } = req.query ?? {};
      const query: Record<string, any> = { status: 'PUBLISHED' };
      if (category === 'EV_NEWS' || category === 'EV_GUIDE') {
        query.category = category;
      }

      const limit = Math.min(Math.max(Number(rawLimit) || 20, 1), 100);
      const list = () => Article.find(query)
        .sort({ publishedAt: -1 })
        .limit(limit)
        .lean();

      let articles = await list();
      if (!articles.length && !await Article.exists({})) {
        await Article.bulkWrite(INITIAL_ARTICLES.map(article => ({
          updateOne: { filter: { slug: article.slug }, update: { $setOnInsert: article }, upsert: true },
        })));
        articles = await list();
      }
      res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
      return res.status(200).json(articles);
    } catch {
      return res.status(500).json({ message: 'Error fetching articles' });
    }
  }

  if (req.method === 'POST') {
    const manager = await requireRole(req, res, ['station_manager']);
    if (!manager) return;

    try {
      const article = await Article.create(req.body);
      return res.status(201).json(article);
    } catch {
      return res.status(500).json({ message: 'Error creating article' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
