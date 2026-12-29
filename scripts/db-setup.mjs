// Makes the tables and adds any player who isn't there yet. Never changes anybody who is.
//   npm run db:setup            tables and players
//   npm run db:setup -- --tables-only
// Moving the old street over from Supabase? Run db:migrate instead, on an empty database.
import { connect, inTransaction, insert, SCHEMA } from './_pg.mjs';
import { seedRows } from './seed-data.mjs';

const db = await connect();
try {
  await db.query(SCHEMA);
  console.log('Tables are ready.');
  if (!process.argv.includes('--tables-only')) {
    const have = new Set((await db.query('select id from players')).rows.map((r) => r.id));
    const rows = seedRows(have);
    await inTransaction(db, async () => { for (const table in rows) await insert(db, table, rows[table]); });
    console.log(rows.players.length ? `Added: ${rows.players.map((p) => p.id).join(', ')}. Each one's code is their id until you run set-code.` : 'Everybody is already there.');
  }
} finally { await db.end(); }
