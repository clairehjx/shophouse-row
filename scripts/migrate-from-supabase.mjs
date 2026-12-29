// Moves the whole street from Supabase to Neon: players, codes, shops, bags, creations, notes, trades, news and sessions.
//   npm run db:migrate               copy it
//   npm run db:migrate -- --dry-run  only read and count
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DATABASE_URL in .env.local.
// It only reads from Supabase, only writes to an empty Neon database, and copies everything or nothing.
import { connect, inTransaction, insert, SCHEMA } from './_pg.mjs';

// In this order, because later tables point at players. The second value sorts the pages.
const TABLES = [['players', 'id'], ['secret_codes', 'player_id'], ['shops', 'owner_id'], ['inventory', 'player_id,item_id'], ['creations', 'id'], ['trades', 'id'], ['messages', 'id'], ['announcements', 'id'], ['sessions', 'id']];
const PAGE = 1000;

const base = (process.env.SUPABASE_URL || '').trim().replace(/^(https?:\/\/[^/]+).*$/i, '$1');
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
if (!base || !key) { console.error('Put SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.'); process.exit(1); }

async function readAll(table, order) {
  const rows = [];
  for (;;) {
    let r;
    try {
      r = await fetch(`${base}/rest/v1/${table}?select=*&order=${order}&limit=${PAGE}&offset=${rows.length}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    } catch (e) {
      throw new Error(`Can't reach Supabase (${e.cause?.code || e.message}). If the project is paused, restore it at supabase.com/dashboard and run this again.`);
    }
    if (!r.ok) throw new Error(`Supabase said ${r.status} for ${table}: ${(await r.text()).slice(0, 200)}`);
    const page = await r.json();
    rows.push(...page);
    if (!page.length) return rows; // a full read ends on an empty page, whatever page size Supabase allows
  }
}

try {
  const data = {};
  for (const [table, order] of TABLES) { data[table] = await readAll(table, order); console.log(`${table.padEnd(14)} ${data[table].length}`); }
  if (!data.players.length) throw new Error('Supabase has no players, so there is nothing to move.');
  if (process.argv.includes('--dry-run')) { console.log('Dry run: nothing was written.'); process.exit(0); }

  const db = await connect();
  try {
    await db.query(SCHEMA);
    await inTransaction(db, async () => {
      if ((await db.query('select 1 from players limit 1')).rowCount) throw new Error('This Neon database already has players. Moving needs an empty one, so nothing was changed.');
      for (const [table] of TABLES) {
        // Leave out columns the new tables don't have, and say so
        const known = new Set((await db.query('select column_name from information_schema.columns where table_schema = current_schema() and table_name = $1', [table])).rows.map((r) => r.column_name));
        const extra = [...new Set(data[table].flatMap(Object.keys))].filter((c) => !known.has(c));
        if (extra.length) throw new Error(`${table} has columns the new database doesn't: ${extra.join(', ')}. Add them to db/schema.sql first.`);
        await insert(db, table, data[table]);
        const { rows: [{ n }] } = await db.query(`select count(*)::int as n from ${table}`);
        if (n !== data[table].length) throw new Error(`${table}: read ${data[table].length} rows but wrote ${n}.`);
      }
    });
    console.log('Everything is in Neon, and the counts match. Codes are the same as before.');
  } finally { await db.end(); }
} catch (e) { console.error(e.message); process.exitCode = 1; }
