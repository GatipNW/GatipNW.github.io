// ============================================
// actors.js — ตัวละครทุกตัวแบบ 3D: กระติ๊บ · ชาวบ้านไวนิล · สไลม์ · สัตว์ประจำเกาะ · มังกร
//   ท่าทางคำนวณที่เดิม (kratib.js / villagers.js) ไฟล์นี้แค่ปั้นรูปแล้วขยับชิ้นส่วนตามค่าเหล่านั้น
//   ★ ห้ามผมทอง+ชุดเขียว (ลิขสิทธิ์) · แก้มเล็ก ตาคมแบบอนิเมะ (เจ้าของสั่ง)
// ============================================
import * as T from '../../vendor/three.js';
import { mesh, ball, tseg, rcone, smin, smax, box, rot } from './sdf.js';
import { Kit, col, rbox, sph, torus, cyl, lathe, stick, slab, canvasTex, TEX } from './kit.js';
import { mat } from './materials.js';

const { sin, cos, abs, min, max, PI } = Math;
const G = (...c) => { const g = new T.Group(); g.add(...c); return g; };
const P = (geo, o = {}, kind = '', un = {}) => new Kit().add(geo, o).mesh(kind, un);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const UP = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3();
// แท่งยืดได้ (แขน): ทรงกระบอกสูง 1 วางจาก a → b
const limb = (r1, r2, o) => P(stick([0, 0, 0], [0, 1, 0], r1, r2, 10), o);
const reach = (m, a, b) => { v1.set(...a); v2.set(...b).sub(v1); const l = v2.length() || 0.001; m.position.copy(v1); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, v2.multiplyScalar(1 / l)); };

// ---------- หน้าสไลม์: วาดบน canvas (ซ้าย = ลืมตา ขวา = หลับตา) ----------
const faceMat = (tex, r) => mat('FACE', { uFace: { value: tex }, uBlink: { value: 1 }, uFaceR: { value: new T.Vector4(r[0], r[1], r[2], 0) } });

// ---------- ชาวบ้าน = สัตว์มาสคอตในชุดประจำเกาะ (รอบ 14: เจ้าของว่าคนจิ๋วไม่น่ารัก ไม่เด่น) ----------
//   สูตรความน่ารัก: หัวใหญ่กว่าตัว · ตาดำวาวโตอยู่ต่ำและห่างกัน · หูกับหมวกอ่านออกจากไกล · สีชุดตัดกับสีเกาะ
//   sp: fox กิลด์ · bear อัศวิน · penguin หอดูดาว · bunny ซากุระ · cat สถาบัน · hamster กัปตันเรือ · shiba ไปรษณีย์
const SP = {
  fox:     { a: '#e8662a', b: '#ff9a4a', m: '#fff4e4', nose: '#3a2026', in: '#5a2c2a' },
  bear:    { a: '#a9683c', b: '#d29358', m: '#ffe6c4', nose: '#3a2420', in: '#ffc79a' },
  penguin: { a: '#26346e', b: '#4c66b8', m: '#ffffff', nose: '#ffb02e', in: '#26346e' },
  bunny:   { a: '#f3e6ea', b: '#ffffff', m: '#ffffff', nose: '#f07a96', in: '#ff9db8' },
  cat:     { a: '#9a86d6', b: '#cdbff7', m: '#fbf7ff', nose: '#e8748c', in: '#ffb8cc' },
  hamster: { a: '#f0a552', b: '#ffcf86', m: '#fffaf0', nose: '#d9657a', in: '#ffb3a6' },
  shiba:   { a: '#dd7f31', b: '#f9ad5a', m: '#fff6e6', nose: '#2c1c20', in: '#ffe0bd' },
};
export function chibi(kind, fur, cloth, sp = 'fox') {
  const root = new T.Group(), z = kind, c0 = SP[sp], [A0, B0, M0] = [c0.a, c0.b, c0.m].map(col), mx = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sst = (a, b, v) => { const k = max(0, min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const puffy = sp === 'hamster' ? 0.05 : sp === 'fox' ? 0.03 : 0, snout = { fox: 0.13, bear: 0.10, shiba: 0.11, cat: 0.055, bunny: 0.05, hamster: 0.05, penguin: 0.0 }[sp];
  const hf = (x, y, q) => { const ax = abs(x); let d = smin(ball(x * 0.95, y * 1.09, q * 1.05, 0.455), ball(ax - 0.215 - puffy, y + 0.135, q - 0.10, 0.215 + puffy * 0.6), 0.14); if (sp === 'fox') d = smin(d, tseg(ax, y, q, 0.36, -0.12, 0.04, 0.53, -0.20, 0.0, 0.11, 0.02), 0.08); if (snout) d = smin(d, ball(x * 0.86, (y + 0.135) * 1.12, q - 0.36, 0.085 + snout * 0.42), 0.10); return d; };
  const front = (x, y) => { let q = 0.9; for (let i = 0; i < 40; i++) { const d = hf(x, y, q); if (d < 0.002) break; q -= d * 0.8; } return q; };
  const mask = (x, y, q) => { const ax = abs(x); if (q < -0.05) return 0; if (sp === 'penguin') return 1 - sst(0.0, 0.03, min(ball(ax - 0.15, y - 0.02, 0, 0.215), ball(x * 0.8, y + 0.18, 0, 0.27))); if (sp === 'bunny') return 0; if (sp === 'bear') return 1 - sst(0, 0.02, ball(x * 0.86, (y + 0.15) * 1.15, 0, 0.155)); if (sp === 'cat') return 1 - sst(0, 0.03, ball(x * 0.72, (y + 0.18) * 1.1, 0, 0.17)); return 1 - sst(0, 0.03, min(ball(ax - 0.20, y + 0.17 - (sp === 'hamster' ? 0.03 : 0), 0, 0.205), ball(x, (y + 0.10) * (sp === 'hamster' ? 0.55 : 0.85), 0, sp === 'hamster' ? 0.13 : 0.15))); };
  const skin = (x, y, q, nx, ny) => mx(mx(A0, B0, 0.5 + 0.5 * (ny || 0)), M0, mask(x, y, q)), F = (o = {}) => ({ fn: skin, gloss: 0.12, ...o });
  const head = new T.Group(); head.position.y = 0.96; root.add(head); const H = new Kit(); H.add(mesh(hf, [-0.66, -0.52, -0.56, 0.66, 0.52, 0.62], 0.036), F());
  // หู
  const plain = { c: c0.a, c2: c0.b, gloss: 0.1 }, inn = { c: c0.in }, hid = z === 5 || sp === 'hamster', ears = [];
  if (sp === 'fox' || sp === 'cat' || sp === 'shiba') { const [hh, w, x0] = { fox: [0.44, 0.17, 0.25], cat: [0.32, 0.16, 0.255], shiba: [0.29, 0.155, 0.27] }[sp]; for (const s of [-1, 1]) { const e = new T.Group(), E = new Kit(); E.add(mesh((x, y, q) => smax(rcone(x, y, q * 1.7, w, 0.035, hh) * 0.72, -ball(x * 1.0, y - hh * 0.32, (q - 0.155) * 1.0, 0.115), 0.03), [-0.24, -0.2, -0.16, 0.24, hh + 0.08, 0.16], 0.026), { fn: (x, y) => (sp === 'fox' && y > hh * 0.68 ? col('#4a2526') : mx(A0, B0, max(0, y / hh))) }).add(sph(0.10, 14, 10), { ...inn, m: [0, hh * 0.34, 0.030], s: [0.95, 1.45, 0.42] }); e.add(E.mesh()); at(e, s * x0, 0.30, -0.02); e.rotation.set(-0.06, s * 0.18, -s * 0.24); e.userData.r = -s * 0.24; head.add(e); ears.push(e); } }
  else if (sp === 'bunny') for (const s of [-1, 1]) { const e = new T.Group(), E = new Kit(); E.add(mesh((x, y, q) => min(ball(x, 0, q * 1.7, 0.0) * 0 + tseg(x, y, q * 1.6, 0, 0, 0, 0, 0.52, -0.03, 0.095, 0.115) * 0.7, 9), [-0.2, -0.15, -0.14, 0.2, 0.72, 0.14], 0.028), plain).add(sph(0.075, 12, 10), { ...inn, m: [0, 0.32, 0.040], s: [0.85, 3.2, 0.55] }); e.add(E.mesh()); at(e, s * 0.17, 0.33, -0.03); e.userData.r = -s * (s > 0 ? 0.42 : 0.10); e.rotation.z = e.userData.r; head.add(e); ears.push(e); }
  else if (sp === 'bear' || sp === 'hamster') for (const s of [-1, 1]) H.add(sph(0.135, 18, 12), { ...plain, m: [s * 0.345, sp === 'bear' ? 0.40 : 0.36, -0.04], s: [1, 1, 0.6] }).add(sph(0.085, 14, 10), { ...inn, m: [s * 0.345, sp === 'bear' ? 0.40 : 0.36, 0.022], s: [1, 1, 0.45] });
  // จมูก ปาก แก้ม
  if (sp === 'penguin') H.add(sph(0.105, 18, 12), { c: '#f28a1e', c2: '#ffc94a', gloss: 0.7, m: [0, -0.115, front(0, -0.11) + 0.02], s: [1.05, 0.62, 1.05] });
  else { const nz = front(0, -0.085); H.add(sph(0.045, 14, 10), { c: c0.nose, gloss: 1, m: [0, -0.085, nz + 0.008], s: [1.25, 0.85, 0.8] }); for (const s of [-1, 1]) H.add(torus(0.036, 0.0095, 14, 6, PI), { c: '#5a2f34', m: [s * 0.036, -0.150, front(s * 0.036, -0.165) + 0.004], r: [0, 0, PI] }); if (sp === 'cat') for (const s of [-1, 1]) for (const k of [0, 1]) H.add(stick([s * 0.33, -0.11 - k * 0.055, front(s * 0.33, -0.11) - 0.005], [s * 0.56, -0.085 - k * 0.10, 0.24], 0.0085, 0.004, 6), { c: '#ffffff' }); if (sp === 'bunny') H.add(rbox(0.055, 0.055, 0.03, 0.008), { c: '#ffffff', m: [0, -0.205, front(0, -0.205) + 0.004] }); }
  for (const s of [-1, 1]) H.add(sph(0.058, 14, 8), { c: '#ff7f86', m: [s * 0.295, -0.125, front(s * 0.295, -0.125) - 0.012], s: [1.15, 0.68, 0.4], r: [0, s * 0.8, 0] });
  if (sp === 'shiba') for (const s of [-1, 1]) H.add(sph(0.036, 10, 8), { c: '#fff6e6', m: [s * 0.135, 0.155, front(s * 0.135, 0.155) - 0.008], s: [1.3, 0.85, 0.5] });
  if (sp === 'fox' || sp === 'bear') for (const s of [-1, 1]) H.add(stick([s * 0.13, 0.182, front(s * 0.13, 0.182) + 0.002], [s * 0.21, 0.168, front(s * 0.21, 0.168) + 0.002], 0.013, 0.010, 6), { c: '#6a3424' });
  // ตา: เม็ดใหญ่วาว + ประกายสองจุด + แสงสะท้อนสีน้ำผึ้งด้านล่าง
  const eyes = [-1, 1].map((s) => { const g = new T.Group(), E = new Kit(), x = s * 0.182, y = 0.018; E.add(sph(0.083, 22, 16), { c: '#241318', c2: '#150b12', gloss: 1, s: [0.92, 1.22, 0.42] }).add(sph(0.060, 16, 10), { c: { cat: '#2f8f86', bunny: '#b8385c', penguin: '#3f62c8' }[sp] || '#8a4a22', m: [0, -0.045, 0.016], s: [0.92, 0.72, 0.42] }).add(sph(0.030, 12, 10), { c: '#ffffff', emi: 0.5, m: [-0.024, 0.042, 0.030], s: [1, 1.15, 0.5] }).add(sph(0.014, 10, 8), { c: '#ffffff', emi: 0.5, m: [0.030, -0.036, 0.036], s: [1, 1, 0.5] }); g.add(E.mesh()); at(g, x, y, front(x, y) - 0.006); g.rotation.y = s * 0.36; g.rotation.x = -0.02; head.add(g); return g; });
  // ของบนหัว
  const gold = { c: '#f0a92e', c2: '#ffe08a', gloss: 1 }, cl = (k) => cloth.map((v) => v * k);
  const cap = (d, k = 1) => mesh((x, y, q) => smax(ball(x * 0.95, (y - 0.03) * 1.02, (q + 0.03) * 1.02, 0.485), d - y, 0.04), [-0.58, d - 0.08, -0.6, 0.58, 0.6, 0.55], 0.04 * k);
  if (sp === 'fox') { H.add(sph(0.20, 24, 14), { c: '#2450b8', c2: '#5f8cf5', m: [0.02, 0.475, -0.02], s: [1.25, 0.46, 1.15], r: [0, 0, -0.14] }).add(sph(0.045, 10, 8), { ...gold, m: [0.03, 0.572, -0.02] }).add(cyl(0.215, 0.215, 0.05, 0.02, 24), { ...gold, m: [0.005, 0.405, -0.02], r: [0, 0, -0.14] }); }
  else if (sp === 'bear') { H.add(mesh((x, y, q) => min(smax(ball(x * 0.93, (y - 0.02) * 0.98, (q + 0.02) * 0.98, 0.500), -ball(x * 0.80, (y + 0.10) * 0.90, (q - 0.46) * 0.72, 0.345), 0.04), box(x, y - 0.36, q - 0.10, 0.035, 0.18, 0.32, 0.03)), [-0.6, -0.5, -0.6, 0.6, 0.62, 0.6], 0.036), { c: '#8e9cbb', c2: '#f2f7ff', gloss: 1 }); for (const s of [-1, 1]) H.add(sph(0.15, 18, 12), { c: '#a9b6d2', c2: '#f2f7ff', gloss: 1, m: [s * 0.35, 0.41, -0.05], s: [1, 1, 0.66] }).add(sph(0.05, 10, 8), { ...gold, m: [s * 0.49, -0.06, 0.02] }); H.add(mesh((x, y, q) => tseg(x, y + 0.03 * sin(q * 9), q, 0, 0.60, 0.12, 0, 0.66, -0.50, 0.065, 0.16), [-0.24, 0.36, -0.74, 0.24, 0.90, 0.26], 0.042), { c: '#d3233c', c2: '#ff6a5e' }); }
  else if (sp === 'penguin') { H.add(mesh((x, y, q) => { const t = max(0, min(1, (y - 0.24) / 0.72)), bx = -0.24 * t * t, r = 0.40 * (1 - t) ** 0.8 + 0.03; return smax((Math.hypot(x - bx, q + 0.05 + 0.10 * t) - r) * 0.62, max(0.22 - y, y - 0.98), 0.03); }, [-0.52, 0.16, -0.56, 0.5, 1.06, 0.45], 0.042), { c: '#f2a51e', c2: '#ffd95e' }).add(torus(0.39, 0.07, 32, 10), { c: '#fff6e2', m: [0, 0.255, -0.05], r: [PI / 2, 0, 0] }).add(sph(0.10, 14, 10), { c: '#fff6e2', m: [-0.25, 0.98, -0.15] }); for (const [a, y] of [[0.3, 0.42], [-0.5, 0.55], [1.6, 0.5], [3, 0.45], [-1.9, 0.46]]) H.add(slab(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.026 : 0.060; return [r * sin(i * PI / 5), r * cos(i * PI / 5)]; }), 0.03, 0.006), { c: '#3a4fb8', m: [sin(a) * (0.335 - (y - 0.42) * 0.62) - 0.02, y, cos(a) * (0.335 - (y - 0.42) * 0.62) - 0.05], r: [-0.45, a, 0] }); }
  else if (sp === 'bunny') { for (let i = 0; i < 5; i++) H.add(sph(0.068, 12, 8), { c: '#ff6f9c', c2: '#ffb0c8', m: [-0.34 + 0.082 * cos(i * 1.2566), 0.30 + 0.082 * sin(i * 1.2566), 0.235], s: [1, 1, 0.5] }); H.add(sph(0.040, 10, 8), { ...gold, m: [-0.34, 0.30, 0.275] }); }
  else if (sp === 'cat') { H.add(lathe([[0, 0.30], [0.72, 0.21], [0.75, 0.235], [0.70, 0.275], [0.42, 0.335], [0.37, 0.50], [0.27, 0.72], [0.15, 0.93], [0.05, 1.10], [0, 1.14]], 32), { c: '#4a2f96', c2: '#8a63e0', m: [0, 0.03, -0.06], r: [-0.10, 0, 0.07] }).add(torus(0.400, 0.045, 32, 8), { ...gold, m: [-0.02, 0.40, -0.09], r: [PI / 2 - 0.10, 0.07, 0] }).add(sph(0.075, 14, 10), { ...gold, m: [-0.08, 1.16, -0.18] }); for (const s of [-1, 1]) H.add(torus(0.125, 0.014, 28, 6), { ...gold, m: [s * 0.182, 0.015, front(s * 0.182, 0.015) + 0.045], r: [0, s * 0.30, 0] }); H.add(stick([-0.055, 0.03, front(0, 0.03) + 0.05], [0.055, 0.03, front(0, 0.03) + 0.05], 0.012), gold); }
  else if (sp === 'hamster') { H.add(cap(0.205), { c: '#7a4128', c2: '#b06a3c', gloss: 0.35 }).add(torus(0.455, 0.035, 36, 8), { c: '#fff2dc', m: [0, 0.215, -0.03], r: [PI / 2, 0, 0], s: [1.04, 1, 1] }); for (const s of [-1, 1]) H.add(torus(0.125, 0.036, 26, 10), { ...gold, m: [s * 0.150, 0.315, 0.375], r: [-0.62, s * 0.34, 0] }).add(sph(0.115, 18, 10), { c: '#3fb4e8', c2: '#c8f3ff', gloss: 1, m: [s * 0.150, 0.312, 0.368], s: [1, 1, 0.38], r: [-0.62, s * 0.34, 0] }).add(sph(0.125, 14, 10), { c: '#7a4128', c2: '#b06a3c', m: [s * 0.475, 0.02, -0.08], s: [0.45, 1.5, 1] }); }
  else if (sp === 'shiba') { H.add(mesh((x, y, q) => smin(smax(ball(x * 0.98, (y - 0.09) * 1.25, (q + 0.05), 0.40), 0.255 - y, 0.03), ball(x * 0.9, (y - 0.42) * 2.3, q + 0.06, 0.38) * 0.6, 0.05), [-0.5, 0.2, -0.55, 0.5, 0.72, 0.45], 0.036), { c: '#1f3f9a', c2: '#4a78e6' }).add(torus(0.355, 0.045, 32, 8), { c: '#c9283a', m: [0, 0.285, -0.05], r: [PI / 2, 0, 0] }).add(sph(0.33, 24, 10), { c: '#1b2a5c', gloss: 0.8, m: [0, 0.262, 0.17], s: [0.96, 0.09, 0.95], r: [0.12, 0, 0] }).add(rbox(0.17, 0.12, 0.04, 0.02), { ...gold, m: [0, 0.425, 0.315], r: [-0.25, 0, 0] }); }
  void hid; head.add(H.mesh());
  // ลำตัวลูกแพร์ + ชุด
  const B = new Kit(), belly = (q) => q > 0.05, hem = z === 1 ? 0.30 : 0.265;
  const paint = (x, y, q) => { if (y < 0.20) return z === 1 || z === 2 ? cl(0.85) : mx(A0, B0, 0.3); if (sp === 'penguin') return belly(q) && abs(x) < 0.17 ? M0 : cl(1); if (sp === 'fox' && belly(q) && abs(x) < 0.085) return col('#fff7ea'); if (z === 5) return abs(x) < 0.16 ? cl(1) : col('#c3cfe4'); return cl(0.82 + 0.4 * y); };
  B.add(lathe([[0, 0.11], [0.19, 0.115], [hem, 0.18], [hem + 0.02, 0.27], [0.265, 0.38], [0.225, 0.50], [0.17, 0.60], [0, 0.63]], 30), { fn: paint, gloss: z === 5 ? 0.6 : 0.1 });
  if (sp === 'fox') { for (const s of [-1, 1]) B.add(sph(0.075, 12, 8), { c: '#d3233c', c2: '#ff5a5a', m: [s * 0.075, 0.555, 0.215], s: [1.05, 0.75, 0.5], r: [0, 0, s * 0.25] }); B.add(sph(0.035, 10, 8), { c: '#a81a30', m: [0, 0.555, 0.24] }); }
  if (sp === 'hamster' || sp === 'penguin' || sp === 'shiba') B.add(torus(0.195, 0.070, 26, 10), { c: sp === 'penguin' ? '#f2a51e' : '#d3233c', c2: sp === 'penguin' ? '#ffd95e' : '#ff5a5a', m: [0, 0.555, 0.01], r: [PI / 2 + 0.1, 0, 0] });
  if (sp === 'hamster') { for (const y of [0.30, 0.42]) for (const s of [-1, 1]) B.add(sph(0.024, 8, 6), { ...gold, m: [s * 0.075, y, 0.262 - (y - 0.3) * 0.2] }); B.add(rbox(0.30, 0.05, 0.02, 0.01), { c: '#fff2dc', m: [0, 0.205, 0.262] }); }
  if (z === 1) { B.add(torus(0.262, 0.062, 30, 8), { c: '#c9283a', c2: '#ff5a5a', m: [0, 0.385, 0], r: [PI / 2, 0, 0], s: [1, 1, 1] }); for (const s of [-1, 1]) B.add(stick([s * 0.14, 0.59, 0.10], [-s * 0.02, 0.44, 0.255], 0.035, 0.030), { c: '#ffffff' }).add(sph(0.13, 12, 8), { c: '#c9283a', c2: '#ff5a5a', m: [s * 0.13, 0.43, -0.27], s: [1, 0.72, 0.45], r: [0, 0, s * 0.3] }); }
  if (z === 2) { B.add(torus(0.185, 0.035, 24, 8), { ...gold, m: [0, 0.56, 0], r: [PI / 2, 0, 0] }); B.add(rbox(0.32, 0.27, 0.07, 0.02), { c: '#c9283a', m: [-0.09, 0.42, 0.34] }).add(rbox(0.29, 0.24, 0.075, 0.01), { c: '#fff6e0', m: [-0.08, 0.42, 0.342] }); }
  if (z === 0) B.add(rbox(0.31, 0.36, 0.05, 0.02), { c: '#a8743f', m: [-0.09, 0.42, 0.335] }).add(rbox(0.26, 0.29, 0.055, 0.01), { c: '#fff6e0', m: [-0.09, 0.405, 0.340] }).add(rbox(0.12, 0.045, 0.06, 0.01), { ...gold, m: [-0.09, 0.575, 0.345] });
  if (z === 4) { B.add(rbox(0.17, 0.27, 0.34, 0.06), { c: '#8a4f2c', c2: '#b87444', m: [-0.325, 0.29, 0.02] }).add(rbox(0.06, 0.10, 0.06, 0.015), { ...gold, m: [-0.415, 0.29, 0.02] }).add(stick([-0.29, 0.40, 0.17], [0.19, 0.575, 0.13], 0.022), { c: '#8a4f2c' }); }
  if (z === 5) for (const s of [-1, 1]) B.add(sph(0.145, 16, 10), { c: '#9aa8c6', c2: '#f2f7ff', gloss: 1, m: [s * 0.255, 0.52, 0], s: [1, 0.8, 1] }); root.add(B.mesh());
  // หาง
  const tail = new T.Group(), Q0 = new Kit(); if (sp === 'fox') Q0.add(mesh((x, y, q) => smin(tseg(x, y, q, 0, 0, 0, 0, 0.16, -0.30, 0.07, 0.17), tseg(x, y, q, 0, 0.16, -0.30, 0, 0.56, -0.36, 0.17, 0.045), 0.08), [-0.3, -0.12, -0.62, 0.3, 0.72, 0.14], 0.036), { fn: (x, y) => (y > 0.36 ? M0 : mx(A0, B0, y + 0.3)) }); else if (sp === 'cat') Q0.add(mesh((x, y, q) => smin(tseg(x, y, q, 0, 0, 0, 0.05, 0.10, -0.30, 0.045, 0.045), tseg(x, y, q, 0.05, 0.10, -0.30, 0.16, 0.50, -0.34, 0.045, 0.055), 0.05), [-0.12, -0.1, -0.46, 0.3, 0.62, 0.1], 0.030), plain); else if (sp === 'shiba') Q0.add(torus(0.115, 0.085, 18, 10), { ...plain, r: [0, PI / 2, 0], m: [0, 0.14, -0.05] }); else if (sp !== 'penguin') Q0.add(sph(sp === 'bunny' ? 0.115 : 0.07, 14, 10), { c: c0.b, m: [0, 0.02, -0.03] });
  if (Q0.list.length) { tail.add(Q0.mesh()); at(tail, 0, 0.24, -0.23); root.add(tail); }
  // ผ้าพันคอปลิว (กัปตัน/ไปรษณีย์)
  let scarf = null; if (sp === 'hamster' || sp === 'shiba') { scarf = new T.Group(); scarf.add(P(mesh((x, y, q) => smin(tseg(x, y * 0.5, q, 0, 0, 0, 0.02, -0.05, -0.30, 0.035, 0.045), tseg(x, y * 0.5, q, 0.02, -0.05, -0.30, -0.04, -0.02, -0.62, 0.045, 0.055), 0.05) * 0.7, [-0.16, -0.3, -0.76, 0.16, 0.18, 0.1], 0.034), { c: '#d3233c', c2: '#ff5a5a' })); at(scarf, 0.13, 0.55, -0.15); root.add(scarf); }
  const foot = sp === 'penguin' ? { c: '#f28a1e', c2: '#ffc04a', gloss: 0.4 } : sp === 'hamster' || z === 5 || z === 4 ? { c: z === 5 ? '#9aa8c6' : '#6a3c2a', c2: z === 5 ? '#e8eefb' : '#94583a', gloss: 0.5 } : plain;
  const legs = [-1, 1].map((s) => { const g = G(P(stick([0, -0.10, 0], [0, 0, 0], 0.085, 0.085, 12), foot), P(sph(0.105, 16, 10), { ...foot, m: [0, -0.125, 0.045], s: [1.02, 0.74, 1.32] })); at(g, s * 0.125, 0.20, 0); root.add(g); return g; });
  const wing = sp === 'penguin', sleeve = wing ? { c: '#26346e', c2: '#4c66b8' } : z === 5 ? { c: '#c3cfe4', gloss: 0.5 } : sp === 'fox' ? { c: '#fff7ea' } : { fn: () => cl(1) }, paw = wing ? sleeve : z === 5 ? { c: '#e8eefb', gloss: 0.8 } : sp === 'hamster' ? { c: '#fff2dc' } : { c: sp === 'fox' ? '#5a2c2a' : c0.b };
  const arms = [-1, 1].map(() => { const l = limb(0.074, z === 1 ? 0.125 : 0.092, sleeve), h = P(sph(wing ? 0.085 : 0.100, 14, 10), paw); root.add(l, h); return [l, h]; });
  // ของในมือ
  let prop = null; const Q = new Kit();
  if (z === 1) { Q.add(stick([0, 0, 0], [0, 0.85, 0], 0.024), { c: '#a8743f' }).add(cyl(0.16, 0.06, 0.28, 0.02, 16), { c: '#d9a441', c2: '#f3cf77', m: [0, -0.02, 0] }).add(torus(0.075, 0.022, 16, 6), { c: '#c9283a', m: [0, 0.24, 0], r: [PI / 2, 0, 0] }); }
  if (z === 2) Q.add(stick([0, -0.12, 0], [0, 0.36, 0], 0.028, 0.016), { c: '#a8743f' }).add(slab(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.065 : 0.15; return [r * sin(i * PI / 5), r * cos(i * PI / 5)]; }), 0.06, 0.018), { c: '#ffd24a', emi: 0.5, gloss: 1, m: [0, 0.44, 0] });
  if (z === 4) Q.add(rbox(0.36, 0.24, 0.035, 0.014), { c: '#fffdf5', m: [0, 0.15, 0.03] }).add(sph(0.042, 10, 8), { c: '#e8504a', m: [0, 0.15, 0.055], s: [1, 1, 0.4] });
  if (z === 6) Q.add(cyl(0.055, 0.070, 0.26, 0.015, 18), { ...gold, m: [0, 0, 0] }).add(cyl(0.075, 0.095, 0.24, 0.015, 18), { c: '#5a48c8', c2: '#9a8af5', gloss: 0.6, m: [0, 0.24, 0] }).add(torus(0.095, 0.020, 20, 8), { ...gold, m: [0, 0.48, 0], r: [PI / 2, 0, 0] });
  if (z === 5) Q.add(slab([[-0.065, 0], [0.065, 0], [0.06, -0.70], [0, -0.84], [-0.06, -0.70]], 0.045, 0.014), { c: '#dfeaff', gloss: 1 }).add(rbox(0.34, 0.07, 0.10, 0.028), gold).add(stick([0, 0, 0], [0, 0.18, 0], 0.032), { c: '#7a4c38' }).add(sph(0.056, 10, 8), { ...gold, m: [0, 0.21, 0] });
  if (Q.list.length) { prop = Q.mesh(); root.add(prop); }
  const m3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k); void fur;
  root.userData.pose = (V, A, t, k) => {          // V = xyz+yaw · A = [แกว่งขา, โบกมือ, แบบ, ท่า]
    root.position.set(V[0], V[1], V[2]); root.rotation.y = V[3]; const br = 1 + 0.018 * sin(t * 2.3 + k); root.scale.set(1.30 / Math.sqrt(br), 1.30 * br, 1.30 / Math.sqrt(br));
    const a = A[0], w = A[1], ac = A[3];
    legs.forEach((l, i) => { l.rotation.x = -(i ? 1 : -1) * a * 0.62; }); root.rotation.z = 0.07 * a;
    head.rotation.z = 0.07 * sin(t * 1.1 + k) + 0.10 * w * sin(t * 5); head.rotation.x = 0.04 * sin(t * 0.7 + k * 2); head.position.y = 0.96 + 0.010 * sin(t * 2.3 + k);
    const bl = (t * 0.23 + k * 0.31) % 1, shut = bl > 0.965 || (bl > 0.90 && bl < 0.92) || w > 0.6; eyes.forEach((e) => { e.scale.y += ((shut ? (w > 0.6 ? 0.30 : 0.12) : 1) - e.scale.y) * 0.45; });
    ears.forEach((e, i) => { e.rotation.z = e.userData.r + 0.10 * sin(t * 1.7 + i * 2 + k) * (sin(t * 0.6 + k) > 0.3 ? 1.6 : 0.4); });
    tail.rotation.y = (sp === 'shiba' ? 0.55 * sin(t * 11) * (0.35 + w) : 0.35 * sin(t * 2.1 + k)); if (scarf) { scarf.rotation.set(0.12 * sin(t * 3.1), 0.35 * sin(t * 2.2), 0.25 * sin(t * 4.0)); }
    const kh = [-0.36, 0.56 + 0.26 * sst(1.1, 2.7, ac), 0.31], up = [0.60 + 0.10 * sin(t * 9) * w, 0.98, 0.20];
    [-1, 1].forEach((s, i) => {
      let h = s > 0 ? [0.375, 0.30, -0.14 * a + 0.08] : [-0.375, 0.30, 0.14 * a + 0.08];
      if (s < 0) { if (z === 0) h = [-0.23, 0.34 + 0.24 * ac, 0.32]; else if (z === 1) h = [-0.04, 0.40, 0.39]; else if (z === 2) h = [-0.24, 0.36, 0.33]; else if (z === 5) h = kh; else if (z === 6) h = m3([-0.10, 0.36, 0.34], [-0.05, 0.72, 0.62], ac); }
      else if (z === 0) h = ac > 0.02 ? [0.28, 0.38 + 0.2 * ac, 0.33] : h; else if (z === 1) h = [0.16, 0.58, 0.35]; else if (z === 2) h = m3([0.36, 0.42, 0.24], [0.54, 0.80, 0.34], ac); else if (z === 4) h = m3(h, [0.50, 0.95, 0.30], ac); else if (z === 5) h = m3(h, [0.10, kh[1] - 0.02, 0.36], sst(0.4, 1.4, ac)); else if (z === 6) h = m3([0.14, 0.32, 0.35], [0.12, 0.66, 0.52], ac);
      if (z === 3) h = m3(h, [s * 0.58, 0.82 + 0.18 * sin(t * 7 + s * 1.57), 0.18], ac);
      if (s > 0) h = m3(h, up, w);
      const sh = [s * 0.17, 0.50, 0.02]; reach(arms[i][0], sh, m3(sh, h, 0.84)); arms[i][1].position.set(...h); if (wing) arms[i][1].scale.set(0.8, 1.3, 0.8);
      if (prop && s > 0 && z === 2) { prop.position.set(...h); prop.rotation.set(0.42, 0, -0.18); }
      if (prop && s > 0 && z === 4) { prop.position.set(...h); prop.visible = ac > 0.05; prop.scale.setScalar(max(0.05, min(1, ac * 2))); }
      if (prop && s < 0 && z === 5) { prop.position.set(...kh); prop.rotation.set(-ac, 0, -0.30 * sst(1, 2, ac), 'ZXY'); }
      if (prop && s < 0 && z === 6) { prop.position.set(h[0], h[1] + 0.02, h[2] - 0.08); prop.rotation.set(0.95 - 0.25 * ac, 0, -0.75 * (1 - ac), 'ZXY'); }
    });
    if (z === 1) { const Bx = -0.16 + 0.32 * ac; prop.position.set(Bx, 0.05, 0.70); v2.set(0.20 - Bx, 0.78, -0.36).normalize(); prop.quaternion.setFromUnitVectors(UP, v2); }
  };
  return root;
}

export function slime(kind, c) {
  const root = new T.Group(), bd = mesh((x, y, z) => smax(smin(ball(x, (y - 0.17) * 1.16, z, 0.475), ball(x, y - 0.52, z + 0.02, 0.085), 0.30), -y, 0.17), [-0.6, -0.1, -0.6, 0.6, 0.75, 0.6], 0.05);
  const tex = canvasTex(1024, 512, (g) => { for (const b of [0, 1]) { g.save(); g.translate(b * 512 + 256, 256); g.scale(512, -512); for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(0.135, 0); g.fillStyle = 'rgba(255,90,120,.5)'; g.beginPath(); g.ellipse(0.085, -0.075, 0.045, 0.026, 0, 0, 7); g.fill(); if (!b) { g.fillStyle = '#231a33'; g.beginPath(); g.ellipse(0, 0, 0.042, 0.068, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-0.012 * s, 0.028, 0.018, 0, 7); g.fill(); } else { g.strokeStyle = '#231a33'; g.lineWidth = 0.022; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0.04, 0.04); g.lineTo(-0.03, 0); g.lineTo(0.04, -0.04); g.stroke(); } g.restore(); } g.strokeStyle = '#231a33'; g.lineWidth = 0.02; g.lineCap = 'round'; g.beginPath(); g.arc(0, -0.035, 0.04, PI * 1.12, PI * 1.88); g.stroke(); g.restore(); } });
  const m = new Kit().add(bd, { fn: (x, y, z, nx, ny) => { const k = max(0, min(1, 1 - y / 0.6)); return c.map((v) => v * (0.92 - 0.1 * k) + (0.30 * k + 0.06)); }, gloss: 1, emi: 0.13 }).mesh(), fm = faceMat(tex, [0, 0.285, 1]); m.material = fm; root.add(m);
  const K = new Kit(); K.add(sph(0.075, 10, 8), { c: '#ffffff', emi: 0.4, m: [-0.17, 0.48, 0.24], s: [1, 0.6, 0.5], r: [-0.5, 0, 0.5] });
  if (!kind) { K.add(stick([0, 0.58, 0], [0.03, 0.80, 0], 0.022), { c: '#4fae5a' }); for (const s of [-1, 1]) K.add(sph(0.125, 14, 8), { c: '#4fae5a', c2: '#9ee27a', m: [0.03 + s * 0.12, 0.86, 0], s: [1, 0.35, 0.6], r: [0, 0, s * 0.4] }); }
  else { K.add(cyl(0.14, 0.16, 0.10, 0.01, 20), { c: '#ffc94d', gloss: 1, m: [0, 0.60, 0] }); for (let i = 0; i < 5; i++) K.add(new T.SphereGeometry(0.036, 8, 6), { c: '#ffe08a', gloss: 1, m: [0.15 * cos(i * 1.2566), 0.74, 0.15 * sin(i * 1.2566)] }), K.add(cyl(0.045, 0.004, 0.09, 0.004, 8), { c: '#ffc94d', gloss: 1, m: [0.145 * cos(i * 1.2566), 0.66, 0.145 * sin(i * 1.2566)] }); }
  root.add(K.mesh());
  root.userData.pose = (V, A) => { root.position.set(V[0], V[1], V[2]); root.rotation.y = V[3]; const s = A[0], q = 1 / Math.sqrt(s); root.scale.set(q / 0.92, s / 0.92, q / 0.92); fm.uniforms.uBlink.value = A[1] > 0.5 ? 0 : 1; };
  return root;
}

// ---------- กระติ๊บ ----------
export function kratib() {
  const root = new T.Group(), flip = new T.Group(), body = new T.Group(); root.add(flip); flip.add(body); flip.position.y = 0.95; body.position.y = -0.95;
  const wv = (x, y, z, nx, ny) => { const k = 0.5 + 0.5 * ny, a = col('#c98f4c'), b = col('#ffd89a'); return a.map((v, i) => v + (b[i] - v) * (0.35 + 0.5 * k)); }, K = new Kit();
  K.add(cyl(0.61, 0.58, 0.52, 0.05, 36), { c: '#a56f3c', c2: '#cf9a5e', tex: TEX.wood, gloss: 0.1 });
  K.add(lathe([[0.55, 0.46], [0.68, 0.47], [0.725, 0.56], [0.735, 0.72], [0.72, 0.9], [0.735, 1.08], [0.70, 1.22], [0.6, 1.26], [0, 1.26]], 40), { fn: wv, tex: TEX.weave });
  for (const y of [0.50, 1.20]) K.add(torus(0.70, 0.035, 40, 8), { c: '#d23a40', m: [0, y, 0], r: [PI / 2, 0, 0] });
  body.add(K.mesh());
  const dark = P(cyl(0.62, 0.62, 1, 0.02, 32), { c: '#262234', gloss: 0.3 }); body.add(dark);
  const lid = new T.Group(); lid.add(new Kit().add(lathe([[0, -0.15], [0.70, -0.15], [0.79, -0.10], [0.81, 0.0], [0.77, 0.10], [0.62, 0.17], [0.30, 0.215], [0, 0.225]], 40), { fn: wv, tex: TEX.weave }).add(torus(0.57, 0.035, 36, 8), { c: '#d23a40', m: [0, 0.17, 0], r: [PI / 2, 0, 0] }).add(torus(0.79, 0.03, 40, 8), { c: '#a86f35', m: [0, -0.10, 0], r: [PI / 2, 0, 0] }).mesh()); body.add(lid);
  // ตาเหลืองเรืองในความมืด
  const eyeTex = canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 8, 128, 128, 126); r.addColorStop(0, '#fff66a'); r.addColorStop(0.7, '#e2ee3a'); r.addColorStop(1, '#8fb51c'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.fillStyle = '#17131f'; g.beginPath(); g.ellipse(128, 128, 30, 74, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(158, 84, 20, 0, 7); g.fill(); g.beginPath(); g.arc(108, 170, 9, 0, 7); g.fill(); });
  const eg = sph(0.165, 24, 16), eyes = [-1, 1].map((s) => { const g = eg.clone(), n = g.attributes.position, uv = new Float32Array(n.count * 2); for (let i = 0; i < n.count; i++) { uv[i * 2] = n.getX(i) / 0.33 + 0.5; uv[i * 2 + 1] = n.getY(i) / 0.33 + 0.5; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); const c = new Float32Array(n.count * 3).fill(1), a = new Float32Array(n.count * 4); for (let i = 0; i < n.count; i++) a.set([0, 1, 0.30, 0], i * 4); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('aM', new T.BufferAttribute(a, 4)); const m = new T.Mesh(g, mat('SIGN', { uAtlas: { value: eyeTex } })); body.add(m); m.userData.s = s; return m; });
  const cords = new Kit(); for (const s of [-1, 1]) { cords.add(stick([s * 0.80, 0.42, 0], [s * 0.74, -0.70, 0.12], 0.026), { c: '#d23a40' }); cords.add(sph(0.062, 10, 8), { c: '#d23a40', m: [s * 0.81, 0.46, 0] }); } const cm = cords.mesh(); body.add(cm);
  const bk = { c: '#2b2638', c2: '#3a3450', gloss: 0.6 }, arms = [-1, 1].map(() => { const u = limb(0.075, 0.068, bk), f = limb(0.066, 0.06, bk), h = P(sph(0.115, 14, 10), bk), F = [0, 1, 2].map(() => limb(0.036, 0.030, bk)); body.add(u, f, h, ...F); return { u, f, h, F }; });
  root.userData.pose = (kr, blink, scale) => {
    root.position.set(...kr.pos); root.scale.setScalar(scale); const s = kr.sq, q = 1 / Math.sqrt(s), L = kr.lid;
    v1.set(kr.flip[1], 0, -kr.flip[0]); if (abs(kr.flip[2]) > 1e-4) flip.quaternion.setFromAxisAngle(v1.normalize(), -kr.flip[2]); else flip.quaternion.identity();
    flip.position.y = 0.95 * s; body.position.y = -0.95 * s; body.rotation.y = kr.yaw; body.scale.set(q, s, q);
    dark.position.y = 1.14; dark.scale.y = 0.40 + L; lid.position.y = 1.62 + L; lid.rotation.x = -L * 0.7; cm.position.y = 1.14 + L;
    eyes.forEach((e) => { e.position.set(e.userData.s * 0.205 + kr.look[0] * 0.6, 1.375 + 0.5 * L + kr.look[1] * 0.6, 0.575); e.scale.set(1, blink * 0.92, 0.62); e.rotation.set(-kr.look[1] * 4, kr.look[0] * 4, 0); });
    arms.forEach((a, i) => { const sd = i ? 1 : -1, h = i ? kr.h2 : kr.h1, A = [sd * 0.62, 1.12, 0.32], E = [(A[0] + h[0]) / 2 + sd * 0.30, (A[1] + h[1]) / 2 - 0.06, (A[2] + h[2]) / 2 + 0.14]; reach(a.u, A, E); reach(a.f, E, h); a.h.position.set(...h);
      const d = [h[0] - E[0], h[1] - E[1], h[2] - E[2]], l = Math.hypot(...d), n = d.map((v) => v / l); [-1, 0, 1].forEach((k, j) => reach(a.F[j], h, [h[0] + n[0] * 0.21 + k * 0.12 * Math.sqrt(1 - n[0] * n[0] * 0.8), h[1] + n[1] * 0.21 + k * 0.05, h[2] + n[2] * 0.21])); });
  };
  return root;
}

// ---------- สัตว์ประจำเกาะ ----------
const wob = (g, fn) => { g.userData.tick = fn; return g; };
export function cat() {
  const f = (x, y, z) => { const ax = abs(x); let d = smin(rcone(x, y - 0.22, z + 0.04, 0.25, 0.14, 0.30), ball(x, y - 0.70, z - 0.07, 0.215), 0.08); d = min(d, tseg(ax, y, z, 0.115, 0.82, 0.05, 0.165, 1.0, 0.03, 0.075, 0.012)); return smin(d, tseg(ax, y, z, 0.09, 0.30, 0.16, 0.09, 0.06, 0.22, 0.07, 0.065), 0.05); };
  const g = G(P(mesh(f, [-0.45, -0.1, -0.4, 0.45, 1.1, 0.45], 0.04), { c: '#241f33', c2: '#3d3654', gloss: 0.4 })), K = new Kit();
  for (const s of [-1, 1]) { K.add(sph(0.046, 12, 8), { c: '#ffe23d', emi: 0.4, gloss: 1, m: [s * 0.085, 0.735, 0.255] }); K.add(sph(0.022, 8, 8), { c: '#15111d', m: [s * 0.085, 0.735, 0.288], s: [0.55, 1.4, 0.6] }); } K.add(sph(0.018, 8, 6), { c: '#e88a8a', m: [0, 0.675, 0.287] }); K.add(torus(0.165, 0.03, 24, 8), { c: '#e83b45', m: [0, 0.53, 0.02], r: [PI / 2, 0, 0] }); K.add(sph(0.05, 10, 8), { c: '#ffd04a', gloss: 1, m: [0, 0.49, 0.20] }); g.add(K.mesh());
  const tail = G(P(mesh((x, y, z) => min(tseg(x, y, z, 0, 0, 0, 0.22, 0.22, 0, 0.06, 0.055), tseg(x, y, z, 0.22, 0.22, 0, 0.16, 0.54, 0, 0.055, 0.05)), [-0.1, -0.1, -0.1, 0.35, 0.65, 0.1], 0.035), { c: '#2c263e' })); at(tail, 0.18, 0.08, -0.22); g.add(tail);
  return wob(g, (t) => { tail.rotation.z = 0.25 * sin(t * 1.5); tail.rotation.y = 0.3 * sin(t * 0.8); });
}
export function shiba() {
  const c1 = '#e0873a', f = (x, y, z) => { const ax = abs(x); let d = smin(rcone(x, y - 0.24, z + 0.08, 0.27, 0.17, 0.28), ball(x * 0.95, (y - 0.70) * 1.05, z - 0.06, 0.235), 0.09); d = min(d, tseg(ax, y, z, 0.13, 0.84, 0.03, 0.17, 1.0, 0.02, 0.085, 0.025)); return smin(d, tseg(ax, y, z, 0.10, 0.34, 0.14, 0.10, 0.06, 0.20, 0.075, 0.07), 0.05); };
  const g = G(P(mesh(f, [-0.45, -0.1, -0.5, 0.45, 1.12, 0.45], 0.04), { c: c1, c2: '#f7a955' })), K = new Kit();
  K.add(mesh((x, y, z) => smin(ball(x * 0.9, (y - 0.635) * 1.1, z - 0.235, 0.12), ball(x, (y - 0.36) * 0.8, z - 0.10, 0.195), 0.05), [-0.25, 0.1, -0.1, 0.25, 0.85, 0.42], 0.035), { c: '#fff6e8' });
  for (const s of [-1, 1]) K.add(sph(0.033, 10, 8), { c: '#2a1d22', gloss: 1, m: [s * 0.095, 0.745, 0.268] }), K.add(sph(0.030, 8, 6), { c: '#fff6e8', m: [s * 0.085, 0.825, 0.245], s: [1.2, 0.7, 0.6] }); K.add(sph(0.038, 10, 8), { c: '#2a1d22', gloss: 1, m: [0, 0.685, 0.352] }); K.add(torus(0.19, 0.045, 24, 8), { c: '#e0374a', m: [0, 0.50, 0], r: [PI / 2, 0, 0] }); K.add(slab([[-0.14, 0], [0.14, 0], [0, -0.2]], 0.03, 0.01), { c: '#e0374a', m: [0, 0.50, 0.20], r: [-0.2, 0, 0] }); g.add(K.mesh());
  const tail = G(P(torus(0.11, 0.078, 18, 10), { c: c1, c2: '#fff0d8', r: [0, PI / 2, 0] })); at(tail, 0, 0.50, -0.36); g.add(tail);
  return wob(g, (t) => { tail.rotation.z = 0.5 * sin(t * 9) * (sin(t * 0.8) > 0.2 ? 1 : 0.1); });
}
export function deer() {
  const b = (x, y, z) => { const ax = abs(x); let d = ball(x * 1.25, (y - 0.78) * 1.15, (z + 0.08) * 0.72, 0.30) * 0.85; d = smin(d, tseg(ax, y, abs(z + 0.08), 0.11, 0.62, 0.24, 0.10, 0.05, 0.25, 0.075, 0.045), 0.05); d = smin(d, tseg(x, y, z, 0, 0.86, 0.20, 0, 1.30, 0.40, 0.14, 0.10), 0.10); return min(d, ball(x, y - 0.88, z + 0.52, 0.08)); };
  const g = G(P(mesh(b, [-0.35, -0.05, -0.7, 0.35, 1.5, 0.6], 0.042), { c: '#d9d3e6', c2: '#fffdf8' })), h = new T.Group(); at(h, 0, 1.40, 0.47); g.add(h);
  const K = new Kit(); K.add(mesh((x, y, z) => min(smin(ball(x, y, z, 0.155), ball(x * 1.1, (y + 0.05) * 1.2, (z - 0.17) * 0.9, 0.095), 0.08), tseg(abs(x), y, z, 0.12, 0.07, -0.05, 0.30, 0.13, -0.10, 0.055, 0.02)), [-0.36, -0.2, -0.22, 0.36, 0.25, 0.32], 0.035), { c: '#fffaf2' });
  for (const s of [-1, 1]) { K.add(stick([s * 0.07, 0.13, -0.04], [s * 0.26, 0.46, -0.14], 0.035, 0.026), { c: '#f0b440', gloss: 0.9 }).add(stick([s * 0.26, 0.46, -0.14], [s * 0.22, 0.76, -0.10], 0.027, 0.012), { c: '#ffd773', gloss: 0.9 }).add(stick([s * 0.19, 0.34, -0.10], [s * 0.10, 0.56, 0.02], 0.025, 0.012), { c: '#ffd773', gloss: 0.9 }); K.add(sph(0.032, 10, 8), { c: '#2a2233', gloss: 1, m: [s * 0.122, 0.02, 0.095] }); } K.add(sph(0.032, 10, 8), { c: '#3a2c3a', gloss: 1, m: [0, -0.03, 0.27] }); h.add(K.mesh());
  return wob(g, (t) => { h.rotation.x = 0.12 * sin(t * 0.8); h.rotation.y = 0.35 * sin(t * 0.37); });
}
export function rabbit() {
  const f = (x, y, z) => { const ax = abs(x); let d = smin(ball(x, (y - 0.24) * 1.1, (z + 0.06) * 0.9, 0.25), ball(x, y - 0.50, z - 0.10, 0.185), 0.07); d = min(d, ball(x, y - 0.22, z + 0.33, 0.085)); return smin(d, ball(ax - 0.10, (y - 0.06) * 1.3, (z - 0.14) * 0.8, 0.075), 0.04); };
  const g = G(), b = new T.Group(); g.add(b); b.add(P(mesh(f, [-0.35, -0.05, -0.48, 0.35, 0.75, 0.4], 0.038), { c: '#e6e0f5', c2: '#ffffff' })); const ears = [-1, 1].map((s) => { const e = G(P(stick([0, 0, 0], [0, 0.30, -0.05], 0.05, 0.055), { c: '#fffaff' }), P(stick([0, 0.05, 0.03], [0, 0.27, -0.01], 0.025, 0.028), { c: '#ffb3cc' })); at(e, s * 0.065, 0.63, 0.08); b.add(e); return e; });
  const K = new Kit(); for (const s of [-1, 1]) K.add(sph(0.031, 10, 8), { c: '#c2375e', gloss: 1, m: [s * 0.085, 0.525, 0.262] }); K.add(sph(0.02, 8, 6), { c: '#ff8fae', m: [0, 0.475, 0.285] }); b.add(K.mesh());
  return wob(g, (t) => { const h = max(0, sin(t * 2.2)) * max(0, sin(t * 0.6)); b.position.y = 0.2 * h; ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (0.14 + 0.12 * sin(t * 3)) - 0; e.rotation.x = -0.3 * h; }); });
}
export function babyDragon() {
  const f = (x, y, z) => { let d = smin(ball(x * 0.78, y * 1.1, z, 0.42), ball(x - 0.52, (y - 0.02) * 1.12, z - 0.30, 0.30), 0.12); d = smin(d, ball(x - 0.66, (y + 0.06) * 1.2, z - 0.56, 0.17), 0.1); return smin(d, min(tseg(x, y, z, -0.42, -0.08, -0.05, -0.62, -0.16, 0.45, 0.24, 0.15), tseg(x, y, z, -0.62, -0.16, 0.45, 0.05, -0.20, 0.62, 0.15, 0.05)), 0.1); };
  const b = G(P(mesh(f, [-1, -0.5, -0.6, 1, 0.5, 0.9], 0.055), { fn: (x, y) => { const k = max(0, min(1, (y + 0.24) / 0.14)), a = col('#fff0cf'), c = col('#4db4e8'); return a.map((v, i) => v + (c[i] - v) * k); }, gloss: 0.4 })), K = new Kit();
  K.add(stick([0.40, 0.24, 0.22], [0.30, 0.50, 0.10], 0.07, 0.015), { c: '#fff3d6' }).add(stick([0.66, 0.24, 0.22], [0.76, 0.50, 0.10], 0.07, 0.015), { c: '#fff3d6' }); for (const s of [-1, 1]) K.add(torus(0.055, 0.013, 14, 6, PI), { c: '#1c3a4a', m: [0.52 + s * 0.13, 0.05, 0.58], r: [0, s * 0.3, PI] }); for (let i = 0; i < 4; i++) K.add(sph(0.09 - i * 0.012, 8, 6), { c: '#ff9d6b', m: [-0.38 + i * 0.22, 0.42 - 0.03 * i, 0], s: [1, 1, 0.4] }); b.add(K.mesh());
  const w = [-1, 1].map((s) => { const m = P(slab([[0, 0], [0.30, 0.34], [0.62, 0.22], [0.50, 0.08], [0.60, -0.08], [0.34, -0.06], [0.26, -0.18]], 0.04, 0.015), { c: '#ffb37a' }); at(m, -0.12, 0.34, s * 0.20); m.rotation.set(s * -0.9, 0, 0.2); b.add(m); return m; });
  return wob(b, (t) => { const k = 1 + 0.035 * sin(t * 1.6); b.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); w.forEach((m, i) => { m.rotation.x = (i ? 1 : -1) * (0.9 + 0.12 * sin(t * 1.6)); }); });
}

// ---------- มังกรใหญ่ (หน้าไป +z) ----------
export function dragon() {
  const root = new T.Group(), body = new T.Group(); root.add(body); const sst = (a, b, v) => { const k = max(0, min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rad = (z) => { const t = max(-z - 0.35, 0); return 0.60 + (0.055 - 0.60) * sst(0, 1, (t / 3.35) ** 0.62) - 0.27 * sst(0.35, 1.25, z); }, sy = (z) => { const t = max(-z - 0.35, 0); return 0.07 * t * t * 0.35 - 0.05 * t + 0.80 * sst(0.45, 1.65, z); };
  const f = (x, y, z) => { const zc = max(-3.7, min(1.45, z)); let d = (Math.sqrt(x * x * 1.1 + (y - sy(zc)) ** 2 + (z - zc) ** 2) - rad(zc)) * 0.72; d = smin(d, ball(x * 0.92, (y - 1.03) * 1.02, (z - 1.72) * 0.96, 0.50) * 0.92, 0.26); d = smin(d, ball(x * 0.88, (y - 0.86) * 1.18, (z - 2.14) * 0.95, 0.27) * 0.86, 0.16); return smin(d, tseg(abs(x), y, abs(z + 0.02), 0.30, -0.34, 0.40, 0.38, -0.68, 0.34, 0.20, 0.125), 0.14); };
  const jade = (x, y, z) => { const zc = max(-3.7, min(1.45, z)), q = y - sy(zc) + (z > 1.3 ? -0.12 : 0), k = max(0, min(1, (q + 0.12) / 0.12)), j = max(0, min(1, (q + 0.35) / 0.8)), a = col('#ffefc9'), b = col('#1f9aa6'), c = col('#62e3c0'); return a.map((v, i) => { const g = b[i] + (c[i] - b[i]) * j; return v + (g - v) * k; }); };
  const K = new Kit(); K.add(mesh(f, [-0.8, -1.0, -4.1, 0.8, 1.7, 2.6], 0.085), { fn: jade, gloss: 0.6 });
  for (let i = -8; i <= 3; i++) { const z = i * 0.36, r = rad(z); K.add(slab([[-0.16, 0], [0.16, 0], [-0.13, 0.36]].map(([a, b]) => [a * (0.7 + r), b * (0.35 + r)]), 0.05, 0.015), { c: '#ff8a5c', c2: '#ffd08a', m: [0, sy(z) + r - 0.04, z], r: [0, -PI / 2, 0] }); }
  K.add(slab([[0, 0], [0.30, -0.45], [0.10, -0.32], [0, -0.55], [-0.10, -0.32], [-0.30, -0.45]], 0.06, 0.02), { c: '#ff8a5c', c2: '#ffd08a', m: [0, sy(-3.6), -3.55], r: [PI / 2, 0, 0], s: 1.3 });
  for (const s of [-1, 1]) {
    K.add(stick([s * 0.21, 1.39, 1.62], [s * 0.33, 1.75, 1.30], 0.095, 0.05), { c: '#fff0c4', gloss: 0.5 }).add(stick([s * 0.33, 1.75, 1.30], [s * 0.29, 2.03, 1.14], 0.05, 0.012), { c: '#fff0c4', gloss: 0.5 });
    K.add(sph(0.2, 14, 10), { c: '#ff9b6a', c2: '#ffd08a', m: [s * 0.58, 1.19, 1.50], s: [1.35, 0.45, 0.75], r: [0, s * 0.3, s * 0.35] });
    K.add(sph(0.135, 18, 14), { c: '#191426', gloss: 1, m: [s * 0.285, 1.075, 2.055], s: [0.85, 1.15, 0.8] }).add(sph(0.045, 10, 8), { c: '#ffffff', emi: 0.6, m: [s * 0.29, 1.135, 2.16] }).add(sph(0.022, 8, 6), { c: '#bff4ff', emi: 0.6, m: [s * 0.32, 1.02, 2.165] }); K.add(sph(0.028, 8, 6), { c: '#12505a', m: [s * 0.085, 0.95, 2.41] });
  }
  body.add(K.mesh('DRAGON'));
  // ปีก: กระดูก + เยื่อ โค้งตามแรงกระพือใน shader
  const wing = (s) => {
    const W = new Kit(), n = 26, m = 8, g = new T.BufferGeometry(), p = [], ix = [], lead = (x) => (x < 1.2 ? 0.84 * (x / 1.2) ** 0.8 : x < 2.55 ? 0.84 - 0.42 * ((x - 1.2) / 1.35) : 0.42 - 1.34 * ((x - 2.55) / 0.97) ** 1.3), trail = (x) => { const b = -1.05 - 0.25 * sin(min(1, x / 2.2) * PI) + 0.18 * x * x * 0.1; const u = x / 3.52 * 3, q = u - Math.floor(u); return Math.min(lead(x) - 0.02, b + 0.42 * sin(q * PI) * (x < 3.5 ? 1 : 0) + (x > 2.5 ? -0.05 : 0)); };
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const x = 3.52 * i / n, a = lead(x), b = trail(x), k = j / m; p.push(s * x, 0, a + (b - a) * k); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; s > 0 ? ix.push(a, b, a + 1, b, b + 1, a + 1) : ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.setIndex(ix);
    W.add(g, { fn: (x) => { const k = min(1, abs(x) / 3), a = col('#ffcf8a'), b = col('#ff7d62'); return a.map((v, i) => v + (b[i] - v) * k); }, emi: 0.16 });
    const J = [[0, 0, 0], [1.2, 0.02, 0.84], [2.55, 0.01, 0.42], [3.52, 0, -0.92]].map(([x, y, z]) => [s * x, y, z]); W.add(stick(J[0], J[1], 0.13, 0.08), { c: '#36b9ae' }).add(stick(J[1], J[2], 0.08, 0.05), { c: '#36b9ae' }).add(stick(J[2], J[3], 0.05, 0.014), { c: '#36b9ae' }); for (const x of [1.17, 2.35]) W.add(stick(J[1], [s * x, 0, trail(x) + 0.05], 0.04, 0.012), { c: '#5cd3bd' });
    const o = G(W.mesh('WING')); at(o, s * 0.30, 0.34, 0.05); body.add(o); return o;
  };
  const wl = wing(-1), wr = wing(1);
  root.userData.pose = (D, scale) => { root.position.set(...D.pos); root.scale.setScalar(scale * 0.8); root.rotation.set(0, D.yaw, 0); body.rotation.set(-(D.nose || 0), 0, -D.roll); const a = 0.30 + 0.50 * D.flap; wr.rotation.z = a; wl.rotation.z = -a; };
  return root;
}
