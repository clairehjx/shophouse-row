// The whole 3D view: light, lens and camera, with the street or a room in front of it.
// The screens tell it what to show and get told what the player did. Nothing in here saves anything.
// Light and camera started from Bubble Tea Rush (js/world.js there); the finishing passes are in post.js.
import * as THREE from 'three';
import { createPost } from './post.js';
import { createAir } from './air.js';
import { canvas, MAT, random } from './kit.js';
import { createStreet } from './street.js';
import { createRoom } from './room.js';

const FOV = 26;

// 0 in daylight, 1 at dusk, 2 at night, following the clock where the player is
const HOURS = [[0, 2], [5.5, 2], [6.5, 1], [8, 0], [17, 0], [19, 1], [20.5, 2], [24, 2]];
export function dusk(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, i = HOURS.findIndex(([at]) => at > h), [a, x] = HOURS[i - 1], [b, y] = HOURS[i];
  return x + (y - x) * (h - a) / (b - a);
}

export function createWorld(el) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas: el, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 160);

  // Set by the screens: enter, near, act (street and room), place, move, pick, refused (arranging)
  const on = {};
  const say = (name) => (...a) => on[name]?.(...a);
  const heard = Object.fromEntries(['enter', 'near', 'act', 'place', 'move', 'pick', 'refused'].map((n) => [n, say(n)]));
  const street = createStreet(heard, calm), room = createRoom(heard, calm);
  scene.add(street.group, room.group); street.set(null);

  // view: 'intro' (nobody logged in), 'street', 'front' (one shop close up), 'room'
  let view = 'intro', frontOf = null, arranging = false, active = false;
  const input = [0, 0];

  // --- Light -------------------------------------------------------------------
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  const sky = new THREE.HemisphereLight('#fff', '#c98f6a', 1); scene.add(sun, sun.target, sky);
  const points = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight('#ffb060', 1, 8, 1.6); scene.add(l); return l; });
  // A little warm light that goes where you go after dark, so faces stay readable
  const carried = new THREE.PointLight('#ffd2a0', 0, 5, 1.4); scene.add(carried);
  const back = canvas(4, 256), backTex = new THREE.CanvasTexture(back); backTex.colorSpace = THREE.SRGBColorSpace; scene.background = backTex;
  scene.fog = new THREE.Fog('#fff', 20, 60);
  const post = createPost(renderer, scene, camera), air = createAir(); scene.add(air.group);
  // Every colour and strength has a value for day, dusk and night
  let now = 0; const sunAt = new THREE.Vector3(), i = () => Math.min(1, Math.floor(now));
  const num = (...v) => v[i()] + (v[i() + 1] - v[i()]) * (now - i()), mix = (...v) => new THREE.Color(v[i()]).lerp(new THREE.Color(v[i() + 1]), now - i());
  function light(t) {
    now = t;
    sun.color = mix('#ffe9c6', '#ff9a5c', '#8fb0ff'); sun.intensity = num(3.1, 1.7, 0.95); sunAt.set(num(-7, -5, 6), num(12, 7, 11), num(9, 8, 8));
    sky.color = mix('#eef0ea', '#a39bb0', '#6f86b8'); sky.groundColor = mix('#c98f6a', '#b0705a', '#4a4468'); sky.intensity = num(1.3, 1, 0.85);
    MAT.lamp.emissiveIntensity = num(0.5, 2.9, 3.4); MAT.window.emissiveIntensity = num(0.16, 1.05, 1.15);
    MAT.window.color = mix('#a9cfdc', '#ffd0a0', '#ffd9a0'); MAT.window.emissive = mix('#8fd0ee', '#ff9d42', '#ff9d42'); // sky by day, lamplight after dark
    const g = back.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 256), hex = (...v) => `#${mix(...v).getHexString()}`;
    r.addColorStop(0, hex('#9cc3b8', '#48636f', '#141f3c')); r.addColorStop(0.55, hex('#f3dcb4', '#dc9c78', '#3d4a78')); r.addColorStop(1, hex('#dfa87c', '#a06a50', '#4a4468'));
    g.fillStyle = r; g.fillRect(0, 0, 4, 256); backTex.needsUpdate = true;
    scene.fog.color = mix('#d8d3b4', '#b98672', '#2f3b66'); post.set({ bloom: num(0.35, 0.75, 0.9), night: num(0, 0.3, 1) });
  }
  light(dusk());
  const clock = setInterval(() => { if (!world.fixedLight) light(dusk()); }, 60000);

  // Drifting petals and motes of light, around wherever the camera looks
  const rand = random(7), N = 80, dustPos = new Float32Array(N * 3), seeds = [...Array(N)].map(() => [rand(), rand(), rand(), rand()]);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const cols = new Float32Array(N * 3); seeds.forEach((_, i) => new THREE.Color(i % 3 ? '#f7b3c2' : '#ffd27a').toArray(cols, i * 3)); dustGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.085, vertexColors: true })); dust.frustumCulled = false; scene.add(dust);

  // --- Camera: keeps the action centred in whatever part of the screen the panels leave free ---
  let W = 0, H = 0, quality = 1, slow = 0, eye = null, cut = true, cover = { top: 0, right: 0, bottom: 0 };
  function resize() {
    W = el.clientWidth; H = el.clientHeight; if (!W || !H) return;
    const r = Math.min(devicePixelRatio, W * H > 1.2e6 ? 1.5 : 2) * quality;
    renderer.setPixelRatio(r); renderer.setSize(W, H, false); post.setSize(Math.round(W * r), Math.round(H * r));
  }
  const ro = new ResizeObserver(resize); ro.observe(el);

  function goalFor(fw, fh, t) {
    const c = { cx: fw / 2, cy: cover.top + fh / 2 };
    if (view === 'room') {
      const all = Math.min(fw / 13.2, fh / (arranging ? 9.8 : 8.6)), k = arranging ? all : Math.max(all, Math.min(66, fh / 7.5));
      const seen = fw / k, slack = Math.max(0, 6.3 - seen / 2), p = room.pos, tall = fh > fw * 1.2;
      return { ...c, x: arranging ? 0 : Math.max(-slack, Math.min(slack, p.x)), y: 0.55, z: arranging ? -0.1 : -0.1 + p.z * 0.1, k, up: arranging ? 1.02 : tall ? 0.84 : 0.6, sharp: arranging ? 9 : tall ? 5.4 : 3.4, soft: arranging ? 30 : 11 };
    }
    if (view === 'front') return { ...c, x: street.xOf(frontOf), y: 3.05, z: 0, k: Math.min(fw / 5.2, fh / 7.6), up: 0.14, sharp: 2.6, soft: 11 };
    if (view === 'intro') return { ...c, x: calm.matches ? 0 : Math.sin(t * 0.05) * Math.max(0, street.half - 9), y: 2.7, z: 0, k: Math.max(fh / 11, fw / 30), up: 0.24, sharp: 2, soft: 9 };
    const p = street.pos, k = Math.min(Math.max(fw / 13, 66), fh / 6.9);
    return { ...c, x: Math.max(-street.half, Math.min(street.half + 1.4, p.x + 0.4)), y: 2.55, z: 0.6 + (p.z - 1.5) * 0.25, k, up: 0.2, sharp: 2.1, soft: 9 };
  }
  function frame(dt, t) {
    const fw = Math.max(80, W - cover.right), fh = Math.max(110, H - cover.top - cover.bottom), goal = goalFor(fw, fh, t);
    const a = !eye || calm.matches || cut ? 1 : 1 - Math.exp(-dt * 4.2); cut = false;
    eye ??= { ...goal }; for (const k in goal) eye[k] += (goal[k] - eye[k]) * a;
    const dist = H / (2 * Math.tan(FOV * Math.PI / 360) * eye.k), yaw = calm.matches || arranging ? 0 : Math.sin(t * 0.22) * 0.035;
    camera.aspect = W / H;
    camera.position.set(eye.x + Math.sin(yaw) * Math.cos(eye.up) * dist, eye.y + Math.sin(eye.up) * dist, eye.z + Math.cos(yaw) * Math.cos(eye.up) * dist);
    camera.lookAt(eye.x, eye.y, eye.z); camera.far = dist + 60; camera.near = Math.max(0.5, dist - 22);
    camera.setViewOffset(W, H, W / 2 - eye.cx, H / 2 - eye.cy, W, H); camera.updateMatrixWorld();
    scene.fog.near = dist + 9; scene.fog.far = dist + 52; post.set({ focus: dist, sharp: eye.sharp, soft: eye.soft });

    // The sun and the working lamps come along, so shadows stay sharp on a long street
    const inside = view === 'room', x = inside ? 0 : Math.round(eye.x);
    sun.target.position.set(x, 0, 0); sun.position.copy(sunAt).setX(x + sunAt.x);
    const spots = inside ? (room.floorName === 'shop' ? [[-3.6, 2.2, -1.4], [-0.5, 2.2, -1.4], [2.2, 2.2, -1.4], [0, 2.4, 2]] : [[-4.2, 2.1, -2.7], [4.2, 2.1, -2.7], [0, 2.4, 1.5], [0, 2.4, -1]]) : street.lampsNear(eye.x);
    const who = inside ? room : street; carried.position.set(who.pos.x + 0.3, 1.9, who.pos.z + 1.3); carried.intensity = view === 'intro' || arranging ? 0 : num(0, 2.2, 3.6);
    points.forEach((l, i) => { const s = spots[i]; l.intensity = !s ? 0 : inside ? num(3, 8, 9) : num(0.5, 16, 19); if (s) l.position.set(...s); });
  }

  // --- Tapping: a tap walks somewhere or uses something; arranging drags furniture ------
  const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(); let held = null;
  const rayFor = (ev) => { const r = el.getBoundingClientRect(); ndc.set((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2); caster.setFromCamera(ndc, camera); return caster.ray; };
  el.addEventListener('pointerdown', (ev) => {
    if (held || ev.button) return;
    if (arranging && view === 'room') { if (room.edit.down(rayFor(ev))) { held = ev.pointerId; el.setPointerCapture(ev.pointerId); } } else if (active) { (view === 'room' ? room : street).tap(rayFor(ev)); }
  });
  el.addEventListener('pointermove', (ev) => { if (held === ev.pointerId) room.edit.move(rayFor(ev)); });
  el.addEventListener('pointerup', (ev) => { if (held === ev.pointerId) { held = null; room.edit.up(); } });
  el.addEventListener('pointercancel', (ev) => { if (held === ev.pointerId) { held = null; room.edit.cancel(); } });

  let last = performance.now(), id = 0;
  function tick(ms) {
    id = requestAnimationFrame(tick);
    if (!W || !H) return;
    const dt = Math.min(0.05, (ms - last) / 1000), t = ms / 1000; last = ms;
    // Drop the resolution a step if this device can't keep up
    slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && quality > 0.5 && !world.fixedQuality) { quality -= 0.2; slow = 0; resize(); if (quality < 0.7 && sun.shadow.map) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const inside = view === 'room', still = [0, 0];
    if (inside) room.update(dt, t, camera, active ? input : still); else street.update(dt, t, camera, input, active && view === 'street');
    frame(dt, t);
    const drift = calm.matches ? 0 : 1, wide = inside ? 13 : 22;
    seeds.forEach((q, i) => { const f = (q[1] + drift * t * (0.018 + q[3] * 0.02)) % 1; dustPos[i * 3] = (inside ? 0 : eye.x) - wide / 2 + ((q[0] * wide + f * 3) % wide) + Math.sin(t * 0.5 + i) * 0.25 * drift; dustPos[i * 3 + 1] = i % 3 && !inside ? 6 * (1 - f) : 0.4 + q[1] * 3 + Math.sin(t * 0.6 + i) * 0.2 * drift; dustPos[i * 3 + 2] = -3 + q[2] * 8; });
    dustGeo.attributes.position.needsUpdate = true;
    dust.material.color.setScalar(num(1, 1.6, 2.6)); // motes glow like fireflies after dark
    air.group.visible = quality > 0.7; air.update(t, eye.x, now, inside, room.floorName !== 'shop', arranging);
    post.render();
  }

  const world = {
    on, street, room, camera, fixedLight: false, fixedQuality: false, light,
    // Which view to show. `who` is a player id, for 'front'.
    show(next, who = null) {
      const inside = next === 'room'; if (inside !== (view === 'room')) cut = true;
      view = next; frontOf = who; street.group.visible = !inside; room.group.visible = inside;
      if (next === 'street') street.refresh();
    },
    setActive(yes) { active = yes; if (!yes) input[0] = input[1] = 0; },
    setArranging(yes, item = null) { arranging = yes; room.arrange(yes, item); el.style.touchAction = 'none'; },
    steer(x, z) { input[0] = x; input[1] = z; },
    setCover(c) { cover = { top: 0, right: 0, bottom: 0, ...c }; },
    stop() { cancelAnimationFrame(id); clearInterval(clock); ro.disconnect(); post.dispose(); air.dispose(); renderer.dispose(); },
  };
  el.style.touchAction = 'none';
  resize(); id = requestAnimationFrame(tick);
  return world;
}
