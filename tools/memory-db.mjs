// A real Postgres in memory (PGlite) with the game's tables, for the tests and cloud-dev.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { seedRows } from '../scripts/seed-data.mjs';
import { insert } from '../scripts/_pg.mjs';

export async function memoryDb({ seed = true } = {}) {
  const pg = new PGlite();
  await pg.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  if (seed) { const rows = seedRows(new Set(), 4); for (const t in rows) await insert(pg, t, rows[t]); }
  // The same shape as Neon's `sql`: a tagged template that gives rows
  const sql = async (parts, ...values) => (await pg.query(parts.reduce((q, p, i) => `${q}$${i}${p}`), values)).rows;
  return { pg, sql };
}
