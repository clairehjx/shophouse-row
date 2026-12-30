// Building blocks for the 3D world: pixel textures, boxes merged into few draw calls, and pixel sprites turned into voxels.
// The textures and the light follow Bubble Tea Rush (js/world.js and js/pixels.js there).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PX = 1 / 16; // one pixel of the old flat game in world units, so one floor tile is 1

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function texture(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  return t;
}

// A square of speckled or patterned pixels for walls, wood and paving.
export function tile(size, base, vary, pattern) {
  const c = canvas(size, size), g = c.getContext('2d');
  let seed = size * 97 + base.length; for (const ch of base) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = rnd(), p = pattern?.(x, y);
    g.fillStyle = r < 0.5 ? `rgba(60,25,30,${r * vary})` : `rgba(255,250,235,${(r - 0.5) * vary})`;
    g.fillRect(x, y, 1, 1);
    if (p) { g.fillStyle = p > 0 ? `rgba(60,25,30,${p})` : `rgba(255,250,235,${-p})`; g.fillRect(x, y, 1, 1); }
  }
  return c;
}

const white = '#f4f1ec', rough = { roughness: 0.85, vertexColors: true };
const surface = (c) => new THREE.MeshStandardMaterial({ ...rough, map: texture(c) });
// Blocks that give off a little of their own colour, so they stay readable in the shade
function glowing(k) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor * ${k.toFixed(2)};`); };
  m.customProgramCacheKey = () => `glow${k}`; return m;
}
// One material for each kind of surface. Colours come from the boxes themselves, so everything shares these.
export const MAT = {
  plain: surface(tile(16, white, 0.12)),
  plank: surface(tile(16, white, 0.2, (x, y) => (y % 5 === 0 ? 0.28 : 0))),
  paving: surface(tile(32, white, 0.14, (x, y) => ((y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 8) % 16 === 0) ? 0.18 : 0))),
  brick: surface(tile(16, white, 0.12, (x, y) => (y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0 ? 0.13 : 0))),
  roof: surface(tile(16, white, 0.16, (x, y) => (x % 4 === 0 ? 0.3 : y % 5 === 0 ? 0.16 : x % 4 === 2 ? -0.16 : 0))),
  lamp: new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb347', emissiveIntensity: 1 }),
  window: new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9d42', emissiveIntensity: 0.4, roughness: 0.3 }),
  voxel: glowing(0.08), // figures and things made of little blocks
  lit: glowing(0.42), // the same, behind a lit window or on a shelf
};
const DENSITY = { plain: 0.8, plank: 0.7, paving: 0.4, brick: 0.75, roof: 0.9, lamp: 1, window: 1, lit: 1 };

// Collects boxes, then build() makes one mesh for each surface.
export function builder() {
  const parts = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), col = new THREE.Color();
  const b = {
    // y is the bottom of the box, so things stand on the floor. rx tips it around its own middle.
    box(w, h, d, color, x, y, z, surf = 'plain', rx = 0, ry = 0, rz = 0) {
      const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, k = DENSITY[surf];
      const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < 24; i++) { const s = size[i >> 2]; uv.setXY(i, uv.getX(i) * s[0] * k, uv.getY(i) * s[1] * k); }
      col.set(color); const cs = new Float32Array(72); for (let i = 0; i < 24; i++) col.toArray(cs, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
      g.applyMatrix4(m.compose(at.set(x, y + h / 2, z), q.setFromEuler(e.set(rx, ry, rz)), one));
      (parts[surf] ??= []).push(g);
      return b;
    },
    build(shadow = true) {
      const group = new THREE.Group();
      for (const s in parts) {
        const mesh = new THREE.Mesh(mergeGeometries(parts[s]), MAT[s]);
        parts[s].forEach((g) => g.dispose());
        mesh.castShadow = shadow && s !== 'lamp'; mesh.receiveShadow = true; group.add(mesh);
      }
      return group;
    },
  };
  return b;
}

// Frees a group's own shapes and pictures. Shared materials in MAT stay.
const shared = new Set(Object.values(MAT));
export function dispose(group) {
  group.removeFromParent();
  group.traverse((o) => {
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    if (o.material && !shared.has(o.material) && !o.material.userData.keep) { o.material.map?.dispose(); o.material.dispose(); }
  });
}

// Pixel art made solid, out of little blocks. span(x, y) gives the first and last block from back to front, or null for
// nothing there; color(x, y, front) paints the front and back halves. Stands on y = 0, centred on `mid`, facing +z.
// `edge` paints the sides, if they should differ from the front.
export function solid(w, h, span, color, px, mid = w / 2, foot = h, edge = color) {
  const pos = [], nor = [], cols = [], col = new THREE.Color(), spans = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) spans.push(span(x, y));
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : spans[y * w + x]);
  const face = (a, b, c, e, n) => { pos.push(...a, ...b, ...c, ...a, ...c, ...e); for (let i = 0; i < 6; i++) { nor.push(...n); cols.push(col.r, col.g, col.b); } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = at(x, y); if (!s) continue;
    const l = (x - mid) * px, r = l + px, t = (foot - y) * px, b = t - px, z0 = s[0] * px, z1 = (s[1] + 1) * px;
    col.set(color(x, y, true)); face([l, b, z1], [r, b, z1], [r, t, z1], [l, t, z1], [0, 0, 1]);
    col.set(color(x, y, false)); face([r, b, z0], [l, b, z0], [l, t, z0], [r, t, z0], [0, 0, -1]);
    // Edges, only where the neighbour doesn't cover them
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const q = at(x + dx, y + dy), bits = q ? [[s[0], Math.min(s[1], q[0] - 1)], [Math.max(s[0], q[1] + 1), s[1]]] : [[s[0], s[1]]];
      for (const [i, j] of bits) for (const [u, v, front] of [[i, Math.min(j, -1), false], [Math.max(i, 0), j, true]]) {
        if (v < u) continue; const a = u * px, c = (v + 1) * px; col.set(edge(x, y, front));
        if (dy < 0) face([l, t, c], [r, t, c], [r, t, a], [l, t, a], [0, 1, 0]);
        else if (dy > 0) face([l, b, a], [r, b, a], [r, b, c], [l, b, c], [0, -1, 0]);
        else if (dx < 0) face([l, b, a], [l, b, c], [l, t, c], [l, t, a], [-1, 0, 0]);
        else face([r, b, c], [r, b, a], [r, t, a], [r, t, c], [1, 0, 0]);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.userData.keep = true; return geo;
}

// A thing from its pixel sprite: thin at the edges and thicker towards the middle.
const voxelCache = new Map();
export function voxels(sprite, palette, px = PX, thick = 3) {
  const key = `${sprite.join('/')}|${px}|${thick}|${[...new Set(sprite.join(''))].map((c) => palette[c] || '').join()}`;
  if (!voxelCache.has(key)) {
    const h = sprite.length, w = Math.max(...sprite.map((r) => r.length)), on = (x, y) => palette[sprite[y]?.[x]] || null;
    let x0 = 99, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const deep = (x, y) => { for (let d = 1; d < 4; d++) for (const [a, b] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (!on(x + a, y + b)) return d - 1; return 3; };
    // The dark outline is for the front; from the side you see the colour just inside it
    const side = (x, y) => { if (sprite[y][x] !== 'k') return on(x, y); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (on(x + a, y + b) && sprite[y + b][x + a] !== 'k') return on(x + a, y + b); return on(x, y); };
    voxelCache.set(key, solid(w, h, (x, y) => { if (!on(x, y)) return null; const n = Math.max(1, Math.round(thick / 2)) + Math.min(2, deep(x, y)); return [-n, n - 1]; }, on, px, (x0 + x1 + 1) / 2, y1 + 1, side));
  }
  const mesh = new THREE.Mesh(voxelCache.get(key), MAT.voxel);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Words on a sign, in the game's own font. The font's pixels are only sharp at 27px, so the text is always drawn at that
// size and the sign grows around it: w, h and size give its proportions, and long words end up smaller.
export function words(text, color, { w, h, size = 15, bg = null } = {}) {
  const F = 27, font = `${F}px "Jersey 15", "M PLUS Rounded 1c", sans-serif`, c = canvas(1, 1), g = c.getContext('2d', { willReadFrequently: true });
  g.font = font; const long = Math.ceil(g.measureText(text).width);
  const k = Math.max(F / size, (long + 12) / w); w = Math.round(w * k); h = Math.round(h * k);
  c.width = w; c.height = h; g.font = font; g.textBaseline = 'alphabetic';
  g.fillStyle = color; g.fillText(text, Math.round((w - long) / 2), Math.round(h / 2 + F * 0.3));
  const im = g.getImageData(0, 0, w, h);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 110 ? 255 : 0;
  g.putImageData(im, 0, 0);
  if (bg) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  return c;
}
export function plate(c, w, glow = 0) {
  const map = texture(c);
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.9, emissive: glow ? '#fff' : '#000', emissiveMap: glow ? map : null, emissiveIntensity: glow });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, w * c.height / c.width), m); o.receiveShadow = true; return o;
}

export function random(seed = 42) { let i = seed; return () => (i = (i * 16807) % 2147483647) / 2147483647; }

// Leaves and blossom: lots of little cubes in one draw call. list: [x, y, z, size]
const leaf = new THREE.BoxGeometry(0.34, 0.34, 0.34); leaf.userData.keep = true;
const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.85 }); leafMat.userData.keep = true;
export function clumps(list, colors, size = 1) {
  const m = new THREE.InstancedMesh(leaf, leafMat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, y, z, k], i) => { o.position.set(x, y, z); o.rotation.set(0, i * 1.7, 0); o.scale.setScalar(k * size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[i * 7 % colors.length])); });
  m.castShadow = m.receiveShadow = true; return m;
}
export const PINK = ['#f3a9b8', '#f7c0c6', '#e88ba2', '#fbd7d2'], GREEN = ['#6f9a4e', '#88b15a', '#557f46'];
export function ball(rand, x, y, z, r, n) {
  return [...Array(n)].map(() => {
    const a = rand() * 6.3, b = Math.acos(rand() * 2 - 1), q = r * (0.72 + rand() * 0.3);
    return [x + q * Math.sin(b) * Math.cos(a) * 1.15, y + q * Math.cos(b) * 0.8, z + q * Math.sin(b) * Math.sin(a), 0.8 + rand() * 0.8];
  });
}
