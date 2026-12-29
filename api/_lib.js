// Everything the game can ask the server to do. Files starting with "_" are not routes on Vercel.
import jwt from 'jsonwebtoken';
import { planBeat } from '../src/data/sessionLogic.js';
import { resolveItem } from '../src/pixel/items.js';

const ONLINE_WINDOW = 5 * 60 * 1000;

export function signToken(playerId) {
  return jwt.sign({ sub: playerId }, process.env.JWT_SECRET, { expiresIn: '60d' });
}
export function verifyToken(req) {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!t) return null;
  try { return jwt.verify(t, process.env.JWT_SECRET).sub; } catch { return null; }
}
export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const c of req) raw += c;
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}
// What went wrong goes to the log; the browser only gets a plain sentence.
export function sendError(res, e) {
  if (!e.status) console.error(e);
  return res.status(e.status || 500).json({ ok: false, error: e.status ? e.message : 'Something went wrong on the street. Try again in a moment.' });
}

const nid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ms = (x) => (x ? new Date(x).getTime() : 0);
const json = (x) => JSON.stringify(x ?? null); // sent as text and cast, so arrays never turn into Postgres arrays

export const mapPlayer = (p) => ({
  id: p.id, name: p.name, shopType: p.shop_type, isAdmin: p.is_admin,
  setupComplete: p.setup_complete, avatar: p.avatar,
  online: Date.now() - ms(p.last_seen_at) < ONLINE_WINDOW,
});
const mapShop = (s) => (s ? {
  ownerId: s.owner_id, signText: s.sign_text, awningColor: s.awning_color, wallColor: s.wall_color,
  roofColor: s.roof_color, facadeItem: s.facade_item, greeting: s.greeting,
  interior: s.interior || [], interior2: s.interior2 || [], interiorTheme: s.interior_theme || null,
} : null);
const mapMessage = (m) => ({ id: m.id, from: m.from_player, to: m.to_player, body: m.body, read: m.read, createdAt: ms(m.created_at) });
const mapTrade = (t) => ({ id: t.id, from: t.from_player, to: t.to_player, offeredItemId: t.offered_item_id, requestedItemId: t.requested_item_id, status: t.status, createdAt: ms(t.created_at) });

// Log or extend a play session. `prevSeen` is last_seen_at from BEFORE this beat.
export async function touchSession(sql, playerId, prevSeen, active) {
  const [s] = await sql`select id, last_ping_at, active_seconds from sessions where player_id = ${playerId} order by last_ping_at desc limit 1`;
  const last = s ? { id: s.id, lastPingAt: ms(s.last_ping_at), activeSeconds: s.active_seconds } : null;
  const plan = planBeat(last, ms(prevSeen), Date.now(), active);
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  if (plan.kind === 'extend') {
    const p = plan.patch;
    await sql`update sessions set last_ping_at = ${iso(p.lastPingAt)}::timestamptz,
      active_seconds = coalesce(${p.activeSeconds ?? null}::int, active_seconds),
      last_active_at = coalesce(${iso(p.lastActiveAt)}::timestamptz, last_active_at) where id = ${plan.sessionId}`;
    return;
  }
  const r = plan.row;
  await sql`insert into sessions (id, player_id, started_at, last_ping_at, last_active_at, active_seconds)
    values (${nid('s')}, ${playerId}, ${iso(r.startedAt)}::timestamptz, ${iso(r.lastPingAt)}::timestamptz, ${iso(r.lastActiveAt)}::timestamptz, ${r.activeSeconds}::int)`;
}

const forbidden = { error: 'forbidden' };

// Each handler: (sql, params, me) → result. `me` is the signed-in player's id.
export const handlers = {
  async ping(sql, { active }, me) {
    const [p] = await sql`select last_seen_at from players where id = ${me}`;
    await touchSession(sql, me, p?.last_seen_at, !!active);
    await sql`update players set last_seen_at = now() where id = ${me}`;
    return { ok: true };
  },
  async listPlayers(sql) { return (await sql`select * from players`).map(mapPlayer); },
  async getPlayer(sql, { id }) { const [p] = await sql`select * from players where id = ${id}`; return p ? mapPlayer(p) : null; },
  async completeSetup(sql, { avatar, shopType }, me) {
    await sql`update players set setup_complete = true, avatar = coalesce(${avatar ? json(avatar) : null}::text::jsonb, avatar),
      shop_type = coalesce(${shopType || null}::text, shop_type) where id = ${me}`;
    return handlers.getPlayer(sql, { id: me });
  },
  async saveAvatar(sql, { avatar }, me) {
    await sql`update players set avatar = ${json(avatar)}::text::jsonb where id = ${me}`;
    return handlers.getPlayer(sql, { id: me });
  },

  async getShop(sql, { ownerId }) { const [s] = await sql`select * from shops where owner_id = ${ownerId}`; return mapShop(s); },
  async listShops(sql) { return (await sql`select * from shops`).map(mapShop); },
  async saveShop(sql, { ownerId, patch: p = {} }, me) {
    if (ownerId !== me) return forbidden;
    const has = (k) => Object.hasOwn(p, k);
    const text = (k, max) => (p[k] == null ? null : String(p[k]).slice(0, max));
    const room = (k) => json(Array.isArray(p[k]) ? p[k].slice(0, 400) : []);
    await sql`update shops set updated_at = now(),
      sign_text = case when ${has('signText')}::boolean then ${text('signText', 24)}::text else sign_text end,
      awning_color = case when ${has('awningColor')}::boolean then ${text('awningColor', 9)}::text else awning_color end,
      wall_color = case when ${has('wallColor')}::boolean then ${text('wallColor', 9)}::text else wall_color end,
      roof_color = case when ${has('roofColor')}::boolean then ${text('roofColor', 9)}::text else roof_color end,
      facade_item = case when ${has('facadeItem')}::boolean then ${text('facadeItem', 80)}::text else facade_item end,
      greeting = case when ${has('greeting')}::boolean then ${text('greeting', 120)}::text else greeting end,
      interior_theme = case when ${has('interiorTheme')}::boolean then ${text('interiorTheme', 24)}::text else interior_theme end,
      interior = case when ${has('interior')}::boolean then ${room('interior')}::text::jsonb else interior end,
      interior2 = case when ${has('interior2')}::boolean then ${room('interior2')}::text::jsonb else interior2 end
      where owner_id = ${ownerId}`;
    return handlers.getShop(sql, { ownerId });
  },

  async getInventory(sql, { ownerId }) {
    return (await sql`select item_id, qty from inventory where player_id = ${ownerId} and qty > 0 order by item_id`).map((r) => ({ itemId: r.item_id, qty: r.qty }));
  },
  async addInventoryItem(sql, { ownerId, itemId, qty = 1 }, me) {
    if (ownerId !== me) return forbidden;
    const n = Math.max(1, Math.min(99, Math.floor(Number(qty)) || 1));
    await sql`select bag_add(${me}::text, ${String(itemId).slice(0, 80)}::text, ${n}::int)`;
    return handlers.getInventory(sql, { ownerId });
  },
  async removeInventoryItem(sql, { ownerId, itemId, all = true }, me) {
    if (ownerId !== me) return forbidden;
    await sql`select bag_take(${me}::text, ${itemId}::text, ${!!all}::boolean)`;
    return handlers.getInventory(sql, { ownerId });
  },

  async getCreations(sql) { return (await sql`select * from creations`).map((c) => ({ id: c.id, name: c.name, sprite: c.sprite, by: c.by_player })); },
  async addCreation(sql, { name, sprite }, me) {
    const id = nid('cr');
    const rows = Array.isArray(sprite) ? sprite.slice(0, 24).map((r) => String(r).slice(0, 24)) : [];
    await sql`insert into creations (id, name, sprite, by_player) values (${id}, ${String(name || 'Creation').slice(0, 24)}, ${json(rows)}::text::jsonb, ${me})`;
    await sql`select bag_add(${me}::text, ${`creation:${id}`}::text, 1)`;
    return { id };
  },

  async sendMessage(sql, { toId, body }, me) {
    await sql`insert into messages (id, from_player, to_player, body) values (${nid('m')}, ${me}, ${toId}, ${String(body).slice(0, 100)})`;
    return { ok: true };
  },
  async listInbox(sql, _p, me) { return (await sql`select * from messages where to_player = ${me} order by created_at desc`).map(mapMessage); },
  async markInboxRead(sql, _p, me) { await sql`update messages set read = true where to_player = ${me} and not read`; return { ok: true }; },
  async markThreadRead(sql, { withId }, me) {
    return (await sql`update messages set read = true where to_player = ${me} and from_player = ${withId} and not read returning id`).length > 0;
  },
  // Unsend: only the sender can delete their own note, and it goes for both of them.
  async deleteMessage(sql, { messageId }, me) {
    const gone = await sql`delete from messages where id = ${messageId} and from_player = ${me} returning id`;
    return gone.length ? { ok: true } : { ok: false, error: 'forbidden' };
  },
  async listThreads(sql, _p, me) {
    const map = new Map();
    for (const m of await sql`select * from messages where from_player = ${me} or to_player = ${me} order by created_at`) {
      const mine = m.from_player === me, other = mine ? m.to_player : m.from_player;
      if (!map.has(other)) map.set(other, []);
      map.get(other).push({ ...mapMessage(m), mine });
    }
    return [...map].map(([withId, messages]) => ({
      withId, messages, unread: messages.filter((x) => !x.mine && !x.read).length, lastAt: messages.at(-1).createdAt,
    })).sort((a, b) => b.lastAt - a.lastAt);
  },

  async proposeTrade(sql, { toId, offeredItemId, requestedItemId }, me) {
    const has = async (who, item) => (await sql`select 1 from inventory where player_id = ${who} and item_id = ${item} and qty > 0`).length > 0;
    if (!await has(me, offeredItemId)) return { ok: false, error: "You don't have that item." };
    if (!await has(toId, requestedItemId)) return { ok: false, error: "They don't have that item." };
    await sql`insert into trades (id, from_player, to_player, offered_item_id, requested_item_id) values (${nid('t')}, ${me}, ${toId}, ${offeredItemId}, ${requestedItemId})`;
    return { ok: true };
  },
  async listTrades(sql, _p, me) {
    const all = (await sql`select * from trades where from_player = ${me} or to_player = ${me} order by created_at desc`).map(mapTrade);
    return {
      incoming: all.filter((t) => t.to === me && t.status === 'pending'),
      outgoing: all.filter((t) => t.from === me && t.status === 'pending'),
      history: all.filter((t) => t.status !== 'pending'),
    };
  },
  // Nothing is held while an offer waits (items move when it's accepted), so this only changes the status.
  async retractTrade(sql, { tradeId }, me) {
    const done = await sql`update trades set status = 'retracted' where id = ${tradeId} and from_player = ${me} and status = 'pending' returning id`;
    return done.length ? { ok: true } : { ok: false, error: 'Trade not found.' };
  },
  async respondTrade(sql, { tradeId, accept }, me) {
    if (!accept) {
      const done = await sql`update trades set status = 'declined' where id = ${tradeId} and to_player = ${me} and status = 'pending' returning id`;
      return done.length ? { ok: true } : { ok: false, error: 'Trade not found.' };
    }
    const [{ how }] = await sql`select accept_trade(${tradeId}::text, ${me}::text) as how`;
    if (how === 'ok') return { ok: true };
    return { ok: false, error: { offer_gone: 'The offer is no longer available.', yours_gone: 'You no longer have that item.' }[how] || 'Trade not found.' };
  },
  async giftItem(sql, { toId, itemId }, me) {
    let name = resolveItem(itemId)?.name || 'a gift';
    if (String(itemId).startsWith('creation:')) name = (await sql`select name from creations where id = ${itemId.slice(9)}`)[0]?.name || 'a gift';
    const [{ ok }] = await sql`select give_gift(${me}::text, ${toId}::text, ${itemId}::text, ${nid('m')}::text, ${`🎁 I sent you ${name}!`}::text) as ok`;
    return ok ? { ok: true } : { ok: false, error: "You don't have that item." };
  },
  async getCounts(sql, _p, me) {
    const [c] = await sql`select
      (select count(*) from messages where to_player = ${me} and not read)::int as unread,
      (select count(*) from trades where to_player = ${me} and status = 'pending')::int as trades,
      (select count(*) from announcements where created_at > coalesce((select news_seen_at from players where id = ${me}), 'epoch'))::int as news`;
    return { unread: c.unread, pendingTrades: c.trades, news: c.news };
  },

  // News: the admin posts, everybody reads.
  async listAnnouncements(sql) {
    return (await sql`select * from announcements order by created_at desc`).map((a) => ({ id: a.id, body: a.body, by: a.by_player, createdAt: ms(a.created_at) }));
  },
  async postAnnouncement(sql, { body }, me) {
    const [p] = await sql`select is_admin from players where id = ${me}`;
    if (!p?.is_admin) return { ok: false, error: 'Only the admin can post announcements.' };
    const text = String(body || '').trim().slice(0, 280);
    if (!text) return { ok: false, error: 'Write something first.' };
    await sql`insert into announcements (id, body, by_player) values (${nid('a')}, ${text}, ${me})`;
    return { ok: true };
  },
  async markNewsRead(sql, _p, me) { await sql`update players set news_seen_at = now() where id = ${me}`; return { ok: true }; },
};
