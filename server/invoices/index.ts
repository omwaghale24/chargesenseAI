import connectToDatabase from '../_utils/db.js';
import Invoice from '../_models/Invoice.js';
import { requireAuth } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const authUser = await requireAuth(req, res);
  if (!authUser) return;

  try {
    const query: Record<string, any> = {};
    if (authUser.role !== 'station_manager') {
      query.driverId = authUser.clerkId || authUser.userId;
    }

    if (typeof req.query?.bookingId === 'string') query.bookingId = req.query.bookingId;
    const invoices = await Invoice.find(query).sort({ issuedAt: -1 }).limit(100).lean();
    return res.status(200).json(invoices);
  } catch {
    return res.status(500).json({ message: 'Error fetching invoices' });
  }
}
