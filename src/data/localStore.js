// Local-first data store. Everything lives in localStorage so the game is fully
// playable in one browser with no backend. The async function signatures here are
// the contract `api.js` exposes to the UI, and cloudStore.js has the same ones.
import { hashCode } from './hash.js';
import { SHOP_TYPES } from '../pixel/shophouse.js';
import { startingInventory, resolveItem, shelfDefForShop, FURNITURE_IDS } from '../pixel/items.js';
import { randomAvatar } from '../pixel/avatar.js';
import { planBeat } from './sessionLogic.js';
import { PARCELS_WAIT, GIFTS_A_DAY, STAMPS, PROJECT_TOTAL, streetProgress, pickParcel, albumKey } from './daily.js';

// Optional snapshot of the live database, written by `scripts/pull-snapshot.mjs`.
// When present, `npm run dev` seeds from real data instead of the synthetic demo.
// import.meta.glob returns {} when the file is absent (no error); the try/catch keeps
// this importable in plain Node (smoke tests) where import.meta.glob doesn't exist.
let SNAPSHOT = null;
try {
  const mods = import.meta.glob('./snapshot.local.json', { eager: true, import: 'default' });
  SNAPSHOT = Object.values(mods)[0] || null;
} catch { SNAPSHOT = null; }

// Storage key is versioned; a fresh snapshot (new pulledAt) gets its own key so
// re-pulling auto-reseeds local state without manually clearing localStorage.
const STORAGE_KEY = SNAPSHOT ? `shophouse-row/snap-${SNAPSHOT.pulledAt}` : 'shophouse-row/v17';

// --- inventory helpers (mutate an inventory array in place) ---
function addToInv(inv, itemId, n = 1) {
  const e = inv.find((i) => i.itemId === itemId);
  if (e) e.qty += n;
  else inv.push({ itemId, qty: n });
}
function removeFromInv(inv, itemId, n = 1) {
  const e = inv.find((i) => i.itemId === itemId);
  if (!e || e.qty < n) return false;
  e.qty -= n;
  if (e.qty <= 0) inv.splice(inv.indexOf(e), 1);
  return true;
}

// A player counts as "online" if seen within this window. In local play, you make
// a neighbour online by playing as them (dev switcher); Phase 5 swaps this for
// real-time presence. Demo neighbours seed as recently-seen so the street looks alive.
const ONLINE_WINDOW = 5 * 60 * 1000;

// Look of an unclaimed "Opening soon" storefront.
const VACANT = { awningColor: '#cfc4ad', wallColor: '#efe7d4', roofColor: '#9a8f7a', signText: 'Opening soon' };

// A few neighbours start already set up, so the street feels alive and there are
// shops to visit/trade with. Their shop types are claimed (and unique).
// Claire H.'s saved default avatar (frozen so it stays the same for testing).
// dark skin · pink twin-tails · mint dress · cream bow
const CLAIRE_AVATAR = { skin: 4, hairStyle: 4, hairColor: 6, outfit: 1, outfitColor: 2, accessory: 1, accessoryColor: 9 };

// All shops open by default, pre-assigned. Claire H. keeps her saved avatar.
const DEMO = {
  claireh: { shopType: 'bookshop', seed: 0.05, avatar: CLAIRE_AVATAR },
  chloe: { shopType: 'craft', seed: 0.13 },
  jean: { shopType: 'teahouse', seed: 0.21 },
  yiran: { shopType: 'petshop', seed: 0.29 },
  yifei: { shopType: 'art', seed: 0.37 },
  iris: { shopType: 'toy', seed: 0.45 },
  grace: { shopType: 'bakery', seed: 0.53 },
  jeanette: { shopType: 'music', seed: 0.61 },
  clairey: { shopType: 'grocer', seed: 0.69 },
  vera: { shopType: 'florist', seed: 0.77 },
  keira: { shopType: 'snowglobe', seed: 0.85 },
  laura: { shopType: 'sweet', seed: 0.93 },
  sharmaine: { shopType: 'garden', seed: 0.99 },
  caleb: { shopType: 'car', seed: 0.37 },
  cayden: { shopType: 'soda', seed: 0.43 },
};

// The fixed 12-player roster from the game plan. Claire H. is admin.
// Default dev secret codes are the lowercase id (see DEV-NOTES.md) and can be
// changed any time by clearing localStorage and editing this seed.
// Street order (left→right). Claire H. and Chloe sit in the middle (indices 6 & 7).
const ROSTER = [
  { id: 'jean', name: 'Jean' },
  { id: 'yiran', name: 'Yiran' },
  { id: 'yifei', name: 'Yifei' },
  { id: 'iris', name: 'Iris' },
  { id: 'grace', name: 'Grace' },
  { id: 'jeanette', name: 'Jeanette' },
  { id: 'claireh', name: 'Claire H.', isAdmin: true },
  { id: 'chloe', name: 'Chloe' },
  { id: 'clairey', name: 'Claire Y.' },
  { id: 'vera', name: 'Vera' },
  { id: 'keira', name: 'Keira' },
  { id: 'laura', name: 'Laura' },
  { id: 'sharmaine', name: 'Sharmaine' },
  { id: 'caleb', name: 'Caleb' },
  { id: 'cayden', name: 'Cayden' },
];

let state = null;

function load() {
  if (state) return state;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = JSON.parse(raw);
  } catch {
    state = null;
  }
  // Migrate older saved states so newer fields never read as undefined.
  if (state) {
    if (!state.creations) state.creations = {};
    if (!state.announcements) state.announcements = [];
    if (!state.sessions) state.sessions = [];
    if (state.shops) for (const s of Object.values(state.shops)) { if (!s.interior) s.interior = []; if (!s.interior2) s.interior2 = []; }
  }
  return state;
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Seed the store on first run. Idempotent. Hashes the default dev codes.
export async function ensureSeeded() {
  if (load()) return;
  if (SNAPSHOT) { await seedFromSnapshot(); return; }
  const players = {};
  const codes = {};
  const shops = {};
  const inventory = {};
  for (const r of ROSTER) {
    const demo = DEMO[r.id];
    const type = demo ? SHOP_TYPES.find((s) => s.key === demo.shopType) : null;
    players[r.id] = {
      id: r.id,
      name: r.name,
      shopType: demo ? demo.shopType : null, // unclaimed until the player picks at setup
      isAdmin: !!r.isAdmin,
      setupComplete: !!demo,
      avatar: demo ? (demo.avatar || randomAvatar(demo.seed)) : null,
      lastSeenAt: demo ? Date.now() : 0, // demo neighbours start "online"
      newsSeenAt: 0, // last time they opened the News tab
    };
    codes[r.id] = await hashCode(r.id); // default code = the id, e.g. "chloe"
    shops[r.id] = type
      ? {
          ownerId: r.id,
          signText: type.name,
          awningColor: type.awning,
          wallColor: type.wall,
          roofColor: type.roof,
          facadeItem: null, // street window shows the shop's signature sprite
          greeting: `Welcome to my ${type.name}! ${type.emoji}`,
          interior: [],
          interior2: [], // second-floor placements
        }
      : { ownerId: r.id, ...VACANT, facadeItem: null, greeting: '', interior: [], interior2: [] };
    // Demo players also get a couple of each furniture piece so the drag editor is testable.
    inventory[r.id] = demo ? [...startingInventory(demo.shopType), ...FURNITURE_IDS.map((id) => ({ itemId: id, qty: 2 }))] : [];
  }
  state = { players, codes, shops, inventory, creations: {}, messages: [], trades: [], announcements: [], sessions: [], session: null, seq: 1 };
  // Sample conversations + a trade so the social loop is testable the moment you log in.
  const t0 = Date.now();
  state.messages.push(
    { id: nextId('m'), from: 'claireh', to: 'iris', body: 'Hi Iris! Welcome to the row 🎉', read: true, createdAt: t0 - 7200_000 },
    { id: nextId('m'), from: 'iris', to: 'claireh', body: 'Thank you! Your bookshop is the best 📚', read: true, createdAt: t0 - 6900_000 },
    { id: nextId('m'), from: 'iris', to: 'claireh', body: 'Can I borrow Matilda? 🥺', read: false, createdAt: t0 - 3600_000 },
    { id: nextId('m'), from: 'grace', to: 'claireh', body: 'Fresh bread for a book sometime? 🥖📖', read: false, createdAt: t0 - 1800_000 },
  );
  state.trades.push({ id: nextId('t'), from: 'grace', to: 'claireh', offeredItemId: 'bread:Sourdough', requestedItemId: 'book:Matilda', status: 'pending', createdAt: t0 - 1800_000 });
  state.announcements.push({ id: nextId('a'), body: 'Welcome to Shophouse Row! 🎉 Decorate your shop and say hi to your neighbours.', by: 'claireh', createdAt: t0 - 5400_000 });
  save();
}

// Build local state from a pulled live-database snapshot. JSON-clone so edits in dev
// don't mutate the imported module. Codes default to each player id (the dev "Play as"
// switcher needs none); real bcrypt codes are never pulled.
async function seedFromSnapshot() {
  const clone = JSON.parse(JSON.stringify(SNAPSHOT));
  const codes = {};
  for (const id of Object.keys(clone.players)) codes[id] = await hashCode(id);
  state = {
    players: clone.players,
    codes,
    shops: clone.shops,
    inventory: clone.inventory || {},
    creations: clone.creations || {},
    messages: clone.messages || [],
    trades: clone.trades || [],
    announcements: clone.announcements || [],
    sessions: clone.sessions || [],
    session: null,
    seq: 100000, // well above any local "m1/t1/cr1" ids to avoid collisions
  };
  // Make sure every player has an inventory array and every shop has both floors.
  for (const id of Object.keys(state.players)) if (!state.inventory[id]) state.inventory[id] = [];
  for (const s of Object.values(state.shops)) { if (!s.interior) s.interior = []; if (!s.interior2) s.interior2 = []; }
  // Local-testing convenience: top up every player with the new furniture so it shows in
  // the Decorate palette (the live snapshot predates furniture). addToInv merges, so real
  // pulled inventory is untouched. Has no effect in production (cloudStore is used there).
  for (const id of Object.keys(state.players))
    for (const itemId of FURNITURE_IDS) addToInv(state.inventory[id], itemId, 2);
  save();
}

// ---- Auth -----------------------------------------------------------------

function findByName(name) {
  const norm = String(name).trim().toLowerCase();
  return Object.values(state.players).find(
    (p) => p.name.toLowerCase() === norm || p.id === norm,
  );
}

export async function nameExists(name) {
  await ensureSeeded();
  return !!findByName(name);
}

export async function login(name, code) {
  await ensureSeeded();
  const player = findByName(name);
  if (!player) return { ok: false, error: 'name' };
  const hash = await hashCode(code);
  if (hash !== state.codes[player.id]) return { ok: false, error: 'code' };
  await recordBeat(player.id, { active: true }); // login is an active beat; stamps lastSeenAt
  state.session = { playerId: player.id };
  save();
  return { ok: true, player: publicPlayer(player) };
}

export function getSession() {
  load();
  if (!state || !state.session) return null;
  const p = state.players[state.session.playerId];
  return p ? publicPlayer(p) : null;
}

export function logout() {
  load();
  if (!state) return;
  state.session = null;
  save();
}

// ---- Players --------------------------------------------------------------

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    shopType: p.shopType,
    isAdmin: p.isAdmin,
    setupComplete: p.setupComplete,
    avatar: p.avatar,
    online: Date.now() - (p.lastSeenAt || 0) < ONLINE_WINDOW,
  };
}

export async function listPlayers() {
  await ensureSeeded();
  return Object.values(state.players).map(publicPlayer);
}

export async function getPlayer(id) {
  await ensureSeeded();
  const p = state.players[id];
  return p ? publicPlayer(p) : null;
}

// Save avatar (+ optionally a chosen shop type) and mark setup complete.
export async function completeSetup(id, { avatar, shopType }) {
  await ensureSeeded();
  const p = state.players[id];
  if (!p) return null;
  if (avatar) p.avatar = avatar;
  if (shopType && shopType !== p.shopType) {
    p.shopType = shopType;
    const def = SHOP_TYPES.find((s) => s.key === shopType);
    const shop = state.shops[id];
    if (def && shop) {
      shop.signText = def.name;
      shop.awningColor = def.awning;
      shop.wallColor = def.wall;
      shop.roofColor = def.roof;
      shop.facadeItem = null; // street window uses the shop's signature sprite
      if (!shop.greeting) shop.greeting = `Welcome to my ${def.name}! ${def.emoji}`;
    }
    // Merge the shop's starting stock into the player's bag when they claim it.
    if (!state.inventory[id]) state.inventory[id] = [];
    startingInventory(shopType).forEach((s) => addToInv(state.inventory[id], s.itemId, s.qty));
  }
  p.setupComplete = true;
  save();
  return publicPlayer(p);
}

// ---- Inventory ------------------------------------------------------------

export async function getInventory(ownerId) {
  await ensureSeeded();
  return (state.inventory[ownerId] || []).map((it) => ({ ...it }));
}

export async function addInventoryItem(ownerId, itemId, qty = 1) {
  await ensureSeeded();
  if (!state.inventory[ownerId]) state.inventory[ownerId] = [];
  addToInv(state.inventory[ownerId], itemId, qty);
  save();
  return getInventory(ownerId);
}

// ---- Custom pixel creations (per player) ----------------------------------

// Creations are a GLOBAL registry { id: {id,name,sprite,by} } so a traded/gifted
// "creation:<id>" renders for whoever holds it. getCreations() returns all of them.
export async function getCreations() {
  await ensureSeeded();
  if (!state.creations) state.creations = {};
  return Object.values(state.creations).map((c) => ({ ...c }));
}

// Saving a pixel image registers it and drops one copy into the maker's bag.
export async function addCreation(ownerId, { name, sprite }) {
  await ensureSeeded();
  if (!state.creations) state.creations = {};
  const id = nextId('cr');
  state.creations[id] = { id, name: String(name || 'Creation').slice(0, 24), sprite, by: ownerId };
  if (!state.inventory[ownerId]) state.inventory[ownerId] = [];
  addToInv(state.inventory[ownerId], `creation:${id}`, 1);
  happened(ownerId, 'tile');
  save();
  return { id };
}

// Remove an item. By default removes the whole entry (used for titled books).
export async function removeInventoryItem(ownerId, itemId, all = true) {
  await ensureSeeded();
  const inv = state.inventory[ownerId] || [];
  const idx = inv.findIndex((i) => i.itemId === itemId);
  if (idx >= 0) {
    if (all || inv[idx].qty <= 1) inv.splice(idx, 1);
    else inv[idx].qty -= 1;
  }
  save();
  return getInventory(ownerId);
}

// Re-save just the avatar (profile edit).
export async function saveAvatar(id, avatar) {
  await ensureSeeded();
  const p = state.players[id];
  if (!p) return null;
  p.avatar = avatar;
  save();
  return publicPlayer(p);
}

// ---- Shops ----------------------------------------------------------------

export async function getShop(ownerId) {
  await ensureSeeded();
  return state.shops[ownerId] ? { ...state.shops[ownerId] } : null;
}

export async function listShops() {
  await ensureSeeded();
  return Object.values(state.shops).map((s) => ({ ...s }));
}

export async function saveShop(ownerId, patch) {
  await ensureSeeded();
  const shop = state.shops[ownerId];
  if (!shop) return null;
  const before = { ...shop }, differs = (...keys) => keys.some((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(shop[k] ?? null));
  Object.assign(shop, patch);
  if (differs('awningColor', 'wallColor', 'roofColor')) happened(ownerId, 'paint');
  if (differs('signText')) happened(ownerId, 'sign');
  if (differs('interior', 'interiorTheme')) happened(ownerId, 'room');
  save();
  return { ...shop };
}

// Dev helper used by the "Play as…" switcher and reset button.
export async function devSwitch(id) {
  await ensureSeeded();
  const p = state.players[id];
  if (!p) return null;
  await recordBeat(id, { active: true }); // dev "Play as" counts as an active beat
  state.session = { playerId: id };
  save();
  return publicPlayer(p);
}

export function resetStore() {
  state = null;
  localStorage.removeItem(STORAGE_KEY);
}

function nextId(prefix) {
  if (!state.seq) state.seq = 1;
  return `${prefix}${state.seq++}`;
}

// ---- Play sessions (local parity for the cloud heartbeat) -----------------
// Local play has no 60s timer; instead login/devSwitch record an active beat. The
// gap/active accounting is the SAME pure logic the server uses (sessionLogic.js),
// so the smoke test exercises it with a controlled clock.
export async function recordBeat(playerId, { active = false, at = Date.now() } = {}) {
  await ensureSeeded();
  const p = state.players[playerId];
  if (!p) return;
  const mine = state.sessions.filter((s) => s.playerId === playerId).sort((a, b) => b.lastPingAt - a.lastPingAt);
  const plan = planBeat(mine[0] || null, p.lastSeenAt || 0, at, active);
  if (plan.kind === 'extend') {
    const s = mine[0];
    s.lastPingAt = plan.patch.lastPingAt;
    if ('activeSeconds' in plan.patch) { s.activeSeconds = plan.patch.activeSeconds; s.lastActiveAt = plan.patch.lastActiveAt; }
  } else {
    state.sessions.push({ id: nextId('s'), playerId, ...plan.row });
  }
  p.lastSeenAt = at;
  save();
}
export async function listSessions(playerId) {
  await ensureSeeded();
  return state.sessions.filter((s) => !playerId || s.playerId === playerId).map((s) => ({ ...s }));
}

// ---- Messages (sticky notes, ≤100 chars, no open chat) --------------------

export async function sendMessage(fromId, toId, body) {
  await ensureSeeded();
  const msg = {
    id: nextId('m'), from: fromId, to: toId,
    body: String(body).slice(0, 100), read: false, createdAt: Date.now(),
  };
  state.messages.push(msg);
  save();
  return { ...msg };
}

export async function listInbox(playerId) {
  await ensureSeeded();
  return state.messages
    .filter((m) => m.to === playerId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((m) => ({ ...m }));
}

export async function markInboxRead(playerId) {
  await ensureSeeded();
  let changed = false;
  state.messages.forEach((m) => { if (m.to === playerId && !m.read) { m.read = true; changed = true; } });
  if (changed) save();
}

// Conversations grouped by the other person, each with full history (oldest→newest).
export async function listThreads(playerId) {
  await ensureSeeded();
  const map = new Map();
  for (const m of state.messages) {
    if (m.from !== playerId && m.to !== playerId) continue;
    const other = m.from === playerId ? m.to : m.from;
    if (!map.has(other)) map.set(other, []);
    map.get(other).push({ ...m, mine: m.from === playerId });
  }
  const threads = [];
  for (const [withId, msgs] of map) {
    msgs.sort((a, b) => a.createdAt - b.createdAt);
    threads.push({
      withId,
      messages: msgs,
      unread: msgs.filter((m) => !m.mine && !m.read).length,
      lastAt: msgs[msgs.length - 1].createdAt,
    });
  }
  threads.sort((a, b) => b.lastAt - a.lastAt);
  return threads;
}

// Mark just one conversation's incoming notes as read.
export async function markThreadRead(playerId, withId) {
  await ensureSeeded();
  let changed = false;
  state.messages.forEach((m) => { if (m.to === playerId && m.from === withId && !m.read) { m.read = true; changed = true; } });
  if (changed) save();
  return changed;
}

// Unsend: only the sender can delete their own message.
export async function deleteMessage(playerId, messageId) {
  await ensureSeeded();
  const m = state.messages.find((x) => x.id === messageId);
  if (!m || m.from !== playerId) return { ok: false, error: 'forbidden' };
  state.messages = state.messages.filter((x) => x.id !== messageId);
  save();
  return { ok: true };
}

// ---- Trades ---------------------------------------------------------------

export async function proposeTrade(fromId, toId, offeredItemId, requestedItemId) {
  await ensureSeeded();
  const fromInv = state.inventory[fromId] || [];
  const toInv = state.inventory[toId] || [];
  if (!fromInv.find((i) => i.itemId === offeredItemId && i.qty > 0)) return { ok: false, error: "You don't have that item." };
  if (!toInv.find((i) => i.itemId === requestedItemId && i.qty > 0)) return { ok: false, error: "They don't have that item." };
  const trade = { id: nextId('t'), from: fromId, to: toId, offeredItemId, requestedItemId, status: 'pending', createdAt: Date.now() };
  state.trades.push(trade);
  save();
  return { ok: true, trade: { ...trade } };
}

// Retract: only the proposer can cancel their own still-pending offer.
export async function retractTrade(playerId, tradeId) {
  await ensureSeeded();
  const t = state.trades.find((x) => x.id === tradeId);
  if (!t || t.from !== playerId || t.status !== 'pending') return { ok: false, error: 'Trade not found.' };
  t.status = 'retracted';
  save();
  return { ok: true };
}

export async function listTrades(playerId) {
  await ensureSeeded();
  const mine = state.trades.filter((t) => t.from === playerId || t.to === playerId);
  const byNew = (a, b) => b.createdAt - a.createdAt;
  return {
    incoming: mine.filter((t) => t.to === playerId && t.status === 'pending').sort(byNew).map((t) => ({ ...t })),
    outgoing: mine.filter((t) => t.from === playerId && t.status === 'pending').sort(byNew).map((t) => ({ ...t })),
    history: mine.filter((t) => t.status !== 'pending').sort(byNew).map((t) => ({ ...t })),
  };
}

export async function respondTrade(tradeId, accept) {
  await ensureSeeded();
  const t = state.trades.find((x) => x.id === tradeId);
  if (!t || t.status !== 'pending') return { ok: false, error: 'Trade not found.' };
  if (!accept) { t.status = 'declined'; save(); return { ok: true, trade: { ...t } }; }

  const fromInv = (state.inventory[t.from] ||= []);
  const toInv = (state.inventory[t.to] ||= []);
  if (!removeFromInv(fromInv, t.offeredItemId, 1)) { t.status = 'declined'; save(); return { ok: false, error: 'The offer is no longer available.' }; }
  if (!removeFromInv(toInv, t.requestedItemId, 1)) { addToInv(fromInv, t.offeredItemId, 1); t.status = 'declined'; save(); return { ok: false, error: 'You no longer have that item.' }; }
  addToInv(toInv, t.offeredItemId, 1);
  addToInv(fromInv, t.requestedItemId, 1);
  t.status = 'accepted';
  save();
  return { ok: true, trade: { ...t } };
}

// Give one of your items to another player (no exchange). They get it in their bag
// plus a note so they know. Returns {ok} / {ok:false,error}.
export async function giftItem(fromId, toId, itemId) {
  await ensureSeeded();
  const fromInv = state.inventory[fromId] || [];
  if (!removeFromInv(fromInv, itemId, 1)) return { ok: false, error: "You don't have that item." };
  if (!state.inventory[toId]) state.inventory[toId] = [];
  addToInv(state.inventory[toId], itemId, 1);
  const name = itemId.startsWith('creation:')
    ? (state.creations?.[itemId.slice(9)]?.name || 'a gift')
    : (resolveItem(itemId)?.name || itemId);
  state.messages.push({ id: nextId('m'), from: fromId, to: toId, body: `🎁 I sent you ${name}!`, read: false, createdAt: Date.now() });
  save();
  return { ok: true };
}

// Notification counts for the header badges.
export async function getCounts(playerId) {
  await ensureSeeded();
  const seen = state.players[playerId]?.newsSeenAt || 0;
  return {
    unread: state.messages.filter((m) => m.to === playerId && !m.read).length,
    pendingTrades: state.trades.filter((t) => t.to === playerId && t.status === 'pending').length,
    news: state.announcements.filter((a) => a.createdAt > seen).length,
  };
}

// ---- Announcements (admin broadcast → everyone's News tab) -----------------

export async function listAnnouncements() {
  await ensureSeeded();
  return [...state.announcements].sort((a, b) => b.createdAt - a.createdAt).map((a) => ({ ...a }));
}

export async function postAnnouncement(playerId, body) {
  await ensureSeeded();
  if (!state.players[playerId]?.isAdmin) return { ok: false, error: 'Only the admin can post announcements.' };
  const text = String(body || '').trim().slice(0, 280);
  if (!text) return { ok: false, error: 'Write something first.' };
  const a = { id: nextId('a'), body: text, by: playerId, createdAt: Date.now() };
  state.announcements.push(a);
  save();
  return { ok: true, announcement: { ...a } };
}

export async function markNewsRead(playerId) {
  await ensureSeeded();
  const p = state.players[playerId];
  if (p) { p.newsSeenAt = Date.now(); save(); }
}

// ---- Reasons to come back (the rules are in daily.js) ---------------------
const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Singapore's day, like the server
const daily = () => (state.daily ||= { visits: [], parcels: {}, album: {}, happenings: [], donations: [], seen: {}, parcelDay: {}, sampleDay: {} });
function happened(by, kind) {
  const d = daily(), day = today();
  d.happenings = [{ by, kind, day, at: Date.now() }, ...d.happenings.filter((h) => h.by !== by || h.kind !== kind || h.day !== day)].slice(0, 30);
}
// The album is whatever was ever in the bag or the rooms; here it's filled in when it is looked at
function albumOf(id) {
  const keys = new Set(daily().album[id] || []), shop = state.shops[id] || {};
  for (const i of [...(state.inventory[id] || []), ...(shop.interior || []), ...(shop.interior2 || [])]) { const k = albumKey(i.itemId); if (k) keys.add(k); }
  return (daily().album[id] = [...keys]);
}
export async function getAlbum(me) { await ensureSeeded(); const a = albumOf(me); save(); return a; }
export async function getToday(me) {
  await ensureSeeded();
  const d = daily(), mine = (d.parcels[me] ||= []), since = d.parcelDay[me], have = albumOf(me);
  const days = since ? Math.round((Date.parse(today()) - Date.parse(since)) / 864e5) : PARCELS_WAIT;
  for (let i = Math.min(PARCELS_WAIT - mine.length, days); i > 0; i--) mine.push(pickParcel([...have, ...mine]));
  d.parcelDay[me] = today();
  save();
  return {
    parcels: mine.length, sample: d.sampleDay[me] !== today(), street: d.donations.length,
    visitors: new Set(d.visits.filter((v) => v.owner === me && v.at > (d.seen[me] || 0)).map((v) => v.from)).size,
  };
}
export async function openParcel(me) {
  await ensureSeeded();
  const have = albumOf(me), item = daily().parcels[me]?.shift();
  if (!item) return { ok: false, error: 'No parcels waiting.' };
  addToInv(state.inventory[me] ||= [], item, 1);
  albumOf(me); save();
  return { ok: true, itemId: item, fresh: !have.includes(albumKey(item)) };
}
export async function takeSample(me, ownerId) {
  await ensureSeeded();
  if (ownerId === me) return { ok: false, error: 'Tasters come from friends.' };
  const prefix = shelfDefForShop(state.players[ownerId]?.shopType)?.prefix;
  const shelf = (state.inventory[ownerId] || []).filter((i) => i.itemId.startsWith(`${prefix}:`));
  if (!shelf.length) return { ok: false, error: 'Their shelf is empty today.' };
  if (daily().sampleDay[me] === today()) return { ok: false, error: "You've had today's taster. There's another tomorrow." };
  daily().sampleDay[me] = today();
  const { itemId } = shelf[Math.floor(Math.random() * shelf.length)];
  addToInv(state.inventory[me] ||= [], itemId, 1);
  albumOf(me); save();
  return { ok: true, itemId };
}
export async function visitShop(me, ownerId, stamp) {
  await ensureSeeded();
  if (ownerId === me) return { ok: false };
  const d = daily(), day = today(), old = d.visits.find((v) => v.owner === ownerId && v.from === me && v.day === day);
  const v = old || { owner: ownerId, from: me, day, stamp: null };
  if (!old) d.visits.push(v);
  v.at = Date.now();
  if (STAMPS.includes(stamp)) v.stamp = stamp;
  save();
  return { ok: true };
}
export async function listVisits(me) {
  await ensureSeeded();
  const seen = daily().seen[me] || 0;
  return daily().visits.filter((v) => v.owner === me).sort((a, b) => b.at - a.at).slice(0, 60).map((v) => ({ from: v.from, at: v.at, stamp: v.stamp, fresh: v.at > seen }));
}
export async function markVisitsRead(me) { await ensureSeeded(); daily().seen[me] = Date.now(); save(); return { ok: true }; }
export async function listHappenings() { await ensureSeeded(); return daily().happenings.map(({ by, kind, at }) => ({ by, kind, at })); }
export async function getStreet(me) {
  await ensureSeeded();
  const all = daily().donations, mine = all.filter((g) => g.by === me && g.day === today()).length;
  return { total: all.length, left: Math.max(0, GIFTS_A_DAY - mine), helpers: [...new Set(all.map((g) => state.players[g.by].name))].sort() };
}
export async function giveToStreet(me, itemId) {
  const { total, left } = await getStreet(me);
  if (total >= PROJECT_TOTAL) return { ok: false, error: 'Everything is built!' };
  if (!left) return { ok: false, error: "That's plenty for today. Thank you!" };
  albumOf(me);
  if (!removeFromInv(state.inventory[me] || [], itemId, 1)) return { ok: false, error: "You don't have that item." };
  daily().donations.push({ by: me, itemId, day: today(), at: Date.now() });
  const was = streetProgress(total).stages, now = streetProgress(total + 1).stages;
  const grew = Object.keys(now).find((k) => now[k] > was[k]) || null;
  if (grew) happened(me, `street:${grew}:${now[grew]}`);
  save();
  return { ok: true, total: total + 1, grew };
}
