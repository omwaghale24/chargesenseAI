import connectToDatabase from '../_utils/db.js';
import EvModel from '../_models/EvModel.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseOptionalNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const query: Record<string, any> = {};
    const {
      q,
      brand,
      minRange,
      maxRange,
      minPrice,
      maxPrice,
      minBattery,
      sort,
      limit: rawLimit,
      skip: rawSkip,
    } = req.query ?? {};

    if (typeof q === 'string' && q.trim()) {
      const regex = new RegExp(escapeRegex(q.trim()), 'i');
      query.$or = [{ brand: regex }, { model: regex }];
    }

    if (typeof brand === 'string' && brand.trim()) {
      query.brand = new RegExp(`^${escapeRegex(brand.trim())}$`, 'i');
    }

    const minR = parseOptionalNumber(minRange);
    const maxR = parseOptionalNumber(maxRange);
    if (minR !== null || maxR !== null) {
      query.range = {};
      if (minR !== null) query.range.$gte = minR;
      if (maxR !== null) query.range.$lte = maxR;
    }

    const minP = parseOptionalNumber(minPrice);
    const maxP = parseOptionalNumber(maxPrice);
    if (minP !== null || maxP !== null) {
      query.price = {};
      if (minP !== null) query.price.$gte = minP;
      if (maxP !== null) query.price.$lte = maxP;
    }

    const minB = parseOptionalNumber(minBattery);
    if (minB !== null) {
      query.battery = { $gte: minB };
    }

    let sortSpec: Record<string, 1 | -1> = { brand: 1, model: 1 };
    if (sort === 'price_asc') sortSpec = { price: 1, brand: 1 };
    else if (sort === 'price_desc') sortSpec = { price: -1, brand: 1 };
    else if (sort === 'range_desc') sortSpec = { range: -1, brand: 1 };
    else if (sort === 'battery_desc') sortSpec = { battery: -1, brand: 1 };

    const limit = Math.min(Math.max(Number(rawLimit) || 100, 1), 500);
    const skip = Math.max(Number(rawSkip) || 0, 0);

    const [items, total] = await Promise.all([
      EvModel.find(query).sort(sortSpec).skip(skip).limit(limit).lean(),
      Object.keys(query).length ? EvModel.countDocuments(query) : EvModel.countDocuments({}).hint('_id_'),
    ]);

    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300');
    return res.status(200).json({
      items,
      total,
      limit,
      skip,
    });
  } catch (error: any) {
    return res.status(500).json({ message: 'Error fetching EV models' });
  }
}
