import { dispatchApi } from '../server/router.js';

export default async function handler(req: any, res: any) {
  const path = new URL(req.url || '/', 'http://localhost').pathname.replace(/\/$/, '');
  const rewritten = req.query?.__route;
  const endpoint = path !== '/api/dispatch' && path.startsWith('/api/')
    ? path
    : typeof rewritten === 'string' ? `/api/${rewritten}` : '';
  return dispatchApi(endpoint, req, res);
}
