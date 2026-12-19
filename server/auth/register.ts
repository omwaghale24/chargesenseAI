import driverSync from './driver-sync.js';

export default async function handler(req: any, res: any) {
  const body = req.body ?? {};
  req.body = { ...body, username: body.username || String(body.email || '').split('@')[0], loginMethod: 'LOCAL_REGISTER' };
  return driverSync(req, res, 201);
}
