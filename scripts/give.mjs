// Give every player something.
//   node --env-file=.env.local scripts/give.mjs treats      adds food and drinks, each time you run it
//   node --env-file=.env.local scripts/give.mjs furniture   tops everyone up to two sofas and one each of the other seven first pieces
import { connect } from './_pg.mjs';

const TREATS = { 'bread:Cinnamon Roll': 1, 'candy:Strawberry Lollipop': 1, 'can:Sweet Peaches': 1, 'tea:Brown Sugar Boba': 2 };
const FURNITURE = { bed: 1, sofa: 2, table: 1, armchair: 1, bookshelf: 1, lamp: 1, rug: 1, planter: 1 };
const what = process.argv[2];
if (!['treats', 'furniture'].includes(what)) { console.error('Say what to give: treats or furniture'); process.exit(1); }
const db = await connect();
try {
  const placed = what === 'treats' ? '' : `where not exists (select 1 from shops s, lateral jsonb_array_elements(s.interior || s.interior2) p where s.owner_id = players.id and p->>'itemId' = $1)`; // not if it's already in their room
  const change = what === 'treats' ? 'inventory.qty + excluded.qty' : 'greatest(inventory.qty, excluded.qty)';
  for (const [item, qty] of Object.entries(what === 'treats' ? TREATS : FURNITURE)) {
    const r = await db.query(`insert into inventory (player_id, item_id, qty) select id, $1, $2::int from players ${placed} on conflict (player_id, item_id) do update set qty = ${change}`, [item, qty]);
    await db.query('insert into album (player_id, item_key) select player_id, album_key(item_id) from inventory where item_id = $1 on conflict do nothing', [item]);
    console.log(`${item}: ${r.rowCount} players`);
  }
} finally { await db.end(); }
