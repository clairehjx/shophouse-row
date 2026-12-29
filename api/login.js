// POST /api/login  { name, code } → { ok, token, player } | { ok: false, error }
import bcrypt from 'bcryptjs';
import { db } from './_db.js';
import { signToken, readJson, sendError, mapPlayer, touchSession } from './_lib.js';

export const loginWith = (getSql, slow = 500) => async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  try {
    const { name, code } = await readJson(req);
    const sql = getSql();
    const [p] = await sql`select p.*, c.code_hash from players p left join secret_codes c on c.player_id = p.id where p.name_lower = ${String(name || '').trim().toLowerCase()}`;
    const ok = p?.code_hash && await bcrypt.compare(String(code || ''), p.code_hash);
    if (!ok) {
      await new Promise((done) => setTimeout(done, slow)); // makes guessing codes slow
      return res.status(200).json({ ok: false, error: p ? 'code' : 'name' });
    }
    await touchSession(sql, p.id, p.last_seen_at, true);
    await sql`update players set last_seen_at = now() where id = ${p.id}`;
    return res.status(200).json({ ok: true, token: signToken(p.id), player: { ...mapPlayer(p), online: true } });
  } catch (e) { return sendError(res, e); }
};
export default loginWith(db);
