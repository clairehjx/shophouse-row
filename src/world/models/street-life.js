// Small things that make the street feel lived in: what stands outside each kind of shop, the cats, a mynah, parcels,
// and the three projects the street builds together (lanterns, flower beds, the fountain).
import * as THREE from 'three';
import { builder, random } from '../kit.js';

const RED = '#cf4a30', TEAL = '#2f7f78', WOOD = '#8a5633', DARK = '#4f3428', CREAM = '#fbe9c8', PALE = '#c79468', GOLD = '#f0b93e';
const LEAF = ['#6f9a4e', '#88b15a', '#557f46'], SOIL = '#5b3b2a', STONE = '#cdbfa8', STONE2 = '#b3a48e';

// A flat thing leaning back by `a`, hinged on the floor at z0: u is how far up the board, out how far off its face.
const leaning = (b, a, z0) => (w, h, d, c, x, u, out, rz = 0) =>
  b.box(w, h, d, c, x, (u + h / 2) * Math.cos(a) + out * Math.sin(a) - h / 2, z0 - (u + h / 2) * Math.sin(a) + out * Math.cos(a), 'plain', -a, 0, rz);
// An open wooden box, seen as one block with a dark inside, so it costs little
const crate = (b, w, h, d, x, z, c = PALE, y = 0) => b.box(w, h, d, c, x, y, z, 'plank').box(w - 0.08, 0.02, d - 0.08, DARK, x, y + h - 0.005, z);
// Four petals and a middle, leaning back a little to catch the light
const flower = (b, x, y, z, s, c, mid = GOLD) => b.box(s, s * 0.42, s * 0.4, c, x, y + s * 0.29, z, 'plain', -0.3).box(s * 0.42, s, s * 0.4 + 0.012, c, x, y, z, 'plain', -0.3).box(s * 0.35, s * 0.35, s * 0.4 + 0.05, mid, x, y + s * 0.3, z, 'plain', -0.3);

const TRADE = {
  bakery(b) {
    b.box(0.56, 0.2, 0.4, '#b57a40', 0.42, 0, 0.42, 'plank').box(0.62, 0.05, 0.46, '#dba963', 0.42, 0.18, 0.42).box(0.52, 0.02, 0.36, CREAM, 0.42, 0.22, 0.42);
    for (const [x, r] of [[0.26, 0.22], [0.38, 0.08], [0.5, -0.1]]) b.box(0.1, 0.4, 0.1, '#d8893c', x, 0.2, 0.32, 'plain', -0.1, 0, r).box(0.05, 0.05, 0.11, '#f8d596', x + (r > 0 ? -0.02 : 0.02), 0.44, 0.33, 'plain', -0.1, 0, r).box(0.05, 0.05, 0.11, '#f8d596', x, 0.33, 0.33, 'plain', -0.1, 0, r);
    for (const x of [0.29, 0.53]) b.box(0.21, 0.13, 0.17, '#c06f2c', x, 0.22, 0.51).box(0.13, 0.03, 0.05, '#f8d596', x, 0.34, 0.51);
    const s = leaning(b, 0.2, 0.52); s(0.4, 0.58, 0.05, WOOD, 1.06, 0.01, 0); s(0.32, 0.44, 0.02, '#34463f', 1.06, 0.1, 0.03);
    s(0.2, 0.09, 0.02, '#f4b26a', 1.06, 0.37, 0.042); s(0.22, 0.035, 0.02, CREAM, 1.06, 0.27, 0.042); s(0.16, 0.035, 0.02, CREAM, 1.03, 0.2, 0.042);
  },
  florist(b) {
    const pots = [[0.3, 0.4, 0.2, '#8fb8c4', '#e8506a'], [0.7, 0.5, 0.13, '#e8dcc6', '#ffd23f'], [1.09, 0.4, 0.2, '#8fb8c4', '#b77be0']];
    for (const [x, z, h, tin, c] of pots) {
      const tall = c === '#ffd23f';
      b.box(0.27, h, 0.25, tin, x, 0, z).box(0.31, 0.04, 0.29, tin, x, h - 0.02, z).box(0.32, 0.12, 0.26, LEAF[0], x, h, z);
      if (tall) { b.box(0.05, 0.12, 0.05, LEAF[2], x, h + 0.1, z); flower(b, x, 0.35, z + 0.03, 0.26, c, DARK); } else { flower(b, x - 0.08, h + 0.08, z + 0.09, 0.17, c); flower(b, x + 0.08, h + 0.2, z, 0.17, c); }
    }
  },
  bookshop(b) {
    crate(b, 0.68, 0.26, 0.36, 0.46, 0.4); b.box(0.7, 0.05, 0.38, WOOD, 0.46, 0.1, 0.4);
    ['#3f7fc0', '#d9493a', '#f3c24c', '#4f9b6f', '#8a63b8', '#ef8a4a'].forEach((c, i) => b.box(0.085, 0.27 + (i * 5 % 3) * 0.035, 0.26, c, 0.18 + i * 0.105, 0.23, 0.4, 'plain', 0, 0, i === 5 ? -0.16 : 0));
    [['#d9493a', 0.36, 0], ['#3f7fc0', 0.32, 0.12], ['#f3c24c', 0.35, -0.1]].forEach(([c, w, r], i) => b.box(w, 0.09, 0.27, c, 1.07, i * 0.09, 0.4, 'plain', 0, r).box(w - 0.04, 0.05, 0.27, '#fff6e0', 1.07, i * 0.09 + 0.02, 0.415, 'plain', 0, r));
    b.box(0.4, 0.02, 0.26, TEAL, 1.07, 0.275, 0.4, 'plain', 0.3); for (const s of [-1, 1]) b.box(0.18, 0.03, 0.23, '#fffaf0', 1.07 + s * 0.09, 0.3, 0.4, 'plain', 0.3, 0, s * 0.16);
  },
  craft(b) {
    b.box(0.6, 0.18, 0.42, '#a9713f', 0.45, 0, 0.4, 'plank').box(0.66, 0.05, 0.48, '#d6a468', 0.45, 0.16, 0.4);
    const yarn = (x, y, z, s, c, d) => { const k = s * 0.72, m = (s - k) / 2; b.box(s, k, k, c, x, y + m, z, 'plain', 0, 0.3).box(k, s, k, c, x, y, z, 'plain', 0, 0.3).box(k, k, s, c, x, y + m, z, 'plain', 0, 0.3); for (const [u, r] of [[-0.05, 0.6], [0.05, 0.6]]) b.box(s * 0.7, 0.03, 0.03, d, x + u + s * 0.16, y + s / 2 - 0.015 + u, z + s * 0.5, 'plain', 0, 0.3, -r); };
    yarn(0.29, 0.19, 0.44, 0.28, '#e0608f', '#ffc0d4'); yarn(0.61, 0.19, 0.44, 0.28, '#3f9cb4', '#b4e6ea'); yarn(1.08, 0.005, 0.42, 0.36, '#f0a92c', '#ffe0a0');
    for (const s of [-1, 1]) b.box(0.03, 0.38, 0.03, CREAM, 0.45 + s * 0.06, 0.2, 0.28, 'plain', 0, 0, s * -0.35).box(0.07, 0.06, 0.06, RED, 0.45 + s * 0.135, 0.53, 0.28);
    b.box(0.34, 0.025, 0.035, '#f0b03c', 0.88, 0, 0.62, 'plain', 0, 0.25).box(0.14, 0.025, 0.035, '#f0b03c', 0.66, 0, 0.67, 'plain', 0, -0.3);
  },
  teahouse(b) {
    b.box(0.48, 0.05, 0.34, '#f3e3c2', 0.7, 0.32, 0.38, 'plank').box(0.34, 0.048, 0.48, '#f3e3c2', 0.7, 0.32, 0.38, 'plank').box(0.09, 0.32, 0.09, DARK, 0.7, 0, 0.38).box(0.3, 0.04, 0.3, DARK, 0.7, 0, 0.38);
    const cup = (x, z, c, s) => b.box(0.13, 0.15, 0.13, c, x, 0.37, z).box(0.15, 0.05, 0.15, '#4a2a22', x, 0.38, z).box(0.15, 0.02, 0.15, '#fffaf0', x, 0.515, z).box(0.03, 0.12, 0.03, s, x + 0.02, 0.5, z, 'plain', 0, 0, -0.2);
    cup(0.59, 0.4, '#e2b183', RED); cup(0.81, 0.42, '#b9a0de', '#f0b93e');
    for (const x of [0.27, 1.13]) { b.box(0.28, 0.06, 0.28, '#5b9b6f', x, 0.2, 0.44).box(0.2, 0.045, 0.2, '#8fc7a0', x, 0.25, 0.44); for (const s of [-1, 1]) b.box(0.05, 0.2, 0.22, WOOD, x + s * 0.09, 0, 0.44); }
  },
  art(b) {
    const s = leaning(b, 0.2, 0.5); for (const k of [-1, 1]) s(0.05, 0.6, 0.04, WOOD, 0.46 + k * 0.17, 0, -0.01, k * 0.16);
    s(0.56, 0.05, 0.08, PALE, 0.46, 0.13, 0.03); s(0.54, 0.4, 0.04, '#fffaf0', 0.46, 0.18, 0.03); s(0.48, 0.34, 0.02, '#8ecbe6', 0.46, 0.21, 0.05); s(0.5, 0.12, 0.02, '#5b9b6f', 0.46, 0.2, 0.062);
    s(0.2, 0.17, 0.02, '#88b15a', 0.35, 0.22, 0.056, 0.785); s(0.1, 0.1, 0.02, '#ffd23f', 0.58, 0.41, 0.064); s(0.12, 0.14, 0.02, RED, 0.57, 0.24, 0.075);
    [['#e2604f', 0.92, 0.42], ['#4a90d9', 1.17, 0.36], ['#ffd23f', 1.05, 0.6]].forEach(([c, x, z]) => b.box(0.19, 0.17, 0.17, '#f1ece2', x, 0, z).box(0.2, 0.06, 0.18, c, x, 0.13, z));
    for (const [x, r, c] of [[1.12, 0.2, '#e2604f'], [1.2, -0.12, '#8d62b5']]) b.box(0.035, 0.28, 0.035, PALE, x, 0.16, 0.36, 'plain', 0, 0, r).box(0.06, 0.09, 0.05, c, x - Math.sin(r) * 0.16, 0.41, 0.36, 'plain', 0, 0, r);
  },
  grocer(b) {
    [[0.35, '#ef8a2c', '#ffab4f'], [0.86, '#cf3a34', '#e8604f']].forEach(([x, c, d], k) => {
      b.box(0.46, 0.2, 0.4, DARK, x, 0, 0.34).box(0.48, 0.17, 0.42, k ? '#b98350' : PALE, x, 0.17, 0.4, 'plank', 0.3);
      for (let i = 0; i < 5; i++) { const up = i > 2, px = x + (up ? i - 3.5 : i - 1) * 0.145; b.box(0.135, i % 2 ? 0.13 : 0.142, 0.13, i % 2 ? d : c, px, up ? 0.4 : 0.31, up ? 0.28 : 0.45, 'plain', 0, i * 0.3); if (i === 1 || i === 3) b.box(0.07, 0.03, 0.05, LEAF[1], px + 0.02, up ? 0.525 : 0.435, up ? 0.29 : 0.46, 'plain', 0, 0, 0.3); }
    });
    b.box(0.2, 0.22, 0.24, '#3f8a45', 1.19, 0.01, 0.52).box(0.215, 0.18, 0.06, '#a5d06a', 1.19, 0.02, 0.45).box(0.05, 0.225, 0.255, '#a5d06a', 1.19, 0.015, 0.52);
    b.box(0.17, 0.17, 0.02, CREAM, 0.6, 0.42, 0.24).box(0.09, 0.09, 0.02, LEAF[2], 0.6, 0.46, 0.25);
  },
  petshop(b) {
    b.box(0.54, 0.3, 0.42, '#f6d9a0', 0.46, 0, 0.34, 'plank').box(0.34, 0.12, 0.4, '#f6d9a0', 0.46, 0.3, 0.34).box(0.26, 0.24, 0.02, DARK, 0.46, 0, 0.555).box(0.16, 0.05, 0.02, DARK, 0.46, 0.24, 0.555);
    for (const s of [-1, 1]) b.box(0.42, 0.06, 0.52, '#d9653f', 0.47 + s * 0.165, 0.385, 0.35, 'roof', 0, 0, s * -0.62);
    b.box(0.08, 0.05, 0.54, '#f3efe4', 0.47, 0.5, 0.35).box(0.2, 0.04, 0.02, '#fffaf0', 0.46, 0.355, 0.56);
    for (const s of [-1, 1]) b.box(0.055, 0.075, 0.02, '#fffaf0', 0.46 + s * 0.09, 0.3375, 0.565);
    b.box(0.32, 0.1, 0.24, '#3f8fc0', 1.05, 0, 0.55).box(0.25, 0.05, 0.18, '#8a5230', 1.05, 0.08, 0.55).box(0.1, 0.035, 0.09, '#b57644', 1.03, 0.125, 0.55).box(0.17, 0.05, 0.02, '#fffaf0', 1.05, 0.03, 0.675);
    b.box(0.17, 0.17, 0.17, RED, 1.1, 0, 0.22, 'plain', 0, 0.5).box(0.18, 0.045, 0.18, '#ffd98a', 1.1, 0.06, 0.22, 'plain', 0, 0.5);
  },
  sweet(b) {
    b.box(0.48, 0.16, 0.28, '#fff3ea', 0.38, 0, 0.36).box(0.5, 0.06, 0.3, '#ef7ba8', 0.38, 0.05, 0.36);
    [[0.25, 0.28, '#ef4f7f', '#ffd9e4', 0.42], [0.51, 0.345, '#2fa3ae', '#dcf8f0', 0.33]].forEach(([x, y, c, d, z]) => { const s = 0.24; b.box(0.035, y, 0.035, '#fffaf0', x, 0.1, z).box(s, s * 0.64, 0.06, c, x, y + s * 0.18, z).box(s * 0.64, s, 0.06, c, x, y, z).box(0.135, 0.135, 0.08, d, x, y + 0.0525, z).box(0.075, 0.075, 0.1, c, x, y + 0.0825, z); });
    b.box(0.34, 0.3, 0.28, '#cfeaf0', 0.99, 0, 0.34).box(0.26, 0.06, 0.22, '#ef7ba8', 0.99, 0.3, 0.34).box(0.08, 0.06, 0.08, GOLD, 0.99, 0.36, 0.34);
    ['#ef4f7f', '#f0b93e', '#7cc06a', '#9a6fd0', '#4aa3d8', '#ef8a4a'].forEach((c, i) => b.box(0.09, 0.09, 0.02, c, 0.89 + (i % 3) * 0.1, 0.03 + (i / 3 | 0) * 0.11, 0.485));
    b.box(0.14, 0.12, 0.12, '#9a6fd0', 0.74, 0.01, 0.6).box(0.27, 0.07, 0.05, '#cdb0ee', 0.74, 0.035, 0.6);
  },
  garden(b) {
    // the gnome
    b.box(0.24, 0.17, 0.2, '#3f78b8', 0.32, 0.05, 0.42).box(0.27, 0.05, 0.22, DARK, 0.32, 0.09, 0.42).box(0.26, 0.06, 0.26, DARK, 0.32, 0, 0.44).box(0.2, 0.12, 0.17, '#f2bd94', 0.32, 0.22, 0.42);
    b.box(0.21, 0.13, 0.06, '#fffaf0', 0.32, 0.15, 0.52).box(0.11, 0.06, 0.055, '#fffaf0', 0.32, 0.1, 0.525).box(0.06, 0.05, 0.05, '#e08a6c', 0.32, 0.255, 0.545).box(0.26, 0.07, 0.23, RED, 0.32, 0.33, 0.42).box(0.18, 0.09, 0.16, RED, 0.32, 0.4, 0.42).box(0.1, 0.11, 0.1, RED, 0.34, 0.485, 0.41, 'plain', 0, 0, -0.25);
    // watering can and a potted plant
    b.box(0.26, 0.22, 0.22, '#3f9c8c', 0.76, 0, 0.46).box(0.28, 0.035, 0.24, '#74c4b2', 0.76, 0.2, 0.46).box(0.05, 0.24, 0.05, '#3f9c8c', 0.58, 0.08, 0.46, 'plain', 0, 0, 0.6).box(0.12, 0.05, 0.1, GOLD, 0.52, 0.28, 0.46, 'plain', 0, 0, 0.6).box(0.2, 0.035, 0.05, '#74c4b2', 0.78, 0.32, 0.46).box(0.035, 0.1, 0.05, '#74c4b2', 0.86, 0.23, 0.46);
    b.box(0.25, 0.18, 0.25, '#c9693f', 1.12, 0, 0.4).box(0.3, 0.06, 0.3, '#e08a5a', 1.12, 0.16, 0.4).box(0.13, 0.33, 0.13, LEAF[2], 1.12, 0.2, 0.4).box(0.13, 0.07, 0.1, LEAF[1], 1.02, 0.3, 0.4).box(0.07, 0.12, 0.1, LEAF[1], 0.99, 0.34, 0.4).box(0.12, 0.07, 0.1, LEAF[1], 1.22, 0.36, 0.4).box(0.07, 0.11, 0.1, LEAF[1], 1.25, 0.4, 0.4).box(0.09, 0.06, 0.09, '#f07ba0', 1.12, 0.52, 0.4);
  },
  music(b) {
    crate(b, 0.52, 0.24, 0.36, 0.38, 0.38);
    ['#e2604f', '#f3c24c', '#4aa3b8'].forEach((c, i) => b.box(0.4, 0.32, 0.03, c, 0.38, 0.14 + i * 0.02, 0.5 - i * 0.07, 'plain', -0.12));
    b.box(0.3, 0.3, 0.025, '#2b2430', 0.4, 0.29, 0.28).box(0.2, 0.36, 0.024, '#2b2430', 0.4, 0.26, 0.28).box(0.36, 0.2, 0.023, '#2b2430', 0.4, 0.34, 0.28).box(0.1, 0.1, 0.03, RED, 0.4, 0.39, 0.285);
    // ukulele
    const s = leaning(b, 0.18, 0.5), x = 0.82; s(0.27, 0.17, 0.09, '#d98a3c', x, 0, 0); s(0.21, 0.13, 0.088, '#d98a3c', x, 0.16, 0); s(0.09, 0.09, 0.02, DARK, x, 0.15, 0.045); s(0.13, 0.03, 0.02, DARK, x, 0.05, 0.045); s(0.055, 0.28, 0.05, DARK, x, 0.27, 0.03); s(0.1, 0.09, 0.05, '#d98a3c', x, 0.53, 0.025);
    b.box(0.25, 0.22, 0.27, '#c23b3b', 1.14, 0.01, 0.4).box(0.28, 0.04, 0.3, CREAM, 1.14, 0, 0.4).box(0.28, 0.05, 0.3, CREAM, 1.14, 0.21, 0.4).box(0.045, 0.17, 0.02, GOLD, 1.08, 0.04, 0.54, 'plain', 0, 0, 0.35).box(0.045, 0.17, 0.02, GOLD, 1.19, 0.04, 0.545, 'plain', 0, 0, -0.35).box(0.2, 0.025, 0.03, PALE, 1.14, 0.265, 0.42, 'plain', 0, 0.5);
  },
  snowglobe(b) {
    const globe = (x, y, z, s, foot, pine) => {
      const g = '#b4e4f2'; b.box(0.4 * s, 0.1 * s, 0.34 * s, foot, x, y, z).box(0.3 * s, 0.05 * s, 0.26 * s, GOLD, x, y + 0.09 * s, z);
      b.box(0.44 * s, 0.28 * s, 0.3 * s, g, x, y + 0.2 * s, z).box(0.32 * s, 0.42 * s, 0.28 * s, g, x, y + 0.13 * s, z).box(0.36 * s, 0.35 * s, 0.35 * s, g, x, y + 0.165 * s, z).box(0.42 * s, 0.09 * s, 0.38 * s, '#fffdf8', x, y + 0.17 * s, z);
      const f = z + 0.18 * s; if (pine) b.box(0.2 * s, 0.07 * s, 0.03, LEAF[2], x, y + 0.26 * s, f).box(0.13 * s, 0.07 * s, 0.03, LEAF[0], x, y + 0.33 * s, f).box(0.06 * s, 0.06 * s, 0.03, GOLD, x, y + 0.4 * s, f);
      else b.box(0.17 * s, 0.13 * s, 0.03, RED, x, y + 0.25 * s, f).box(0.23 * s, 0.05 * s, 0.04, '#fffdf8', x, y + 0.37 * s, f).box(0.06 * s, 0.08 * s, 0.045, GOLD, x, y + 0.25 * s, f);
      for (const [i, j] of [[-0.12, 0.41], [0.13, 0.34]]) b.box(0.04 * s, 0.04 * s, 0.02, '#fff', x + i * s, y + j * s, f);
    };
    globe(0.42, 0, 0.4, 1.08, WOOD, true); crate(b, 0.4, 0.17, 0.32, 1.05, 0.38, '#b06a86'); globe(1.05, 0.195, 0.38, 0.72, TEAL, false);
  },
  toy(b) {
    const F = '#b8753c', P = '#eec493', x = 0.38;
    b.box(0.28, 0.24, 0.2, F, x, 0.03, 0.38).box(0.17, 0.15, 0.02, P, x, 0.07, 0.485).box(0.28, 0.22, 0.22, F, x, 0.27, 0.4).box(0.13, 0.09, 0.05, P, x, 0.3, 0.52).box(0.05, 0.035, 0.03, DARK, x, 0.35, 0.545);
    for (const s of [-1, 1]) b.box(0.11, 0.11, 0.09, F, x + s * 0.13, 0.44, 0.38).box(0.035, 0.045, 0.02, '#2b1a14', x + s * 0.08, 0.385, 0.512).box(0.11, 0.12, 0.2, F, x + s * 0.13, 0, 0.53).box(0.07, 0.07, 0.02, P, x + s * 0.13, 0.025, 0.635).box(0.09, 0.19, 0.11, F, x + s * 0.17, 0.09, 0.42, 'plain', 0, 0, s * 0.35);
    b.box(0.2, 0.06, 0.05, RED, x, 0.245, 0.51);
    [[0.84, 0, '#4a90d9', 0.1], [1.09, 0, '#f0b93e', -0.1], [0.96, 0.22, '#e2604f', 0.15]].forEach(([u, y, c, r]) => b.box(0.22, 0.22, 0.22, c, u, y, 0.4, 'plain', 0, r).box(0.12, 0.12, 0.235, '#fffaf0', u, y + 0.05, 0.4, 'plain', 0, r).box(0.05, 0.08, 0.25, c, u, y + 0.07, 0.4, 'plain', 0, r));
  },
  car(b) {
    // side-on, so it reads as a car
    const car = (x, y, z, k, c, top) => { b.box(0.62 * k, 0.15 * k, 0.32 * k, c, x, y + 0.07 * k, z).box(0.34 * k, 0.15 * k, 0.28 * k, top, x - 0.03 * k, y + 0.21 * k, z).box(0.11 * k, 0.09 * k, 0.3 * k, '#a8e0f0', x - 0.11 * k, y + 0.23 * k, z).box(0.11 * k, 0.09 * k, 0.3 * k, '#a8e0f0', x + 0.05 * k, y + 0.23 * k, z).box(0.64 * k, 0.035 * k, 0.35 * k, '#fff6e0', x, y + 0.12 * k, z).box(0.05 * k, 0.05 * k, 0.24 * k, GOLD, x + 0.3 * k, y + 0.15 * k, z); for (const s of [-1, 1]) b.box(0.17 * k, 0.17 * k, 0.39 * k, '#2f2a30', x + s * 0.18 * k, y, z).box(0.07 * k, 0.07 * k, 0.42 * k, '#e9e2d4', x + s * 0.18 * k, y + 0.045 * k, z); };
    car(0.47, 0, 0.4, 1.12, '#dc3f2e', '#dc3f2e');
    b.box(0.42, 0.21, 0.3, '#7a8793', 1.08, 0, 0.24, 'plank'); car(1.08, 0.215, 0.24, 0.62, '#3f86cc', '#3f86cc');
    b.box(0.22, 0.04, 0.2, '#e8742c', 1.02, 0, 0.6).box(0.14, 0.08, 0.13, '#e8742c', 1.02, 0.04, 0.6).box(0.105, 0.06, 0.1, '#fffaf0', 1.02, 0.12, 0.6).box(0.07, 0.08, 0.065, '#e8742c', 1.02, 0.18, 0.6);
  },
  soda(b) {
    // cool box full of bottles, then a pile of cans
    b.box(0.58, 0.25, 0.38, '#d9402f', 0.42, 0, 0.38).box(0.62, 0.05, 0.42, '#fffaf0', 0.42, 0.23, 0.38).box(0.52, 0.06, 0.32, '#c8ecf5', 0.42, 0.25, 0.38).box(0.6, 0.06, 0.4, '#fffaf0', 0.42, 0.09, 0.38);
    [['#f0862c', 0.24, 0.42], ['#58b35a', 0.42, 0.44], ['#a35fc4', 0.6, 0.42]].forEach(([c, x, z]) => b.box(0.12, 0.19, 0.12, c, x, 0.27, z).box(0.14, 0.065, 0.14, '#fffaf0', x, 0.345, z).box(0.055, 0.12, 0.055, c, x, 0.45, z).box(0.078, 0.035, 0.078, GOLD, x, 0.57, z));
    [[0.88, 0, '#3f8fd0'], [1.04, 0, '#ef7ba8'], [1.2, 0, '#58b35a'], [0.96, 0.19, '#f0b93e'], [1.12, 0.19, '#d9402f']].forEach(([x, y, c]) => { b.box(0.145, 0.18, 0.14, c, x, y, 0.42); if (y) b.box(0.12, 0.02, 0.115, '#d9dde0', x, y + 0.175, 0.42).box(0.158, 0.05, 0.16, '#fffaf0', x, y + 0.065, 0.42); });
  },
};

// What stands outside a shop. Local space: x 0.1 to 1.3, z 0.02 to 0.75, no taller than 0.62.
export function tradeProps(b, type) { TRADE[type]?.(b); return b; }

const part = (name, x, y, z, draw) => { const b = builder(); draw(b); const g = b.build(); g.name = name; g.position.set(x, y, z); return g; };

// A ginger and white street cat. The groups 'head' and 'tail' turn around the neck and the base of the tail.
export function cat(pose = 'sit') {
  const O = '#e58a35', D = '#bf6420', W = '#fff6e6', K = '#3a2222', N = '#e58a8a', g = new THREE.Group(), sleep = pose === 'sleep';
  const face = (b) => {
    b.box(0.21, 0.16, 0.15, O, 0, 0, 0).box(0.05, 0.05, 0.155, D, 0, 0.115, 0).box(0.12, 0.075, 0.04, W, 0, 0.005, 0.075).box(0.04, 0.025, 0.02, N, 0, 0.065, 0.092);
    for (const s of [-1, 1]) b.box(0.075, 0.075, 0.05, O, s * 0.065, 0.13, -0.01, 'plain', 0, 0, s * -0.25).box(0.035, 0.035, 0.02, N, s * 0.066, 0.158, 0.012, 'plain', 0, 0, s * -0.25).box(sleep ? 0.05 : 0.035, sleep ? 0.015 : 0.045, 0.02, K, s * 0.065, 0.08, 0.071);
  };
  if (sleep) {
    g.add(part('body', 0, 0, 0, (b) => b.box(0.4, 0.15, 0.28, O, 0, 0, -0.02).box(0.31, 0.2, 0.22, O, 0.01, 0, -0.03).box(0.05, 0.208, 0.23, D, -0.02, 0, -0.03).box(0.05, 0.208, 0.23, D, 0.09, 0, -0.03).box(0.12, 0.05, 0.1, W, -0.03, 0, 0.13)));
    g.add(part('head', -0.1, 0.03, 0.12, face)); g.children[1].rotation.z = 0.12;
    g.add(part('tail', 0.2, 0.01, -0.02, (b) => b.box(0.08, 0.08, 0.2, D, 0, 0, 0.06).box(0.17, 0.075, 0.08, O, -0.07, 0, 0.16).box(0.07, 0.078, 0.083, W, -0.17, 0, 0.16)));
  } else {
    g.add(part('body', 0, 0, 0, (b) => { b.box(0.2, 0.2, 0.22, O, 0, 0, -0.06).box(0.17, 0.14, 0.15, O, 0, 0.14, 0).box(0.12, 0.17, 0.03, W, 0, 0.09, 0.075).box(0.21, 0.035, 0.12, D, 0, 0.14, -0.1); for (const s of [-1, 1]) b.box(0.08, 0.12, 0.16, O, s * 0.1, 0, -0.02).box(0.06, 0.11, 0.07, O, s * 0.045, 0.03, 0.08).box(0.065, 0.04, 0.1, W, s * 0.045, 0, 0.09); }));
    g.add(part('head', 0, 0.255, 0.04, face));
    g.add(part('tail', 0.07, 0.01, -0.15, (b) => b.box(0.18, 0.07, 0.07, O, 0.08, 0, 0).box(0.068, 0.16, 0.068, D, 0.15, 0.03, 0).box(0.072, 0.07, 0.072, W, 0.15, 0.17, 0)));
  }
  return g;
}

// A mynah, about the size of a shoe
export function bird() {
  const b = builder(), Y = '#ffc22e', B = '#7a5442', K = '#2c2428';
  b.box(0.11, 0.065, 0.075, B, 0, 0.035, 0, 'plain', 0, 0, 0.2).box(0.05, 0.05, 0.06, '#a5806c', 0.03, 0.045, 0).box(0.055, 0.055, 0.06, K, 0.055, 0.1, 0).box(0.045, 0.02, 0.025, Y, 0.1, 0.112, 0);
  b.box(0.08, 0.02, 0.05, K, -0.075, 0.035, 0, 'plain', 0, 0, 0.3).box(0.02, 0.02, 0.045, '#fffaf0', -0.115, 0.022, 0);
  for (const s of [-1, 1]) b.box(0.075, 0.035, 0.012, K, -0.015, 0.06, s * 0.041, 'plain', 0, 0, 0.2).box(0.028, 0.022, 0.014, '#fffaf0', -0.02, 0.055, s * 0.046, 'plain', 0, 0, 0.2).box(0.025, 0.018, 0.012, Y, 0.06, 0.128, s * 0.028).box(0.028, 0.045, 0.014, Y, 0.012, 0, s * 0.02);
  return b.build();
}

// Parcels waiting outside a door: n of them, the biggest at the bottom. (x, z) is the middle of the pile.
export function parcel(b, n, x = 0, z = 0) {
  const P = [[0.54, 0.24, 0.42, '#c9965a', RED, 0], [0.42, 0.2, 0.34, '#d9ab6e', TEAL, 0.07], [0.29, 0.15, 0.25, '#bd8850', '#f2c14a', -0.1]];
  let y = 0; n = Math.max(0, Math.min(3, n | 0));
  P.slice(0, n).forEach(([w, h, d, c, r, turn], i) => {
    b.box(w, h, d, c, x, y, z, 'plain', 0, turn).box(0.065, h + 0.012, d + 0.024, r, x, y, z, 'plain', 0, turn).box(w + 0.024, h + 0.024, 0.065, r, x, y, z, 'plain', 0, turn);
    y += h;
    if (i === n - 1) for (const s of [-1, 1]) b.box(0.14, 0.07, 0.065, r, x + s * 0.075, y + 0.03, z, 'plain', 0, 0, s * 0.45);
    if (i === n - 1) b.box(0.06, 0.07, 0.08, r, x, y + 0.015, z);
    else b.box(0.1, 0.07, 0.02, CREAM, x + w * 0.3, y - h * 0.8, z + d / 2 + 0.012, 'plain', 0, turn);
  });
  return b;
}

// Paper lanterns on a cord from -w/2 to w/2, hanging down from y = 0. 'lit' paper keeps its own colour after dark.
export function lanternString(b, w, stage = 1) {
  const S = [[1.5, 2, 5], [1, 3, 8], [0.7, 5, 11]][stage - 1], n = Math.max(S[1], Math.min(S[2], Math.round(w / S[0]))), segs = 10, sag = 0.14;
  const drop = (t) => -sag * (1 - (2 * t - 1) ** 2) - 0.03, C = ['#e0402f', '#2fa396', '#f08bab', '#f2b632', '#5c8fe0', '#9a68d0'];
  for (let i = 0; i < segs; i++) { const a = drop(i / segs), c = drop((i + 1) / segs), l = w / segs; b.box(Math.hypot(l, c - a), 0.03, 0.03, DARK, ((i + 0.5) / segs - 0.5) * w, (a + c) / 2, 0, 'plain', 0, 0, Math.atan2(c - a, l)); }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = (t - 0.5) * w, y = drop(t), c = C[(i * (stage === 1 ? 3 : 1)) % C.length], shape = stage === 3 ? i % 3 : stage === 2 ? i % 2 : 0;
    const band = (q, h, dy, k = c, d = q) => b.box(q, h, d, k, x, y + dy, 0, 'lit');
    if (shape === 0) { // round
      b.box(0.12, 0.05, 0.12, DARK, x, y - 0.05, 0).box(0.27, 0.27, 0.27, '#fff', x, y - 0.33, 0, 'lamp'); band(0.3, 0.05, -0.1); band(0.33, 0.085, -0.235); band(0.3, 0.06, -0.345);
      if (stage > 1) b.box(0.05, stage > 2 ? 0.16 : 0.08, 0.05, GOLD, x, y - (stage > 2 ? 0.5 : 0.42), 0, 'lit');
    } else if (shape === 1) { // long
      b.box(0.12, 0.05, 0.12, DARK, x, y - 0.05, 0).box(0.175, 0.38, 0.175, '#fff', x, y - 0.44, 0, 'lamp'); band(0.21, 0.1, -0.15); band(0.21, 0.12, -0.31, CREAM); band(0.21, 0.1, -0.45);
      if (stage > 2) b.box(0.045, 0.1, 0.045, GOLD, x, y - 0.545, 0, 'lit');
    } else { // star
      b.box(0.1, 0.05, 0.05, DARK, x, y - 0.04, 0); band(0.3, 0.3, -0.36, c, 0.12); b.box(0.29, 0.29, 0.1, c, x, y - 0.355, 0, 'lit', 0, 0, 0.785);
      b.box(0.17, 0.17, 0.16, '#fff', x, y - 0.295, 0, 'lamp').box(0.045, 0.15, 0.045, GOLD, x, y - 0.54, 0, 'lit');
    }
  }
  return b;
}

// A flower bed, 1.6 wide and 0.5 deep around the middle
export function flowerbed(b, stage = 1, seed = 1) {
  const rand = random(seed * 131 + 7), C = ['#ef5d7f', '#ffd23f', '#fff6ec', '#b77be0', '#f4893c'], from = Math.floor(rand() * 5);
  const back = stage === 3 ? 0.03 : 0; // room for the fence
  b.box(1.6, 0.13, 0.5 - back * 2, back ? '#a9683c' : WOOD, 0, 0, -back, 'plank').box(1.5, 0.03, 0.4 - back * 2, SOIL, 0, 0.115, -back);
  if (stage === 1) {
    for (let i = 0; i < 9; i++) { const x = -0.64 + i * 0.16, z = i % 2 ? 0.1 : -0.09, h = 0.08 + rand() * 0.07; b.box(0.03, h, 0.03, LEAF[1], x, 0.14, z); for (const s of [-1, 1]) b.box(0.085, 0.035, s < 0 ? 0.06 : 0.048, s < 0 ? LEAF[1] : '#a5cc6a', x + s * 0.04, 0.125 + h, z, 'plain', 0, 0, s * 0.5); }
    b.box(0.04, 0.3, 0.03, PALE, 0.7, 0.13, -0.1).box(0.17, 0.13, 0.03, CREAM, 0.7, 0.36, -0.085).box(0.07, 0.07, 0.02, RED, 0.7, 0.39, -0.065);
    return b;
  }
  const full = stage === 3, n = full ? 4 : 7;
  for (let i = 0; i < n; i++) { const h = (full ? 0.24 : 0.17) + rand() * 0.1; b.box(1.48 / n + 0.05, h, 0.26 + rand() * 0.08, LEAF[i % 3], -0.74 + (i + 0.5) * 1.48 / n, 0.13, -0.02 + (i % 2) * 0.03, 'plain', 0, (rand() - 0.5) * 0.3); }
  if (!full) for (let i = 0; i < 5; i++) { const x = -0.6 + i * 0.3, z = i % 2 ? 0.12 : -0.05, y = 0.31 + (i % 2 ? 0 : 0.08); b.box(0.03, 0.12, 0.03, LEAF[2], x, y - 0.07, z); flower(b, x, y, z, 0.18, C[(from + i) % 5], C[(from + i) % 5] === '#ffd23f' ? DARK : GOLD); }
  else {
    for (let i = 0; i < 8; i++) { const far = i < 4, x = far ? -0.57 + i * 0.4 : -0.61 + (i - 4) * 0.37, c = C[(from + i * 2) % 5]; flower(b, x, far ? 0.44 + rand() * 0.04 : 0.28 + rand() * 0.04, far ? -0.09 : 0.11, 0.2, c, c === '#ffd23f' ? DARK : GOLD); }
    b.box(0.09, 0.09, 0.09, C[from], -0.37, 0.4, 0, 'plain', 0, 0.5).box(0.09, 0.09, 0.09, C[(from + 2) % 5], 0.43, 0.42, 0, 'plain', 0, 0.5);
    b.box(1.56, 0.04, 0.02, '#fff8ea', 0, 0.17, 0.215); for (let i = 0; i < 7; i++) b.box(0.11, 0.25 + (i % 2) * 0.03, 0.03, '#fff8ea', -0.72 + i * 0.24, 0, 0.234);
  }
  return b;
}

// Eight sides made of boxes. r is how far the outside of each side stands from the middle.
const ring = (b, r, d, h, y, c, surf = 'plain', sides = 8) => { for (let i = 0; i < sides; i++) { const a = i * Math.PI / 4, q = r - d / 2; b.box(r * 0.828, h - (i % 2) * 0.012, d, c, Math.sin(a) * q, y, Math.cos(a) * q, surf, 0, a); } };
const pool = (b, r, y, h, c, surf) => { for (let i = 0; i < 4; i++) b.box(r * 2, h + i * 0.003, r * 0.828, c, 0, y, 0, surf, 0, i * Math.PI / 4); };

// The fountain in three stages: foundation, a basin with water, and the fish-tailed lion on top. It faces +z.
export function fountain(b, stage = 1) {
  const WATER = '#4fb4d8', FOAM = '#d9f4fb';
  if (stage === 1) {
    pool(b, 1.06, 0, 0.08, STONE2, 'paving'); pool(b, 0.78, 0.075, 0.03, SOIL);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, h = [0.14, 0.14, 0.27, 0.4, 0.4, 0.4, 0.27, 0.14][i]; if (i !== 1) b.box(0.8, h, 0.18, i % 2 ? '#d8cab3' : STONE, Math.sin(a) * 0.94, 0.09 - (i % 2) * 0.012, Math.cos(a) * 0.94, 'brick', 0, a); }
    b.box(0.36, 0.42, 0.36, STONE, 0, 0.1, 0, 'brick').box(0.42, 0.06, 0.42, '#e4d8c2', 0, 0.52, 0);
    // tripod with a stone on a rope
    for (const [x, z, rx, rz] of [[-0.42, 0.3, -0.18, -0.25], [0.42, 0.3, -0.18, 0.25], [0, -0.45, 0.3, 0]]) b.box(0.07, 1.72, 0.07, WOOD, x * 0.52, 0.1, z * 0.52, 'plank', rx, 0, rz);
    b.box(0.2, 0.09, 0.2, DARK, 0, 1.74, 0).box(0.025, 0.72, 0.025, CREAM, 0, 1.04, 0).box(0.32, 0.2, 0.28, '#e4d8c2', 0, 0.86, 0, 'plain', 0, 0.3).box(0.06, 0.215, 0.295, CREAM, 0, 0.855, 0, 'plain', 0, 0.3);
    // stones to use, a bucket, and a striped barrier in front
    for (const [x, y, r] of [[0.52, 0.08, 0.1], [0.76, 0.08, -0.1], [0.64, 0.23, 0.25]]) b.box(0.22, 0.15, 0.2, y > 0.1 ? '#e4d8c2' : STONE, x, y, 0.72, 'plain', 0, r);
    for (const x of [-0.8, 0.06]) b.box(0.06, 0.5, 0.06, WOOD, x, 0, 1.02); for (let i = 0; i < 6; i++) b.box(0.165, 0.15, 0.04, i % 2 ? '#fff8ea' : RED, -0.785 + i * 0.165, 0.32, 1.07);
    b.box(0.2, 0.18, 0.2, TEAL, 0.32, 0.08, 0.72).box(0.15, 0.02, 0.15, STONE2, 0.32, 0.25, 0.72);
    return b;
  }
  ring(b, 1.03, 0.16, 0.41, 0, STONE, 'brick'); ring(b, 1.07, 0.23, 0.07, 0.4, '#efe4cf');
  pool(b, 0.86, 0.06, 0.24, WATER, 'lit');
  if (stage === 2) {
    b.box(0.38, 0.5, 0.38, STONE, 0, 0.06, 0, 'brick').box(0.52, 0.09, 0.52, '#efe4cf', 0, 0.55, 0).box(0.4, 0.03, 0.4, WATER, 0, 0.625, 0, 'lit');
    b.box(0.09, 0.42, 0.09, FOAM, 0, 0.62, 0, 'lit').box(0.22, 0.09, 0.22, FOAM, 0, 1, 0, 'lit');
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.box(x ? 0.05 : 0.22, 0.36, z ? 0.05 : 0.22, '#8fd6ec', x * 0.29, 0.3, z * 0.29, 'lit').box(x ? 0.18 : 0.34, 0.02, z ? 0.18 : 0.34, FOAM, x * 0.4, 0.305, z * 0.4, 'lit');
    for (const [x, z, r] of [[-0.55, 0.42, 0.4], [0.6, 0.3, -0.3]]) b.box(0.2, 0.025, 0.17, LEAF[0], x, 0.305, z, 'plain', 0, r).box(0.08, 0.07, 0.08, '#f59ab5', x, 0.325, z, 'plain', 0, r);
    return b;
  }
  // upper bowl on a stem, water running over it
  b.box(0.44, 0.44, 0.44, STONE, 0, 0.06, 0, 'brick').box(1, 0.13, 0.62, '#efe4cf', 0, 0.62, 0).box(0.62, 0.14, 1, '#efe4cf', 0, 0.615, 0).box(0.7, 0.14, 0.7, STONE, 0, 0.49, 0).box(0.9, 0.03, 0.5, WATER, 0, 0.735, 0, 'lit').box(0.5, 0.04, 0.9, WATER, 0, 0.73, 0, 'lit');
  for (const s of [-1, 1]) b.box(0.04, 0.46, 0.34, '#8fd6ec', s * 0.52, 0.3, 0, 'lit').box(0.2, 0.02, 0.44, FOAM, s * 0.56, 0.305, 0, 'lit');
  // the lion: a fish from the waist down, its tail curling up on one side
  const S = '#fff1d6', T = '#3f9c96', M = '#f0ae3e', D = '#c8702a';
  b.box(0.56, 0.12, 0.52, '#efe4cf', 0, 0.74, 0).box(0.42, 0.22, 0.4, T, 0, 0.86, -0.02).box(0.38, 0.16, 0.37, '#74c4b2', 0, 1.08, -0.02).box(0.35, 0.2, 0.34, S, 0, 1.23, 0);
  b.box(0.3, 0.17, 0.24, T, 0.3, 0.88, -0.08, 'plain', 0, 0, 0.35).box(0.15, 0.36, 0.2, '#74c4b2', 0.46, 0.98, -0.08, 'plain', 0, 0, -0.12).box(0.15, 0.36, 0.12, T, 0.44, 1.26, -0.08, 'plain', 0, 0, 0.55).box(0.15, 0.36, 0.12, T, 0.64, 1.25, -0.08, 'plain', 0, 0, -0.65);
  b.box(0.76, 0.42, 0.24, D, 0, 1.44, -0.08).box(0.5, 0.72, 0.22, D, 0, 1.32, -0.08).box(0.58, 0.58, 0.24, D, 0, 1.36, -0.08, 'plain', 0, 0, 0.785).box(0.52, 0.52, 0.28, M, 0, 1.42, 0);
  b.box(0.38, 0.32, 0.26, S, 0, 1.49, 0.12).box(0.24, 0.13, 0.14, '#fffaf0', 0, 1.53, 0.29).box(0.1, 0.06, 0.05, DARK, 0, 1.63, 0.35);
  for (const s of [-1, 1]) b.box(0.14, 0.13, 0.12, M, s * 0.23, 1.9, 0.08).box(0.06, 0.09, 0.03, '#2b1a14', s * 0.12, 1.67, 0.25).box(0.09, 0.03, 0.03, D, s * 0.12, 1.775, 0.255, 'plain', 0, 0, s * -0.2);
  // water from its mouth, falling into the basin
  b.box(0.12, 0.08, 0.26, FOAM, 0, 1.45, 0.38, 'lit').box(0.12, 0.09, 0.2, FOAM, 0, 1.38, 0.55, 'lit', 0.6).box(0.1, 1.08, 0.08, '#8fd6ec', 0, 0.32, 0.63, 'lit').box(0.36, 0.03, 0.3, FOAM, 0, 0.305, 0.66, 'lit');
  // lamps on the rim
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) b.box(0.13, 0.13, 0.13, '#fff', x * 0.68, 0.47, z * 0.68, 'lamp');
  return b;
}

// Everything on show, for tools/models.html
const made = (draw, x = 0, y = 0, z = 0) => { const b = builder(), g = new THREE.Group(); draw(b); const o = b.build(); o.position.set(x, y, z); g.add(o); return g; };
export const trades = () => Object.keys(TRADE).map((k) => [k, made((b) => tradeProps(b, k), -0.7, 0, -0.38)]);
export const animals = () => { const v = bird(); v.scale.setScalar(2); return [['cat sleep', cat('sleep')], ['cat sit', cat('sit')], ['bird 2x', v], ...[1, 2, 3].map((n) => [`parcel ${n}`, made((b) => parcel(b, n))])]; };
export const projects = () => [
  ...[1, 2, 3].map((n) => [`lanterns ${n}`, made((b) => lanternString(b, 2.1, n), 0, 0.9)]),
  ...[1, 2, 3].map((n) => [`flowers ${n}`, made((b) => flowerbed(b, n, n))]),
  ...[1, 2, 3].map((n) => [`fountain ${n}`, made((b) => fountain(b, n))]),
];
export const sheet = () => [...trades(), ...animals(), ...projects()];
