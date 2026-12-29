// The players as solid little figures, built from the same pixel art as their portraits: the front drawing on the front,
// the back drawing on the back, and a rounded body in between.
import * as THREE from 'three';
import { drawAvatar, AVATAR_SIZE as S, DEFAULT_AVATAR } from '../pixel/avatar.js';
import { canvas, texture, solid, MAT, PX } from './kit.js';

const NECK = 15, HIP = 24, SHOE = 29; // rows of the drawing where the body, the legs and the shoes start
const looks = new Map(); // the three walking poses of each look, made once

function poses(key, avatar) {
  if (looks.has(key)) return looks.get(key);
  const c = canvas(S * 2, S), g = c.getContext('2d', { willReadFrequently: true });
  drawAvatar(g, 1, avatar, 0, 0); drawAvatar(g, 1, avatar, S, 0, { back: true });
  const d = g.getImageData(0, 0, S * 2, S).data;
  const read = (x, y) => { const k = (y * S * 2 + x) * 4; return d[k + 3] > 127 ? `rgb(${d[k]},${d[k + 1]},${d[k + 2]})` : null; };
  const front = (x, y) => read(x, y) || read(x + S, y), on = (x, y) => x >= 0 && x < S && y >= 0 && y < S && !!front(x, y);
  const limb = (x, y) => (y >= HIP ? (x < 16 ? 1 : 2) : y > NECK && y < 23 && (x < 11 || x > 20) ? (x < 11 ? 3 : 4) : 0); // legs 1 and 2, arms 3 and 4
  const span = (step) => (x, y) => {
    if (!on(x, y)) return null;
    // Each row is a rounded slab as deep as that part of the body is wide
    const part = limb(x, y), same = (q) => on(q, y) && limb(q, y) === part;
    let a = x, b = x; while (same(a - 1)) a--; while (same(b + 1)) b++;
    const wide = (b - a + 1) / 2, u = Math.abs(x + 0.5 - (a + b + 1) / 2) / wide, head = y < NECK;
    let half = Math.min(head ? 5.6 : part ? 2 : 3.6, wide * (part ? 1.3 : 0.95)) * (1 - u ** 4) ** 0.25;
    if (head) { let up = 1; while (up < 4 && on(x, y - up)) up++; half *= Math.sin(Math.PI / 2 * Math.min(1, (up + 0.6) / 3.4)); } // round off the top
    const n = Math.max(1, Math.round(half)), swing = !step || !part ? 0 : ((part === 1 || part === 4) === (step === 1) ? 1 : -1) * (part < 3 ? Math.ceil((y - HIP + 1) / 2.5) : Math.ceil((y - NECK) / 4));
    return [-n + swing, n - 1 + swing + (y >= SHOE ? 1 : 0)];
  };
  // Hair hangs over the ears, so the sides of the head take the back's colours
  const color = (x, y, f) => (f ? front(x, y) : read(x + S, y) || front(x, y));
  const out = [0, 1, 2].map((s) => solid(S, S, span(s), color, PX, S / 2, 31));
  if (looks.size > 60) looks.clear();
  looks.set(key, out); return out;
}

const shadow = (() => {
  const c = canvas(16, 16), g = c.getContext('2d'), r = g.createRadialGradient(8, 8, 1, 8, 8, 8);
  r.addColorStop(0, 'rgba(50,20,30,.5)'); r.addColorStop(1, 'rgba(50,20,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 16, 16);
  const m = new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }); m.userData.keep = true; return m;
})();
const ground = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); ground.userData.keep = true;

export function character(avatar, scale = 1) {
  const g = new THREE.Group(), body = new THREE.Mesh(undefined, MAT.voxel), blob = new THREE.Mesh(ground, shadow);
  body.castShadow = body.receiveShadow = true; body.scale.setScalar(scale);
  blob.position.y = 0.02; blob.scale.set(scale * 1.1, 1, scale * 0.8); g.add(body, blob);
  let look = '', frames = [], walked = 0, turned = null;
  const c = {
    g, back: false, left: false, side: false, moving: false,
    wear(a) {
      const key = JSON.stringify(a || DEFAULT_AVATAR); if (key === look) return;
      look = key; frames = poses(key, a || DEFAULT_AVATAR); body.geometry = frames[0];
    },
    face(dx, dz) { if (Math.abs(dx) > 0.01) c.left = dx < 0; c.side = Math.abs(dx) > Math.abs(dz); c.back = dz < -0.01 && !c.side; },
    update(dt, t, camera, calm) {
      walked = c.moving ? walked + dt : 0; const beat = Math.floor(walked * 9) % 4, step = c.moving ? [1, 0, 2, 0][beat] : 0;
      body.geometry = frames[step];
      body.position.y = (c.moving && !step ? PX : 0) * scale;
      body.scale.y = scale * (c.moving || calm ? 1 : 1 + Math.sin(t * 2.6 + g.position.x * 3) * 0.012); // breathing
      // Turn towards where they're going. Standing still they look at the camera, a little to one side.
      const p = camera.position, to = Math.atan2(p.x - g.position.x, p.z - g.position.z), way = c.left ? -1 : 1;
      const want = c.back ? Math.PI - way * 0.35 : c.moving && c.side ? way * 1.15 : to + way * 0.38;
      if (turned === null || calm) turned = want;
      turned += Math.atan2(Math.sin(want - turned), Math.cos(want - turned)) * (1 - Math.exp(-dt * 14)); body.rotation.y = turned;
      g.rotation.x = Math.min(0, 0.12 - Math.atan2(p.y - 1, Math.hypot(p.x - g.position.x, p.z - g.position.z))) * 0.45; // lean back under a high camera, so hats don't hide faces
    },
    drop() { g.removeFromParent(); },
  };
  c.wear(avatar);
  return c;
}
