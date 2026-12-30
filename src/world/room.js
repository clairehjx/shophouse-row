// The inside of a shop, 12 by 9 tiles, on the same grid the flat game used. Two floors.
// Positions here are world units (1 = one tile); saved placements stay in the old pixels (16 to a tile).
import * as THREE from 'three';
import { TILE, COLS, ROWS, ROOM_W, ROOM_H } from '../pixel/roomGeom.js';
import { normalizePlacement, placeableSprite, rotateSprite, isFloorTile, isSolid, resolveItem, ITEM_PALETTE, shelfDefForShop, shelfItemsFromInventory } from '../pixel/items.js';
import { spriteSize } from '../pixel/engine.js';
import { drawRoomBase } from '../pixel/roomEngine.js';
import { resolveTheme } from '../pixel/themes.js';
import { shade, SHOP_TYPE_MAP } from '../pixel/shophouse.js';
import { MAT, builder, canvas, texture, plate, words, voxels, dispose, clumps, ball, random, GREEN, PX } from './kit.js';
import { placeable } from './furniture.js';
import { character } from './character.js';

// # wall · . floor · C counter · O owner · B/G shelves · D door · S stairs up · X stairs down
const MAPS = {
  shop: ['############', '#S...OO....#', '#S.CCCCC...#', '#..........#', '#B........G#', '#B........G#', '#..........#', '#..........#', '#####DD#####'],
  upstairs: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '#....XX....#', '############'],
};
const SPAWN = { shop: [5.5, 7.5], upstairs: [5.5, 6.5], stairs: [1.5, 3.5] }; // in tiles
const KIND = { B: 'shelf', G: 'collected', C: 'counter', O: 'counter', S: 'stairs', X: 'stairsdown', D: 'door' };
// Boxes to tap, in tiles: [x0, z0, x1, z1, height]
const TAPS = {
  shop: { stairs: [1, 1, 2, 3, 1.6], counter: [3, 1, 8, 3, 1.5], shelf: [1, 4, 2, 6, 1.4], collected: [10, 4, 11, 6, 1.4], door: [5, 8, 7, 9, 0.4] },
  upstairs: { stairsdown: [5, 7, 7, 8, 0.6] },
};
const STEPS = [[4.88, 1.2], [4.55, 0.8], [4.22, 0.4]]; // the stands' three steps: distance from the middle, height
const X0 = COLS / 2, Z0 = ROWS / 2, WALL_H = 2.7, SPEED = 3.9, CELL = 0.5;
const at = (map, x, z) => map[Math.floor(z)]?.[Math.floor(x)] ?? '#';

// What you see around the room: the pavement in front, and the roofs of the town behind, soft and far away
function backdrop() {
  const g = new THREE.Group(), b = builder(), rand = random(23), bush = [];
  b.box(46, 0.3, 5.2, '#dfc19c', 0, -1.15, 7.7, 'paving').box(46, 0.34, 0.24, '#fbe9c8', 0, -1.2, 10.4).box(46, 0.2, 14, '#8d7c78', 0, -1.3, 17.4);
  for (let x = -21; x < 22; x += 3) b.box(1.5, 0.02, 0.16, '#f3dcb0', x, -1.09, 14);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = s * (9.4 + k * 5), c = ['#e2c9a6', '#d8b7a2', '#c9cdb4'][k]; b.box(4.7, 3.4, 9.6, c, x, -1.2, -0.4).box(4.8, 0.14, 5.4, '#a6533a', x, 2.9, 2, 'roof', 0.34).box(4.8, 0.14, 5.4, '#a6533a', x, 2.9, -3, 'roof', -0.34).box(4.8, 0.2, 0.4, '#7d3b2a', x, 3.82, -0.5); for (const w of [-1.2, 1.2]) b.box(0.9, 1.1, 0.1, '#fff', x + w, 0.6, 4.45, 'window'); }
  for (let row = 0; row < 5; row++) for (let x = -24 - row * 3; x < 24 + row * 3;) {
    const w = 3 + rand() * 2.4, z = -9 - row * 4.6, y = -4.6 + row * 0.35 + rand() * 0.8, c = ['#b85c40', '#c47a4e', '#8f5a4a', '#5f8a84', '#a6533a'][Math.floor(rand() * 5)], wall = ['#f0dcc0', '#e6b8b0', '#cfdcc8', '#f3d9a4'][Math.floor(rand() * 4)];
    b.box(w, 3.4, 3.4, wall, x + w / 2, y, z).box(w + 0.2, 0.14, 2.2, c, x + w / 2, y + 3.75, z + 0.95, 'roof', 0.42).box(w + 0.2, 0.14, 2.2, c, x + w / 2, y + 3.75, z - 0.95, 'roof', -0.42).box(w + 0.2, 0.16, 0.3, c, x + w / 2, y + 4.2, z);
    for (let k = 0.7; k < w - 0.4; k += 1.1) b.box(0.55, 0.8, 0.1, '#fff', x + k, y + 1.7, z + 1.72, 'window');
    if (rand() > 0.55) bush.push(...ball(rand, x, y + 3.2, z + 2.4, 1.1, 26));
    x += w + 0.15;
  }
  for (const s of [-1, 1]) { b.box(1, 0.6, 1, '#2f7f78', s * 5.6, -0.86, 7); bush.push(...ball(rand, s * 5.6, 0.1, 7, 0.6, 40)); }
  g.add(b.build(false), clumps(bush, GREEN, 1.6)); return g;
}

export function createRoom(on, calm) {
  const group = new THREE.Group(), stuff = new THREE.Group(), goods = new THREE.Group();
  group.add(stuff, goods); group.visible = false;
  let shell = null, d = null, floor = 'shop', solids = [], items = [], near = null, path = [], then = null, keeper = null, shellKey = '', goodsKey = '', stuffKey = '';
  let editing = false, chosen = null, picked = null, drag = null;
  const me = character(null, 0.85); group.add(me.g);
  const ring = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), new THREE.LineBasicMaterial({ color: '#bf3f27', toneMapped: false })); ring.visible = false; group.add(ring);
  const outside = backdrop(); group.add(outside);
  const pos = { x: 5.5, z: 7.5 }; // where you stand, in tiles

  // --- Walls, floor and the things that never move ---
  function buildShell() {
    const theme = resolveTheme(d.shop, d.owner, floor), type = SHOP_TYPE_MAP[d.owner.shopType], key = [floor, JSON.stringify(theme), d.shop.signText, d.shop.awningColor, d.owner.shopType].join('|');
    if (key === shellKey) return; shellKey = key;
    if (shell) dispose(shell);
    const b = builder(), wall = shade(theme.wall, -0.07), base = theme.base, wood = '#8a5633', dark = '#5a3826', cream = '#fbe9c8', awning = d.shop.awningColor || type?.awning || '#8fc7a0';
    outside.position.y = floor === 'shop' ? 0 : -2.7;
    b.box(13.2, 0.5, 10.2, '#6b3f26', 0, -0.85, 0, 'plank').box(12.6, 0.35, 9.6, '#9a6238', 0, -0.35, 0, 'plank');
    const w = COLS - 1, zb = -Z0 + 0.86; // inner faces of the walls sit just behind the floor's edge
    b.box(w, WALL_H, 0.28, wall, 0, 0, zb - 0.14).box(w, 0.2, 0.06, base, 0, 0, zb + 0.03).box(w + 0.3, 0.14, 0.4, shade(base, -0.1), 0, WALL_H, zb - 0.14);
    for (const s of [-1, 1]) b.box(0.28, WALL_H, 7.4, wall, s * (X0 - 0.78), 0, -0.14).box(0.06, 0.2, 7.2, base, s * (X0 - 0.95), 0, -0.1).box(0.4, 0.14, 7.5, shade(base, -0.1), s * (X0 - 0.78), WALL_H, -0.14);
    // stripes on the wallpaper
    for (let i = 0; i < 10; i++) b.box(0.42, WALL_H - 0.75, 0.02, shade(theme.wall, 0.35), -4.5 + i, 0.75, zb + 0.005);
    b.box(w, 0.07, 0.05, base, 0, 0.72, zb + 0.03);
    // a low wall in front, so you can see in
    const front = floor === 'shop' ? [[-X0 + 0.6, -1], [1, X0 - 0.6]] : [[-X0 + 0.6, X0 - 0.6]];
    for (const [a, c] of front) b.box(c - a, 0.34, 0.24, wall, (a + c) / 2, 0, Z0 - 0.86).box(c - a, 0.08, 0.32, base, (a + c) / 2, 0.34, Z0 - 0.86);
    const win = (x, y, ww, h) => { b.box(ww + 0.2, h + 0.2, 0.08, cream, x, y - 0.1, zb + 0.03).box(ww, h, 0.06, '#fff', x, y, zb + 0.06, 'window').box(0.06, h, 0.05, dark, x, y, zb + 0.1).box(ww, 0.06, 0.05, dark, x, y + h / 2, zb + 0.1).box(ww + 0.36, 0.08, 0.22, wood, x, y - 0.16, zb + 0.1); };

    if (floor === 'shop') {
      win(-2.4, 1.1, 1, 1); win(3.4, 1.1, 1.3, 1);
      // stairs going up, against the left wall
      for (let i = 0; i < 6; i++) b.box(0.9, 0.24 * (i + 1), 0.34, i % 2 ? '#a98f78' : '#b89c82', -4.5, 0, -1.7 - i * 0.32, 'plank');
      b.box(0.07, 0.9, 0.07, dark, -4.05, 0, -1.6).box(0.07, 0.07, 2.1, dark, -4.05, 1.5, -2.5, 'plain', 0.62);
      // counter, with a till and a bell
      b.box(4.9, 0.8, 0.72, wood, -0.5, 0, -2, 'plank').box(5.1, 0.1, 0.94, cream, -0.5, 0.8, -1.98).box(4.9, 0.1, 0.04, awning, -0.5, 0.62, -1.62).box(4.9, 0.1, 0.04, awning, -0.5, 0.12, -1.62);
      b.box(0.5, 0.28, 0.4, '#2f7f78', 1.2, 0.9, -2).box(0.4, 0.24, 0.12, '#ffd98a', 1.2, 1.14, -2.1, 'plain', -0.3).box(0.2, 0.12, 0.2, '#f6c875', -2.2, 0.9, -1.8).box(0.05, 0.06, 0.05, dark, -2.2, 1.02, -1.8);
      // stepped stands on both sides, so everything on them can be seen from above
      for (const [s, c] of [[-1, wood], [1, '#7d6248']]) {
        for (const [x, y] of STEPS) b.box(0.33, y - 0.05, 1.94, c, s * x, 0, 0.5, 'plank').box(0.37, 0.05, 2, '#c79468', s * x, y - 0.05, 0.5).box(0.03, 0.07, 1.9, cream, s * (x - 0.175), y - 0.16, 0.5);
      }
      // door mat and step
      b.box(1.9, 0.03, 0.8, awning, 0, 0, Z0 - 0.95).box(1.6, 0.032, 0.5, cream, 0, 0, Z0 - 0.95);
      for (const x of [-3.6, -0.5, 2.2]) b.box(0.03, 0.5, 0.03, dark, x, 2.4, -1.7).box(0.26, 0.26, 0.26, '#fff', x, 2.2, -1.7, 'lamp');
    } else {
      win(-3, 1.1, 1.2, 1); win(0, 1.1, 1.2, 1); win(3, 1.1, 1.2, 1);
      b.box(1.9, 0.02, 0.9, '#2a2018', 0, 0.005, 3); for (let i = 0; i < 4; i++) b.box(0.42, 0.025, 0.8, ['#9aa0ab', '#7c828d', '#5d6470', '#444a54'][i], -0.7 + i * 0.46, 0.008, 3);
      b.box(2, 0.5, 0.06, dark, 0, 0, 3.48, 'plank').box(0.06, 0.5, 0.95, dark, 1, 0, 3, 'plank');
      for (const x of [-4.4, 4.4]) b.box(0.26, 0.26, 0.26, '#fff', x, 2.2, -3, 'lamp').box(0.03, 0.5, 0.03, dark, x, 2.4, -3);
    }
    shell = b.build();
    // The floor: the same planks as always, drawn once onto one big picture
    const c = canvas(ROOM_W, ROOM_H), g = c.getContext('2d'); drawRoomBase(g, 1, { ...theme, wall: shade(theme.floorB, -0.2), base: shade(theme.floorB, -0.2) }, { TILE, COLS, ROWS, ROOM_W, ROOM_H });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(COLS - 0.9, ROWS - 0.9), new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.9 }));
    const uv = m.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, 0.0375 + uv.getX(i) * 0.925, 0.05 + uv.getY(i) * 0.9);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.receiveShadow = true; shell.add(m);
    if (floor === 'shop') { const s = plate(words(d.shop.signText || type?.name || '', '#fff0c4', { w: 92, h: 18, size: 16, bg: '#6b3f26' }), 2.6, 0.45); s.position.set(0.5, 1.95, zb + 0.05); shell.add(s); }
    group.add(shell);
  }

  // What's in the bag shows up on the shelves: their own goods on the left, things from friends on the right
  function buildGoods() {
    const def = shelfDefForShop(d.owner.shopType), own = shelfItemsFromInventory(d.ownerInv, def?.prefix);
    const other = d.ownerInv.filter((i) => !own.includes(i) && !isFloorTile(i.itemId) && resolveItem(i.itemId)?.category !== 'furniture');
    const key = floor + JSON.stringify([own, other]); if (key === goodsKey) return; goodsKey = key;
    for (const o of [...goods.children]) dispose(o);
    if (floor !== 'shop') return;
    for (const [s, list] of [[-1, own], [1, other]]) list.slice(0, 12).forEach(({ itemId }, i) => {
      const it = resolveItem(itemId); if (!it) return;
      const { w, h } = spriteSize(it.sprite), [x, y] = STEPS[Math.floor(i / 4)], v = voxels(it.sprite, it.palette || ITEM_PALETTE, 0.5 / Math.max(w, h), 4); v.material = MAT.lit;
      v.position.set(s * x, y, -0.22 + (i % 4) * 0.48); v.rotation.y = -s * 0.75; goods.add(v);
    });
  }

  // --- Things people placed ---
  const list = () => (floor === 'shop' ? d.shop.interior : d.shop.interior2) || [];
  const sizeOf = (itemId, rot) => { const s = placeableSprite(itemId); return s ? spriteSize(rotateSprite(s, rot)) : null; };
  function buildStuff() {
    const key = floor + JSON.stringify(list()) + list().map((p) => !!placeableSprite(p.itemId)); if (key === stuffKey) return; stuffKey = key;
    for (const o of [...stuff.children]) dispose(o);
    items = []; let layer = 0;
    list().forEach((raw, i) => {
      const p = normalizePlacement(raw), size = sizeOf(p.itemId, p.rot), o = size && placeable(p.itemId, p.rot); if (!o) return;
      const it = { ...p, ...size, i, o, lift: o.userData.flat ? 0.008 + (p.itemId === 'rug' ? 0.02 : 0) + layer++ * 0.0004 : 0, px: p.x, pz: p.y };
      put(it, p.x, p.y); stuff.add(o); items.push(it);
    });
    solids = items.filter((p) => isSolid(p.itemId)).map((p) => [p.px * PX, p.pz * PX, (p.px + p.w) * PX, (p.pz + p.h) * PX]);
    mark();
  }
  // Little things put on the counter or a shelf stand on top of it
  const TOP = { C: 0.9, O: 0, B: STEPS[0][1], G: STEPS[0][1] };
  const rest = (it, x, y) => (it.o.userData.flat || isSolid(it.itemId) ? 0 : TOP[at(map(), (x + it.w / 2) / TILE, (y + it.h / 2) / TILE)] || 0);
  function put(it, x, y, up = 0) {
    const on = !it.o.userData.flat && !isSolid(it.itemId) && at(map(), (x + it.w / 2) / TILE, (y + it.h / 2) / TILE), mid = (x + it.w / 2) * PX - X0;
    it.px = x; it.pz = y; it.o.position.set(on === 'B' ? -STEPS[0][0] : on === 'G' ? STEPS[0][0] : mid, it.lift + rest(it, x, y) + up, (y + it.h / 2) * PX - Z0);
  }
  function mark() {
    const it = editing && items.find((x) => x.i === picked); ring.visible = !!it; if (!it) return;
    const tall = it.o.userData.flat ? 0.05 : Math.min(1.8, new THREE.Box3().setFromObject(it.o).getSize(new THREE.Vector3()).y + 0.06);
    ring.scale.set(it.w * PX, tall, it.h * PX); ring.position.copy(it.o.position); ring.position.y += 0.01;
  }

  // --- Walking ---
  const map = () => MAPS[floor];
  const blocked = (x, z) => { const t = at(map(), x, z); return (t !== '.' && t !== 'D') || solids.some(([a, b, c, e]) => x >= a && x < c && z >= b && z < e); };
  function stand([x, z]) { pos.x = x; pos.z = z; path = []; then = null; me.back = false; me.left = false; }
  // Shortest way over half-tile steps to the reachable spot closest to (x, z)
  function route(x, z) {
    const W = COLS / CELL, start = [Math.floor(pos.x / CELL), Math.floor(pos.z / CELL)], from = new Map([[start[1] * W + start[0], null]]), queue = [start];
    let best = start, score = Infinity;
    for (let q = 0; q < queue.length; q++) {
      const [c, r] = queue[q], far = Math.hypot((c + 0.5) * CELL - x, (r + 0.5) * CELL - z);
      if (far < score - 0.01) { score = far; best = [c, r]; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [c + a, r + b], k = n[1] * W + n[0]; if (!from.has(k) && !blocked((n[0] + 0.5) * CELL, (n[1] + 0.5) * CELL) && at(map(), (n[0] + 0.5) * CELL, (n[1] + 0.5) * CELL) !== 'D') { from.set(k, [c, r]); queue.push(n); } }
    }
    const out = []; for (let p = best; p && p !== start; p = from.get(p[1] * W + p[0])) out.unshift([(p[0] + 0.5) * CELL, (p[1] + 0.5) * CELL]);
    return out;
  }
  function look(dx, dz) { // what's within reach: first where you're facing, then to the sides
    const reach = (a, b) => KIND[at(map(), pos.x + a, pos.z + b)];
    const now = reach(dx * 0.8, dz * 0.8) || reach(0, -0.8) || reach(-0.8, 0) || reach(0.8, 0) || reach(0, 0.8) || null;
    if (now !== near) { near = now; on.near?.(now); }
  }
  let facing = [0, 1];
  function step(dt, input) {
    let [dx, dz] = input;
    if (dx || dz) { path = []; then = null; } else if (path.length) {
      const [x, z] = path[0], a = x - pos.x, b = z - pos.z, far = Math.hypot(a, b);
      if (far < SPEED * dt) { pos.x = x; pos.z = z; path.shift(); } else { dx = a / far; dz = b / far; }
    }
    if (then && !path.length) { const go = then; then = null; me.moving = false; facing = go.dir; me.face(...go.dir); look(...facing); go.act(); return; }
    const size = Math.hypot(dx, dz); me.moving = size > 0;
    if (size) {
      dx /= size; dz /= size; facing = Math.abs(dx) >= Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
      if (!blocked(pos.x + dx * SPEED * dt, pos.z)) pos.x += dx * SPEED * dt;
      if (!blocked(pos.x, pos.z + dz * SPEED * dt)) pos.z += dz * SPEED * dt;
      me.face(dx, dz);
      if (at(map(), pos.x, pos.z) === 'D') { stand(SPAWN.shop); on.act?.('door'); return; }
    }
    look(...facing);
  }

  // --- Tapping and arranging. `ray` is in world space ---
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitAt = new THREE.Vector3(), box = new THREE.Box3();
  const ground = (ray) => { const p = ray.intersectPlane(plane, hitAt); return p && { x: p.x + X0, z: p.z + Z0 }; };
  function tapped(ray) {
    let best = null, far = Infinity;
    for (const [kind, [x0, z0, x1, z1, h]] of Object.entries(TAPS[floor])) {
      box.min.set(x0 - X0, 0, z0 - Z0); box.max.set(x1 - X0, h, z1 - Z0);
      const p = ray.intersectBox(box, hitAt); if (p && p.distanceTo(ray.origin) < far) { far = p.distanceTo(ray.origin); best = { kind, x: (x0 + x1) / 2, z: (z0 + z1) / 2, box: [x0, z0, x1, z1] }; }
    }
    return best;
  }
  function tap(ray) {
    const t = tapped(ray), g = ground(ray); if (!t && !g) return;
    if (!t) { path = route(g.x, g.z); then = null; return; }
    // Aim for the nearest edge of the thing, not its middle
    const aim = t.kind === 'counter' ? [Math.max(3.5, Math.min(7.5, g?.x ?? 5.5)), 3.4] : t.kind === 'shelf' ? [2.4, t.z] : t.kind === 'collected' ? [9.6, t.z] : t.kind === 'stairs' ? [1.5, 3.4] : t.kind === 'door' ? [t.x, 7.7] : [t.x, 6.7];
    path = route(...aim); then = { dir: { shelf: [-1, 0], collected: [1, 0], counter: [0, -1], stairs: [0, -1] }[t.kind] || [0, 1], act: () => { if (near === t.kind) on.act?.(t.kind); } };
  }
  const snap = (v, s) => Math.round(v / s) * s, clamp = (v, size, room) => Math.max(TILE, Math.min(v, room - TILE - size));
  // Solid things must leave the way in clear, or you could be walled in
  function traps(itemId, x, y, w, h) {
    if (!isSolid(itemId)) return false;
    const over = (tx, tz, s) => x < (tx + s) * TILE && x + w > tx * TILE && y < (tz + s) * TILE && y + h > tz * TILE;
    const [sx, sz] = SPAWN[floor]; return over(sx - 0.25, sz - 0.25, 0.5) || (floor === 'shop' && over(SPAWN.stairs[0] - 0.25, SPAWN.stairs[1] - 0.25, 0.5));
  }
  const onFixture = (itemId, x, y, w, h) => isSolid(itemId) && [0.05, 0.5, 0.95].some((a) => [0.05, 0.5, 0.95].some((b) => at(map(), (x + w * a) / TILE, (y + h * b) / TILE) !== '.'));
  const edit = {
    down(ray) {
      const g = ground(ray); if (!g) return false;
      const x = g.x * TILE, y = g.z * TILE, inside = (o) => x >= o.px && x < o.px + o.w && y >= o.pz && y < o.pz + o.h;
      let hit = null, far = Infinity;
      for (const o of items) if (!o.o.userData.flat) { const p = ray.intersectBox(box.setFromObject(o.o), hitAt); if (p && p.distanceTo(ray.origin) < far) { far = p.distanceTo(ray.origin); hit = o; } }
      hit ||= [...items].reverse().find((o) => o.itemId === 'rug' && inside(o)) || [...items].reverse().find((o) => o.o.userData.flat && inside(o)) || null;
      if (hit && chosen && hit.o.userData.flat && !isFloorTile(chosen)) hit = null; // a chair can go down on a rug or tile
      drag = { hit, x, y, dx: hit ? x - hit.px : 0, dy: hit ? y - hit.pz : 0, moved: false, from: hit && [hit.px, hit.pz] };
      return true;
    },
    move(ray) {
      if (!drag) return; const g = ground(ray); if (!g) return;
      const x = g.x * TILE, y = g.z * TILE, o = drag.hit;
      if (Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true;
      if (!o || !drag.moved) return;
      const s = isFloorTile(o.itemId) ? TILE : 8;
      put(o, clamp(snap(x - drag.dx, s), o.w, ROOM_W), clamp(snap(y - drag.dy, s), o.h, ROOM_H), 0.12); picked = o.i; mark();
    },
    up() {
      const g = drag; drag = null; if (!g) return;
      if (g.hit) {
        const o = g.hit; pick(o.i);
        if (!g.moved) return;
        const why = traps(o.itemId, o.px, o.pz, o.w, o.h) ? 'door' : onFixture(o.itemId, o.px, o.pz, o.w, o.h) ? 'taken' : null;
        if (why) { put(o, ...g.from); mark(); on.refused?.(why); } else { put(o, o.px, o.pz); mark(); if (o.px !== g.from[0] || o.pz !== g.from[1]) on.move?.(o.i, o.px, o.pz); }
      } else if (chosen && !g.moved) {
        const size = sizeOf(chosen, 0); if (!size) return;
        const s = isFloorTile(chosen) ? TILE : 8, x = clamp(snap(g.x - size.w / 2, s), size.w, ROOM_W), y = clamp(snap(g.y - size.h / 2, s), size.h, ROOM_H);
        const why = traps(chosen, x, y, size.w, size.h) ? 'door' : onFixture(chosen, x, y, size.w, size.h) ? 'taken' : null;
        if (why) on.refused?.(why); else on.place?.(chosen, x, y);
      } else pick(null);
    },
    cancel() { if (drag?.hit) { put(drag.hit, ...drag.from); mark(); } drag = null; },
  };
  function pick(i) { picked = i; mark(); on.pick?.(i); }

  return {
    group, me, edit,
    // data: { owner, shop, ownerInv, walker, isOwn }. Rebuilds only what changed.
    set(data) {
      const same = d && d.owner.id === data.owner.id; d = data;
      if (!same) { floor = 'shop'; stand(SPAWN.shop); near = null; facing = [0, 1]; }
      me.wear(d.walker); buildShell(); buildGoods(); buildStuff();
      if (keeper && (d.isOwn || !same)) { keeper.drop(); keeper = null; }
      if (!d.isOwn && !keeper) { keeper = character(d.owner.avatar, 0.85); keeper.g.position.set(0, 0, -Z0 + 1.45); group.add(keeper.g); }
      if (keeper) { keeper.wear(d.owner.avatar); keeper.g.visible = floor === 'shop'; }
    },
    floor(f, spawn) { if (f === floor || !d) return; const up = f === 'upstairs'; floor = f; stand(spawn || (up ? SPAWN.upstairs : SPAWN.stairs)); near = null; pick(null); buildShell(); buildGoods(); buildStuff(); if (keeper) keeper.g.visible = !up; on.near?.(null); },
    enter() { floor = 'shop'; stand(SPAWN.shop); near = null; if (d) { buildShell(); buildGoods(); buildStuff(); if (keeper) keeper.g.visible = true; } },
    arrange(yes, item) { editing = yes; chosen = item; me.g.visible = !yes; path = []; then = null; if (!yes) pick(null); },
    unstick() { if (blocked(pos.x, pos.z)) stand(SPAWN[floor]); }, // furniture may have moved onto where you stood
    tap, pick,
    get near() { return near; }, get pos() { return { x: pos.x - X0, z: pos.z - Z0 }; }, get floorName() { return floor; },
    update(dt, t, camera, input) {
      if (!editing) step(dt, input);
      me.g.position.set(pos.x - X0, 0, pos.z - Z0); me.update(dt, t, camera, calm.matches);
      keeper?.update(dt, t, camera, calm.matches);
    },
  };
}
