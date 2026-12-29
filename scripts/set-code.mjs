// Set a player's secret code (kept only as a bcrypt hash).
//   node --env-file=.env.local scripts/set-code.mjs <playerId> <newCode>
import bcrypt from 'bcryptjs';
import { connect } from './_pg.mjs';

const [, , id, code] = process.argv;
if (!id || !code) { console.error('Usage: node --env-file=.env.local scripts/set-code.mjs <playerId> <newCode>'); process.exit(1); }
const db = await connect();
try {
  const { rows } = await db.query('select id, name from players order by id');
  const p = rows.find((r) => r.id === id);
  if (!p) { console.error(`No player "${id}". There is: ${rows.map((r) => r.id).join(', ')}`); process.exitCode = 1; } else {
    await db.query('insert into secret_codes (player_id, code_hash) values ($1, $2) on conflict (player_id) do update set code_hash = excluded.code_hash', [id, bcrypt.hashSync(code, 10)]);
    console.log(`New secret code set for ${p.name}.`);
  }
} finally { await db.end(); }
