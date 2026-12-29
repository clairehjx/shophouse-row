// What a brand-new street looks like, as database rows.
import bcrypt from 'bcryptjs';
import { SHOP_TYPE_MAP } from '../src/pixel/shophouse.js';
import { startingInventory } from '../src/pixel/items.js';
import { randomAvatar } from '../src/pixel/avatar.js';

const CLAIRE_AVATAR = { skin: 4, hairStyle: 4, hairColor: 6, outfit: 1, outfitColor: 2, accessory: 1, accessoryColor: 9 };
const FURNITURE = { bed: 1, sofa: 2, table: 1 };
const ROSTER = [
  ['jean', 'Jean', 'teahouse'], ['yiran', 'Yiran', 'petshop'], ['yifei', 'Yifei', 'art'],
  ['iris', 'Iris', 'toy'], ['grace', 'Grace', 'bakery'], ['jeanette', 'Jeanette', 'music'],
  ['claireh', 'Claire H.', 'bookshop'], ['chloe', 'Chloe', 'craft'], ['clairey', 'Claire Y.', 'grocer'],
  ['vera', 'Vera', 'florist'], ['keira', 'Keira', 'snowglobe'], ['laura', 'Laura', 'sweet'],
  ['sharmaine', 'Sharmaine', 'garden'], ['caleb', 'Caleb', 'car'], ['cayden', 'Cayden', 'soda'],
];

// Rows for everybody not already in `have`. A new player's secret code is their id until set-code changes it.
export function seedRows(have = new Set(), rounds = 10) {
  const out = { players: [], secret_codes: [], shops: [], inventory: [] };
  ROSTER.forEach(([id, name, shopType], i) => {
    if (have.has(id)) return;
    const type = SHOP_TYPE_MAP[shopType];
    out.players.push({ id, name, name_lower: name.toLowerCase(), shop_type: shopType, is_admin: id === 'claireh', setup_complete: true, avatar: id === 'claireh' ? CLAIRE_AVATAR : randomAvatar((i + 1) / 14) });
    out.secret_codes.push({ player_id: id, code_hash: bcrypt.hashSync(id, rounds) });
    out.shops.push({ owner_id: id, sign_text: type.name, awning_color: type.awning, wall_color: type.wall, roof_color: type.roof, greeting: `Welcome to my ${type.name}! ${type.emoji}` });
    for (const it of startingInventory(shopType)) out.inventory.push({ player_id: id, item_id: it.itemId, qty: it.qty });
    for (const [item_id, qty] of Object.entries(FURNITURE)) out.inventory.push({ player_id: id, item_id, qty });
  });
  return out;
}
