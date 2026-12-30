// One shophouse, after the old rows in Singapore: shop below, louvred windows above, a five-foot way in front and a tiled roof.
import * as THREE from 'three';
import { shade, SHOP_TYPE_MAP } from '../pixel/shophouse.js';
import { resolveItem, SHOP_SIGNATURE_SPRITE, ITEM_PALETTE } from '../pixel/items.js';
import { MAT, builder, plate, words, voxels, clumps, ball, random, GREEN, PINK } from './kit.js';

import { tradeProps } from './models/street-life.js';

export const HOUSE_W = 4.1, DOOR_X = -1.12;
const CREAM = '#fbe9c8', WOOD = '#8a5633', DARK = '#4f3428', FLOORS = [['#e8d3b0', '#7fa8a0'], ['#f0dcc0', '#c98a72'], ['#e9dcc4', '#8a9bb8']];

export function shophouse(player, shop, index) {
  const type = SHOP_TYPE_MAP[player.shopType], open = !!type, b = builder(), W = HOUSE_W, side = W / 2;
  const wall = shop?.wallColor || type?.wall || '#efe7d4', roof = shop?.roofColor || type?.roof || '#9a8f7a', awning = shop?.awningColor || type?.awning || '#cfc4ad';
  // The game's pastel walls wash out in warm light, so they get a bit more body here
  const paint = shade(`#${new THREE.Color(wall).lerp(new THREE.Color(awning), 0.22).getHexString()}`, -0.05);
  const low = shade(paint, -0.14), trim = shade(roof, -0.12), light = shade(paint, 0.45), style = index % 3;

  // Two floors, pillars and the tiled walkway between them
  b.box(W, 2.75, 3, paint, 0, 2.7, -1.5).box(W, 2.7, 2.2, low, 0, 0, -1.9);
  for (const s of [-1, 1]) {
    b.box(0.32, 2.7, 0.32, light, s * (side - 0.16), 0, -0.16).box(0.4, 0.3, 0.4, trim, s * (side - 0.2), 0, -0.16).box(0.4, 0.14, 0.38, trim, s * (side - 0.2), 2.3, -0.16);
  }
  const [f1, f2] = FLOORS[index % FLOORS.length], n = 10;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) b.box(W / n, 0.1, 0.4, (i + j) % 2 ? f1 : f2, -side + (i + 0.5) * W / n, 0, -0.6 + j * 0.4);

  // Roof: two slopes, a ridge, and the stepped walls between neighbours
  b.box(W + 0.04, 0.2, 3.3, light, 0, 5.4, -1.45).box(W, 0.12, 0.14, trim, 0, 5.28, 0.1);
  b.box(W, 0.13, 2, roof, 0, 5.9, -0.72, 'roof', 0.42).box(W, 0.13, 2, roof, 0, 5.9, -2.4, 'roof', -0.42).box(W, 0.16, 0.3, trim, 0, 6.34, -1.56);
  for (const s of [-1, 1]) b.box(0.16, 0.5, 2.9, light, s * (side - 0.06), 5.6, -1.5).box(0.16, 0.42, 1.5, light, s * (side - 0.06), 6.1, -1.56).box(0.2, 0.1, 1.6, trim, s * (side - 0.06), 6.5, -1.56);

  // Upstairs windows, three ways
  const louvres = (x, y, w, h, z = 0.03) => { b.box(w, h, 0.07, trim, x, y, z); for (let k = 0; k < h / 0.14 - 1; k++) b.box(w - 0.1, 0.05, 0.05, shade(roof, 0.18), x, y + 0.08 + k * 0.14, z + 0.04); };
  const pane = (x, y, w, h) => { b.box(w + 0.16, h + 0.16, 0.08, light, x, y - 0.08, 0.01).box(w, h, 0.06, '#fff', x, y, 0.04, 'window').box(0.05, h, 0.05, trim, x, y, 0.07).box(w, 0.05, 0.05, trim, x, y + h * 0.62, 0.07); };
  if (style === 0) for (const x of [-1.25, 0, 1.25]) { pane(x, 3.85, 0.46, 1.2); louvres(x - 0.39, 3.85, 0.26, 1.2, 0.08); louvres(x + 0.39, 3.85, 0.26, 1.2, 0.08); b.box(0.9, 0.12, 0.16, light, x, 5.12, 0.06); }
  else if (style === 1) for (const x of [-0.92, 0.92]) { pane(x, 3.88, 0.85, 1.05); louvres(x - 0.6, 3.88, 0.26, 1.05, 0.08); louvres(x + 0.6, 3.88, 0.26, 1.05, 0.08); b.box(1.3, 0.14, 0.3, trim, x, 3.66, 0.12); }
  else { for (const x of [-1.2, 0, 1.2]) { pane(x, 3.95, 0.62, 0.95); b.box(0.78, 0.2, 0.12, trim, x, 4.98, 0.05).box(0.4, 0.14, 0.12, trim, x, 5.16, 0.05); } b.box(W - 0.5, 0.07, 0.34, trim, 0, 3.66, 0.16); for (let k = 0; k < 13; k++) b.box(0.05, 0.3, 0.05, light, -1.68 + k * 0.28, 3.7, 0.28); b.box(W - 0.5, 0.06, 0.08, trim, 0, 3.98, 0.28); }

  // Sign board
  b.box(W - 0.5, 0.76, 0.14, WOOD, 0, 2.78, 0.09, 'plank').box(W - 0.4, 0.08, 0.2, DARK, 0, 3.54, 0.09).box(W - 0.4, 0.08, 0.2, DARK, 0, 2.72, 0.09);

  const door = DOOR_X, z = -0.78;
  if (open) {
    const N = 9, w = W / N; // striped awning
    for (let i = 0; i < N; i++) { const c = i % 2 ? CREAM : awning, x = -side + (i + 0.5) * w; b.box(w, 0.06, 0.95, c, x, 2.5, 0.44, 'plain', 0.3).box(w, 0.2, 0.05, c, x, 2.2, 0.89); }
    b.box(1.1, 2.16, 0.12, DARK, door, 0.1, z).box(0.88, 2.02, 0.1, shade(roof, -0.04), door, 0.1, z + 0.05, 'plank').box(0.6, 0.72, 0.06, '#fff', door, 1.18, z + 0.1, 'window').box(0.06, 0.72, 0.05, DARK, door, 1.18, z + 0.13).box(0.1, 0.1, 0.1, '#fff', door + 0.33, 0.95, z + 0.13, 'lamp');
    b.box(0.95, 0.04, 0.5, awning, door, 0.1, -0.35); // doormat
    b.box(2.05, 1.72, 0.12, DARK, 0.72, 0.36, z).box(1.85, 1.45, 0.06, '#fff', 0.72, 0.52, z + 0.05, 'window').box(2.2, 0.1, 0.42, WOOD, 0.72, 0.4, z + 0.2);
    for (const x of [-0.92, 0.92]) b.box(0.08, 1.5, 0.12, DARK, 0.72 + x, 0.5, z + 0.12);
    b.box(0.2, 0.28, 0.2, '#fff', -0.36, 1.62, z + 0.18, 'lamp').box(0.26, 0.06, 0.26, DARK, -0.36, 1.9, z + 0.18);
    b.box(0.42, 0.32, 0.42, shade(awning, -0.25), 1.72, 0, 0.42).box(0.42, 0.32, 0.42, shade(awning, -0.25), -1.86, 0, 0.5);
    tradeProps(b, player.shopType);
  } else {
    // Not open yet: shutters down and a boarded window
    b.box(1.1, 2.16, 0.12, DARK, door, 0.1, z); for (let k = 0; k < 11; k++) b.box(0.94, 0.14, 0.08, '#b9a98a', door, 0.16 + k * 0.18, z + 0.06);
    b.box(2.05, 1.72, 0.12, DARK, 0.72, 0.36, z); for (let k = 0; k < 4; k++) b.box(2, 0.3, 0.08, '#b08a5e', 0.72, 0.46 + k * 0.4, z + 0.07, 'plank', 0, 0, k % 2 ? 0.03 : -0.03);
  }
  // The back, for anyone who gets that far round
  for (const x of [-1.1, 1.1]) b.box(0.8, 1, 0.06, '#fff', x, 3.8, -3.02, 'window').box(0.8, 0.9, 0.06, '#fff', x, 1, -3.02, 'window');

  const g = b.build();
  const sign = plate(words(shop?.signText || type?.name || 'Opening soon', '#fff0c4', { w: 92, h: 18, size: 16 }), 3.5, open ? 0.75 : 0.2); sign.position.set(0, 3.17, 0.18); g.add(sign);
  const name = plate(words(player.name, '#3a2430', { w: 46, h: 12, size: 12, bg: '#fdf1d8' }), 1.45, 0.35); name.position.set(0, 2.24, 0.94); g.add(name);
  if (open) {
    const item = resolveItem(shop?.facadeItem), art = item?.sprite || SHOP_SIGNATURE_SPRITE[player.shopType];
    if (art) { const v = voxels(art, item?.palette || ITEM_PALETTE, 0.095, 3); v.material = MAT.lit; v.position.set(0.72, 0.5, z + 0.24); v.rotation.y = -0.18; g.add(v); }
    const rand = random(index * 77 + 5);
    g.add(clumps([...ball(rand, 1.72, 0.44, 0.42, 0.15, 16), ...ball(rand, -1.86, 0.44, 0.5, 0.15, 16)], index % 2 ? GREEN : [...GREEN, ...PINK], 0.55));
  }
  return g;
}
