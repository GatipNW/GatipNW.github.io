// ============================================
// sdf.js — ปั้นรูปทรงนุ่มๆ (ตัวละคร สัตว์ มังกร เมฆ) จากสูตรระยะ แล้วแปลงเป็น mesh ด้วย surface nets
//   f(x,y,z) = ระยะถึงผิว (ติดลบ = ข้างใน) · ปริมิทีฟของ three.js ต่อกันแล้วเห็นรอยต่อ อันนี้หลอมเนียน
//   ★ คำนวณตอนโหลด: ข้ามบล็อกที่ไกลผิว → ชิ้นหนึ่งไม่กี่ ms
// ============================================
import { BufferGeometry, BufferAttribute } from '../../vendor/three.js';

const { sqrt, abs, min, max, cos, sin } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
export const ball = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
// แคปซูลปลายไม่เท่ากัน a→b
export const tseg = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  const u = px - dx * h, v = py - dy * h, w = pz - dz * h;
  return sqrt(u * u + v * v + w * w) - (r1 + (r2 - r1) * h);
};
export const rcone = (x, y, z, r1, r2, h) => {
  const b = (r1 - r2) / h, a = sqrt(1 - b * b), q = sqrt(x * x + z * z), k = -b * q + a * y;
  return k < 0 ? sqrt(q * q + y * y) - r1 : k > a * h ? sqrt(q * q + (y - h) * (y - h)) - r2 : a * q + b * y - r1;
};
export const box = (x, y, z, bx, by, bz, r) => {
  const a = abs(x) - bx + r, b = abs(y) - by + r, c = abs(z) - bz + r;
  const u = max(a, 0), v = max(b, 0), w = max(c, 0);
  return sqrt(u * u + v * v + w * w) + min(max(a, max(b, c)), 0) - r;
};
export const rot = (x, y, a) => { const c = cos(a), s = sin(a); return [c * x - s * y, s * x + c * y]; };

// bounds = [x0,y0,z0,x1,y1,z1] · h = ขนาดช่อง
export function mesh(f, bounds, h = 0.05) {
  const [x0, y0, z0, x1, y1, z1] = bounds, B = 4;
  const nx = Math.ceil((x1 - x0) / h / B) * B + 1, ny = Math.ceil((y1 - y0) / h / B) * B + 1, nz = Math.ceil((z1 - z0) / h / B) * B + 1;
  const V = new Float32Array(nx * ny * nz).fill(1), ix = (i, j, k) => i + nx * (j + ny * k), R = h * B * 0.9 + h * 0.6;
  const done = new Uint8Array(nx * ny * nz);
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const d = f(x0 + (i + B / 2) * h, y0 + (j + B / 2) * h, z0 + (k + B / 2) * h);
    if (abs(d) > R * 1.6) { if (d < 0) for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) { const q = ix(a, b, c); if (!done[q]) V[q] = -1; } continue; }
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) {
      const q = ix(a, b, c); if (done[q]) continue; done[q] = 1; V[q] = f(x0 + a * h, y0 + b * h, z0 + c * h);
    }
  }
  const pos = [], nor = [], idx = [], id = new Int32Array(nx * ny * nz).fill(-1), e = h * 0.35;
  const o = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = ix(i, j, k); let m = 0;
    for (let c = 0; c < 8; c++) if (V[q + o[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const va = V[q + o[a]], vb = V[q + o[b]], t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    let x = x0 + (i + sx / n) * h, y = y0 + (j + sy / n) * h, z = z0 + (k + sz / n) * h;
    let gx, gy, gz;
    for (let s = 0; s < 2; s++) {            // ดูดเข้าผิวจริง + normal จากความชันของสูตร
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!s) { const d = clamp(f(x, y, z), -h * 0.5, h * 0.5); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    id[q] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  const X = 1, Y = nx, Z = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = ix(i, j, k), s = V[q] < 0;
    if (s !== V[q + X] < 0) quad(id[q - Y - Z], id[q - Z], id[q], id[q - Y], !s);
    if (s !== V[q + Y] < 0) quad(id[q - X - Z], id[q - X], id[q], id[q - Z], !s);
    if (s !== V[q + Z] < 0) quad(id[q - X - Y], id[q - Y], id[q], id[q - X], !s);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return g;
}
