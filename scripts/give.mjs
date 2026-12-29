// Give every player something.
//   node --env-file=.env.local scripts/give.mjs treats      adds food and drinks, each time you run it
//   node --env-file=.env.local scripts/give.mjs furniture   tops everyone up to a bed, two sofas and a table
import { connect } from './_pg.mjs';

const TREATS = { 'bread:Cinnamon Roll': 1, 'candy:Strawberry Lollipop': 1, 'can:Sweet Peaches': 1, 'tea:Brown Sugar Boba': 2 };
const FURNITURE = { bed: 1, sofa: 2, table: 1 };
const what = process.argv[2];
if (!['treats', 'furniture'].includes(what)) { console.error('Say what to give: treats or furniture'); process.exit(1); }
const db = await connect();
try {
  const change = what === 'treats' ? 'inventory.qty + excluded.qty' : 'greatest(inventory.qty, excluded.qty)';
  for (const [item, qty] of Object.entries(what === 'treats' ? TREATS : FURNITURE)) {
    const r = await db.query(`insert into inventory (player_id, item_id, qty) select id, $1, $2::int from players on conflict (player_id, item_id) do update set qty = ${change}`, [item, qty]);
    console.log(`${item}: ${r.rowCount} players`);
  }
} finally { await db.end(); }
