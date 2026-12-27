// ============================================
// kit.js — กล่องเครื่องมือปั้นของ: รวมชิ้นส่วนทั้งเกาะเป็น mesh เดียว (วาดครั้งเดียว) + หญ้า/ดอกไม้/พุ่มใบแบบ instancing + ลายพื้นผิว
//   สีเขียนเป็น '#hex' หรือ [r,g,b] แบบ sRGB · tex = ช่องลายใน detail() · m = [x,y,z] ตำแหน่ง · r = [x,y,z] หมุน (เรเดียน)
// ============================================
import * as T from '../../vendor/three.js';
import { mat, WIND } from './materials.js';

export const TEX = { none: 0, brick: 1, tile: 2, wood: 3, plaster: 4, weave: 5, cobble: 6, stone: 7 };
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const col = (c) => (typeof c === 'string' ? [1, 3, 5].map((i) => toLin(parseInt(c.slice(i, i + 2), 16) / 255)) : c.map(toLin));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const cl = (v) => Math.max(0, Math.min(1, v));
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- รูปทรง ----------
export function rbox(w, h, d, r = 0.06) {      // กล่องมุมมน (ขนาดเต็ม)
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(2, 2, 2, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) => { const s = Math.sign(t), a = Math.abs(t); return s * (a > 0.9 ? H[k] : a > 0.5 ? H[k] - r * 0.42 : H[k] - r); });
    const c = v.map((t, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, t))), q = v.map((t, k) => t - c[k]), l = Math.hypot(...q) || 1;
    p.setXYZ(i, ...c.map((t, k) => t + q[k] / l * r)); n.setXYZ(i, ...q.map((t) => t / l));
  }
  return g;
}
export const sph = (r, w = 24, h = 16) => new T.SphereGeometry(r, w, h);
export const torus = (R, r, a = 32, b = 10, arc = Math.PI * 2) => new T.TorusGeometry(R, r, b, a, arc);
export const lathe = (pts, n = 28) => { const g = new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n); g.userData.cyl = Math.max(...pts.map((p) => p[0])); return g; };
export function cyl(r1, r2, h, b = 0.04, n = 28) {   // ฐาน y=0 · ขอบมน
  const L = [[0, 0]]; b = Math.min(b, h / 2, r1, r2 || 9);
  for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; L.push([r1 - b + b * Math.sin(a), b - b * Math.cos(a)]); }
  if (r2 > 0.001) for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; L.push([r2 - b + b * Math.cos(a), h - b + b * Math.sin(a)]); }
  L.push([0, h]); return lathe(L, n);
}
export function stick(a, b, r1, r2 = r1, n = 12) {   // แคปซูลจากจุด a → b
  const A = new T.Vector3(...a), D = new T.Vector3(...b).sub(A), h = D.length(), L = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2; L.push([r1 * Math.sin(t), -r1 * Math.cos(t)]); }
  for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2; L.push([r2 * Math.cos(t), h + r2 * Math.sin(t)]); }
  const g = lathe(L, n); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize())); g.translate(...a); return g;
}
export function slab(shape, depth, bevel = 0.03, seg = 10) {   // แผ่นหนาจากเส้นขอบ (กลางที่ z=0)
  const s = shape instanceof T.Shape ? shape : new T.Shape(shape.map(([x, y]) => new T.Vector2(x, y)));
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: seg });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
}
export function archShape(w, h) { const s = new T.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h); s.absarc(0, h, w, 0, Math.PI, false); s.closePath(); return s; }
export const arch = (w, h, t, b = 0.03) => slab(archShape(w, h), t, b, 14);
export function ring(shapeOut, hole, t, b = 0.02) { const s = shapeOut; s.holes.push(hole); return slab(s, t, b, 14); }
export function spire(r, h, n = 32) {        // หลังคาหมวกปลายงอน
  const L = [[0, -0.02], [r * 0.9, -0.08], [r + 0.05, -0.06], [r + 0.07, 0.03]];
  for (let i = 1; i <= 16; i++) { const t = i / 16; L.push([Math.max(0.0, r * (1 - t) ** 1.35 + 0.05 * (1 - t)), h * t]); }
  return lathe(L, n);
}
export function gable(hw, hy, hz, over = 0.45) {     // หลังคาจั่วชายคางอน (ตามสูตรบ้านเดิม)
  const X = hw + 0.62, top = [], bot = [], y = (x) => hy + 0.085 * x * x + (hw * 0.77 + 0.12 - 0.77 * Math.abs(x)) / 0.64;
  for (let i = 0; i <= 24; i++) { const x = -X + 2 * X * i / 24; top.push([x, y(x) + 0.14]); bot.unshift([x, y(x) - 0.12]); }
  const g = slab([...bot, ...top].reverse(), (hz + over) * 2, 0.045); g.userData.roof = 1; return T.toCreasedNormals(g, 0.7);
}

// ---------- ตัวรวมชิ้น ----------
export class Kit {
  constructor() { this.list = []; }
  // c = สีล่าง c2 = สีบน (ไล่ตามความสูงของชิ้น) · fn(x,y,z,nx,ny,nz) → สี linear · ao = ความมืดใกล้พื้น
  add(g, { c = '#ffffff', c2 = null, m = null, r = null, s = null, tex = 0, k = 1, gloss = 0, emi = 0, sway = 0, fn = null, ao = 0, side = 0 } = {}) {
    const ud = g.userData; g = g.index ? g.clone() : g; g.userData = ud;
    if (tex && !ud.cyl) { if (g.index) { const u = g.toNonIndexed(); u.userData = ud; g = u; } }
    if (s) g.scale(...(Array.isArray(s) ? s : [s, s, s]));
    const N = g.attributes.position.count, P = g.attributes.position, C = new Float32Array(N * 3), M = new Float32Array(N * 4), V = new Float32Array(N * 2);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (tex) {
      const uv = g.attributes.uv, n = g.attributes.normal, sc = [1, 1.1, 1.3, 1, 0.6, 2.2, 0.5, 0.8][tex] * k;
      if (ud.cyl && uv) { const w = Math.max(1, Math.round(ud.cyl * 6.283 * sc)); for (let i = 0; i < N; i++) { V[i * 2] = uv.getX(i) * w; V[i * 2 + 1] = P.getY(i) * sc; } }
      else for (let i = 0; i < N; i += 3) {
        let a = 0, b = 0, d = 0; for (let j = 0; j < 3; j++) { a += n.getX(i + j); b += n.getY(i + j); d += n.getZ(i + j); }
        a = Math.abs(a); b = Math.abs(b); d = Math.abs(d);
        for (let j = i; j < i + 3; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j), [u, v] = ud.roof ? (d > a && d > b ? [x, y] : [z, Math.abs(x) * -1.2]) : side || b <= a || b <= d ? (a > d ? [z, y] : [x, y]) : [x, z]; V[j * 2] = u * sc; V[j * 2 + 1] = v * sc; }
      }
    }
    if (r) g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...r, 'YXZ')));
    if (m) g.translate(...m);
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, dy = g.boundingBox.max.y - y0 || 1, A = col(c), B = c2 ? col(c2) : null, n = g.attributes.normal;
    for (let i = 0; i < N; i++) {
      const y = P.getY(i); let q = fn ? fn(P.getX(i), y, P.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : B ? mix(A, B, cl((y - y0) / dy)) : A;
      if (ao) { const f = 1 - ao * (1 - cl(y / 0.9)); q = [q[0] * f, q[1] * f, q[2] * f]; }
      C.set(q, i * 3); M.set([tex, gloss, emi, sway], i * 4);
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal);
    o.setAttribute('color', new T.BufferAttribute(C, 3)); o.setAttribute('aM', new T.BufferAttribute(M, 4)); o.setAttribute('uv', new T.BufferAttribute(V, 2));
    o.setIndex(g.index || new T.BufferAttribute(Uint32Array.from({ length: N }, (_, i) => i), 1));
    this.list.push(o); return this;
  }
  geo() { const g = T.mergeGeometries(this.list.map((q) => { if (q.index.array.constructor !== Uint32Array) q.setIndex(new T.BufferAttribute(new Uint32Array(q.index.array), 1)); return q; })); this.list = []; g.computeBoundingSphere(); return g; }
  // เป็น Mesh ทอดเงาได้ (layer 1 = ตัวทอดเงา)
  mesh(kind = '', un = {}, cast = true) { const m = new T.Mesh(this.geo(), kind || Object.keys(un).length ? mat(kind, un) : (Kit.plain ||= mat())); if (cast) m.layers.enable(1); return m; }
}

// ---------- ลายพื้นผิว (R = น้ำหนักสว่าง, G = สุ่มต่อก้อน) ----------
export function detail() {
  const S = 512, N = 8, out = new Uint8Array(S * S * N * 4).fill(255);
  const R = rng(11), draw = (i, fn) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#d8d800'; g.fillRect(0, 0, S, S); fn(g); out.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); };
  const C = (r, g = 0.5) => `rgb(${Math.round(cl(r) * 255)},${Math.round(cl(g) * 255)},0)`;
  const wrap = (g, x, y, w, h, fn) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (x + a < S && x + a + w > 0 && y + b < S && y + b + h > 0) { g.save(); g.translate(x + a, y + b); fn(g); g.restore(); } };
  const speck = (g, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,120,0' : '255,120,0'},${R() * a})`; const s = 1 + R() * 5; g.fillRect(R() * S, R() * S, s * 2, s); } };
  const blocks = (rows, cols, gap, j) => (g) => {
    g.fillStyle = C(0.5); g.fillRect(0, 0, S, S); const h = S / rows, w = S / cols;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const q = R(), X = x * w + (y % 2) * w / 2 + gap / 2, Y = y * h + gap / 2, b = 0.80 + 0.12 * q; wrap(g, X, Y, w, h, (k) => { const L = k.createLinearGradient(0, 0, 0, h); L.addColorStop(0, C(b + 0.10, q)); L.addColorStop(0.2, C(b, q)); L.addColorStop(1, C(b - 0.07, q)); k.fillStyle = L; k.beginPath(); k.roundRect(0, 0, w - gap, h - gap, j); k.fill(); }); }
    speck(g, 900, 0.07);
  };
  draw(1, blocks(8, 4, 9, 11));
  draw(2, (g) => {            // กระเบื้องเกล็ดปลา
    const n = 6, w = S / n, h = S / 8; g.fillStyle = C(0.55); g.fillRect(0, 0, S, S);
    for (let y = -1; y < 9; y++) for (let x = -1; x <= n; x++) { const q = rng(((y + 8) % 8) * 31 + ((x + n) % n) * 7 + 3)(), X = x * w + (((y + 8) % 2) ? w / 2 : 0), Y = y * h, L = g.createLinearGradient(0, Y, 0, Y + h * 1.5); L.addColorStop(0, C(0.62, q)); L.addColorStop(0.5, C(0.82 + 0.10 * q, q)); L.addColorStop(1, C(0.97, q));
      g.fillStyle = C(0.40); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + w, Y); g.lineTo(X + w, Y + h * 0.9); g.arc(X + w / 2, Y + h * 0.95, w / 2, 0, Math.PI); g.fill();
      g.fillStyle = L; g.beginPath(); g.moveTo(X + 3, Y); g.lineTo(X + w - 3, Y); g.lineTo(X + w - 3, Y + h * 0.82); g.arc(X + w / 2, Y + h * 0.85, w / 2 - 3, 0, Math.PI); g.fill(); }
  });
  draw(3, (g) => {            // แผ่นไม้
    const n = 5, w = S / n; for (let x = 0; x < n; x++) { const q = R(), b = 0.78 + 0.14 * q; g.fillStyle = C(b, q); g.fillRect(x * w, 0, w, S); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${R() < 0.6 ? 90 : 255},120,0,${0.05 + R() * 0.13})`; g.lineWidth = 1 + R() * 3; const X = x * w + R() * w; g.beginPath(); g.moveTo(X, 0); g.bezierCurveTo(X + 9 * (R() - 0.5), S / 3, X + 9 * (R() - 0.5), S * 0.66, X, S); g.stroke(); } g.fillStyle = C(0.42); g.fillRect(x * w - 3, 0, 6, S); g.fillStyle = 'rgba(255,120,0,.25)'; g.fillRect(x * w + 3, 0, 4, S); }
  });
  draw(4, (g) => { g.fillStyle = C(0.86); g.fillRect(0, 0, S, S); for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, w = 20 + R() * 70, h = 8 + R() * 22; wrap(g, x, y, w, h, (k) => { k.fillStyle = `rgba(${R() < 0.5 ? 150 : 255},120,0,.06)`; k.beginPath(); k.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7); k.fill(); }); } speck(g, 1200, 0.06); });
  draw(5, (g) => {            // สานไม้ไผ่ลายก้างปลา
    const n = 8, w = S / n; for (let x = 0; x < n; x++) for (let y = -2; y < n * 2 + 2; y++) { const h = w / 2, d = x % 2 ? 1 : -1, q = R(); g.fillStyle = C(0.48); g.beginPath(); const Y = y * h, a = [[0, d > 0 ? 0 : h * 1.5], [w, d > 0 ? h * 1.5 : 0], [w, d > 0 ? h * 2.5 : h], [0, d > 0 ? h : h * 2.5]]; a.forEach(([p, r], i) => (i ? g.lineTo(x * w + p, Y + r) : g.moveTo(x * w + p, Y + r))); g.fill(); g.fillStyle = C(0.84 + 0.14 * q, q); g.beginPath(); a.forEach(([p, r], i) => { const X = x * w + (p ? w - 3 : 3), Z = Y + r + (i < 2 ? 3 : -3); i ? g.lineTo(X, Z) : g.moveTo(X, Z); }); g.fill(); }
  });
  draw(6, (g) => {            // หินปูทางมน
    g.fillStyle = C(0.35); g.fillRect(0, 0, S, S); const n = 6, w = S / n, P = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) P.push([(x + 0.5 + (y % 2) * 0.5 + (R() - 0.5) * 0.3) * w, (y + 0.5 + (R() - 0.5) * 0.3) * w, R(), R()]);
    for (const [x, y, q, a] of P) wrap(g, x - w / 2, y - w / 2, w, w, (k) => { k.translate(w / 2, w / 2); k.rotate(a * 3); const L = k.createRadialGradient(-w * 0.1, -w * 0.12, 2, 0, 0, w * 0.52); L.addColorStop(0, C(1, q)); L.addColorStop(0.75, C(0.86, q)); L.addColorStop(1, C(0.66, q)); k.fillStyle = L; k.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.283, rr = w * (0.46 + 0.035 * Math.sin(t * 3 + a * 9) + 0.02 * Math.cos(t * 5)); k.lineTo(Math.cos(t) * rr, Math.sin(t) * rr * 0.92); } k.fill(); }); speck(g, 700, 0.07);
  });
  draw(7, blocks(5, 3, 12, 16));
  const t = new T.DataArrayTexture(out, S, S, N); t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }
const leafTex = (petal) => canvasTex(256, 256, (g) => {      // ช่อใบ/ช่อดอก 1 กระจุก
  const R = rng(petal ? 5 : 9); g.translate(128, 128);
  for (let i = 0; i < 30; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 84, s = (petal ? 21 : 25) * (0.75 + R() * 0.5), b = 130 + (i / 30) * 125; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(a + (R() - 0.5) * 1.4); g.fillStyle = `rgb(${b | 0},255,255)`; g.beginPath();
    if (petal) for (let q = 0; q < 5; q++) { g.save(); g.rotate(q * 1.2566); g.ellipse(s * 0.55, 0, s * 0.55, s * 0.36, 0, 0, 7); g.restore(); g.closePath(); } else { g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.85, s * 1.25, 0); g.quadraticCurveTo(0, s * 0.85, -s, 0); }
    g.fill(); g.restore(); }
});
let LEAF, PETAL;

// ---------- instancing ----------
function inst(base, n, A) { const g = new T.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k in A) g.setAttribute(k, new T.InstancedBufferAttribute(A[k], A[k].length / n)); g.instanceCount = n; return g; }
const bound = (g, r, y = 0) => { g.boundingSphere = new T.Sphere(new T.Vector3(0, y, 0), r); return g; };
let BLADE;
function blade() { if (BLADE) return BLADE; const g = new T.BufferGeometry(), p = [], ix = [], L = [[1, 0], [0.86, 0.38], [0.55, 0.72]]; for (const [w, y] of L) p.push(-w / 2, y, 0, w / 2, y, 0); p.push(0, 1, 0); for (let i = 0; i < 2; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ix.push(4, 5, 6); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(14).fill(0), 2)); g.setIndex(ix); return (BLADE = g); }

// spots = [[x,y,z,สูง,สี linear]]
export function grass(spots, R, seed = 1) {
  const n = spots.length, P = new Float32Array(n * 4), S = new Float32Array(n * 4), C = new Float32Array(n * 3), q = rng(seed);
  spots.forEach(([x, y, z, h, c, w = 0.085], i) => { P.set([x, y - 0.02, z, q() * 6.283], i * 4); S.set([w * (0.8 + 0.5 * q()), h, q(), 0], i * 4); C.set(c, i * 3); });
  const m = new T.Mesh(bound(inst(blade(), n, { aP: P, aS: S, aC: C }), R + 1), (grass.m ||= mat('grass'))); m.renderOrder = 2; m.userData.grass = n; return m;
}
let FLOWER;
function flowerGeo() {
  if (FLOWER) return FLOWER; const k = new Kit(), g = [];
  const put = (geo, c, head) => { const n = geo.attributes.position.count; geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).map((_, i) => col(c)[i % 3]), 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2).fill(head), 2)); if (!geo.index) geo.setIndex([...Array(n).keys()]); g.push(geo); };
  const st = new T.PlaneGeometry(0.12, 1); st.translate(0, 0.5, 0); put(st, '#3d8a45', 0); const s2 = st.clone(); s2.rotateY(1.57); put(s2, '#3d8a45', 0);
  for (let i = 0; i < 6; i++) { const p = new T.SphereGeometry(0.34, 7, 4); p.scale(1.25, 0.20, 0.82); p.translate(0.46, 0, 0); p.rotateZ(0.42); p.rotateY(i * 1.0472); p.translate(0, 1, 0); put(p, '#ffffff', 1); }
  const c = sph(0.2, 8, 6); c.scale(1, 0.45, 1); c.translate(0, 1.03, 0); put(c, '#ffc53a', 0);
  void k; FLOWER = T.mergeGeometries(g.map((x) => { x.setIndex(new T.BufferAttribute(Uint32Array.from(x.index.array), 1)); return x; })); return FLOWER;
}
export function flowers(list, R, seed = 3) {   // [[x,y,z,สูง,สี,ขนาดดอก]]
  const n = list.length, P = new Float32Array(n * 4), S = new Float32Array(n * 4), C = new Float32Array(n * 3), q = rng(seed);
  list.forEach(([x, y, z, h, c, w = 0.2], i) => { P.set([x, y, z, q() * 6.283], i * 4); S.set([w, h, q(), 0], i * 4); C.set(c, i * 3); });
  const m = new T.Mesh(bound(inst(flowerGeo(), n, { aP: P, aS: S, aC: C }), R + 1), (flowers.m ||= mat('flower'))); m.renderOrder = 2; return m;
}
// พุ่มใบฟู: blobs = [[x,y,z,r]] · a/b = สีเข้ม/สว่าง · คืน spec ให้ foliage() รวมทั้งเกาะ
export function foliage(specs, R, petal = false) {
  const P = [], S = [], C = [], N = [], q = rng(17);
  for (const { blobs, a, b, d = 26, size = 0.62 } of specs) {
    const A = col(a), B = col(b), y0 = Math.min(...blobs.map((k) => k[1] - k[3])), y1 = Math.max(...blobs.map((k) => k[1] + k[3])), cx = blobs.reduce((s, k) => s + k[0], 0) / blobs.length, cz = blobs.reduce((s, k) => s + k[2], 0) / blobs.length, cy = (y0 + y1) / 2;
    for (const [x, y, z, r] of blobs) for (let i = 0, n = Math.round(d * r * r * 4); i < n; i++) {
      const t = (i + 0.5) / n, ph = Math.acos(1 - 2 * t), th = i * 2.39996 + q() * 0.5, v = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], e = r * (0.90 + 0.16 * q()), p = [x + v[0] * e, y + v[1] * e, z + v[2] * e];
      if (blobs.some((k) => k[3] !== r && Math.hypot(p[0] - k[0], p[1] - k[1], p[2] - k[2]) < k[3] * 0.80)) continue;
      const w = [p[0] - cx, (p[1] - cy) * 1.1, p[2] - cz], l = Math.hypot(...w) || 1, nn = v.map((u, j) => u * 0.62 + w[j] / l * 0.38), nl = Math.hypot(...nn);
      const h = cl((p[1] - y0) / (y1 - y0)), s = size * (0.75 + 0.5 * q()) * Math.min(1.15, 0.55 + r * 0.55);
      P.push(...p, q() * 6.283); S.push(s, s, q(), h); N.push(...nn.map((u) => u / nl)); C.push(...mix(A, B, cl(0.15 + 0.62 * h + 0.35 * nn[1] / nl + 0.22 * (q() - 0.5))));
    }
  }
  const n = P.length / 4; const base = new T.PlaneGeometry(1, 1);
  const tex = petal ? (PETAL ||= leafTex(1)) : (LEAF ||= leafTex(0));
  const m = new T.Mesh(bound(inst(base, n, { aP: new Float32Array(P), aS: new Float32Array(S), aC: new Float32Array(C), aN: new Float32Array(N) }), R + 3, 2), mat('leaf', { uLeaf: { value: tex } })); m.renderOrder = 1; return m;
}
void WIND;
