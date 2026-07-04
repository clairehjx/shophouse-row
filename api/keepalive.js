// GET /api/keepalive — hit by a Vercel Cron so Supabase (free tier) never
// auto-pauses from inactivity. A trivial read is enough to count as activity.
import { sb } from './_lib.js';

export default async function handler(req, res) {
  if (process.env.CRON_SECRET) {
    const auth = req.headers.authorization || '';
    if (auth !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ ok: false });
  }
  const db = sb();
  const { error } = await db.from('players').select('id').limit(1);
  return res.status(error ? 500 : 200).json({ ok: !error, error: error?.message || null, ts: new Date().toISOString() });
}
