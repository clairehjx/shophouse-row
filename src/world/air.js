// What hangs in the air: shafts of sunlight by day, low mist after dark. See-through sheets with soft textures.
import * as THREE from 'three';
import { canvas } from './kit.js';

function soft(w, h, paint) { const c = canvas(w, h); paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const sheet = (map, color, blending) => new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide, fog: false });

export function createAir() {
  const group = new THREE.Group(), plane = new THREE.PlaneGeometry(1, 1);
  const ray = soft(64, 128, (g, w, h) => {
    const d = g.createImageData(w, h); // soft on every side, strongest near the top
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.sin(Math.PI * (x + 0.5) / w) ** 2 * Math.sin(Math.PI * Math.pow((y + 0.5) / h, 0.6)); d.data.set([255, 255, 255, a * 255], (y * w + x) * 4); }
    g.putImageData(d, 0, 0);
  });
  const cloud = soft(128, 64, (g) => { for (let i = 0; i < 14; i++) { const x = 28 + (i * 37) % 72, y = 26 + (i * 11) % 13, r = 14 + (i * 7) % 12, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 64); } });
  const rays = sheet(ray, '#ffdca0', THREE.AdditiveBlending), mist = sheet(cloud, '#c9cfe0', THREE.NormalBlending);
  const add = (m, w, h, x, y, z, rz = 0, rx = 0) => { const o = new THREE.Mesh(plane, m); o.scale.set(w, h, 1); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.renderOrder = 5; group.add(o); return o; };
  const shafts = [-7, -3.4, 1.2, 4.1, 8.2].map((x, i) => ({ o: add(rays, 1.3 + (i % 3) * 0.7, 10, x, 3.6, 1.1 + (i % 2) * 0.7, -0.5), x, i }));
  const banks = [-9, -4, 1, 6, 11].map((x, i) => ({ o: add(mist, 8, 1.7, x, 0.5, 2.9 + (i % 3) * 0.9), x, i }));
  // Indoors the light comes in through the two back windows and falls on the floor
  const beams = [-2.4, 3.4].map((x) => add(rays, 1.5, 4.4, x + 0.35, 1.05, -1.95, 0.14, -0.88));
  return {
    group,
    update(t, x, when, inside, upstairs, arranging) {
      const day = Math.max(0, 1 - when), dark = Math.min(1, when);
      rays.opacity = (inside ? 0.3 : 0.17) * day + (inside ? 0 : 0.05) * dark * Math.max(0, 2 - when); mist.opacity = 0.1 + dark * 0.3;
      const span = 22, wrap = (v) => ((v - x + span / 2) % span + span) % span + x - span / 2;
      for (const s of shafts) { s.o.visible = !inside && rays.opacity > 0.01; s.o.position.x = wrap(s.x + s.i * 0.7); s.o.material = rays; s.o.scale.x = (1.3 + (s.i % 3) * 0.7) * (1 + Math.sin(t * 0.3 + s.i * 2) * 0.15); }
      for (const m of banks) { m.o.visible = !inside; m.o.position.x = wrap(m.x + t * (0.12 + m.i * 0.02)); }
      for (const b of beams) b.visible = inside && !upstairs && !arranging && rays.opacity > 0.01;
    },
    dispose() { plane.dispose(); for (const m of [rays, mist]) { m.map.dispose(); m.dispose(); } },
  };
}
