import bcrypt from 'bcryptjs';
import connectToDatabase from '../_utils/db.js';
import User from '../_models/User.js';
import DriverLogin from '../_models/DriverLogin.js';
import { signAppToken, verifyClerkJwt } from '../_utils/auth.js';

export default async function handler(req: any, res: any, successStatus = 200) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    await connectToDatabase();
    const {
      clerkId: requestedClerkId,
      email: requestedEmail,
      name: requestedName,
      username,
      password,
      phone,
      vehicleModel,
      vehicleBrand,
      selectedEvModelId,
      numberPlate,
      chargerRequirement,
      ward,
      loginMethod = 'CLERK',
    } = req.body ?? {};

    let clerkId: string | undefined;
    let email = requestedEmail;
    let name = requestedName;
    const isLocal = loginMethod === 'LOCAL_REGISTER';
    if (isLocal) {
      if (!username || !password || !email || !name) {
        return res.status(400).json({ message: 'Username, email, name and password are required' });
      }
    } else if (loginMethod === 'CLERK') {
      const bearer = String(req.headers?.authorization || '').match(/^Bearer (.+)$/)?.[1];
      const claims = bearer ? await verifyClerkJwt(bearer) : null;
      if (!claims?.sub || claims.sub !== requestedClerkId) {
        return res.status(401).json({ message: 'A verified Clerk session is required' });
      }
      clerkId = String(claims.sub);
      if (!process.env.CLERK_SECRET_KEY) {
        return res.status(503).json({ message: 'Clerk account sync is not configured' });
      }
      const response = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkId)}`, {
        headers: { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` },
      });
      if (!response.ok) return res.status(401).json({ message: 'Unable to verify Clerk account' });
      const account = await response.json();
      const primary = account.email_addresses?.find((entry: any) =>
        entry.id === account.primary_email_address_id && entry.verification?.status === 'verified');
      if (!primary) return res.status(400).json({ message: 'A verified email address is required' });
      email = primary.email_address;
      name = [account.first_name, account.last_name].filter(Boolean).join(' ') || account.username || email.split('@')[0];
    } else {
      return res.status(400).json({ message: 'Unsupported registration method' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const trimmedUsername = username ? String(username).trim() : undefined;
    const existing = await User.findOne({
      $or: [
        ...(clerkId ? [{ clerkId }] : []),
        { email: normalizedEmail },
        ...(isLocal && trimmedUsername ? [{ username: { $regex: `^${trimmedUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }] : []),
      ],
    });

    if (existing && (isLocal || existing.clerkId !== clerkId || !['user', 'USER', 'DRIVER'].includes(existing.role))) {
      return res.status(409).json({ message: 'An account with this email or username already exists. Please use its original login method.' });
    }

    const passwordHash = isLocal && password ? await bcrypt.hash(String(password), 10) : undefined;

    let userDoc;
    if (existing) {
      if (clerkId && !existing.clerkId) existing.clerkId = String(clerkId);
      if (isLocal && username) existing.username = String(username);
      if (passwordHash) existing.passwordHash = passwordHash;
      if (vehicleModel) existing.vehicleModel = String(vehicleModel);
      if (vehicleBrand) existing.vehicleBrand = String(vehicleBrand);
      if (selectedEvModelId) existing.selectedEvModelId = String(selectedEvModelId);
      if (numberPlate) existing.numberPlate = String(numberPlate).toUpperCase();
      if (chargerRequirement) existing.chargerRequirement = String(chargerRequirement);
      if (ward) existing.ward = String(ward);
      await existing.save();
      userDoc = existing;
    } else {
      userDoc = await User.create({
        clerkId: clerkId ? String(clerkId) : undefined,
        username: isLocal && username ? String(username) : normalizedEmail.split('@')[0],
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'user',
        phone: isLocal && phone ? String(phone) : undefined,
        vehicleModel: vehicleModel || undefined,
        vehicleBrand: vehicleBrand || undefined,
        selectedEvModelId: selectedEvModelId || undefined,
        numberPlate: numberPlate ? String(numberPlate).toUpperCase() : undefined,
        chargerRequirement: chargerRequirement || undefined,
        ward: ward || undefined,
      });
    }

    let recordId: any = null;
    try {
      const loginRecord = await DriverLogin.create({
        clerkId: clerkId || userDoc.clerkId || String(userDoc._id),
        email: normalizedEmail,
        name: userDoc.name,
        vehicleModel: userDoc.vehicleModel || 'Not Selected',
        loginMethod: ['CLERK', 'EMAIL', 'DEV_BYPASS', 'LOCAL_REGISTER'].includes(loginMethod)
          ? loginMethod
          : 'CLERK',
        userAgent: req.headers?.['user-agent'] || 'Browser',
        timestamp: new Date(),
      });
      recordId = loginRecord._id;
    } catch {
      // Audit logging must not block user creation or sign-in
    }

    const role =
      userDoc.role === 'station_manager' || userDoc.role === 'MANAGER' || userDoc.role === 'ADMIN'
        ? 'station_manager'
        : 'user';

    const token = signAppToken({
      userId: String(userDoc._id),
      clerkId: userDoc.clerkId,
      email: userDoc.email,
      role,
    });

    return res.status(successStatus).json({
      message: 'Driver login synced to MongoDB',
      token,
      user: {
        id: String(userDoc._id),
        clerkId: userDoc.clerkId,
        username: userDoc.username,
        name: userDoc.name,
        email: userDoc.email,
        role,
        selectedEvModelId: userDoc.selectedEvModelId,
        vehicleModel: userDoc.vehicleModel,
        vehicleBrand: userDoc.vehicleBrand,
        numberPlate: userDoc.numberPlate,
        chargerRequirement: userDoc.chargerRequirement,
        ward: userDoc.ward,
      },
      recordId,
    });
  } catch (error: any) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: 'An EV Owner with this email or username already exists. Please use Owner Login.',
      });
    }
    return res.status(503).json({ message: 'Unable to connect to the account database. Please try again.' });
  }
}
