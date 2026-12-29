// Shared by the admin scripts: a connection to the game's Neon database.
// Put DATABASE_URL in .env.local (Vercel → shophouse-row → Storage → the Neon database → .env.local).
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { Client as NeonClient } from '@neondatabase/serverless';

export const SCHEMA = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');

export async function connect(url = process.env.DATABASE_URL) {
  if (!url) { console.error('Put DATABASE_URL in .env.local first (see .env.example).'); process.exit(1); }
  // Neon goes over a web socket, which also works on networks that block the database port. Other Postgres connects directly.
  const client = /\.neon\.tech(?=[:/])/.test(url) ? new NeonClient(url) : new pg.Client({ connectionString: url });
  await client.connect();
  return client;
}

// Everything or nothing.
export async function inTransaction(client, work) {
  await client.query('begin');
  try { const r = await work(); await client.query('commit'); return r; } catch (e) { await client.query('rollback'); throw e; }
}

// A few hundred rows per trip, so a big table doesn't take minutes over the internet.
// Rows are grouped by the columns they have, so a column that's left out gets its default.
export async function insert(client, table, rows) {
  const groups = new Map();
  for (const row of rows) {
    const cols = Object.keys(row).map((c) => `"${c}"`).join(', ');
    if (!groups.has(cols)) groups.set(cols, []);
    groups.get(cols).push(row);
  }
  for (const [cols, list] of groups) for (let i = 0; i < list.length; i += 500) {
    await client.query(`insert into ${table} (${cols}) select ${cols} from json_populate_recordset(null::${table}, $1::text::json)`, [JSON.stringify(list.slice(i, i + 500))]);
  }
}
