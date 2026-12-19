import bcrypt from 'bcryptjs';
import connectToDatabase from '../_utils/db.js';
import User from '../_models/User.js';
import DriverLogin from '../_models/DriverLogin.js';
import { signAppToken } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    await connectToDatabase();
    const { username, email, password } = req.body ?? {};
    const identifier = String(username || email || '').trim();

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Please provide username and password' });
    }

    const escapedId = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user: any = await User.findOne({
      $or: [
        { username: new RegExp(`^${escapedId}$`, 'i') },
        { email: identifier.toLowerCase() },
      ],
    }).lean();

    if (!user || !user.passwordHash) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const role =
      user.role === 'station_manager' || user.role === 'MANAGER' || user.role === 'ADMIN'
        ? 'station_manager'
        : 'user';

    if (role !== 'user') return res.status(403).json({ message: 'Please use the station manager login.' });

    const token = signAppToken({
      userId: String(user._id),
      clerkId: user.clerkId,
      email: user.email,
      role,
    });

    // Record successful password sign-ins in the same collection as registration and Clerk.
    await DriverLogin.create({
      clerkId: user.clerkId || String(user._id),
      email: user.email,
      name: user.name,
      vehicleModel: user.vehicleModel || 'Not Selected',
      loginMethod: 'EMAIL',
      ipAddress: req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress,
      userAgent: req.headers?.['user-agent'],
      timestamp: new Date(),
    });

    return res.status(200).json({
      token,
      user: {
        id: String(user._id),
        clerkId: user.clerkId,
        username: user.username,
        name: user.name,
        email: user.email,
        role,
        selectedEvModelId: user.selectedEvModelId,
        vehicleBrand: user.vehicleBrand,
        vehicleModel: user.vehicleModel,
        numberPlate: user.numberPlate,
        chargerRequirement: user.chargerRequirement,
        ward: user.ward,
      },
    });
  } catch {
    return res.status(503).json({ message: 'Unable to connect to the account database. Please try again.' });
  }
}
