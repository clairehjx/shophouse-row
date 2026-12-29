// POST /api/rpc  { action, params }  (Authorization: Bearer <jwt>) → { result } | { error }
// The one way in for everything but logging in. What it can do is in _lib.js.
import { db } from './_db.js';
import { verifyToken, readJson, sendError, handlers } from './_lib.js';

export const rpcWith = (getSql) => async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    const sql = getSql(), me = verifyToken(req);
    if (!me) return res.status(401).json({ error: 'unauthorized' });
    const { action, params } = await readJson(req);
    if (!Object.hasOwn(handlers, action)) return res.status(400).json({ error: `unknown action: ${action}` });
    return res.status(200).json({ result: await handlers[action](sql, params || {}, me) });
  } catch (e) { return sendError(res, e); }
};
export default rpcWith(db);
