// ============================================
// lands.js — ปั้นเกาะทั้ง 8 (ของนิ่งรวมเป็น mesh เดียว + ชิ้นที่ขยับได้แยกต่างหาก)
//   ★ ตำแหน่งของหลักต้องตรงกับ OBJECTS / DECOR ใน data/islands.js (คลิก ป้าย และทางเดินชาวบ้านอิงจากที่นั่น)
//   ★ อย่าเพิ่มของจุกจิกบนเกาะ (เจ้าของว่ารกมาแล้วหลายรอบ) — ความว้าวมาจากหญ้า แสง ลม ไม่ใช่จำนวนของ
// ============================================
import * as T from '../../vendor/three.js';
import { LANDS, OBJECTS, DECOR } from '../../data/islands.js';
import { STAND } from '../kratib.js';
import { Kit, TEX, col, rng, rbox, sph, torus, cyl, lathe, stick, slab, archShape, arch, spire, gable, grass, flowers, foliage } from './kit.js';
import { mat } from './materials.js';
import { airship } from './airship.js';
import { cat, shiba, deer, rabbit, babyDragon } from './actors.js';

const { sin, cos, PI, abs, hypot, max, min } = Math, H = PI / 2;
const v3 = (c) => new T.Vector3(...col(c));
// ชุดสีประจำเกาะ: หญ้า 3 เฉด · หินบน/ล่าง · ปูทาง · ดอกไม้ · ใบไม้ · ลานหิน [กลาง xz, ครึ่งกว้าง xz] · หญ้าสูง
const PAL = {
  arcade:   { G: ['#52b56a', '#9ade6c', '#2f8f6c'], K: ['#e6c3a2', '#5a72c4'], S: ['#d9cdbd', '#fff4e0'], F: ['#5a8cff', '#ffffff'], P: [0.1, 1.9, 3.5, 1.5], h: 0.50 },
  quest:    { G: ['#d9ac3f', '#ffd968', '#b98230'], K: ['#e3a06a', '#8d4c6b'], S: ['#dcb98c', '#ffe6bd'], F: ['#ff6a33', '#fff0c8'], P: [-0.1, 1.7, 2.2, 1.25], h: 0.62 },
  market:   { G: ['#6d63cf', '#aba0ff', '#4e45a8'], K: ['#b7a2d8', '#463d9c'], S: ['#c4bfe8', '#f1edff'], F: ['#ffd84f', '#ffb2de'], P: [-0.1, 1.7, 1.9, 1.25], h: 0.46 },
  festival: { G: ['#ec7da6', '#ffb3cb', '#cd5c8d'], K: ['#eec3bd', '#9a68b0'], S: ['#d2a273', '#eec490'], F: ['#ff5c8f', '#fff2f5'], P: [-0.2, 2.2, 2.6, 1.3], h: 0.42 },
  library:  { G: ['#4eb060', '#97dc72', '#2f8658'], K: ['#dcd8c4', '#4c829c'], S: ['#c4dccf', '#f6f3e2'], F: ['#ffffff', '#ffd566'], P: [0, 2.1, 1.35, 2.5], h: 0.46 },
  words:    { G: ['#93c843', '#cdee66', '#649c38'], K: ['#ffcf90', '#cf6d72'], S: ['#f5cf92', '#fff0c8'], F: ['#ff6058', '#ffd338'], P: [1.35, 1.25, 1.15, 1.15], h: 0.44 },
  home:     { G: ['#a8c445', '#e4ee6c', '#7aa038'], K: ['#ffcf8c', '#c0705f'], S: ['#f0c78e', '#ffedc4'], F: ['#ffb52a', '#fffbe6'], P: [0, 1.8, 1.8, 1.4], h: 0.48 },
};
const noise = (x, z) => 0.5 + 0.25 * (sin(x * 1.3 + 1.7 * sin(z * 0.9)) + sin(z * 1.6 + 1.3 * sin(x * 1.1 + 2)));

// ---------- แผ่นดิน ----------
const rim = (R, a) => R - 0.30 + 0.16 * sin(a * 3 + R) + 0.12 * sin(a * 5 - R * 2) + 0.05 * sin(a * 11 + R);
function ground(R, seed, sg = 144) {
  // เส้นตัดขวาง [สัดส่วนรัศมี, y/R หรือ y จริง, ความขรุขระ]
  const L = []; for (let i = 0; i <= 12; i++) L.push([i / 12 * 0.95, 0, 0]);
  L.push([0.985, -0.02, 0], [1.015, -0.09, 0], [1.025, -0.20, 0.01], [1.005, -0.33, 0.02], [0.955, -0.47, 0.03], [0.885, -0.58, 0.05], [0.865, -0.72, 0.07]);
  for (let i = 1; i <= 34; i++) { const t = i / 34; L.push([0.865 * (1 - t) ** 0.70 * (1 + 0.075 * sin(t * 17 + seed)) + 0.012, -0.72 - t * (1.18 * R - 0.5), 0.09 + 0.12 * t]); }
  const p = [], ix = [], n = L.length;
  for (const [f, y, r] of L) for (let j = 0; j < sg; j++) {
    const a = j / sg * PI * 2, k = r * (0.9 * sin(a * 5 + y * 1.2 + seed) + 0.6 * sin(a * 9 - y * 1.9 + seed * 2) + 0.5 * sin(a * 17 + y * 3.1) + 0.55 * sin(y * 4.4 + 2 * sin(a * 3))), q = f * rim(R, a) * (1 + k * 0.55 * min(1, f * 3));
    p.push(cos(a) * q, y + (f < 0.94 && y === 0 ? 0.035 * sin(a * 3) * sin(f * 9) * f : 0) - (r > 0.08 ? (r - 0.08) * 3 * (0.5 + 0.5 * sin(a * 4 + seed)) * R * 0.14 : 0), sin(a) * q);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sg; j++) { const a = i * sg + j, b = i * sg + (j + 1) % sg, c = a + sg, d = b + sg; ix.push(a, b, d, a, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(new Array(p.length).fill(1), 3)); g.setAttribute('aM', new T.Float32BufferAttribute(new Array(p.length / 3 * 4).fill(0), 4)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.computeBoundingSphere(); return g;
}
export function terrain(R, pal, seed) {
  const [a, b, c] = pal.G.map(v3), m = new T.Mesh(ground(R, seed), mat('GROUND', { GA: { value: a }, GB: { value: b }, GC: { value: c }, KA: { value: v3(pal.K[0]) }, KB: { value: v3(pal.K[1]) }, SA: { value: v3(pal.S[0]) }, SB: { value: v3(pal.S[1]) }, PAVE: { value: new T.Vector4(...pal.P) }, uR: { value: R } }));
  m.layers.enable(1); return m;
}
// หญ้าทั้งเกาะ: หนาตามหย่อม เว้นลานหิน/ตึก/ทางเดิน · ริมขอบห้อยลงมานิดๆ
export function meadow(R, pal, seed, { solid = [], avoid = [], stand = null, dens = 1, fl = 1 } = {}) {
  const q = rng(seed * 97 + 5), [A, B, C] = pal.G.map(col), S = [], W = [], mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), F = pal.F.map(col);
  const open = (x, z, m) => { for (const [a, b, w, d] of solid) if (abs(x - a) < w + m && abs(z - b) < d + m) return 0; let k = 1; for (const [a, b, r] of avoid) { const d = hypot(x - a, z - b) - r * 0.8; if (d < m) return 0; k = min(k, 0.45 + d * 0.8); } const pl = hypot((x - pal.P[0]) / pal.P[2], (z - pal.P[1]) / pal.P[3]); if (pl < 1.0 + m * 0.3) return 0; k = min(k, 0.35 + (pl - 1) * 1.7); if (stand) k = min(k, 0.4 + max(0, hypot(x - stand[0], z - stand[1]) - 0.6) * 0.5); return max(0.3, min(1, k)); };
  const N = Math.round(PI * R * R * 210 * dens);
  for (let i = 0; i < N; i++) {
    const a = q() * PI * 2, r = Math.sqrt(q()), Rm = rim(R, a) * 1.02, x = cos(a) * r * Rm, z = sin(a) * r * Rm, k = open(x, z, 0.03); if (!k) continue;
    const n = noise(x * 1.1 + seed, z * 1.1), e = r > 0.9 ? (r - 0.9) * 6 : 0; if (q() > 0.50 + 0.9 * n + e) continue;
    const y = r > 0.955 ? -(((r - 0.955) / 0.045) ** 2) * 0.10 : 0, h = pal.h * k * (0.45 + 0.75 * n + 0.3 * q()), t = noise(x * 0.5 + 7, z * 0.5);
    S.push([x, y, z, h, mixc(mixc(A, B, t * 0.9), C, max(0, 0.50 - n) * 0.9 + 0.06 * q()), 0.050 + 0.030 * q()]);
  }
  const M = Math.round(R * R * 5.2 * fl);
  for (let i = 0; i < M; i++) { const a = q() * PI * 2, r = Math.sqrt(q()) * 0.93, x = cos(a) * r * rim(R, a), z = sin(a) * r * rim(R, a); if (!open(x, z, 0.12) || noise(x * 1.4 + seed * 3, z * 1.4 + 5) < 0.52) continue; W.push([x, 0, z, pal.h * (0.75 + 0.6 * q()), F[q() < 0.6 ? 0 : 1], 0.13 + 0.07 * q()]); }
  return [S.length && grass(S, R, seed), W.length && flowers(W, R, seed)].filter(Boolean);
}

// ---------- ชิ้นส่วนใช้ร่วม ----------
const WOOD = { c: '#a86f42', c2: '#c78c57', tex: TEX.wood }, DARKW = { c: '#7d4e33', c2: '#96623f', tex: TEX.wood }, GOLD = { c: '#f0a92e', c2: '#ffd873', gloss: 1 }, STONE = { c: '#a79fb0', c2: '#e4dcd2', tex: TEX.stone }, WALL = { c: '#ecd0ae', c2: '#fff3dc', tex: TEX.plaster, ao: 0.30 };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
let ATLAS;
export const setAtlas = (t) => { ATLAS = t; };
function sign(cell, w, h, m, r = [0, 0, 0], inset = 0.03) {         // แผ่นภาพจาก atlas (ช่องละ 1/4 × 1/2)
  const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv, a = w / h, sx = min(1, a) , sy = min(1, 1 / a), cx = cell % 4, cy = Math.floor(cell / 4), n = uv.count;
  for (let i = 0; i < n; i++) { const u = 0.5 + (uv.getX(i) - 0.5) * sx * (1 - inset * 2), v = 0.5 + (uv.getY(i) - 0.5) * sy * (1 - inset * 2); uv.setXY(i, (cx + u) / 4, 1 - (cy + 1 - v) / 2); }
  g.setAttribute('color', new T.Float32BufferAttribute(new Array(n * 3).fill(1), 3)); g.setAttribute('aM', new T.Float32BufferAttribute([...Array(n)].flatMap(() => [0, 0.3, 0.22, 0]), 4));
  const M = new T.Mesh(g, (sign.m ||= mat('SIGN', { uAtlas: { value: ATLAS } }))); M.position.set(...m); M.rotation.set(...r); return M;
}
// หน้าต่างกรอบไม้ + กระจกเรืองอุ่น
function win(K, x, y, z, w = 0.28, h = 0.48, ry = 0, fr = DARKW) {
  const R = (a, b, c) => [x + a * cos(ry) + c * sin(ry), y + b, z - a * sin(ry) + c * cos(ry)], r = [0, ry, 0];
  K.add(arch(w + 0.09, h, 0.12), { ...fr, tex: 0, m: R(0, -0.05, 0), r }); K.add(arch(w, h, 0.10), { c: '#ffb553', c2: '#ffe7a3', emi: 0.42, gloss: 0.8, m: R(0, 0, 0.04), r });
  K.add(rbox(0.045, h + w, 0.05, 0.01), { ...fr, tex: 0, m: R(0, (h + w) / 2, 0.09), r }); K.add(rbox(w * 2, 0.045, 0.05, 0.01), { ...fr, tex: 0, m: R(0, h * 0.62, 0.09), r }); K.add(rbox(w * 2 + 0.3, 0.09, 0.22, 0.03), { ...fr, tex: 0, m: R(0, -0.08, 0.05), r });
}
function house(K, x, z, hw, hy, hz, roof) {
  K.add(rbox(hw * 2, hy + 0.35, hz * 2, 0.10), { ...WALL, m: [x, hy / 2 + 0.1, z] });
  const top = (hw * 0.77 + 0.12) / 0.64 - 0.15; K.add(slab([[-hw + 0.06, 0], [hw - 0.06, 0], [0, top]], hz * 2 - 0.04, 0.02), { c: '#fbe6c6', c2: '#fff3dc', tex: TEX.plaster, m: [x, hy, z] });
  K.add(gable(hw, 0, hz), { ...roof, tex: TEX.tile, m: [x, hy, z] });
  K.add(rbox(hw * 2 + 0.1, 0.55, hz * 2 + 0.1, 0.08), { ...STONE, m: [x, 0.20, z], ao: 0.3 });
  for (const s of [-1, 1]) for (const d of [-1, 1]) K.add(rbox(0.17, hy + 0.1, 0.17, 0.04), { ...DARKW, m: [x + s * hw, hy / 2 + 0.05, z + d * hz] });
  K.add(rbox(hw * 2 + 0.2, 0.15, 0.13, 0.04), { ...DARKW, m: [x, hy, z + hz + 0.02] });
  K.add(rbox(0.16, 0.16, (hz + 0.5) * 2, 0.07), { ...roof, tex: 0, m: [x, hy + (hw * 0.77 + 0.12) / 0.64 + 0.15, z] });
}
function door(K, x, y, z, w, h, o = DARKW) { K.add(arch(w + 0.12, h, 0.14), { c: '#8d7f8e', c2: '#d3c8c4', m: [x, y, z] }); K.add(arch(w, h, 0.14), { ...o, m: [x, y, z + 0.06] }); K.add(sph(0.06, 10, 8), { ...GOLD, m: [x + w * 0.6, y + h * 0.75, z + 0.16] }); for (const q of [0.3, 0.85]) K.add(rbox(w * 1.7, 0.07, 0.04, 0.015), { c: '#4a3a42', gloss: 0.5, m: [x, y + h * q + 0.1, z + 0.14] }); }
function trunk(K, x, z, h, r = 0.2, c = ['#7d523a', '#a5734c']) { K.add(cyl(r * 1.55, r * 0.72, h, 0.05, 14), { c: c[0], c2: c[1], tex: TEX.wood, k: 0.8, m: [x, -0.05, z] }); for (const [a, l] of [[0.6, 0.45], [2.8, 0.5], [4.6, 0.42]]) K.add(stick([x + cos(a) * r, 0.22, z + sin(a) * r], [x + cos(a) * l * 1.2, 0.0, z + sin(a) * l * 1.2], r * 0.55, r * 0.2, 8), { c: c[0] }); }
const core = (K, blobs, c) => blobs.forEach(([x, y, z, r]) => K.add(sph(r * 0.90, 18, 12), { c, m: [x, y, z] }));
const cone = (x, z, h) => { const o = []; for (let i = 0; i < 4; i++) { const t = i / 3; o.push([x, 0.75 + h * 0.80 * t, z, (0.80 - 0.56 * t) * h * 0.36 + 0.10]); } return o; };
export function windmill(s = 1, colr = '#e8574a') {        // กังหันลม: หอ + ใบพัดผ้าหมุนตามลม
  const g = new T.Group(), K = new Kit(); g.scale.setScalar(s);
  K.add(cyl(0.98, 0.60, 3.1, 0.06, 28), { c: '#ecd4b4', c2: '#fff6e4', tex: TEX.plaster, ao: 0.3 }).add(cyl(1.06, 1.0, 0.55, 0.06, 28), { ...STONE }).add(torus(0.64, 0.07, 28, 8), { ...DARKW, tex: 0, m: [0, 3.05, 0], r: [H, 0, 0] }); K.add(spire(0.88, 1.35, 28), { c: colr, c2: '#ff9a72', tex: TEX.tile, m: [0, 3.1, 0] }); K.add(sph(0.10, 12, 8), { ...GOLD, m: [0, 4.48, 0] });
  door(K, 0, 0, 0.93, 0.30, 0.72); win(K, 0, 1.75, 0.76, 0.17, 0.26); K.add(stick([0, 2.85, 0], [0, 2.92, 1.12], 0.11, 0.10), { ...DARKW, tex: 0 }); g.add(K.mesh());
  const R = new Kit(), C = new Kit(); R.add(sph(0.19, 14, 10), { ...GOLD });
  for (let i = 0; i < 4; i++) { const r = [0, 0, i * H], ro = (x, y, z) => [x * cos(r[2]) - y * sin(r[2]), x * sin(r[2]) + y * cos(r[2]), z]; R.add(rbox(0.09, 2.05, 0.07, 0.02), { ...WOOD, tex: 0, m: ro(0, 1.05, 0), r }); for (let j = 0; j < 5; j++) R.add(rbox(0.52, 0.04, 0.035, 0.01), { ...WOOD, tex: 0, m: ro(0.24, 0.55 + j * 0.34, 0.01), r }); R.add(rbox(0.045, 1.5, 0.04, 0.01), { ...WOOD, tex: 0, m: ro(0.49, 1.25, 0), r }); const p = new T.PlaneGeometry(0.46, 1.40, 4, 10); C.add(p, { c: '#fff3da', c2: '#ffffff', sway: 0.35, m: ro(0.25, 1.24, 0.05), r }); }
  const hub = new T.Group(); at(hub, 0, 2.93, 1.16); hub.add(R.mesh(), C.mesh('CLOTH')); g.add(hub); g.userData.tick = (t, gs) => { hub.userData.a = (hub.userData.a || 0) + (0.55 + 0.35 * sin(t * 0.4)) * gs; hub.rotation.z = -hub.userData.a; }; return g;
}
// ธงผ้าสะบัด
const banner = (pts, o, m, r = [0, 0, 0]) => { const g = new T.PlaneGeometry(1, 1, 8, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y] = pts(p.getX(i) + 0.5, 0.5 - p.getY(i)); p.setXYZ(i, x, y, 0); } const k = new Kit().add(g, o).mesh('CLOTH'); k.position.set(...m); k.rotation.set(...r); return k; };

// ---------- เกาะทั้ง 8 ----------
const BUILD = {
  arcade(K, g, F) {            // ★ เมืองกิลด์นักแปล
    const roof = { c: '#1f55c8', c2: '#58a4ff' }; house(K, -1.85, -1.5, 1.95, 2.35, 1.6, roof);
    door(K, -1.85, 0, 0.12, 0.50, 1.05); K.add(rbox(1.7, 0.2, 0.8, 0.06), { ...STONE, m: [-1.85, 0.06, 0.45] });
    K.add(rbox(1.9, 1.52, 0.2, 0.09), { ...DARKW, m: [-1.85, 2.95, 0.20] }); K.add(rbox(1.66, 1.28, 0.1, 0.04), { ...GOLD, m: [-1.85, 2.95, 0.27] }); g.add(sign(0, 1.54, 1.18, [-1.85, 2.95, 0.33]));
    for (const x of [-2.65, -1.05]) win(K, x, 0.95, -3.12, 0.26, 0.45, PI); for (const s of [-1, 1]) win(K, -1.85 + s * 1.98, 0.95, -1.5, 0.28, 0.46, s * H);
    K.add(rbox(0.55, 1.8, 0.55, 0.07), { ...STONE, m: [-0.70, 3.55, -2.1] }).add(rbox(0.70, 0.18, 0.70, 0.05), { ...STONE, tex: 0, m: [-0.70, 4.48, -2.1] });
    for (const s of [-1, 1]) { const x = -1.85 + s * 1.36; K.add(stick([x - 0.34, 2.12, 0.32], [x + 0.34, 2.12, 0.32], 0.04), { ...GOLD }); g.add(banner((u, v) => [(u - 0.5) * 0.56, -v * 1.35 + (v > 0.8 ? abs(u - 0.5) * -0.5 * (v - 0.8) * 5 + 0.25 * (v - 0.8) * 5 * 0.5 : 0)], { c: '#1d4fc4', c2: '#3f8cff', sway: 0.35, fn: (a, y) => (abs(a) > 0.225 || (hypot(a, y + 0.62) < 0.15 && hypot(a, y + 0.62) > 0.10) || hypot(a, y + 0.62) < 0.05 ? col('#ffd25c') : col('#2f6fe6')) }, [x, 2.10, 0.34])); }
    // หอตรวจ LQA + แว่นขยาย
    const X = 2.55, Z = -1.35; K.add(cyl(1.32, 1.25, 0.32, 0.08, 32), { ...STONE, tex: 0, m: [X, 0, Z] }); K.add(lathe([[1.06, 0], [1.0, 0.6], [0.93, 1.8], [0.88, 3.1], [0.92, 3.7], [1.05, 4.3], [1.10, 4.55], [0, 4.6]], 36), { c: '#cfc4cf', c2: '#fff2e2', tex: TEX.stone, m: [X, 0, Z], ao: 0.3 }); K.add(torus(1.0, 0.075, 36, 8), { ...GOLD, m: [X, 3.05, Z], r: [H, 0, 0] });
    K.add(spire(1.62, 2.75, 36), { c: '#4a35b8', c2: '#9a7cff', tex: TEX.tile, m: [X, 4.45, Z] }).add(sph(0.16, 16, 12), { ...GOLD, m: [X, 7.2, Z] }); for (const a of [0, H, -H, PI]) win(K, X + 0.92 * sin(a), 3.42, Z + 0.92 * cos(a), 0.22, 0.36, a);
    door(K, X, 0, Z - 1.02, 0.36, 0.85);
    const mg = new T.Group(), M = new Kit(); M.add(torus(0.95, 0.13, 40, 12), { ...GOLD }).add(stick([0.72, -0.72, 0], [1.28, -1.28, 0], 0.14, 0.17), { ...DARKW, tex: 0 }).add(torus(0.80, 0.03, 36, 6), { c: '#ffffff', emi: 0.4, m: [0, 0, 0.07] }); mg.add(M.mesh(), sign(1, 1.62, 1.62, [0, 0, 0.02])); mg.children[1].geometry = (() => { const q = mg.children[1].geometry.clone(), p = [], u = [], ix = [], n = 40; p.push(0, 0, 0); u.push(0.375, 0.75); for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; p.push(cos(a) * 0.90, sin(a) * 0.90, 0); u.push(0.375 + cos(a) * 0.12, 0.75 + sin(a) * 0.24); if (i) ix.push(0, i, i + 1); } q.setIndex(ix); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); q.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); q.setAttribute('color', new T.Float32BufferAttribute(new Array(p.length).fill(1), 3)); q.setAttribute('aM', new T.Float32BufferAttribute([...Array(p.length / 3)].flatMap(() => [0, 0.6, 0.22, 0]), 4)); q.computeBoundingSphere(); return q; })();
    at(mg, X, 1.95, Z + 1.34); g.add(mg); F.tick.push((t) => { mg.position.y = 1.98 + 0.06 * sin(t * 1.1); mg.rotation.z = 0.05 * sin(t * 0.8); });
    const pn = cone(0.35, -3.9, 3.4); trunk(K, 0.35, -3.9, 0.9, 0.16); core(K, pn, '#1f5a4c'); F.trees.push({ blobs: pn, a: '#1d6b54', b: '#7fd88a', d: 30, size: 0.42 });
    const t2 = [[-4.75, 2.1, -1.1, 0.95], [-4.25, 1.65, -0.6, 0.62], [-5.1, 1.6, -1.55, 0.62]]; trunk(K, -4.75, -1.1, 1.5, 0.18); core(K, t2, '#2c7a55'); F.trees.push({ blobs: t2, a: '#2b8258', b: '#a5e86f' });
    const c = cat(); c.scale.setScalar(1.15); at(c, -3.15, 0, 2.5); c.rotation.y = 0.35; g.add(c); F.tick.push(c.userData.tick);
  },
  quest(K, g, F) {             // ลานเควสต์ฤดูใบไม้ร่วง
    const s = 1.12, X = -1.75, Z = -0.55; for (const d of [-1, 1]) K.add(rbox(0.24, 2.3, 0.24, 0.06), { ...DARKW, m: [X + d * 1.12, 1.1, Z] }); K.add(rbox(2.24 * s, 1.6 * s, 0.2, 0.08), { ...WOOD, m: [X, 1.42 * s, Z] }); K.add(rbox(1.4 * s, 1.36 * s, 0.08, 0.03), { c: '#ffeec6', m: [X, 1.42 * s, Z + 0.11] }); g.add(sign(2, 1.30, 1.30, [X, 1.42 * s, Z + 0.17]));
    for (const [a, b, c] of [[-0.98, 1.95, 0.1], [0.98, 1.95, -0.12], [-0.98, 1.25, -0.08], [0.98, 1.22, 0.1]]) K.add(rbox(0.36, 0.46, 0.03, 0.01), { c: '#fff4d6', m: [X + a, b, Z + 0.125], r: [0, 0, c] }).add(sph(0.045, 8, 6), { c: '#e8453e', gloss: 0.8, m: [X + a, b + 0.17, Z + 0.15] });
    const r = gable(1.15, 0, 0.02, 0.36); K.add(r, { c: '#c8442a', c2: '#ff8a4c', tex: TEX.tile, m: [X, 2.36, Z], r: [0, H, 0], s: [0.42, 0.42, 3.9] });
    // หีบสมบัติ
    const cg = new T.Group(), C = new Kit(), L = new Kit(); C.add(rbox(1.84, 0.84, 1.2, 0.10), { ...WOOD, m: [0, 0.42, 0] }); for (const d of [-0.66, 0.66]) C.add(rbox(0.22, 0.90, 1.28, 0.05), { ...GOLD, m: [d, 0.43, 0] }), L.add(slab([...Array(13)].map((_, i) => [cos(i / 12 * PI) * 0.66, sin(i / 12 * PI) * 0.66]), 0.22, 0.02), { ...GOLD, m: [d, 0, 0], r: [0, H, 0] }); L.add(slab([...Array(17)].map((_, i) => [cos(i / 16 * PI) * 0.61, sin(i / 16 * PI) * 0.61]), 1.82, 0.03), { ...WOOD, r: [0, H, 0] }); C.add(rbox(0.80, 0.80, 0.12, 0.05), { ...GOLD, m: [0, 0.62, 0.63] }); C.add(rbox(1.6, 0.06, 1.0, 0.02), { c: '#ffd75e', emi: 1.4, m: [0, 0.86, 0] });
    const lid = new T.Group(); lid.add(L.mesh()); lid.position.set(0, 0.87, 0); cg.add(C.mesh(), lid, sign(3, 0.66, 0.66, [0, 0.62, 0.70])); at(cg, 2.35, 0, 1.05); cg.rotation.y = -0.22; g.add(cg); F.tick.push((t) => { const k = max(0, sin(t * 0.9)) ** 6; lid.rotation.x = -0.20 * k; lid.position.y = 0.87 + 0.10 * k; });
    // ลูกมังกรบนกองทอง
    const q = rng(4); K.add(sph(1.15, 28, 14), { c: '#e09a22', c2: '#ffd968', gloss: 1, m: [1.05, 0, -1.75], s: [1.15, 0.46, 0.9] }); for (let i = 0; i < 90; i++) { const a = q() * 6.283, d = Math.sqrt(q()) * 1.25, y = 0.52 * Math.sqrt(max(0, 1 - (d / 1.32) ** 2)); K.add(cyl(0.11, 0.11, 0.04, 0.01, 10), { ...GOLD, m: [1.05 + cos(a) * d, y, -1.75 + sin(a) * d * 0.78], r: [q() - 0.5, q() * 3, q() - 0.5] }); }
    const b = babyDragon(), bh = new T.Group(); bh.add(b); bh.scale.setScalar(1.15); at(bh, 1.05, 0.72, -1.75); g.add(bh); F.tick.push(b.userData.tick);
    const m = [[3.05, 2.1, -1.55, 0.98], [2.45, 1.75, -1.85, 0.62], [3.5, 1.65, -1.15, 0.62]]; trunk(K, 3.05, -1.5, 1.5, 0.19); core(K, m, '#b8431f'); F.trees.push({ blobs: m, a: '#d24522', b: '#ffbe3f' });
  },
  market(K, g, F) {            // หอดูดาวตลาดเกม
    const X = -0.75, Z = -1.05; K.add(cyl(2.12, 2.05, 0.3, 0.07, 40), { ...STONE, tex: 0, m: [X, 0, Z] }).add(cyl(1.92, 1.80, 2.4, 0.08, 40), { c: '#d7cdf0', c2: '#fffaf4', tex: TEX.stone, m: [X, 0, Z], ao: 0.3 }).add(cyl(2.02, 2.02, 0.26, 0.09, 40), { ...GOLD, m: [X, 2.26, Z] });
    door(K, X, 0, Z + 1.82, 0.44, 0.92); for (const a of [0.72, -0.72, 2.0, -2.0, PI]) win(K, X + 1.84 * sin(a), 1.0, Z + 1.84 * cos(a), 0.20, 0.42, a, { ...GOLD });
    const d = new T.Group(), D = new Kit(), slit = 0.24, dg = new T.SphereGeometry(1.92, 40, 18, slit + H, PI * 2 - slit * 2, 0, H); D.add(dg, { c: '#1c1a5c', c2: '#5148c8', gloss: 0.7 }); D.add(new T.SphereGeometry(1.80, 24, 10, 0, PI * 2, 0, H), { c: '#141236' });
    const q = rng(8); for (let i = 0; i < 34; i++) { const a = slit * 1.6 + q() * (PI * 2 - slit * 3.2), e = 0.12 + q() * 1.2; const p = [1.93 * cos(e) * sin(a), 1.93 * sin(e), 1.93 * cos(e) * cos(a)]; D.add(sph(0.035 + 0.05 * q() ** 2, 8, 6), { c: '#ffe08a', emi: 0.9, m: p }); }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const e0 = i / 12 * H, e1 = (i + 1) / 12 * H, w = 0.46, P = (e) => { const r = Math.sqrt(1.95 ** 2 - w * w); return [s * w, r * sin(e), r * cos(e)]; }; D.add(stick(P(e0), P(e1), 0.055), { ...GOLD }); }
    D.add(stick([0, 0.55, 0.45], [0, 1.95, 2.3], 0.30, 0.36, 24), { c: '#cfd6f5', c2: '#ffffff', gloss: 0.8 }); const ax = [0, -0.905, 0]; void ax; for (const [k, r, w] of [[0.55, 0.37, 0.06], [0.98, 0.40, 0.075], [1.12, 0.40, 0.05]]) D.add(torus(r, w, 28, 8), { ...GOLD, m: [0, 0.55 + 1.4 * k, 0.45 + 1.85 * k], r: [-0.647, 0, 0] }); D.add(sph(0.33, 20, 12), { c: '#8fe3ff', emi: 0.7, gloss: 1, m: [0, 2.13, 2.54], s: [1, 1, 0.45], r: [-0.647, 0, 0] });
    d.add(D.mesh()); at(d, X, 2.44, Z); g.add(d); F.tick.push((t) => { d.rotation.y = 0.42 + 0.35 * sin(t * 0.16); });
    // กราฟแท่งเรืองแสงโตขึ้นทุกปี
    const bars = ['#5cd2ff', '#ff7fb6', '#9b78ff', '#ffc94d'].map((c, i) => { const h = 0.36 + 0.42 * i + 0.1 * i * i, m = new Kit().add(rbox(0.38, 1, 0.48, 0.05), { c, c2: '#ffffff', emi: 0.35, gloss: 0.8, m: [0, 0.5, 0] }).mesh(); at(m, 2.25 + i * 0.56 - 0.84, 0.24, 0.95); g.add(m); return [m, h, i]; }); K.add(rbox(2.44, 0.26, 1.04, 0.08), { c: '#cfc6ea', c2: '#ffffff', m: [2.25, 0.12, 0.95] }); F.tick.push((t) => bars.forEach(([m, h, i]) => { m.scale.y = h * (1 + 0.05 * sin(t * 1.6 + i)); }));
    const r = rabbit(); at(r, 0.95, 0, 2.75); r.rotation.y = -0.25; g.add(r); F.tick.push(r.userData.tick);
  },
  festival(K, g, F) {          // หมู่บ้านซากุระ
    const X = 0.45, Z = -1.75, bk = ['#5c3a3c', '#8d5f56']; const br = (a, b, r1, r2) => K.add(stick(a, b, r1, r2, 14), { c: bk[0], c2: bk[1], tex: TEX.wood, k: 0.7 }); br([X + 0.25, -0.2, Z], [X - 0.12, 1.75, Z + 0.05], 0.60, 0.36); br([X - 0.12, 1.6, Z + 0.05], [X + 1.45, 3.5, Z + 0.25], 0.34, 0.16); br([X - 0.12, 1.6, Z + 0.05], [X - 1.45, 3.6, Z + 0.15], 0.33, 0.15); br([X - 0.1, 1.7, Z], [X + 0.1, 4.0, Z - 0.3], 0.30, 0.16); for (const a of [0.3, 1.7, 3.0, 4.4, 5.4]) K.add(stick([X + 0.2 + cos(a) * 0.4, 0.3, Z + sin(a) * 0.4], [X + 0.2 + cos(a) * 1.05, -0.02, Z + sin(a) * 1.05], 0.22, 0.06, 10), { c: '#9a6c60', c2: '#b5877a' });
    const b = [[X, 4.35, Z - 0.1, 1.55], [X + 1.9, 3.75, Z + 0.3, 1.12], [X - 1.9, 3.9, Z + 0.15, 1.18], [X + 0.45, 4.0, Z - 1.3, 1.1], [X - 0.35, 5.35, Z - 0.1, 1.05], [X + 0.2, 3.65, Z + 0.95, 0.80]]; core(K, b, '#d9709a'); F.petals.push({ blobs: b, a: '#e8739f', b: '#ffe3ee', d: 25, size: 0.62 });
    // ร้านออกบูธ
    const S = new Kit(), sx = -2.2, sz = 0.25, sg = new T.Group(); S.add(rbox(2.24, 1.0, 0.92, 0.08), { ...WOOD, m: [0, 0.48, 0.12] }).add(rbox(2.48, 0.14, 1.16, 0.05), { c: '#fff0d8', m: [0, 1.02, 0.16] }).add(rbox(2.24, 2.5, 0.12, 0.05), { ...DARKW, m: [0, 1.3, -0.55] }); for (const s of [-1, 1]) S.add(cyl(0.075, 0.07, 2.45, 0.02, 12), { ...DARKW, tex: 0, m: [s * 1.16, 0, 0.62] }); const rf = gable(0.72, 0, 1.15, 0.42); S.add(rf, { c: '#c9243c', c2: '#ff6b6b', tex: TEX.tile, m: [0, 2.32, 0.05], r: [0, H, 0], s: [0.9, 0.85, 1] });
    for (const [x, c] of [[-0.7, '#ff8a4c'], [-0.35, '#ffd34d'], [0.1, '#7bd66f'], [0.45, '#ff6f9a'], [0.8, '#6fc3ff']]) S.add(sph(0.12, 12, 8), { c, gloss: 0.6, m: [x, 1.2, 0.35] }); sg.add(S.mesh()); for (let i = 0; i < 3; i++) { const n = sign(4, 0.70, 0.62, [(i - 1) * 0.73, 1.86, 0.80]); sg.add(n); F.tick.push((t) => { n.rotation.x = 0.10 * sin(t * 1.7 + i * 0.7); }); } sg.scale.setScalar(1.12); at(sg, sx, 0, sz); g.add(sg);
    for (const s of [-1, 1]) { const l = new T.Group(); l.add(new Kit().add(sph(0.27, 20, 14), { c: '#ff5a44', c2: '#ffb06a', emi: 0.55, m: [0, -0.36, 0], s: [1, 1.18, 1] }).add(cyl(0.13, 0.13, 0.08, 0.02, 14), { ...GOLD, m: [0, -0.10, 0] }).add(cyl(0.13, 0.13, 0.08, 0.02, 14), { ...GOLD, m: [0, -0.72, 0] }).add(stick([0, -0.75, 0], [0, -0.98, 0], 0.025), { c: '#ffd25c' }).mesh()); at(l, sx + s * 1.8, 2.25, sz + 0.8); g.add(l); F.tick.push((t) => { l.rotation.z = 0.12 * sin(t * 1.4 + s); l.rotation.x = 0.07 * sin(t * 1.1 + s * 2); }); }
    // เวที + ไมค์
    K.add(cyl(1.30, 1.28, 0.44, 0.08, 40), { ...WOOD, m: [2.7, 0, 0.45] }).add(cyl(1.22, 1.22, 0.06, 0.02, 40), { c: '#fff0de', m: [2.7, 0.43, 0.45] }).add(cyl(0.03, 0.03, 1.0, 0.01, 8), { ...GOLD, m: [1.95, 0.46, 0.9] }).add(cyl(0.17, 0.17, 0.06, 0.02, 16), { ...GOLD, m: [1.95, 0.48, 0.9] }).add(sph(0.13, 14, 10), { c: '#e23b4c', gloss: 0.8, m: [1.95, 1.5, 0.9] });
    // กังหันลมกระดาษ 3 อันหมุนตามลม
    [[-4.05, 0.9, '#ff5c8f'], [-3.75, -0.1, '#ffd34d'], [4.05, 1.6, '#6fc3ff']].forEach(([x, z, c], i) => { K.add(stick([x, 0, z], [x, 1.35, z], 0.03), { c: '#fff2e0' }); const w = new Kit(); for (let j = 0; j < 4; j++) w.add(slab([[0, 0], [0.42, 0.02], [0.30, 0.30]], 0.03, 0.008), { c, c2: '#ffffff', r: [0, 0.25, 0, 'XYZ'].slice(0, 3), m: [0, 0, 0] }), w.list.at(-1).rotateZ(j * H); w.add(sph(0.06, 8, 6), { ...GOLD }); const m = w.mesh(); at(m, x, 1.38, z + 0.06); m.rotation.y = 0.1; g.add(m); F.tick.push((t, k) => { m.rotation.z -= k * (2.4 + 1.8 * sin(t * 0.7 + i)); }); });
    const s = shiba(); s.scale.setScalar(1.2); at(s, -3.15, 0, 2.45); s.rotation.y = 0.30; g.add(s); F.tick.push(s.userData.tick);
  },
  library(K, g, F) {           // สถาบันเวทมนตร์
    const Z = -1.3, ST = { c: '#c6cfd6', c2: '#fffaf0', tex: TEX.stone, ao: 0.28 }, RF = { c: '#0f7a66', c2: '#4fd6a6', tex: TEX.tile };
    K.add(rbox(4.3, 2.6, 2.5, 0.12), { ...ST, m: [0, 1.3, Z] }).add(rbox(4.56, 0.24, 2.76, 0.07), { c: '#fff6e6', m: [0, 2.62, Z] }); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) if (abs(i) > 2) K.add(rbox(0.3, 0.3, 0.3, 0.05), { c: '#fff6e6', m: [i * 0.5, 2.85, Z + s * 1.25] });
    K.add(lathe([[1.24, 0], [1.18, 1.0], [1.15, 1.8], [1.22, 2.3], [1.38, 2.75], [0, 2.8]], 36), { ...ST, ao: 0, m: [0, 2.15, Z] }).add(spire(1.75, 2.85, 36), { ...RF, m: [0, 4.85, Z] }).add(sph(0.14, 16, 12), { ...GOLD, m: [0, 7.72, Z] });
    for (const s of [-1, 1]) { K.add(cyl(0.48, 0.48, 0.12, 0.03, 32), { c: '#ffc45e', c2: '#ffe9a8', emi: 0.55, gloss: 0.8, m: [0, 3.85, Z + s * 1.10], r: [s * H, 0, 0] }).add(torus(0.50, 0.08, 32, 8), { ...GOLD, m: [0, 3.85, Z + s * 1.24] }); for (let i = 0; i < 4; i++) K.add(rbox(0.9, 0.04, 0.04, 0.01), { ...GOLD, m: [0, 3.85, Z + s * 1.24], r: [0, 0, i * PI / 4] });
      K.add(lathe([[0.80, 0], [0.72, 1.6], [0.68, 3.2], [0.80, 3.9], [0.86, 4.15], [0, 4.2]], 30), { ...ST, m: [s * 2.25, 0, Z + 0.15] }).add(spire(1.14, 2.1, 32), { ...RF, m: [s * 2.25, 4.0, Z + 0.15] }).add(sph(0.11, 14, 10), { ...GOLD, m: [s * 2.25, 6.1, Z + 0.15] }); win(K, s * 2.25, 2.7, Z + 0.15 + 0.70, 0.16, 0.38); win(K, s * 2.25 + s * 0.70, 2.7, Z + 0.15, 0.16, 0.38, s * H); for (const d of [1, -1]) win(K, s * 1.05, 0.95, Z + d * 1.25, 0.20, 0.58, d > 0 ? 0 : PI);
      const fl = new Kit(); K.add(stick([s * 2.25, 6.1, Z + 0.15], [s * 2.25, 6.95, Z + 0.15], 0.028), { ...GOLD }); void fl; g.add(banner((u, v) => [u * 0.85, -v * 0.42 * (1 - u * 0.75) - u * 0.12], { c: '#14937a', c2: '#5fe0b6', sway: 0.9 }, [s * 2.25, 6.92, Z + 0.15])); }
    K.add(arch(0.66, 1.05, 0.34), { c: '#fff6e6', m: [0, 0, Z + 1.27] }); door(K, 0, 0, Z + 1.42, 0.45, 1.0); K.add(rbox(2.0, 0.2, 0.84, 0.05), { ...ST, tex: 0, m: [0, 0.07, 0.38] }).add(rbox(1.6, 0.2, 0.55, 0.05), { ...ST, tex: 0, m: [0, 0.2, 0.25] });
    for (const s of [-1, 1]) { const x = s * 3.55, z = 0.55; K.add(cyl(0.30, 0.42, 0.42, 0.05, 20), { c: '#fff2dc', m: [x, 0, z] }).add(cyl(0.06, 0.06, 1.4, 0.01, 8), { ...DARKW, tex: 0, m: [x, 0.3, z] }); const b = [[x, 0.80, z, 0.46], [x, 1.42, z, 0.35], [x, 1.90, z, 0.24]]; core(K, b, '#136b4c'); F.trees.push({ blobs: b, a: '#157a52', b: '#79e08c', d: 60, size: 0.26 }); }
    const d = deer(); d.scale.setScalar(1.12); at(d, 2.75, 0, 2.35); d.rotation.y = -0.75; g.add(d); F.tick.push(d.userData.tick);
    // หนังสือเวทมนตร์ 3 เล่มบินรอบปราสาท
    const bk = [0, 1, 2].map((i) => { const o = new T.Group(), hs = [-1, 1].map((s) => { const p = new Kit().add(rbox(0.86, 0.07, 0.76, 0.02), { c: ['#17a184', '#e8504a', '#3f7be8'][i], m: [s * 0.43, 0, 0] }).add(rbox(0.78, 0.09, 0.66, 0.02), { c: '#fff8e6', m: [s * 0.40, 0.06, 0] }).mesh(), h = new T.Group(); h.add(p); o.add(h); return [h, s]; }); g.add(o); return [o, hs, i]; });
    F.tick.push((t) => bk.forEach(([o, hs, i]) => { const a = t * 0.22 + i * 2.0944; at(o, cos(a) * 3.6, 5.6 + 0.3 * sin(t * 0.9 + i * 2.1), Z + sin(a) * 3.6); o.rotation.set(0.5, -a, 0.2 * sin(t + i), 'YXZ'); const f = 0.25 + 0.45 * sin(t * 3.4 + i * 2); hs.forEach(([h, s]) => { h.rotation.z = s * f; }); }));
  },
  words(K, g, F) {             // เกาะภาษา: กองหนังสือ + ฟองคำพูด + ตู้ลิ้นชัก + ทิวลิป
    const s = 1.35, X = -1.55, Z = -0.75; ['#2f8be8', '#ffc02e', '#ea4a42', '#43b36a'].forEach((c, i) => { const w = (0.72 - 0.05 * i) * 2 * s, d = (0.52 - 0.03 * i) * 2 * s, r = [0, -0.35 * sin(i * 1.9 + 0.4), 0], m = [X - 0.05 * sin(i * 2.4) * s, (i * 0.32 + 0.16) * s, Z]; K.add(rbox(w - 0.1, 0.30 * s - 0.1, d - 0.06, 0.03), { c: '#f0dfbe', c2: '#fffaf0', m, r }); for (const k of [-1, 1]) K.add(rbox(w, 0.055, d, 0.025), { c, gloss: 0.4, m: [m[0], m[1] + k * 0.185, m[2]], r }); K.add(rbox(0.07, 0.42, d, 0.03), { c, gloss: 0.4, m: [m[0] - cos(r[1]) * (w / 2 - 0.02), m[1], m[2] + sin(r[1]) * (w / 2 - 0.02)], r }); });
    [[6, -0.36, 2.02, 0.05, 0.46, 0.36, 0], [7, 0.56, 1.76, 0.22, 0.40, 0.32, 1]].forEach(([cell, x, y, z, w, h, i]) => { const o = new T.Group(), q = i ? -1 : 1; o.add(new Kit().add(rbox(w * 2 * s, h * 2 * s, 0.24, 0.12), { c: '#eef0ff', c2: '#ffffff', emi: 0.1 }).add(stick([q * 0.12 * s, -h * s + 0.05, 0], [q * 0.27 * s, -h * s - 0.24, 0], 0.11, 0.02), { c: '#eef0ff', emi: 0.1 }).mesh(), sign(cell, h * 1.8 * s, h * 1.8 * s, [0, 0, 0.125])); at(o, X + x * s, y * s, Z + z * s); g.add(o); F.tick.push((t) => { o.position.y = y * s + (i ? -1 : 1) * 0.08 * sin(t * 1.3); o.rotation.z = 0.04 * sin(t * 0.9 + i); }); });
    const D = new Kit(); D.add(rbox(1.6, 2.1, 1.28, 0.10), { ...WOOD, m: [0, 1.05, 0] }).add(rbox(1.76, 0.16, 1.44, 0.05), { c: '#fff0d8', m: [0, 2.12, 0] }); const dr = [['#ea4a42', 0.4], ['#2f8be8', 1.06], ['#ffc02e', 1.72]].map(([c, y], i) => { const m = new Kit().add(rbox(1.28, 0.52, 0.5, 0.05), { c, gloss: 0.4, m: [0, 0, -0.18] }).add(rbox(0.4, 0.09, 0.08, 0.03), { ...GOLD, m: [0, 0, 0.10] }).mesh(); m.position.set(0, y, 0.62); return [m, i]; }); const f = new T.Group(); f.add(D.mesh(), ...dr.map((x) => x[0])); at(f, 1.75, 0, -0.75); f.rotation.y = -0.14; g.add(f); F.tick.push((t) => dr.forEach(([m, i]) => { m.position.z = 0.62 + 0.16 * max(0, sin(t * 0.7 + i * 2.1)) ** 3; }));
    const b = [[0.25, 1.75, -2.4, 0.86], [0.75, 1.35, -2.2, 0.55], [-0.3, 1.35, -2.5, 0.58]]; trunk(K, 0.25, -2.4, 1.3, 0.16); core(K, b, '#4a8f2f'); F.trees.push({ blobs: b, a: '#4f9a35', b: '#c6ee5c' }); const q = rng(3); for (let i = 0; i < 9; i++) { const k = b[i % 3], a = q() * 6.28, e = q() * 1.6 - 0.6; K.add(sph(0.12, 12, 8), { c: '#ff8f1f', c2: '#ffc04a', gloss: 0.6, m: [k[0] + cos(a) * cos(e) * k[3] * 1.08, k[1] + sin(e) * k[3] * 1.05, k[2] + sin(a) * cos(e) * k[3] * 1.08] }); }
    const tu = ['#ff4f4f', '#ff9a30', '#ffd835', '#ff82bd', '#a46bff'].map(col); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) F.flowers.push([-1.45 + i * 0.44 + 0.08 * sin(j * 5 + i), 0, 1.72 + j * 0.30, 0.55 + 0.10 * sin(i * 3 + j * 7), tu[i + 2], 0.21]);
  },
  home(K, g, F) {              // บ้านไปรษณีย์ + กังหันลม
    const X = -0.25, Z = -1.05, roof = { c: '#d2601c', c2: '#ffb04a' }; house(K, X, Z, 1.55, 1.5, 1.25, roof); door(K, X - 0.55, 0, Z + 1.25, 0.42, 0.82); win(K, X + 0.68, 0.66, Z + 1.26, 0.32, 0.32); win(K, X + 0.68, 0.66, Z - 1.26, 0.32, 0.32, PI); for (const s of [-1, 1]) win(K, X + s * 1.57, 0.68, Z, 0.26, 0.32, s * H);
    const FC = ['#ff6b5a', '#ffd34d', '#ff9ec4'].map(col); K.add(rbox(0.92, 0.2, 0.26, 0.04), { ...WOOD, tex: 0, m: [X + 0.68, 0.46, Z + 1.40] }); for (let i = 0; i < 6; i++) F.flowers.push([X + 0.32 + i * 0.145, 0.50, Z + 1.40, 0.20, FC[i % 3], 0.10]);
    // ป้ายซองจดหมาย
    K.add(rbox(1.16, 0.84, 0.14, 0.06), { ...GOLD, m: [X, 2.18, Z + 1.36] }).add(rbox(1.02, 0.70, 0.08, 0.03), { c: '#fff3dc', c2: '#ffffff', m: [X, 2.18, Z + 1.42] }); for (const s of [-1, 1]) K.add(stick([X + s * 0.47, 2.48, Z + 1.47], [X, 2.13, Z + 1.47], 0.026), { c: '#e2574b' }).add(stick([X + s * 0.47, 1.88, Z + 1.47], [X + s * 0.14, 2.20, Z + 1.47], 0.018), { c: '#e9a69e' }); K.add(sph(0.11, 14, 10), { c: '#e23f3a', gloss: 0.7, m: [X, 2.12, Z + 1.49], s: [1, 1, 0.4] }); K.add(rbox(0.48, 1.5, 0.48, 0.07), { ...STONE, m: [X + 0.95, 2.9, Z - 0.55] }).add(rbox(0.60, 0.14, 0.60, 0.04), { ...STONE, tex: 0, m: [X + 0.95, 3.68, Z - 0.55] });
    // ตู้จดหมาย
    const M = new Kit(), b = new T.Group(); M.add(cyl(0.12, 0.10, 1.05, 0.03, 12), { ...WOOD, tex: 0 }).add(slab(archShape(0.46, 0.24), 1.16, 0.06, 14), { c: '#cf2f35', c2: '#ff6a5a', gloss: 0.8, m: [0, 1.0, 0] }).add(slab(archShape(0.38, 0.22), 0.06, 0.02, 14), { c: '#fff0da', m: [0, 1.04, 0.58] }).add(rbox(0.44, 0.05, 0.05, 0.02), { c: '#5a3a34', m: [0, 1.26, 0.62] }); b.add(M.mesh()); const fl = new Kit().add(rbox(0.05, 0.60, 0.05, 0.02), { ...GOLD, m: [0, 0.3, 0] }).add(rbox(0.05, 0.24, 0.34, 0.03), { ...GOLD, m: [0, 0.52, 0.14] }).mesh(); at(fl, 0.52, 1.25, -0.1); b.add(fl); at(b, -3.0, 0, 1.6); b.rotation.y = 0.45; g.add(b); F.tick.push((t) => { fl.rotation.x = 0.5 * max(0, sin(t * 0.6)) ** 8; });
    // ทานตะวันหันตามลม
    for (let i = -1; i <= 1; i++) { const h = 1.75 + 0.22 * sin(i * 2 + 1), s = new T.Group(), Q = new Kit(); Q.add(stick([0, 0, 0], [0, h, 0], 0.055, 0.045), { c: '#5f9a35' }); for (const d of [-1, 1]) Q.add(sph(0.24, 14, 8), { c: '#5f9a35', c2: '#a7d454', m: [d * 0.22, 0.75 + 0.15 * d, 0], s: [1, 0.16, 0.6], r: [0, 0, d * 0.5] }); for (let j = 0; j < 16; j++) { const a = j / 16 * 6.283, r = 0.34; Q.add(sph(0.17, 10, 6), { c: j % 2 ? '#ffb917' : '#ffd23a', m: [r * cos(a), h + r * sin(a) * 0.97, 0.10 - 0.02 * (j % 2)], s: [1, 0.48, 0.22], r: [0, 0, a] }); } Q.add(sph(0.25, 18, 12), { c: '#5e3417', c2: '#8a5325', m: [0, h, 0.12], s: [1, 1, 0.42] }); s.add(Q.mesh()); at(s, -3.05 + 0.18 * i * i, 0, -0.75 + i * 0.72); s.rotation.y = 0.25; g.add(s); F.tick.push((t) => { s.rotation.z = -0.05 - 0.06 * sin(t * 1.1 + i); s.rotation.x = 0.04 * sin(t * 0.9 + i * 2); }); }
    const w = windmill(1.06); at(w, 3.0, 0, -1.5); w.rotation.y = 0.12; g.add(w); F.tick.push(w.userData.tick);
  },
};

export function buildLand(i, low) {
  const L = LANDS[i], pal = PAL[L.id], g = new T.Group(), K = new Kit(), F = { tick: [], trees: [], petals: [], flowers: [] };
  if (L.ship) { airship(g, F, low); g.userData.tick = (t, dt) => { for (const f of F.tick) f(t, dt); }; return g; }   // เรือเหาะ: ไม่มีพื้นดิน มีสวนบนดาดฟ้าของตัวเอง
  g.add(terrain(L.r, pal, i + 1)); BUILD[L.id](K, g, F); if (K.list.length) g.add(K.mesh());
  const solid = OBJECTS.filter((o) => o.land === L.id && o.id !== 'market' && o.id !== 'book-events' && o.id !== 'book-write').map((o) => { const s = o.solid || [...o.at, o.box[0], o.box[2]]; return [s[0], s[1], s[2] * 0.86, s[3] * 0.92]; });
  const extra = { market: [[-0.75, -1.05, 2.3], [2.25, 0.95, 1.3]], festival: [[-2.2, 0.35, 1.5], [2.7, 0.45, 1.6]], words: [] }[L.id] || [];
  g.add(...meadow(L.r, pal, i + 1, { solid, avoid: [...(L.id === 'words' ? DECOR[i].slice(1) : DECOR[i]), ...extra], stand: STAND[L.id], dens: low ? 0.42 : 1, fl: low ? 0.6 : 1 }));
  if (F.trees.length) g.add(foliage(F.trees, L.r)); if (F.petals.length) g.add(foliage(F.petals, L.r, true)); if (F.flowers.length) g.add(flowers(F.flowers, L.r, 9));
  g.userData.tick = (t, dt) => { for (const f of F.tick) f(t, dt); };
  return g;
}
