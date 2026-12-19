import connectToDatabase from '../_utils/db.js';
import User from '../_models/User.js';
import { requireAuth } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  await connectToDatabase();
  const authUser = await requireAuth(req, res);
  if (!authUser) return;

  const filter = authUser.clerkId
    ? { clerkId: authUser.clerkId }
    : authUser.email
      ? { email: authUser.email.toLowerCase() }
      : { _id: authUser.userId };

  if (req.method === 'GET') {
    const user = await User.findOne(filter).select('-passwordHash').lean();
    if (!user) {
      return res.status(404).json({ message: 'User profile not found' });
    }
    return res.status(200).json(user);
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const {
      name,
      phone,
      selectedEvModelId,
      vehicleModel,
      vehicleBrand,
      numberPlate,
      chargerRequirement,
      ward,
      // Explicitly ignore email and role to enforce immutability
    } = req.body ?? {};

    const update: Record<string, any> = {};
    if (typeof name === 'string' && name.trim()) update.name = name.trim();
    if (typeof phone === 'string') update.phone = phone.trim();
    if (typeof selectedEvModelId === 'string') update.selectedEvModelId = selectedEvModelId.trim();
    if (typeof vehicleModel === 'string') update.vehicleModel = vehicleModel.trim();
    if (typeof vehicleBrand === 'string') update.vehicleBrand = vehicleBrand.trim();
    if (typeof numberPlate === 'string') update.numberPlate = numberPlate.trim().toUpperCase();
    if (typeof chargerRequirement === 'string') update.chargerRequirement = chargerRequirement.trim();
    if (typeof ward === 'string') update.ward = ward.trim();

    const updated = await User.findOneAndUpdate(
      filter,
      { $set: update },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    if (!updated) {
      return res.status(404).json({ message: 'User profile not found' });
    }
    return res.status(200).json(updated);
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
