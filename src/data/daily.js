// The rules for coming back: parcels, tasters, the album, the visitor book and the street project.
// Both stores use this file. Nothing here ranks anyone, runs out, or is lost by staying away.
import { FURNITURE_IDS, SHELF, TREASURE_SETS } from '../pixel/items.js';

export const PARCELS_WAIT = 3;   // one a day turns up, and this many wait for you
export const GIFTS_A_DAY = 3;    // to the street project, so it stays everybody's
export const STAMPS = ['heart', 'star', 'flower', 'kitten', 'tea', 'cupcake', 'mug', 'note']; // item pictures, for the visitor book

// Built one after the other. `at` is how many gifts finish each stage.
export const PROJECTS = [
  { id: 'lanterns', name: 'Lanterns over the street', at: [4, 10, 18] },
  { id: 'flowers', name: 'Flower beds by the kerb', at: [4, 10, 18] },
  { id: 'fountain', name: 'A fountain for the row', at: [8, 18, 32] },
];
export const PROJECT_TOTAL = PROJECTS.reduce((n, p) => n + p.at.at(-1), 0);

// Every gift ever given → how far each project has got
export function streetProgress(total) {
  let left = Math.min(total, PROJECT_TOTAL), current = null;
  const projects = PROJECTS.map((p) => {
    const goal = p.at.at(-1), given = Math.min(left, goal);
    left -= given;
    const stage = p.at.filter((n) => given >= n).length;
    const out = { ...p, given, goal, stage, next: p.at[stage] ?? null };
    if (!current && given < goal) current = out;
    return out;
  });
  return { projects, current, stages: Object.fromEntries(projects.map((p) => [p.id, p.stage])) };
}

// What an item counts as in the album. Floor tiles don't count. bag_add() in db/schema.sql does the same.
export function albumKey(itemId) {
  if (typeof itemId !== 'string' || itemId.startsWith('creation:')) return null;
  const i = itemId.indexOf(':');
  return i < 0 ? itemId : `shop:${itemId.slice(0, i)}`;
}

export const ALBUM = [
  { id: 'shops', name: 'Around the row', items: Object.keys(SHELF).map((k) => `shop:${k}`) },
  ...TREASURE_SETS.map((s) => ({ id: s.id, name: s.name, items: s.items.map((i) => i.id) })),
  { id: 'furniture', name: 'Furniture', items: FURNITURE_IDS },
];

// What's in a parcel: mostly treasures, sometimes furniture, and something new to you while there is any
const TREASURE_IDS = TREASURE_SETS.flatMap((s) => s.items.map((i) => i.id));
export function pickParcel(have, rnd = Math.random) {
  const owned = new Set(have), fresh = (list) => list.filter((id) => !owned.has(id));
  const [first, second] = rnd() < 0.35 ? [FURNITURE_IDS, TREASURE_IDS] : [TREASURE_IDS, FURNITURE_IDS];
  const pool = [fresh(first), fresh(second), first].find((l) => l.length);
  return pool[Math.floor(rnd() * pool.length)];
}
