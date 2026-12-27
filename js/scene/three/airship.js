// ============================================
// airship.js — เรือเหาะสตูดิโอ (เกาะ studio · รอบ 14): ลำเรือไม้ + สวนหญ้าบนดาดฟ้า + ถุงลมผ้าทอมัดหมี่ + จอใหญ่
//   จอ = Reel: เล่นสไลด์จริงของช่อง/เครือข่าย/นิยาย/แข่งเกมวนไปเรื่อยๆ · เปิดการ์ดอยู่ = จอค้างที่สไลด์ที่ผู้ชมกำลังดู
//   ★ รายการบนจอมาจาก main.js (reel) ห้ามมีชื่อ/ปกเกม 18+
//   พิกัด: หัวเรือ = +x · ดาดฟ้า y = 0 · จอหันหน้า +z (มีจอด้านหลังด้วย หมุนไปดูได้)
// ============================================
import * as T from '../../vendor/three.js';
import { mat } from './materials.js';
import { Kit, TEX, rbox, sph, torus, cyl, lathe, stick, slab, canvasTex, grass, flowers, col, rng } from './kit.js';

const { sin, cos, abs, max, min, PI } = Math, H = PI / 2;
const GOLD = { c: '#f0a92e', c2: '#ffd873', gloss: 1 }, DARKW = { c: '#7d4e33', c2: '#96623f', tex: TEX.wood }, WOOD = { c: '#a86f42', c2: '#c78c57', tex: TEX.wood }, CORD = { c: '#c9202f', c2: '#ee4a4f' };
const X = 6.0, HW = (x) => { const t = min(1, abs(x) / X); return 3.65 * (1 - t ** (x > 0 ? 2.3 : 3.4)) ** 0.62; }, DP = (x) => { const t = min(1, abs(x) / X); return 2.55 * (1 - t ** 2.2) ** 0.62; }, SH = (x) => 0.55 * max(0, x / X) ** 2.4 + 0.22 * max(0, -x / X) ** 3;
export const onDeck = (x, z, m = 0) => abs(x) < X - 0.7 - m && abs(z) < HW(x) - 0.45 - m;

function grid(nu, nv, f, uvf) { const p = [], uv = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { p.push(...f(i / nu, j / nv)); uv.push(...(uvf ? uvf(i / nu, j / nv) : [i / nu, j / nv])); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// ไม้กระดานวิ่งตามยาวลำเรือ (ลายไม้ใน detail เป็นแนวตั้ง จึงสลับ uv เอง)
const planks = (K, f) => { const g = K.list.at(-1), p = g.attributes.position, u = g.attributes.uv, m = g.attributes.aM; for (let i = 0; i < p.count; i++) { u.setXY(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); m.setX(i, TEX.wood); } };
const dress = (g, gl = 0.2, emi = 0) => { const n = g.attributes.position.count; g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('aM', new T.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => [0, gl, emi, 0][i % 4]), 4)); g.computeBoundingSphere(); return g; };

// ผ้าทอ: ลายข้าวหลามตัดขอบหยักแบบมัดหมี่ (เส้นยืนเหลื่อมกัน) — ลายเดียวกับ UI ทั้งเว็บ
export function mudmee(g, x, y, w, h, n, ink, a, b) {
  const st = 4, R = rng(7); g.fillStyle = ink; g.fillRect(x, y, w, h); const s = h / n;
  for (let j = 0; j < h; j += st) { const off = (R() - 0.5) * 9; for (let k = 0; k < n; k++) { const cy = (k + 0.5) * s, d = abs(j - cy) / (s / 2); if (d > 1) continue; const e = (1 - d) * w * 0.46; g.fillStyle = a; g.fillRect(x + w / 2 - e + off, y + j, e * 2, st - 0.8); if (d < 0.62) { const q = (0.62 - d) * w * 0.46; g.fillStyle = ink; g.fillRect(x + w / 2 - q + off, y + j, q * 2, st); } if (d < 0.3) { const q = (0.3 - d) * w * 0.46; g.fillStyle = b; g.fillRect(x + w / 2 - q + off, y + j, q * 2, st); } } }
}
const clothTex = () => canvasTex(2048, 1024, (g) => {
  const W = 2048, V = 1024, ink = '#232a63', red = '#d2283c', rice = '#fff8ea', coral = '#f4694c'; g.fillStyle = rice; g.fillRect(0, 0, W, V);
  g.fillStyle = coral; g.fillRect(0, 0, W * 0.15, V); g.fillRect(W * 0.86, 0, W * 0.14, V);
  for (const u of [0.15, 0.755]) mudmee(g, W * u, 0, W * 0.105, V, 14, ink, rice, red); g.fillStyle = red; for (const u of [0.143, 0.255, 0.748, 0.860]) g.fillRect(W * u, 0, W * 0.007, V);
  for (let k = 0; k < 16; k++) { g.fillStyle = 'rgba(70,40,90,.13)'; g.fillRect(0, k * V / 16 - 2, W, 4); }                   // ตะเข็บ
  for (const [v, f] of [[0.25, 1], [0.75, -1]]) { g.save(); g.translate(W * 0.505, V * v); g.scale(f, -0.5 * f); g.fillStyle = red; g.beginPath(); g.arc(-300, 0, 92, 0, 7); g.fill(); g.fillStyle = rice; g.beginPath(); g.moveTo(-328, -46); g.lineTo(-328, 46); g.lineTo(-246, 0); g.closePath(); g.fill(); g.fillStyle = ink; g.font = '800 158px "M PLUS Rounded 1c",Mitr,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('NPC Gatip', -176, 8, 640); g.restore(); }
});

export function airship(g, F, low) {
  const K = new Kit();
  // ── ลำเรือ ──
  K.add(grid(44, 22, (u, v) => { const x = -X + 2 * X * u, a = PI * (1 - v), w = HW(x), y = -DP(x) * max(0, sin(a)) ** 0.8; return [x, y + SH(x) * (1 - min(1, -y / 1.2)), cos(a) * w * (1 + 0.05 * sin(a))]; }), { fn: (x, y) => { const q = y - SH(x); return q > -0.34 ? col('#fff0d6') : q > -0.46 ? col('#f0a92e') : q > -1.15 ? col('#c4573c') : col('#8e3b3f'); }, gloss: 0.25 }); planks(K, (x, y, z) => [(y + abs(z) * 0.55) * 0.42, x * 0.35]);
  K.add(grid(44, 8, (u, v) => { const x = -X + 2 * X * u; return [x, SH(x) - 0.01, (1 - v * 2) * HW(x)]; }, null), { c: '#d29a62', c2: '#e8bb84' }); planks(K, (x, y, z) => [z * 0.62, x * 0.32]);
  // ราวกันตก + เชือกแดงพาดเป็นช่วง
  for (const s of [-1, 1]) { const q = []; for (let i = 0; i <= 14; i++) { const x = -X * 0.965 + X * 1.93 * i / 14, z = s * max(0.02, HW(x) - 0.07); q.push([x, SH(x), z]); } q.forEach(([x, y, z], i) => { K.add(cyl(0.075, 0.06, 0.62, 0.02, 10), { ...GOLD, gloss: 0.7, m: [x, y, z] }).add(sph(0.095, 10, 8), { ...CORD, m: [x, y + 0.66, z] }); if (!i) return; const a = q[i - 1]; for (let k = 0; k < 5; k++) { const L = (t) => [a[0] + (x - a[0]) * t, a[1] + (y - a[1]) * t + 0.58 - 0.15 * sin(t * PI), a[2] + (z - a[2]) * t]; K.add(stick(L(k / 5), L((k + 1) / 5), 0.032, 0.032, 6), CORD); } }); }
  // หัวเรือ: กระติ๊บสานจิ๋วเป็นรูปสลัก
  K.add(cyl(0.30, 0.34, 0.42, 0.04, 20), { c: '#d9a35c', c2: '#ffd89a', tex: TEX.weave, m: [X - 0.1, 0.62, 0] }).add(torus(0.34, 0.04, 20, 8), { ...CORD, m: [X - 0.1, 1.02, 0], r: [H, 0, 0] }).add(cyl(0.40, 0.22, 0.2, 0.05, 20), { c: '#d9a35c', c2: '#ffd89a', tex: TEX.weave, m: [X - 0.1, 1.04, 0] }).add(stick([X - 0.6, -0.1, 0], [X - 0.1, 0.62, 0], 0.18, 0.14), DARKW);
  // ── ถุงลม ──
  const LX = 6.9, cy = 7.75, rad = (t) => 2.62 * max(0, sin(PI * t ** 0.88)) ** 0.62, env = dress(grid(72, 96, (u, v) => { const a = -H + v * 2 * PI, r = rad(u) * (1 + 0.028 * abs(sin(a * 8 + PI * 4))); return [-LX + 2 * LX * u, cy + sin(a) * r * 1.0, cos(a) * r]; }, (u, v) => [u, 1 - v]), 0.32, 0.03);
  const M = new T.Mesh(env, mat('SIGN', { uAtlas: { value: clothTex() } })); M.layers.enable(1);
  { const n = env.attributes.normal, p = env.attributes.position; let s = 0; for (let i = 0; i < p.count; i += 37) s += n.getY(i) * (p.getY(i) - cy); if (s < 0) { const ix = env.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; } }
  const air = new T.Group(); air.add(M); g.add(air);
  const E = new Kit(); E.add(sph(0.42, 20, 14), { ...GOLD, m: [LX - 0.05, cy, 0], s: [1.3, 1, 1] }).add(stick([LX, cy, 0], [LX + 1.0, cy, 0], 0.08, 0.02), GOLD);
  for (const u of [0.262, 0.744]) E.add(torus(rad(u) * 1.02, 0.06, 64, 8), { ...GOLD, gloss: 0.7, m: [-LX + 2 * LX * u, cy, 0], r: [0, H, 0] });
  const fin = [[0, 0], [1.7, 0], [0.75, 1.35], [-0.65, 1.75], [-0.75, 0.9]]; for (let i = 0; i < 4; i++) E.add(slab(fin, 0.16, 0.05), { c: '#232a63', c2: '#5563c4', m: [-LX + 0.75, cy + cos(i * H) * 0.95, sin(i * H) * 0.95], r: [i * H, 0, 0] }).add(slab(fin.map(([x, y]) => [x * 0.62 - 0.05, y * 0.66 + 0.25]), 0.20, 0.03), { ...CORD, m: [-LX + 0.75, cy + cos(i * H) * 0.95, sin(i * H) * 0.95], r: [i * H, 0, 0] });
  air.add(E.mesh());
  // เชือกโยง (แดง เส้นเดียวกับกระติ๊บ) — ด้านหน้าเว้นตรงกลางไว้ให้เห็นจอเต็ม
  for (const [x, z] of [[-5.0, 1], [-4.1, 1], [4.1, 1], [5.0, 1], [-5.0, -1], [-3.6, -1], [-1.8, -1], [1.8, -1], [3.6, -1], [5.0, -1]]) { const t = (x * 0.9 + LX) / (2 * LX), r = rad(t); K.add(stick([x, SH(x) + 0.6, z * (HW(x) - 0.07)], [x * 0.9, cy - r * 0.72, z * r * 0.70], 0.035, 0.035, 6), CORD); }
  // ── จอใหญ่ 2 ด้าน ──
  const sx = -0.2, sz = -1.5, SW = 5.3, SHh = SW * 9 / 16, sy = 1.42 + SHh / 2;
  K.add(rbox(SW + 0.42, SHh + 0.42, 0.42, 0.16), { ...DARKW, m: [sx, sy, sz] }).add(rbox(SW + 0.16, SHh + 0.16, 0.50, 0.08), { ...GOLD, gloss: 0.8, m: [sx, sy, sz] });
  for (const s of [-1, 1]) { K.add(stick([sx + s * (SW / 2 + 0.16), 0, sz], [sx + s * (SW / 2 - 0.1), cy - 2.2, sz], 0.11, 0.09), { ...GOLD, gloss: 0.8 }); K.add(rbox(0.62, 1.5, 0.62, 0.12), { ...DARKW, m: [sx + s * (SW / 2 + 0.62), 0.75, sz + 0.12] }); for (const [y, r] of [[0.48, 0.23], [1.06, 0.16]]) K.add(cyl(r, r * 0.55, 0.05, 0.015, 24), { c: '#2a2444', gloss: 0.6, m: [sx + s * (SW / 2 + 0.62), y, sz + 0.42], r: [H, 0, 0] }).add(torus(r, 0.03, 24, 8), { ...GOLD, m: [sx + s * (SW / 2 + 0.62), y, sz + 0.45] }); }
  K.add(rbox(SW * 0.9, 1.06, 0.7, 0.08), { ...WOOD, m: [sx, 0.53, sz] });
  const un = { uA: { value: null }, uB: { value: null }, uK: { value: 1 } }, sm = mat('SCREEN', un); for (const s of [1, -1]) { const p = new T.Mesh(dress(new T.PlaneGeometry(SW, SHh), 0.5), sm); p.position.set(sx, sy, sz + s * 0.262); if (s < 0) p.rotation.y = PI; g.add(p); }
  g.userData.screen = new Reel(un);
  // ── พังงา ──
  const w = new T.Group(), Q = new Kit(); Q.add(torus(0.46, 0.055, 28, 8), WOOD).add(sph(0.12, 12, 8), GOLD); for (let i = 0; i < 8; i++) { const a = i * PI / 4; Q.add(stick([0, 0, 0], [cos(a) * 0.68, sin(a) * 0.68, 0], 0.035, 0.045, 8), { c: '#a86f42' }); } w.add(Q.mesh()); w.position.set(-4.35, 1.12, 0.75); w.rotation.y = -0.5; g.add(w); K.add(cyl(0.24, 0.15, 1.05, 0.04, 14), { ...DARKW, tex: 0, m: [-4.4, 0, 0.66] }); F.tick.push((t) => { w.rotation.z = 0.9 * sin(t * 0.42) + 0.3 * sin(t * 1.1); });
  // ── ใบพัด: ท้ายเรือ + ข้างลำ ──
  const prop = (x, y, z, r, sp) => { const o = new T.Group(), B = new Kit(); for (let i = 0; i < 3; i++) B.add(sph(0.5, 14, 10), { c: '#fff1d8', c2: '#ffffff', gloss: 0.6, m: [0, cos(i * 2.0944) * r * 0.55, sin(i * 2.0944) * r * 0.55], s: [0.10, r * 1.05, 0.34], r: [i * 2.0944, 0, 0] }); B.add(sph(0.17, 14, 10), GOLD); o.add(B.mesh()); o.position.set(x, y, z); g.add(o); F.tick.push((t, dt) => { o.rotation.x += dt * sp; }); };
  K.add(stick([-5.4, -0.7, 0], [-6.5, -0.5, 0], 0.34, 0.20), { c: '#232a63', c2: '#5563c4', gloss: 0.5 }); prop(-6.72, -0.5, 0, 1.15, 5.2);
  for (const s of [-1, 1]) { K.add(stick([-2.9, -0.55, s * 3.2], [-2.9, -0.62, s * 4.5], 0.12, 0.10), GOLD).add(lathe([[0, -0.85], [0.26, -0.72], [0.38, -0.2], [0.36, 0.35], [0.22, 0.72], [0, 0.82]], 24), { c: '#c4573c', c2: '#f4825f', gloss: 0.6, m: [-2.9, -0.62, s * 4.6], r: [0, 0, H] }); prop(-3.86, -0.62, s * 4.6, 0.92, 7.4); }
  K.add(slab([[0, 0.2], [0, -1.5], [-1.15, -1.9], [-1.4, -0.3]], 0.14, 0.04), { c: '#232a63', c2: '#5563c4', m: [-5.2, -0.4, 0] });   // หางเสือ
  // ── สมุดนิยาย + ปากกาขนนก + ถ้วยอีสปอร์ต ──
  const bx = 2.95, bz = 1.55, o = new T.Group(), B = new Kit(); for (const s of [-1, 1]) { B.add(rbox(1.66, 0.12, 1.62, 0.04), { c: '#c9343c', m: [s * 0.79, 0.02, 0], r: [0, 0, s * 0.16] }).add(rbox(1.50, 0.16, 1.46, 0.05), { c: '#efdfc0', c2: '#fffaf0', m: [s * 0.77, 0.13, 0], r: [0, 0, s * 0.16] }); for (let i = 0; i < 6; i++) B.add(rbox(1.05 - (i % 3) * 0.13, 0.012, 0.045, 0.005), { c: '#a08a86', m: [s * 0.77, 0.222, -0.52 + i * 0.2], r: [0, 0, s * 0.16] }); } o.add(B.mesh()); o.position.set(bx, 0.62, bz); o.scale.setScalar(0.82); o.rotation.set(0.50, -0.18, 0, 'YXZ'); g.add(o); K.add(rbox(1.5, 0.42, 0.8, 0.08), { ...WOOD, m: [bx, 0.21, bz - 0.1] });
  const pen = new T.Group(), N = new Kit(); N.add(stick([0, 0, 0], [0, 2.3, 0], 0.03, 0.02), GOLD).add(slab([[0, 0.7], [0.20, 0.95], [0.32, 1.4], [0.27, 1.9], [0.05, 2.5], [-0.16, 2.0], [-0.24, 1.5], [-0.16, 1.0]], 0.05, 0.015), { c: '#ffd9e6', c2: '#ffffff' }).add(cyl(0.004, 0.06, 0.22, 0.004, 8), { c: '#4a3a52', gloss: 1, m: [0, -0.2, 0] }); pen.add(N.mesh()); pen.scale.setScalar(0.85); g.add(pen); F.tick.push((t) => { const k = (t * 0.35) % 1; pen.position.set(bx + 0.05 + 0.6 * k + 0.04 * sin(t * 9), 1.12 + 0.05 * sin(t * 7), bz + 0.05 - 0.16 * k); pen.rotation.set(-0.25, 0, -0.35 + 0.10 * sin(t * 9)); });
  const c = [4.55, SH(4.55), 0.25]; K.add(cyl(0.42, 0.38, 0.34, 0.05, 20), { ...DARKW, m: c }); c[1] += 0.33; K.add(lathe([[0, 0], [0.30, 0], [0.30, 0.24], [0.08, 0.28], [0.06, 0.62], [0.16, 0.70], [0.34, 0.92], [0.38, 1.16], [0.33, 1.16], [0, 0.92]], 28), { ...GOLD, m: c }); for (const s of [-1, 1]) K.add(torus(0.16, 0.045, 20, 8), { ...GOLD, m: [c[0] + s * 0.36, c[1] + 0.95, c[2]] });
  // ── โคมไฟระย้าตามขอบถุงลม ──
  for (let i = 0; i < 9; i++) { const x = -4 + i, r = rad((x + LX) / (2 * LX)); for (const s of [-1, 1]) K.add(sph(0.10, 12, 8), { c: '#ffd36a', emi: 1.0, m: [x, cy - r * 0.90 - 0.14, s * r * 0.44] }); }
  g.add(K.mesh());
  // ── สวนหญ้าริมดาดฟ้า ──
  const q = rng(41), S = [], W = [], G = ['#3f9572', '#8fd67e', '#286a60'].map(col), FC = ['#ff7a5c', '#fff0d2', '#ffb2c8'].map(col), mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  for (let i = 0; i < (low ? 2600 : 6800); i++) { const x = (q() * 2 - 1) * X * 0.95, h = HW(x), z = (q() * 2 - 1) * (h - 0.16), e = h - abs(z), n = 0.5 + 0.5 * sin(x * 1.9 + z * 2.3) * sin(z * 1.4 - x * 0.7); const bed = e < 0.62 + 0.28 * n || (z < -2.0 && abs(x) < 4.6); if (!bed || Math.hypot(x + 4.4, z - 0.7) < 0.8 || Math.hypot(x - 4.55, z - 0.25) < 0.6) continue; const k = (z > 0 ? 0.62 : 1) * (0.55 + 0.6 * n + 0.3 * q()); if (q() < 0.022) W.push([x, SH(x), z, 0.30 + 0.25 * q(), FC[(q() * 3) | 0], 0.14 + 0.06 * q()]); else S.push([x, SH(x), z, 0.42 * k, mixc(mixc(G[0], G[1], n * 0.9), G[2], 0.35 * (1 - n)), 0.05 + 0.03 * q()]); }
  g.add(grass(S, X + 1, 12), flowers(W, X + 1, 12));
  F.tick.push((t, dt) => { air.position.y = 0.05 * sin(t * 0.9); air.rotation.x = 0.012 * sin(t * 0.7); g.userData.screen.step(dt); });
}

// ---------- จอ: ภาพ → แผ่นผ้าพลิกทีละช่อง → ภาพถัดไป ----------
const RW = 1280, RH = 720;
class Reel {
  constructor(u) { this.u = u; this.list = []; this.i = -1; this.t = 0; this.hold = null; this.key = ''; this.busy = false; const mk = () => canvasTex(RW, RH, (g) => { g.fillStyle = '#232a63'; g.fillRect(0, 0, RW, RH); }); this.tex = [mk(), mk()]; u.uA.value = this.tex[0]; u.uB.value = this.tex[1]; this.blank(); }
  blank() { const g = this.tex[1].image.getContext('2d'); mudmee(g, 0, 0, RW, RH, 3, '#232a63', '#fff8ea', '#d2283c'); this.tex[1].needsUpdate = true; }
  set(list) { if (list === this.list) return; this.list = list || []; this.i = -1; this.t = 99; this.key = ''; }
  show(it) { if (it === this.hold) return; this.hold = it; if (it) this.load(it); }          // การ์ดเปิดอยู่ = ค้างที่สไลด์ที่ดู · null = เล่นวนต่อ
  step(dt) { const k = this.u.uK; if (k.value < 1) k.value = min(1, k.value + dt / 1.1); this.t += dt; if (!this.hold && this.t > 5.2 && this.list.length && !this.busy) { this.i = (this.i + 1) % this.list.length; this.load(this.list[this.i]); } }
  load(it) {
    const key = it.src + it.title; if (key === this.key) { this.t = 0; return; } this.want = key; this.busy = true; this.t = 0; const im = new Image(); im.decoding = 'async';
    const done = (ok) => { if (this.want !== key) return; this.busy = false; if (!ok && it.src) return; this.key = key; this.flip(ok ? im : null, it); };
    if (!it.src) { done(false); return; } im.onload = () => done(true); im.onerror = () => done(false); im.src = it.src;
  }
  flip(im, it) {
    this.tex.reverse(); this.u.uA.value = this.tex[0]; this.u.uB.value = this.tex[1]; const t = this.tex[1], g = t.image.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
    if (im) { const s = max(RW / im.width, RH / im.height); g.drawImage(im, (RW - im.width * s) / 2, (RH - im.height * s) / 2, im.width * s, im.height * s); } else mudmee(g, 0, 0, RW, RH, 3, '#232a63', '#46509c', '#d2283c');
    if (it.title) {              // แถบชื่อล่างจอ: พื้นคราม เส้นเชือกแดง
      const F = '"Mitr","M PLUS Rounded 1c","Noto Sans JP",sans-serif'; g.font = `600 46px ${F}`; g.textBaseline = 'middle'; const fit = (s, w) => { if (g.measureText(s).width <= w) return s; while (s.length > 4 && g.measureText(`${s}…`).width > w) s = s.slice(0, -1); return `${s}…`; };
      g.fillStyle = '#1d2455'; g.fillRect(0, RH - 112, RW, 112); g.fillStyle = '#d2283c'; g.fillRect(0, RH - 118, RW, 8); g.fillStyle = '#fffaf0'; const tw = RW - (it.sub ? 420 : 90); for (let z = 44; z > 28 && g.measureText(it.title).width > tw; z -= 2) g.font = `600 ${z}px ${F}`; g.fillText(fit(it.title, tw), 42, RH - 54); if (it.sub) { g.font = `500 32px ${F}`; g.textAlign = 'right'; g.fillStyle = '#ffd98a'; g.fillText(fit(it.sub, 340), RW - 42, RH - 53); g.textAlign = 'left'; }
    }
    t.needsUpdate = true; this.u.uK.value = 0;
  }
}
