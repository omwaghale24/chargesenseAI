import bcrypt from 'bcryptjs';
import connectToDatabase from '../_utils/db.js';
import ManagerLogin from '../_models/ManagerLogin.js';
import User from '../_models/User.js';
import Station from '../_models/Station.js';
import { signAppToken, requireRole } from '../_utils/auth.js';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();


  if (req.method === 'GET') {
    try {
      await connectToDatabase();
      const authUser = await requireRole(req, res, ['station_manager']);
      if (!authUser) return;
      const logs = await ManagerLogin.find().sort({ timestamp: -1 }).limit(50).lean();
      return res.status(200).json({ success: true, count: logs.length, data: logs });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: 'Unable to connect to the manager database. Please try again.' });
    }
  }

  if (req.method === 'POST') {
    try {
      await connectToDatabase();
      const { username, password } = req.body ?? {};
      const identifier = String(username || '').trim();
      const rawPassword = String(password || '');

      if (!identifier || !rawPassword) {
        return res.status(400).json({ success: false, message: 'Username and password are required.' });
      }

      const configuredManager = process.env.MANAGER_USERNAME && process.env.MANAGER_PASSWORD &&
        identifier.toLowerCase() === process.env.MANAGER_USERNAME.toLowerCase() &&
        rawPassword === process.env.MANAGER_PASSWORD;
      let matchedStation: any = null;
      let managerUser: any = null;

      if (!configuredManager) {
        const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const account = await User.findOne({
          role: { $in: ['station_manager', 'MANAGER', 'ADMIN'] },
          $or: [{ username: new RegExp(`^${escaped}$`, 'i') }, { email: identifier.toLowerCase() }],
        });
        if (account?.passwordHash && await bcrypt.compare(rawPassword, account.passwordHash)) {
          managerUser = account;
        } else {
          const station: any = await Station.findOne({
            isRegistered: true,
            $or: [{ stationUsername: identifier }, { id: identifier }, { name: identifier }],
          }).select('+stationPasswordHash');
          if (station?.stationPasswordHash && await bcrypt.compare(rawPassword, station.stationPasswordHash)) {
            matchedStation = station;
          }
        }
      }

      const audit = {
        username: identifier,
        role: 'station_manager',
        authMethod: 'CREDENTIALS',
        ipAddress: req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1',
        userAgent: req.headers?.['user-agent'] || '',
        timestamp: new Date(),
      } as const;

      if (!configuredManager && !managerUser && !matchedStation) {
        await ManagerLogin.create({ ...audit, success: false });
        return res.status(401).json({
          success: false,
          message: 'Invalid station username or password. Access restricted to registered station managers.',
        });
      }

      if (!managerUser) {
        const managerEmail = matchedStation
          ? `${(matchedStation.stationUsername || matchedStation.id).toLowerCase().replace(/[^a-z0-9._-]/g, '')}@station.chargesense.ai`
          : 'manager.indore@mppkvvcl.gov.in';

        managerUser = await User.findOneAndUpdate(
          { email: managerEmail },
          {
            $set: {
              username: matchedStation ? (matchedStation.stationUsername || matchedStation.id) : process.env.MANAGER_USERNAME,
              name: matchedStation ? `${matchedStation.name} Manager` : 'MPPKVVCL Station Manager',
              role: 'station_manager',
              ...(matchedStation ? { managedStationIds: [matchedStation.id] } : {}),
            },
            $setOnInsert: { email: managerEmail },
          },
          { upsert: true, new: true }
        );
      }

      // The configured master account can be migrated to a database password on first verified login.
      if (configuredManager && !managerUser.passwordHash) {
        await User.updateOne(
          { _id: managerUser._id, $or: [{ passwordHash: { $exists: false } }, { passwordHash: null }, { passwordHash: '' }] },
          { $set: { passwordHash: await bcrypt.hash(rawPassword, 10) } }
        );
      }

      const token = signAppToken({
        userId: String(managerUser._id),
        email: managerUser.email,
        role: 'station_manager',
      });
      const logRecord = await ManagerLogin.create({ ...audit, success: true });

      return res.status(200).json({
        success: true,
        message: 'Manager authenticated and session logged to MongoDB',
        token,
        user: {
          id: String(managerUser._id),
          username: managerUser.username,
          name: managerUser.name,
          email: managerUser.email,
          role: 'station_manager',
          organization: matchedStation ? (matchedStation.operator || matchedStation.name) : 'ChargeZone Indore Grid Operations',
          managedStationIds: managerUser.managedStationIds || [],
          stationNames: matchedStation ? [matchedStation.name] : ['Vijay Nagar Hub', 'Scheme 54 FastCharge', 'Old Palasia EV Point'],
        },
        logId: logRecord._id,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: 'Unable to connect to the manager database. Please try again.' });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
