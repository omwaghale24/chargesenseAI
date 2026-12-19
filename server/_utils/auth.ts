import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import connectToDatabase from './db.js';
import User from '../_models/User.js';

export type AppRole = 'user' | 'station_manager';

export interface VerifiedAuthUser {
  userId: string;
  clerkId?: string;
  email?: string;
  name?: string;
  role: AppRole;
  managedStationIds?: string[];
  authSource: 'clerk_jwt' | 'app_jwt' | 'clerk_session_header';
}

const jwksCache = new Map<string, { keys: any[]; fetchedAt: number }>();

function normalizeRole(rawRole?: unknown): AppRole {
  const val = String(rawRole ?? '').toLowerCase();
  if (val === 'station_manager' || val === 'manager' || val === 'admin') {
    return 'station_manager';
  }
  return 'user';
}

function getAppJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return secret;
}

export function signAppToken(payload: {
  userId: string;
  email?: string;
  role: AppRole;
  clerkId?: string;
}): string {
  return jwt.sign(payload, getAppJwtSecret(), { expiresIn: '7d' });
}

export async function verifyClerkJwt(token: string): Promise<Record<string, any> | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));

    const issuer = process.env.CLERK_ISSUER?.replace(/\/$/, '') ||
      (process.env.VITE_CLERK_PUBLISHABLE_KEY ? 'https://' + Buffer.from(process.env.VITE_CLERK_PUBLISHABLE_KEY.split('_')[2] || '', 'base64').toString().replace(/\$$/, '') : '');
    if (!issuer || payload.iss !== issuer || header.alg !== 'RS256' || !header.kid) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) {
      return null;
    }
    if (payload.nbf && payload.nbf > nowSec + 60) {
      return null;
    }

    const jwksUrl = `${String(payload.iss).replace(/\/$/, '')}/.well-known/jwks.json`;
    let cached = jwksCache.get(jwksUrl);
    if (!cached || Date.now() - cached.fetchedAt > 15 * 60 * 1000) {
      const resp = await fetch(jwksUrl);
      if (!resp.ok) return null;
      const data = (await resp.json()) as { keys?: any[] };
      cached = { keys: data.keys ?? [], fetchedAt: Date.now() };
      jwksCache.set(jwksUrl, cached);
    }

    const jwk = cached.keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(publicKey, signature)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function verifyRequestAuth(req: any): Promise<VerifiedAuthUser | null> {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!bearerToken) {
    return null;
  }

  await connectToDatabase();

  // Validate the signature before looking up the account in the database.
  let decoded: Record<string, any> | undefined;
  try {
    decoded = jwt.verify(bearerToken, getAppJwtSecret(), { algorithms: ['HS256'] }) as Record<string, any>;
  } catch {
    // A non-app token may be a Clerk session.
  }
  if (decoded?.userId) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(decoded.userId))) return null;
    const dbUser = await User.findById(decoded.userId).select('name email role clerkId managedStationIds').lean();
    if (!dbUser) return null;
    return {
      userId: String(dbUser._id),
      clerkId: (dbUser as any).clerkId,
      email: (dbUser as any).email || decoded.email,
      name: (dbUser as any).name,
      role: normalizeRole((dbUser as any).role),
      managedStationIds: (dbUser as any).managedStationIds,
      authSource: 'app_jwt',
    };
  }

  // 2. Try Clerk RS256 JWKS JWT verification
  const clerkPayload = await verifyClerkJwt(bearerToken);
  if (clerkPayload?.sub) {
    const clerkId = String(clerkPayload.sub);
    const dbUser = await User.findOne({ clerkId }).select('name email role clerkId managedStationIds').lean();
    if (!dbUser) return null;
    const role = normalizeRole((dbUser as any).role);

    return {
      userId: clerkId,
      clerkId,
      email: (dbUser as any)?.email || clerkPayload.email,
      name: (dbUser as any)?.name,
      role,
      managedStationIds: (dbUser as any).managedStationIds,
      authSource: 'clerk_jwt',
    };
  }

  return null;
}

export async function requireAuth(req: any, res: any): Promise<VerifiedAuthUser | null> {
  const authUser = await verifyRequestAuth(req);
  if (!authUser) {
    res.status(401).json({ message: 'Authentication required' });
    return null;
  }
  return authUser;
}

export async function requireRole(
  req: any,
  res: any,
  allowedRoles: AppRole[]
): Promise<VerifiedAuthUser | null> {
  const authUser = await requireAuth(req, res);
  if (!authUser) return null;
  if (!allowedRoles.includes(authUser.role)) {
    res.status(403).json({ message: 'Forbidden: insufficient role permissions' });
    return null;
  }
  return authUser;
}
