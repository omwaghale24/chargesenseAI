import handler1 from './auth/driver-sync.js';
import handler2 from './auth/manager-login.js';
import handler3 from './auth/login.js';
import handler4 from './auth/register.js';
import handler5 from './bookings/index.js';
import handler6 from './proposals/index.js';
import handler7 from './proposals/like.js';
import handler8 from './telemetry/index.js';
import handler9 from './stations/index.js';
import handler10 from './stations/register.js';
import handler11 from './chargers/index.js';
import handler12 from './ev-models/index.js';
import handler13 from './users/profile.js';
import handler14 from './articles/index.js';
import handler15 from './gnn/recommendations.js';
import handler16 from './invoices/index.js';
import handler17 from './grid/monitoring.js';
import handler18 from './grid/pauses.js';
import handler19 from './tariffs/index.js';
import handler20 from './sessions/index.js';
import handler21 from './sessions/start.js';
import handler22 from './sessions/stop.js';

type ApiHandler = (req: any, res: any) => Promise<unknown>;

const handlers: Record<string, ApiHandler> = {
  '/api/auth/driver-sync': handler1,
  '/api/auth/manager-login': handler2,
  '/api/auth/login': handler3,
  '/api/auth/register': handler4,
  '/api/bookings': handler5,
  '/api/proposals': handler6,
  '/api/proposals/like': handler7,
  '/api/telemetry': handler8,
  '/api/stations': handler9,
  '/api/stations/register': handler10,
  '/api/chargers': handler11,
  '/api/ev-models': handler12,
  '/api/users/profile': handler13,
  '/api/articles': handler14,
  '/api/gnn/recommendations': handler15,
  '/api/invoices': handler16,
  '/api/grid/monitoring': handler17,
  '/api/grid/pauses': handler18,
  '/api/tariffs': handler19,
  '/api/sessions': handler20,
  '/api/sessions/start': handler21,
  '/api/sessions/stop': handler22,
};

export async function dispatchApi(path: string, req: any, res: any) {
  // Only public reference endpoints explicitly opt into CDN caching.
  res.setHeader('Cache-Control', 'private, no-store');
  const handler = Object.hasOwn(handlers, path) ? handlers[path] : null;
  if (!handler) return res.status(404).json({ message: 'API endpoint not found' });
  try {
    return await handler(req, res);
  } catch (error: any) {
    console.error('API request failed:', path, error?.name || 'Error');
    if (!res.headersSent) return res.status(500).json({ message: 'Unable to process this request. Please try again.' });
  }
}
