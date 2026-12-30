// Furniture you can place, built to cover exactly the same floor as its old flat sprite (sizes in pixels, 16 to a tile),
// so rooms people already arranged keep their layout.
import { ITEM_PALETTE, resolveItem, rotateSprite } from '../pixel/items.js';
import { spriteSize } from '../pixel/engine.js';
import * as THREE from 'three';
import { builder, voxels, canvas, texture, PX } from './kit.js';
import { drawSprite } from '../pixel/engine.js';

import { MORE_MODELS } from './models/furniture-more.js';

const WOOD = '#8a5633', DARK = '#5a3826', PALE = '#c79468', ROSE = '#d98aa8', ROSE2 = '#b56b86', LINEN = '#fbeed2';
const MODELS = {
  armchair(b) {
    b.box(0.8, 0.22, 0.6, ROSE2, 0, 0.12, 0).box(0.62, 0.16, 0.5, ROSE, 0, 0.34, 0.05).box(0.8, 0.78, 0.17, ROSE2, 0, 0.16, -0.25);
    for (const s of [-1, 1]) b.box(0.16, 0.46, 0.62, ROSE2, s * 0.38, 0.12, 0.02).box(0.08, 0.12, 0.08, DARK, s * 0.36, 0, 0.26).box(0.08, 0.12, 0.08, DARK, s * 0.36, 0, -0.26);
    b.box(0.34, 0.3, 0.12, LINEN, 0, 0.5, -0.12, 'plain', -0.2);
  },
  sofa(b) {
    b.box(1.34, 0.22, 0.62, ROSE2, 0, 0.12, 0).box(1.34, 0.8, 0.17, ROSE2, 0, 0.16, -0.25);
    for (const s of [-1, 1]) { b.box(0.52, 0.16, 0.5, ROSE, s * 0.27, 0.34, 0.06).box(0.17, 0.48, 0.64, ROSE2, s * 0.64, 0.12, 0.01).box(0.3, 0.28, 0.12, s < 0 ? LINEN : '#8fc7a0', s * 0.36, 0.5, -0.11, 'plain', -0.2); for (const z of [-0.26, 0.26]) b.box(0.08, 0.12, 0.08, DARK, s * 0.6, 0, z); }
  },
  bed(b) {
    b.box(0.9, 0.24, 1.3, WOOD, 0, 0.1, 0.02, 'plank').box(0.94, 0.86, 0.1, DARK, 0, 0, -0.65, 'plank').box(0.94, 0.42, 0.08, DARK, 0, 0, 0.68, 'plank');
    b.box(0.82, 0.14, 1.22, LINEN, 0, 0.34, 0).box(0.88, 0.13, 0.8, ROSE, 0, 0.39, 0.23).box(0.88, 0.14, 0.14, LINEN, 0, 0.4, -0.2);
    for (const s of [-1, 1]) b.box(0.34, 0.11, 0.24, '#fffaf0', s * 0.2, 0.46, -0.44);
  },
  table(b) {
    b.box(0.9, 0.09, 0.38, PALE, 0, 0.56, 0, 'plank').box(0.68, 0.085, 0.54, PALE, 0, 0.561, 0, 'plank').box(0.13, 0.5, 0.13, DARK, 0, 0.05, 0).box(0.5, 0.07, 0.34, DARK, 0, 0, 0);
    b.box(0.16, 0.14, 0.16, '#fff8ea', 0.18, 0.65, 0.02).box(0.22, 0.02, 0.22, '#7fb8e0', -0.2, 0.65, 0).box(0.12, 0.06, 0.12, '#f4a9c7', -0.2, 0.67, 0);
  },
  bookshelf(b) {
    b.box(1.1, 1.7, 0.06, DARK, 0, 0, -0.34, 'plank').box(1.12, 0.08, 0.6, WOOD, 0, 1.68, -0.08);
    for (const s of [-1, 1]) b.box(0.07, 1.7, 0.56, WOOD, s * 0.53, 0, -0.08);
    const C = ['#7fb8e0', '#e2604f', '#c7b6e8', '#8fc7a0', '#f6c875', '#f4a9c7'];
    for (let r = 0; r < 3; r++) { b.box(1, 0.06, 0.54, WOOD, 0, 0.06 + r * 0.54, -0.08); for (let i = 0; i < 9; i++) if ((r * 5 + i) % 8 !== 7) b.box(0.085, 0.3 + ((i * 7 + r * 3) % 4) * 0.03, 0.3, C[(i * 5 + r * 2) % 6], -0.42 + i * 0.104, 0.12 + r * 0.54, -0.06); }
  },
  lamp(b) { b.box(0.34, 0.06, 0.34, DARK, 0, 0, 0).box(0.06, 1.2, 0.06, DARK, 0, 0.05, 0).box(0.5, 0.36, 0.5, '#fff', 0, 1.2, 0, 'lamp').box(0.36, 0.1, 0.36, '#fff', 0, 1.56, 0, 'lamp'); },
  planter(b) {
    b.box(0.48, 0.34, 0.48, '#c98a62', 0, 0, 0).box(0.56, 0.08, 0.56, '#dda47c', 0, 0.32, 0).box(0.42, 0.04, 0.42, '#4f3428', 0, 0.38, 0).box(0.07, 0.5, 0.07, WOOD, 0, 0.4, 0);
    for (const [x, y, z, s, i] of [[0, 0.95, 0, 0.42, 0], [0.2, 0.75, 0.1, 0.3, 1], [-0.22, 0.8, 0.05, 0.32, 2], [0.02, 0.7, 0.2, 0.28, 1], [0.05, 0.75, -0.2, 0.3, 0], [0, 1.24, 0.02, 0.24, 2]]) b.box(s, s * 0.8, s, ['#6f9a4e', '#88b15a', '#557f46'][i], x, y, z, 'plain', 0, x * 3);
  },
};

// A flat picture lying on the floor: rugs and home-made floor tiles
function flat(sprite, palette, rot) {
  const s = rotateSprite(sprite, rot), { w, h } = spriteSize(s), c = canvas(w, h);
  drawSprite(c.getContext('2d'), s, palette);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w * PX, h * PX), new THREE.MeshStandardMaterial({ map: texture(c), alphaTest: 0.5, roughness: 1 }));
  o.rotation.x = -Math.PI / 2; o.receiveShadow = true;
  const g = new THREE.Group(); g.add(o); g.userData.flat = true; return g;
}

// The 3D version of anything that can be placed in a room, turned by `rot` quarter-turns clockwise.
export function placeable(itemId, rot = 0) {
  const it = resolveItem(itemId); if (!it?.sprite) return null;
  if (it.category === 'creation' || itemId === 'rug') return flat(it.sprite, it.palette || ITEM_PALETTE, rot);
  const g = new THREE.Group(), turn = new THREE.Group(); g.add(turn); turn.rotation.y = -rot * Math.PI / 2;
  const make = MODELS[itemId] || MORE_MODELS[itemId];
  if (make) { const b = builder(); make(b); turn.add(b.build()); } else turn.add(voxels(it.sprite, it.palette || ITEM_PALETTE, PX * 0.85, 4));
  return g;
}
