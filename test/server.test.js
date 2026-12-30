import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryDb } from '../tools/memory-db.mjs';
import { handlers as H } from '../api/_lib.js';
import { loginWith } from '../api/login.js';
import { rpcWith } from '../api/rpc.js';
import { readFileSync } from 'node:fs';
import { albumKey, streetProgress, PROJECT_TOTAL } from '../src/data/daily.js';

process.env.JWT_SECRET = 'test';
const { sql, pg } = await memoryDb();
const qty = async (who, item) => (await H.getInventory(sql, { ownerId: who })).find((i) => i.itemId === item)?.qty || 0;
async function call(handler, body, token) {
  const out = {};
  const res = { status(n) { out.status = n; return this; }, json(x) { out.body = x; return this; } };
  await handler({ method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body }, res);
  return out;
}
const login = loginWith(() => sql, 0), rpc = rpcWith(() => sql);

test('logging in needs the right name and code', async () => {
  assert.equal((await call(login, { name: 'nobody', code: 'x' })).body.error, 'name');
  assert.equal((await call(login, { name: 'chloe', code: 'x' })).body.error, 'code');
  const { body } = await call(login, { name: ' CHLOE ', code: 'chloe' });
  assert.ok(body.ok && body.token);
  assert.equal(body.player.id, 'chloe');
  assert.ok(!JSON.stringify(body).includes('code_hash') && !JSON.stringify(body).includes('$2'));
  assert.equal((await call(rpc, { action: 'listPlayers' })).status, 401);
  assert.equal((await call(rpc, { action: 'listPlayers' }, body.token)).body.result.length, 15);
  assert.equal((await call(rpc, { action: 'constructor' }, body.token)).status, 400);
});

test('a database that is down is not reported as a wrong name', async () => {
  const down = loginWith(() => { throw new Error('secret host unreachable'); }, 0), log = console.error;
  console.error = () => {};
  const r = await call(down, { name: 'chloe', code: 'chloe' });
  console.error = log;
  assert.equal(r.status, 500);
  assert.ok(!r.body.error.includes('secret host') && r.body.error !== 'name');
});

test('saving a shop changes only what was sent, and only your own', async () => {
  const before = await H.getShop(sql, { ownerId: 'chloe' });
  const interior = [{ itemId: 'sofa', x: 40, y: 60, rot: 1 }, { itemId: 'mug', c: 1, r: 1 }];
  await H.saveShop(sql, { ownerId: 'chloe', patch: { interior, interiorTheme: 'rose' } }, 'chloe');
  const after = await H.getShop(sql, { ownerId: 'chloe' });
  assert.deepEqual(after, { ...before, interior, interiorTheme: 'rose' });
  await H.saveShop(sql, { ownerId: 'chloe', patch: { interiorTheme: null, signText: 'Knots' } }, 'chloe');
  assert.deepEqual(await H.getShop(sql, { ownerId: 'chloe' }), { ...after, interiorTheme: null, signText: 'Knots' });
  assert.equal((await H.saveShop(sql, { ownerId: 'chloe', patch: { signText: 'Mine' } }, 'iris')).error, 'forbidden');
});

test('taking the last one twice at once only works once', async () => {
  await H.addInventoryItem(sql, { ownerId: 'vera', itemId: 'candle' }, 'vera');
  const all = await Promise.all([1, 2, 3].map(() => H.giftItem(sql, { toId: 'keira', itemId: 'candle' }, 'vera')));
  assert.equal(all.filter((r) => r.ok).length, 1);
  assert.equal(await qty('vera', 'candle'), 0);
  assert.equal(await qty('keira', 'candle'), 1);
  const [thread] = await H.listThreads(sql, {}, 'keira');
  assert.equal(thread.unread, 1);
  assert.match(thread.messages[0].body, /I sent you Candle!/);
});

test('accepting a trade swaps one of each, once', async () => {
  await H.proposeTrade(sql, { toId: 'grace', offeredItemId: 'toy:Robot', requestedItemId: 'bread:Rye' }, 'iris');
  const { incoming: [t] } = await H.listTrades(sql, {}, 'grace');
  assert.equal((await H.respondTrade(sql, { tradeId: t.id, accept: true }, 'chloe')).ok, false);
  const all = await Promise.all([1, 2].map(() => H.respondTrade(sql, { tradeId: t.id, accept: true }, 'grace')));
  assert.equal(all.filter((r) => r.ok).length, 1);
  assert.deepEqual([await qty('iris', 'toy:Robot'), await qty('grace', 'toy:Robot'), await qty('iris', 'bread:Rye'), await qty('grace', 'bread:Rye')], [0, 1, 1, 0]);
  assert.equal((await H.listTrades(sql, {}, 'iris')).history[0].status, 'accepted');
});

test('a trade for something already gone moves nothing', async () => {
  await H.proposeTrade(sql, { toId: 'jean', offeredItemId: 'candy:Lemon', requestedItemId: 'tea:Taro' }, 'laura');
  await H.removeInventoryItem(sql, { ownerId: 'laura', itemId: 'candy:Lemon' }, 'laura');
  const { incoming: [t] } = await H.listTrades(sql, {}, 'jean');
  assert.match((await H.respondTrade(sql, { tradeId: t.id, accept: true }, 'jean')).error, /no longer available/);
  assert.equal(await qty('jean', 'tea:Taro'), 1);
  assert.equal(await qty('laura', 'tea:Taro'), 0);
});

test('notes, news and their badges', async () => {
  await H.sendMessage(sql, { toId: 'caleb', body: 'x'.repeat(300) }, 'cayden');
  assert.equal((await H.postAnnouncement(sql, { body: 'hi' }, 'cayden')).ok, false);
  assert.equal((await H.postAnnouncement(sql, { body: 'hi' }, 'claireh')).ok, true);
  assert.deepEqual(await H.getCounts(sql, {}, 'caleb'), { unread: 1, pendingTrades: 0, news: 1 });
  const [{ messages: [m] }] = await H.listThreads(sql, {}, 'caleb');
  assert.equal(m.body.length, 100);
  assert.equal(await H.markThreadRead(sql, { withId: 'cayden' }, 'caleb'), true);
  assert.equal(await H.markThreadRead(sql, { withId: 'cayden' }, 'caleb'), false);
  await H.markNewsRead(sql, {}, 'caleb');
  assert.deepEqual(await H.getCounts(sql, {}, 'caleb'), { unread: 0, pendingTrades: 0, news: 0 });
  assert.equal((await H.deleteMessage(sql, { messageId: m.id }, 'caleb')).ok, false);
  assert.equal((await H.deleteMessage(sql, { messageId: m.id }, 'cayden')).ok, true);
});

test('creations, looks and play sessions', async () => {
  const { id } = await H.addCreation(sql, { name: 'Tile', sprite: ['ab', 'cd'] }, 'jean');
  assert.deepEqual((await H.getCreations(sql)).find((c) => c.id === id), { id, name: 'Tile', sprite: ['ab', 'cd'], by: 'jean' });
  assert.equal(await qty('jean', `creation:${id}`), 1);
  assert.deepEqual((await H.saveAvatar(sql, { avatar: { skin: 2 } }, 'jean')).avatar, { skin: 2 });
  await H.ping(sql, { active: true }, 'jean');
  await H.ping(sql, { active: true }, 'jean');
  assert.equal((await sql`select * from sessions where player_id = ${'jean'}`).length, 1);
  assert.equal((await H.getPlayer(sql, { id: 'jean' })).online, true);
});

// --- Reasons to come back ---
const daysAgo = (n) => sql`update players set parcel_day = street_day() - ${n}::int, sample_day = null where id = ${'yifei'}`;

test('parcels turn up once a day, three wait, and nothing is lost by staying away', async () => {
  assert.equal((await H.getToday(sql, {}, 'yifei')).parcels, 3);
  assert.equal((await H.getToday(sql, {}, 'yifei')).parcels, 3);
  const opened = await Promise.all([1, 2, 3, 4].map(() => H.openParcel(sql, {}, 'yifei')));
  const got = opened.filter((o) => o.ok);
  assert.equal(got.length, 3);
  assert.equal(new Set(got.map((g) => g.itemId)).size, 3);
  assert.ok(got.every((g) => g.fresh));
  for (const g of got) assert.equal(await qty('yifei', g.itemId), 1);
  assert.equal((await H.getToday(sql, {}, 'yifei')).parcels, 0);
  await daysAgo(1);
  const both = await Promise.all([1, 2].map(() => H.getToday(sql, {}, 'yifei')));
  assert.deepEqual(both.map((b) => b.parcels), [1, 1]);
  await daysAgo(40);
  assert.equal((await H.getToday(sql, {}, 'yifei')).parcels, 3);
});

test('one taster a day, from a friend, and their shelf keeps it', async () => {
  const shelf = await H.getInventory(sql, { ownerId: 'keira' });
  assert.equal((await H.takeSample(sql, { ownerId: 'yifei' }, 'yifei')).ok, false);
  const all = await Promise.all([1, 2].map(() => H.takeSample(sql, { ownerId: 'keira' }, 'yifei')));
  assert.equal(all.filter((r) => r.ok).length, 1);
  assert.match(all.find((r) => r.ok).itemId, /^globe:/);
  assert.deepEqual(await H.getInventory(sql, { ownerId: 'keira' }), shelf);
  assert.ok((await H.getAlbum(sql, {}, 'yifei')).includes('shop:globe'));
});

test('the visitor book is one line per friend per day, and only yours to read', async () => {
  await H.visitShop(sql, { ownerId: 'vera' }, 'vera');
  await H.visitShop(sql, { ownerId: 'vera' }, 'iris');
  await H.visitShop(sql, { ownerId: 'vera', stamp: 'star' }, 'iris');
  await H.visitShop(sql, { ownerId: 'vera', stamp: '<b>' }, 'iris');
  assert.equal((await H.getToday(sql, {}, 'vera')).visitors, 1);
  const book = await H.listVisits(sql, { ownerId: 'grace' }, 'vera');
  assert.deepEqual(book.map((v) => [v.from, v.stamp, v.fresh]), [['iris', 'star', true]]);
  await H.markVisitsRead(sql, {}, 'vera');
  assert.equal((await H.getToday(sql, {}, 'vera')).visitors, 0);
  assert.deepEqual(await H.listVisits(sql, {}, 'iris'), []);
});

test('news writes itself, once a day for each kind, and only when something changed', async () => {
  const mine = async () => (await H.listHappenings(sql)).filter((h) => h.by === 'laura').map((h) => h.kind).sort();
  const shop = await H.getShop(sql, { ownerId: 'laura' });
  await H.saveShop(sql, { ownerId: 'laura', patch: { signText: shop.signText, awningColor: shop.awningColor } }, 'laura');
  await H.saveShop(sql, { ownerId: 'laura', patch: { interior2: [{ itemId: 'bed', x: 20, y: 20, rot: 0 }] } }, 'laura');
  assert.deepEqual(await mine(), []); // upstairs is private
  for (const c of ['#111111', '#222222']) await H.saveShop(sql, { ownerId: 'laura', patch: { awningColor: c } }, 'laura');
  await H.addCreation(sql, { name: 'Tile', sprite: ['ab'] }, 'laura');
  assert.deepEqual(await mine(), ['paint', 'tile']);
  assert.equal((await H.saveShop(sql, { ownerId: 'laura', patch: { upstairsOpen: true } }, 'laura')).upstairsOpen, true);
});

test('the street project grows with gifts, three a day each', async () => {
  await H.addInventoryItem(sql, { ownerId: 'caleb', itemId: 'mug', qty: 5 }, 'caleb');
  assert.equal((await H.giveToStreet(sql, { itemId: 'nothing' }, 'caleb')).ok, false);
  const all = await Promise.all([1, 2, 3, 4, 5].map(() => H.giveToStreet(sql, { itemId: 'mug' }, 'caleb')));
  assert.equal(all.filter((r) => r.ok).length, 3);
  assert.equal(await qty('caleb', 'mug'), 2);
  await H.addInventoryItem(sql, { ownerId: 'grace', itemId: 'jar' }, 'grace');
  assert.equal((await H.giveToStreet(sql, { itemId: 'jar' }, 'grace')).grew, 'lanterns');
  assert.deepEqual(await H.getStreet(sql, {}, 'caleb'), { total: 4, left: 0, helpers: ['Caleb', 'Grace'] });
  assert.ok((await H.listHappenings(sql)).some((h) => h.kind === 'street:lanterns:1'));
  assert.deepEqual(streetProgress(PROJECT_TOTAL).stages, { lanterns: 3, flowers: 3, fountain: 3 });
  assert.equal(streetProgress(PROJECT_TOTAL).current, null);
});

test('the album starts with what people already had, and running the setup again is safe', async () => {
  await sql`insert into inventory values (${'sharmaine'}, ${'sofa'}, 1) on conflict do nothing`;
  await sql`update shops set interior = ${'[{"itemId":"lamp","x":20,"y":20},{"itemId":"creation:x","x":1,"y":1}]'}::text::jsonb where owner_id = ${'sharmaine'}`;
  await pg.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  const album = await H.getAlbum(sql, {}, 'sharmaine');
  assert.ok(album.includes('sofa') && album.includes('lamp') && album.includes('shop:seed') && !album.some((k) => k.startsWith('creation')));
  for (const id of ['mug', 'book:Matilda', 'creation:x', 'tr-kopi']) assert.equal((await sql`select album_key(${id}::text) as k`)[0].k, albumKey(id));
});
