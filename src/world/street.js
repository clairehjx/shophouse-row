// The street: everybody's shophouse in a row, like a long model on a table.
import * as THREE from 'three';
import { SHOP_TYPES, STREET_ORDER, streetIndex } from '../pixel/shophouse.js';
import { randomAvatar } from '../pixel/avatar.js';
import { builder, dispose, clumps, ball, random, PINK, GREEN, plate, words } from './kit.js';
import { shophouse, HOUSE_W, DOOR_X } from './shophouse3d.js';
import { character } from './character.js';
import { resolveItem } from '../pixel/items.js';
import { streetProgress } from '../data/daily.js';
import { cat, bird, parcel, lanternString, flowerbed, fountain } from './models/street-life.js';

const GAP = HOUSE_W + 0.06, SPEED = 5.2, FRONT = 0.45, BACK = 5;

// Before anybody logs in: the same row with everything at its default
const DEMO = STREET_ORDER.map((id, i) => ({ id, name: 'Welcome', shopType: SHOP_TYPES[i * 4 % SHOP_TYPES.length].key, online: i % 3 === 0, setupComplete: true, avatar: randomAvatar((i + 1) / 14) }));

export function createStreet(on, calm) {
  const group = new THREE.Group(), houses = [], folk = new Map(), me = character(null);
  let players = [], shops = {}, mine = null, scenery = null, count = 0, path = null, then = null, near = -1, post = null, lamps = [], pots = [], life = null, extras = null, extrasKey = '', parcels = 0, given = 0;
  group.add(me.g);
  const pos = { x: 0, z: 1.6 };
  const xOf = (i) => (i - (players.length - 1) / 2) * GAP, half = () => players.length * GAP / 2;

  function build(n) {
    if (scenery) dispose(scenery);
    count = n; scenery = new THREE.Group(); group.add(scenery);
    const L = n * GAP + 9, b = builder(), red = '#cf4a30', teal = '#2f7f78', wood = '#8a5633', dark = '#4f3428', cream = '#fbe9c8';
    b.box(L + 0.8, 0.5, 13, '#6b3f26', 0, -0.95, 0.4, 'plank').box(L + 0.2, 0.42, 12.4, '#9a6238', 0, -0.45, 0.4, 'plank');
    b.box(L, 0.06, 5.9, '#dfc19c', 0, -0.05, -0.05, 'paving').box(L, 0.05, 3.6, '#8d7c78', 0, -0.05, 4.7).box(L, 0.08, 0.16, cream, 0, -0.05, 2.95);
    for (let x = -L / 2 + 1; x < L / 2 - 1; x += 2) b.box(0.9, 0.012, 0.1, '#f3dcb0', x, 0, 4.8);
    for (let i = 0; i < 6; i++) b.box(0.42, 0.014, 2.6, '#fbe9c8', -1.9 + i * 0.76, 0, 4.7); // zebra crossing in the middle of the row
    const s = b.build(); scenery.add(s);
    // The news board and letter box stand on the two joins between houses nearest the middle that have no lamp
    const j = Math.floor(n / 2) - (Math.floor(n / 2) % 2 ? 0 : 1), N0 = -half() + j * GAP, L0 = N0 + GAP * 2;

    const props = builder(), leaves = [], rand = random(42); pots = [];
    lamps = [];
    for (let x = -half() ; x <= half() + 0.1; x += GAP * 2) {
      props.box(0.3, 0.14, 0.3, dark, x, 0, 2.6).box(0.09, 4.1, 0.09, dark, x, 0.1, 2.6).box(0.3, 0.36, 0.3, '#fff', x, 4.15, 2.6, 'lamp').box(0.42, 0.09, 0.42, dark, x, 4.51, 2.6);
      lamps.push([x, 3.9, 2.9]);
      if (x + GAP * 2 <= half() + 0.1) for (let i = 1; i < 16; i++) { const t = i / 16; props.box(0.09, 0.12, 0.09, '#fff', x + t * GAP * 2, 4.3 - Math.sin(t * Math.PI) * 0.35, 2.6, 'lamp'); if (i % 3 === 0) props.box(0.26, 0.24, 0.02, [red, cream, teal][i / 3 % 3 | 0], x + t * GAP * 2, 4.08 - Math.sin(t * Math.PI) * 0.35, 2.6, 'plain', 0, 0, 0.78); }
      const bx = x + GAP; if (bx < half() && Math.abs(bx - N0) > 1 && Math.abs(bx - L0) > 1) { props.box(1.7, 0.08, 0.5, wood, bx, 0.42, 2.45, 'plank'); for (const k of [-0.7, 0.7]) props.box(0.1, 0.42, 0.42, dark, bx + k, 0, 2.45); pots.push(bx - 1.35, bx + 1.35); }
    }
    for (const x of pots) { props.box(0.5, 0.36, 0.5, teal, x, 0, 2.5); leaves.push(...ball(rand, x, 0.48, 2.5, 0.18, 18)); }
    for (const [x, z, k] of [[-half() - 2.4, -0.6, 1.1], [half() + 2.4, -0.6, 1.15], [-half() - 2.7, 5.4, 0.8]]) {
      props.box(1.3, 0.5, 1.3, wood, x, 0, z, 'plank').box(1.1, 0.06, 1.1, dark, x, 0.5, z).box(0.28, 2.2 * k, 0.28, dark, x, 0.5, z);
      scenery.add(clumps([...ball(rand, x, 3.2 * k, z, 1.15 * k, 130), ...ball(rand, x - 0.5, 2.7 * k, z + 0.4, 0.65 * k, 45)], PINK));
    }
    // Far away, soft and hazy: the flats and trees behind the row. Close by, soft again: flowers along the near edge
    const far = builder(), bush = [], flowers = [];
    for (let x = -L / 2 - 14, i = 0; x < L / 2 + 14; i++) {
      const w = 3.4 + rand() * 3, h = 9 + rand() * 9, z = -17 - (i % 3) * 5, c = ['#e6d3b6', '#d9b9a4', '#c9d0be', '#dcc3c0'][i % 4];
      far.box(w, h, 2.4, c, x + w / 2, -2, z); for (let y = 1; y < h - 3; y += 1.5) { far.box(w * 0.94, 0.28, 0.2, '#a98f86', x + w / 2, y, z + 1.2); for (let k = 0.6; k < w - 0.4; k += 0.9) if (rand() > 0.45) far.box(0.42, 0.55, 0.1, '#fff', x + k, y + 0.45, z + 1.2, 'window'); }
      x += w + 0.8 + rand() * 2.5;
    }
    for (let x = -L / 2 - 8; x < L / 2 + 8; x += 2.6) bush.push(...ball(rand, x, 4.6 + rand() * 1.6, -8.5 - rand() * 3, 1.7, 30));
    for (let x = -L / 2 + 1; x < L / 2 - 1; x += 3.2 + rand() * 2) flowers.push(...ball(rand, x, 0.18, 6.35, 0.3, 14));
    scenery.add(far.build(false), clumps(bush, GREEN, 2.6), clumps(flowers, [...GREEN, ...PINK], 0.8));
    // Letter box (notes) and notice board (news), near the middle
        post = { notes: [L0, 2.3], news: [N0, 2.3] };
    props.box(0.62, 0.16, 0.62, dark, L0, 0, 2.3).box(0.52, 1.15, 0.52, red, L0, 0.16, 2.3).box(0.64, 0.14, 0.64, red, L0, 1.31, 2.3).box(0.4, 0.1, 0.4, red, L0, 1.45, 2.3).box(0.34, 0.06, 0.02, dark, L0, 1.08, 2.565).box(0.3, 0.2, 0.02, cream, L0, 0.72, 2.565);
    for (const k of [-0.5, 0.5]) props.box(0.1, 1.75, 0.1, dark, N0 + k, 0, 2.3);
    props.box(1.1, 0.95, 0.1, wood, N0, 0.72, 2.3, 'plank').box(1.25, 0.1, 0.3, teal, N0, 1.72, 2.3); for (const [k, y, c] of [[-0.32, 0.82, cream], [0.02, 0.86, '#ffd98a'], [0.33, 0.8, '#f7c0c6']]) props.box(0.27, 0.4, 0.02, c, N0 + k, y, 2.36);
    scenery.add(props.build()); if (leaves.length) scenery.add(clumps(leaves, GREEN, 0.6));
    populate(n);
    const news = plate(words('NEWS', '#fff0c4', { w: 40, h: 14, size: 13 }), 0.85, 0.5); news.position.set(N0, 1.48, 2.362); scenery.add(news);
  }

  // A cat naps at a different door each day, and birds sit on the wire
  function populate(n) {
    if (life) dispose(life.g);
    const d = new Date(), day = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate(), rand = random(day), g = new THREE.Group(), i = Math.floor(rand() * n), c = cat(d.getHours() % 3 ? 'sleep' : 'sit');
    c.position.set(xOf(i) - 0.42, 0.05, 0.62); c.rotation.y = 0.5 - rand(); g.add(c);
    const birds = [0, 1, 2, 3, 4].map(() => {
      const span = Math.floor(rand() * Math.floor(n / 2)), t = 0.15 + rand() * 0.7, o = bird();
      o.position.set(-half() + (span + t) * GAP * 2, 4.41 - Math.sin(t * Math.PI) * 0.35, 2.6); o.scale.setScalar(1.5); o.rotation.y = rand() > 0.5 ? -0.5 : Math.PI + 0.5; g.add(o); return { o, y: o.position.y, wait: rand() * 7 };
    });
    life = { g, cat: c, birds }; group.add(g);
  }
  // Parcels at your own door, and what the row has built together
  function dress() {
    const i = players.findIndex((p) => p.id === mine?.id), { stages } = streetProgress(given), key = JSON.stringify([i, parcels, stages, players.length]);
    if (key === extrasKey) return; extrasKey = key;
    if (extras) dispose(extras);
    extras = new THREE.Group(); group.add(extras); const n = players.length;
    const add = (make, x, y, z) => { const b = builder(); make(b); const o = b.build(); o.position.set(x, y, z); extras.add(o); };
    if (i >= 0 && parcels) add((b) => parcel(b, Math.min(3, parcels), 0, 0), xOf(i) - 1.72, 0.05, 0.95);
    if (stages.lanterns) for (let k = 0; k < n; k++) add((b) => lanternString(b, GAP, stages.lanterns), xOf(k), 5.3, 1.1);
    if (stages.flowers) for (let k = 0; k < n; k++) add((b) => flowerbed(b, stages.flowers, k + 1), xOf(k) + (pots.some((x) => Math.abs(x - xOf(k) - 0.55) < 1.1) ? -0.55 : 0.55), 0, 2.55); // clear of the pots by the benches
    if (stages.fountain) add((b) => fountain(b, stages.fountain), half() + 2.75, 0, 2.6);
  }
  function today(t) { parcels = t.parcels || 0; given = t.street || 0; dress(); }
  // Stand where a project can be seen
  function go(what) { place(players[Math.floor(players.length / 2)]?.id); if (what === 'fountain') { pos.x = half() + 1; pos.z = 3.4; } else pos.z = 3.6; }

  // Only houses that changed are built again
  function set(data) {
    const demo = !data; players = [...(data?.players || DEMO)].sort((a, b) => streetIndex(a.id) - streetIndex(b.id)); shops = data?.shops || {}; const was = mine; mine = data?.me || null;
    if (players.length !== count) { build(players.length); for (const h of houses) if (h) dispose(h.g); houses.length = 0; }
    players.forEach((p, i) => {
      const s = shops[p.id], key = JSON.stringify([p.name, p.shopType, s?.signText, s?.awningColor, s?.wallColor, s?.roofColor, s?.facadeItem, !!resolveItem(s?.facadeItem)]);
      if (houses[i]?.key === key) return;
      if (houses[i]) dispose(houses[i].g);
      const g = shophouse(p, s, i); g.position.x = xOf(i); group.add(g); houses[i] = { g, key };
    });
    // Friends who are online wait outside their shops
    const here = new Set(players.filter((p) => p.online && p.avatar && p.setupComplete && p.id !== mine?.id).map((p) => p.id));
    for (const [id, c] of folk) if (!here.has(id)) { c.drop(); folk.delete(id); }
    players.forEach((p, i) => { if (!here.has(p.id)) return; let c = folk.get(p.id); if (!c) { c = character(p.avatar); folk.set(p.id, c); group.add(c.g); } c.wear(p.avatar); c.g.position.set(xOf(i) + 0.55, 0, 0.95 + (i % 3) * 0.12); c.left = i % 2 === 1; });
    me.g.visible = !demo; if (mine) me.wear(mine.avatar);
    if (mine && was?.id !== mine.id) place(mine.id);
    if (demo) { parcels = 0; given = 0; } dress();
  }
  const patch = (id, shop) => { if (mine) set({ players, shops: { ...shops, [id]: shop }, me: mine }); };
  function place(id) { const i = players.findIndex((p) => p.id === id); if (i < 0) return; pos.x = xOf(i) + DOOR_X; pos.z = 1.5; path = then = null; me.back = false; me.left = false; }

  function step(dt, [dx, dz]) {
    const pushing = dz < 0 && pos.z <= FRONT + 0.05;
    if (dx || dz) { path = then = null; } else if (path) {
      const a = path[0] - pos.x, b = path[1] - pos.z, far = Math.hypot(a, b);
      if (far < SPEED * dt) { [pos.x, pos.z] = path; path = null; } else { dx = a / far; dz = b / far; }
    }
    if (then && !path) { const go = then; then = null; me.moving = false; me.back = true; look(); go(); return; }
    const size = Math.hypot(dx, dz); me.moving = size > 0;
    if (size) { pos.x += dx / size * SPEED * dt; pos.z += dz / size * SPEED * dt; me.face(dx, dz); }
    const end = half() + 1.4; pos.x = Math.max(-end, Math.min(end, pos.x)); pos.z = Math.max(FRONT, Math.min(BACK, pos.z));
    look();
    if (pushing && near >= 0 && Math.abs(pos.x - xOf(near) - DOOR_X) < 0.6) on.enter?.(players[near]); // walked into the door
  }
  function look() {
    const i = Math.round((pos.x) / GAP + (players.length - 1) / 2), ok = players[i] && Math.abs(pos.x - xOf(i)) < GAP / 2 && pos.z < 2.9 ? i : -1;
    if (ok !== near) { near = ok; on.near?.(ok < 0 ? null : players[ok]); }
  }

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), box = new THREE.Box3();
  function tap(ray) {
    for (const kind in post) { const [x, z] = post[kind]; box.min.set(x - 0.75, 0, z - 0.4); box.max.set(x + 0.75, 1.9, z + 0.4); if (ray.intersectBox(box, hit)) { path = [x, 3.1]; then = () => on.act?.(kind); return; } }
    const touched = (o, grow) => ray.intersectBox(box.setFromObject(o).expandByScalar(grow), hit);
    if (life && touched(life.cat, 0.12)) { path = [life.cat.position.x + 0.5, 1.2]; then = () => on.act?.('cat'); return; }
    const own = parcels && players.findIndex((p) => p.id === mine?.id);
    if (parcels && own >= 0) { box.min.set(xOf(own) - 2.05, 0, 0.6); box.max.set(xOf(own) - 1.35, 0.9, 1.3); if (ray.intersectBox(box, hit)) { path = [xOf(own) - 1.2, 1.5]; then = () => on.act?.('parcel'); return; } }
    const g = ray.intersectPlane(plane, hit) && hit.clone();
    if (g && g.z > 0.3 && g.z < 7) { path = [g.x, Math.max(FRONT, Math.min(BACK, g.z))]; then = null; return; }
    box.min.set(-half(), 0, -3); box.max.set(half(), 6.6, 0.5); const p = ray.intersectBox(box, hit); if (!p) return;
    const i = Math.max(0, Math.min(players.length - 1, Math.round(p.x / GAP + (players.length - 1) / 2)));
    path = [xOf(i) + DOOR_X, FRONT + 0.2]; then = () => on.enter?.(players[i]);
  }

  return {
    group, set, patch, place, tap, today, go,
    get pos() { return pos; }, get half() { return half(); },
    xOf: (id) => xOf(Math.max(0, players.findIndex((p) => p.id === id))),
    // The four lamps closest to x, for the lights that really shine
    lampsNear: (x) => [...lamps].sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x)).slice(0, 4),
    refresh() { near = -2; look(); },
    update(dt, t, camera, input, walking) {
      if (mine && walking) step(dt, input); else me.moving = false;
      me.g.position.set(pos.x, 0, pos.z); me.update(dt, t, camera, calm.matches);
      if (life && !calm.matches) {
        const tail = life.cat.getObjectByName('tail'), head = life.cat.getObjectByName('head'); if (tail) tail.rotation.y = Math.sin(t * 1.3) * 0.18; if (head) head.rotation.z = Math.sin(t * 0.7) * 0.05;
        for (const b of life.birds) { const h = (t + b.wait) % 7; b.o.position.y = b.y + (h < 0.4 ? Math.abs(Math.sin(h * Math.PI * 5)) * 0.07 : 0); }
      }
      for (const c of folk.values()) c.update(dt, t, camera, calm.matches);
    },
  };
}
