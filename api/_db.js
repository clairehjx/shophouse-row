// The database: Neon Postgres. Handlers only ever get `sql`, a tagged template that returns rows,
// so the tests can hand them another Postgres.
import { neon } from '@neondatabase/serverless';

let sql = null;
export function db() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url || !process.env.JWT_SECRET) {
    const e = new Error('The street isn’t set up yet.');
    e.status = 503;
    throw e;
  }
  return sql ??= neon(url);
}
