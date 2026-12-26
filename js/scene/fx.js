// ============================================
// fx.js — VFX ของฉาก: อนุภาคในพิกัดโลก 3D วาดบน canvas 2D ซ้อนเหนือฉาก (ไม่เพิ่มภาระ shader)
//   หางรุ้งตอนกระติ๊บกระโดด · ระเบิดฝุ่น/กระดาษตอนลงพื้น · ชีวิตประจำเกาะ (กลีบซากุระ ควัน โน้ตเพลง จดหมาย ตัวอักษรลอย)
//   ★ จุดเกิดอนุภาคเป็นพิกัดในเกาะ — ย้ายปล่องไฟ/ต้นไม้ใน islands.frag.js ต้องแก้ใน ambient() ด้วย
// ============================================
import { ISLANDS, FALLS } from '../data/islands.js';

const TAU = Math.PI * 2;
const R = (a = 1, b = 0) => b + Math.random() * (a - b);
const GOLD = ['#fff6d8', '#ffe49a', '#ffffff'];
const pick = (a) => a[(Math.random() * a.length) | 0];
const CAP = 260;

// ไอน้ำนุ่มๆ (สไปรต์แคช — ห้ามสร้าง gradient ต่อเฟรม)
const soft = document.createElement('canvas'); soft.width = soft.height = 96;
{ const g = soft.getContext('2d'); for (const [x, y, r] of [[48, 44, 40], [28, 56, 27], [70, 56, 26]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); } }

// เส้นจากกล้องถึงจุด q ผ่านตัวเกาะ (ทรงกลมประมาณ) ไหม
const blocks = (ro, q, c, r) => {
  const d = q.map((v, k) => v - ro[k]), L = Math.hypot(...d), t = d.reduce((s, v, k) => s + v * (c[k] - (k === 1 ? r * 0.15 : 0) - ro[k]), 0) / L;
  return t < L - 1 && Math.hypot(...d.map((v, k) => ro[k] + v / L * t - c[k] + (k === 1 ? r * 0.15 : 0))) < r;
};

export class Fx {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.ps = [];
    this.trail = [];
    this.next = ISLANDS.map(() => 0.5);
    this.wet = ISLANDS.map(() => 0);
    this.wind = [];                    // เส้นลมตอนหมุนโลก (พิกัดจอ)
  }

  clear() { this.ps.length = 0; this.trail.length = 0; }
  add(o) { if (this.ps.length < CAP) this.ps.push({ v: [0, 0, 0], g: 0, d: 0, t: 0, life: 1, s: 0.1, c: '#fff', k: 'dot', r: 0, vr: 0, wait: 0, ...o }); }

  burst(p, n, speed, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = R(TAU), e = Math.acos(R(1, o.up ?? -1)), v = speed * R(1, 0.55);
      this.add({ p: [...p], v: [Math.sin(e) * Math.cos(a) * v, Math.cos(e) * v, Math.sin(e) * Math.sin(a) * v], life: R(1, 0.6), c: '#fff', ...o.p, ...(o.f ? o.f(i) : {}) });
    }
  }

  launch(p) {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; this.add({ p: [p[0], p[1] + 0.1, p[2]], v: [Math.cos(a) * R(2.6, 1.4), R(0.5), Math.sin(a) * R(2.6, 1.4)], d: 3.5, life: R(0.7, 0.45), s: R(0.42, 0.26), k: 'puff' }); }
  }

  land(p, big = true) {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + R(0.2); this.add({ p: [p[0], p[1] + 0.12, p[2]], v: [Math.cos(a) * R(4.6, 3), R(0.7), Math.sin(a) * R(4.6, 3)], d: 4, life: R(0.85, 0.55), s: R(0.5, 0.3), k: 'puff' }); }
    this.add({ p: [p[0], p[1] + 0.1, p[2]], life: 0.7, s: 2.8, k: 'ring', c: '#fff' });
    if (big) this.burst([p[0], p[1] + 0.6, p[2]], 9, 4.6, { up: 0.35, f: () => ({ k: 'star', c: pick(GOLD), s: R(0.2, 0.12), g: -6, d: 1.3, life: R(1.1, 0.7), vr: 1.5 }) });
  }

  // คำทักทายของชาวบ้าน
  hello(p, x) { this.add({ p, v: [0, 0.35, 0], life: 1.9, s: 0.3, k: 'text', x, c: '#3b2a63' }); for (let i = 0; i < 2; i++) this.add({ p: [...p], v: [R(1.2, -1.2), R(1.6, 0.6), R(0.6, -0.6)], g: -1.5, life: 0.9, s: 0.14, k: 'star', c: pick(GOLD) }); }

  // เกาะผุดทะลุเมฆ
  rise(p, r) {
    for (let i = 0; i < 16; i++) { const a = R(TAU); this.add({ p: [p[0] + Math.cos(a) * r * 0.8, p[1] - 0.6, p[2] + Math.sin(a) * r * 0.8], v: [Math.cos(a) * R(6, 2), R(4, 1), Math.sin(a) * R(6, 2)], g: -4, d: 2.2, life: R(1.1, 0.6), s: R(1, 0.5), k: 'puff', c: '#fff' }); }
    this.burst([p[0], p[1] + 2, p[2]], 8, 7, { up: 0.1, f: () => ({ k: 'star', c: pick(GOLD), s: R(0.3, 0.16), g: -6, d: 1 }) });
  }

  // ชีวิตประจำเกาะ — เกาะที่กำลังดูอยู่ถี่กว่า
  ambient(dt, time, pos, focus, shown, cam) {
    // น้ำตก: ละอองกระจายที่ปากน้ำตก + ไอน้ำจางๆ แผ่กว้างด้านล่าง (ถ้าอยู่หลังเกาะไม่วาด เพราะ fx อยู่ทับฉาก)
    ISLANDS.forEach((isl, i) => {
      const w = FALLS[i], face = w[0] * Math.sin(cam.yaw) + w[1] * Math.cos(cam.yaw);
      this.wet[i] -= dt;
      if (this.wet[i] > 0 || !shown(i) || (focus && focus !== isl.id) || face < 0.05) return;
      const m = pos(i), hid = [w[0] * isl.r, -0.8 * isl.r, w[1] * isl.r].map((v, k) => m[k] + v);   // เกาะอื่นบังน้ำตกนี้อยู่ไหม
      if (ISLANDS.some((o, j) => j !== i && shown(j) && blocks(cam.ro, hid, pos(j), o.r))) return;
      this.wet[i] = focus ? 0.26 : 0.6;
      const p = pos(i), at = (al, ac, y) => [p[0] + w[0] * al + w[1] * ac, p[1] + y, p[2] + w[1] * al - w[0] * ac], s = R(w[2], -w[2]);
      this.add({ p: at(isl.r + 0.7, s * 1.5, -1.15 * isl.r - R(1.4)), v: [w[0] * R(0.7, 0.2) + R(0.4, -0.4), R(0.45, 0.1), w[1] * R(0.7, 0.2) + R(0.4, -0.4)], d: 0.4, life: R(4.2, 3), s: R(1.9, 1.2) * (0.6 + w[2] * 0.5), k: 'mist' });
      if (focus) this.add({ p: at(isl.r + 0.1, s, 0.05), v: [w[0] * R(2, 0.8) + R(0.5, -0.5), R(1.7, 0.5), w[1] * R(2, 0.8) + R(0.5, -0.5)], g: -7, life: R(0.9, 0.5), s: R(0.075, 0.035), k: 'dot', c: pick(['#fff', '#dff6ff', '#a8e4ff']) });
    });
    ISLANDS.forEach((isl, i) => {
      this.next[i] -= dt;
      if (this.next[i] > 0 || !shown(i) || (focus && focus !== isl.id)) return;
      const p = pos(i), at = (x, y, z) => [p[0] + x, p[1] + y, p[2] + z], near = focus === isl.id;
      const wait = (a, b) => { this.next[i] = R(b, a) * (near ? 1 : 2.4); }, front = Math.cos(cam.yaw) > -0.15;
      // ★ เกาะละอย่างเดียว ช้าๆ (เจ้าของ: ของลอยเยอะ = รก)
      if (isl.id === 'festival') {                                          // กลีบซากุระร่วงตามลม
        const l = Math.random() < 0.5;
        this.add({ p: at((l ? -3.35 : 3.45) + R(1.2, -1.2), R(3.6, 2.6), -1.6 + R(1, -0.6)), v: [R(0.75, 0.3), R(-0.3, -0.55), R(0.45, 0)], life: R(6, 4.5), s: R(0.15, 0.10), k: 'petal', c: pick(['#ffb3cf', '#ffc6da', '#ffdfeb']), r: R(TAU), vr: R(1.8, -1.8), wob: R(TAU) });
        wait(0.3, 0.6);
      } else if (isl.id === 'arcade') {                                     // แสงวาบเดียวบนหีบสมบัติ
        if (front) this.add({ p: at(2.5 + R(0.55, -0.55), 1.35, 3.2), life: 1.3, s: 0.46, k: 'glint', c: '#fff3c4' });
        wait(2.8, 4.6);
      } else if (isl.id === 'library') {                                    // ตัวอักษรลอยขึ้นจากสถาบัน นานๆ ตัว
        const a = R(TAU);
        this.add({ p: at(Math.cos(a) * 2.2, 4.1, -2 + Math.sin(a) * 1.6), v: [R(0.12, -0.12), 0.42, 0], life: 5, s: 0.32, k: 'text', x: pick(['あ', 'ก', 'A', '文', 'ฮ', 'ん', 'ค']), c: '#1b7f6d', wob: R(TAU) });
        wait(2.4, 3.6);
      } else if (isl.id === 'studio') {                                     // โน้ตเพลงลอยช้าๆ
        this.add({ p: at(2.7 + R(0.3, -0.3), 2.4, -0.9), v: [0.22, 0.45, 0.05], life: 4.5, s: 0.34, k: 'text', x: pick(['♪', '♫']), c: '#e0574f', wob: R(TAU) });
        wait(2.4, 3.6);
      } else {                                                              // จดหมายพับปลิวจากตู้ไปรษณีย์
        if (front) this.add({ p: at(-2.45, 2, 1.4), v: [R(0.5, -0.7), 1.25, R(0.7, 0.2)], g: -0.13, d: 0.12, life: 5, s: 0.25, k: 'mail', c: '#e8a13c', r: R(0.25, -0.25), vr: R(0.25, -0.25), wob: R(TAU) });
        wait(4, 6.5);
      }
    });
  }

  // ประกายตามหลังมังกร
  dragon(dt, p) { if (Math.random() < dt * 2.2) this.add({ p: [p[0] + R(0.8, -0.8), p[1] + R(0.4, -0.6), p[2] + R(0.8, -0.8)], v: [0, R(-0.15, -0.5), 0], life: R(2.2, 1.4), s: R(0.24, 0.14), k: 'star', c: pick(GOLD), vr: 0.8 }); }

  step(dt, kr) {
    if (kr) {
      this.trail.push({ p: [kr[0], kr[1] + 0.75, kr[2]], t: 0 });
      if (Math.random() < dt * 14) this.add({ p: [kr[0] + R(0.4, -0.4), kr[1] + R(1.3, 0.2), kr[2] + R(0.4, -0.4)], v: [R(0.6, -0.6), R(0.4, -0.8), R(0.6, -0.6)], life: R(0.9, 0.5), s: R(0.19, 0.11), k: 'star', c: pick(GOLD), vr: 1.2 });
    }
    for (const t of this.trail) t.t += dt;
    while (this.trail.length && this.trail[0].t > 0.55) this.trail.shift();
    const out = [];
    for (const q of this.ps) {
      q.t += dt;
      if (q.t >= q.life) { if (q.end) out.push(q); continue; }
      const f = Math.exp(-q.d * dt);
      q.v[1] += q.g * dt;
      for (let i = 0; i < 3; i++) { q.v[i] *= f; q.p[i] += q.v[i] * dt; }
      q.r += q.vr * dt;
    }
    this.ps = this.ps.filter((q) => q.t < q.life);
    out.forEach((q) => q.end(q));
  }

  // เส้นลมพุ่งขวางจอตอนหมุนโลก ยิ่งหมุนแรงยิ่งถี่และยาว
  gusts(cam) {
    const { g } = this, v = cam.spinV, a = Math.min(1, Math.max(0, Math.abs(v) - 0.9) / 2.4);
    const now = performance.now(), dt = Math.min(0.05, (now - (this.wt || now)) / 1000); this.wt = now;
    if (a > 0.03) if (Math.random() < a * dt * 26 && this.wind.length < 12) this.wind.push({ x: R(1.1, -0.1) * cam.w, y: Math.random() < 0.5 ? R(0.3) * cam.h : R(1, 0.68) * cam.h, l: R(0.34, 0.16) * cam.w, w: R(1.5, 0.7), t: 0, s: R(1.3, 0.8), c: R(40, -40) });
    g.lineCap = 'round'; g.strokeStyle = '#fff';
    for (const q of this.wind) {
      q.t += dt * 1.8; q.x -= v * q.s * dt * cam.w * 0.55;
      const e = Math.sin(Math.min(1, q.t) * Math.PI), l = q.l * (0.35 + e), d = Math.sign(v) || 1;
      g.globalAlpha = 0.42 * e; g.lineWidth = q.w * (0.4 + e); g.beginPath(); g.moveTo(q.x, q.y); g.quadraticCurveTo(q.x + d * l * 0.5, q.y + q.c * 0.35, q.x + d * l, q.y); g.stroke();
    }
    this.wind = this.wind.filter((q) => q.t < 1); g.globalAlpha = 1;
  }

  draw(cam, time, birds) {
    const { g, c } = this, d = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = Math.round(cam.w * d), H = Math.round(cam.h * d);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    if (!this.ps.length && !this.trail.length && !birds && !cam.spinV && !this.wind.length) { if (this.dirty) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); this.dirty = false; } return; }
    this.dirty = true;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, cam.w, cam.h);
    const K = cam.fl * cam.h / 2;
    g.lineCap = g.lineJoin = 'round';

    // นกฝูงเดียวไกลๆ บินเป็นรูปตัว V (เห็นเฉพาะฝั่งไกล ไม่ตัดหน้าเกาะ) ร่อนสลับกระพือ
    if (birds) for (let i = 0; i < 7; i++) {
      const m = (i + 1) >> 1, a = time * 0.045 + 3.6 - 0.036 * m, r = 38 + (i % 2 ? 1.25 : -1.25) * m;
      const s = cam.project([Math.cos(a) * r, 13 + 0.4 * Math.sin(time * 0.6 + i), Math.sin(a) * r]);
      const o = s ? Math.min(1, (s[2] - cam.v.dist - 6) / 12) : 0;
      if (o <= 0) continue;
      const w = 0.5 * K / s[2], fl = 0.22 + Math.sin(time * 5 + i * 0.7) * 0.5 * Math.max(0, Math.sin(time * 0.7 + i * 0.25));
      g.globalAlpha = o * 0.6; g.strokeStyle = '#6a63a8'; g.lineWidth = Math.max(1, w * 0.13); g.beginPath();
      g.moveTo(s[0] - w, s[1] - w * fl); g.quadraticCurveTo(s[0] - w * 0.4, s[1] - w * (fl * 0.5 + 0.22), s[0], s[1]); g.quadraticCurveTo(s[0] + w * 0.4, s[1] - w * (fl * 0.5 + 0.22), s[0] + w, s[1] - w * fl); g.stroke();
    }
    g.globalAlpha = 1;

    this.gusts(cam);

    // หางรุ้งพาสเทล: ริบบิ้นผืนเดียวไล่สี เรียวไปทางปลาย
    if (this.trail.length > 2) {
      const pts = this.trail.map((t) => [cam.project(t.p), t.t]).filter((x) => x[0]), N = pts.length;
      const e = pts.map(([b, t], i) => {
        const a = pts[Math.max(0, i - 1)][0], c = pts[Math.min(N - 1, i + 1)][0], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, k = 1 - t / 0.55;
        return [b[0], b[1], -dy / l, dx / l, 0.40 * K / b[2] * k ** 0.8, k];
      });
      ['#ff9fb0', '#ffd08a', '#fff2a6', '#a5ecc8', '#9fd6ff', '#c9b6ff'].forEach((col, n) => {
        const u0 = n / 3 - 1, u1 = u0 + 1 / 3 + 0.04, P = (q, u) => [q[0] + q[2] * q[4] * u, q[1] + q[3] * q[4] * u];
        g.fillStyle = col;
        for (let i = 1; i < N; i++) {
          const a = e[i - 1], b = e[i]; g.globalAlpha = 0.72 * Math.min(1, b[5] * 1.4);
          g.beginPath(); g.moveTo(...P(a, u0)); g.lineTo(...P(b, u0)); g.lineTo(...P(b, u1)); g.lineTo(...P(a, u1)); g.fill();
        }
      });
    }

    g.lineCap = 'round';
    for (const q of this.ps) {
      const p = q.wob !== undefined ? [q.p[0] + 0.22 * Math.sin(q.t * 2.4 + q.wob), q.p[1], q.p[2]] : q.p;
      const s = cam.project(p);
      if (!s) continue;
      const k = q.t / q.life, w = q.s * K / s[2], x = s[0], y = s[1];
      g.globalAlpha = Math.min(1, (1 - k) * 2.2) * (q.k === 'text' || q.k === 'mail' || q.k === 'petal' ? Math.min(1, q.t * 2) : 1);
      g.fillStyle = g.strokeStyle = q.c;
      if (q.k === 'puff') { const r = w * (1.1 + 1.3 * k); g.globalAlpha = 0.8 * (1 - k) ** 1.3; g.drawImage(soft, x - r, y - r, r * 2, r * 2); }
      else if (q.k === 'mist') { g.globalAlpha = 0.17 * Math.sin(k * Math.PI); const r = w * (1 + 0.9 * k); g.drawImage(soft, x - r * 1.35, y - r, r * 2.7, r * 2); }
      else if (q.k === 'glint') {                                           // แสงวาบ 4 แฉกบางๆ บานแล้วหุบ
        const e = Math.sin(k * Math.PI) ** 1.5, z = w * e; g.globalAlpha = 0.5 * e; g.drawImage(soft, x - z * 0.7, y - z * 0.7, z * 1.4, z * 1.4); g.globalAlpha = e; g.fillStyle = '#fff'; g.beginPath();
        for (let i = 0; i < 8; i++) { const rr = i % 2 ? z * 0.11 : i % 4 ? z * 0.62 : z, a = k * 0.5 - 0.25 + (i - 2) * TAU / 8; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill();
      }
      else if (q.k === 'ring') {
        const e = 1 - (1 - k) ** 3, n = cam.vv ? Math.abs(cam.ww[1]) : 0.5;
        g.globalAlpha = 1 - k; g.lineWidth = Math.max(1, w * 0.12 * (1 - k)); g.beginPath(); g.ellipse(x, y, w * e, w * e * n, 0, 0, TAU); g.stroke();
      } else if (q.k === 'star') {
        const z = w * (1 - k * 0.6), a = q.r; g.beginPath();
        for (let i = 0; i < 8; i++) { const rr = i % 2 ? z * 0.3 : z; g.lineTo(x + Math.cos(a + i * TAU / 8) * rr, y + Math.sin(a + i * TAU / 8) * rr); }
        g.closePath(); g.fill();
      } else if (q.k === 'petal') { g.beginPath(); g.ellipse(x, y, w, Math.max(0.6, w * 0.55 * Math.abs(Math.cos(q.r * 0.7))), q.r, 0, TAU); g.fill(); }
      else if (q.k === 'text') { const f = w * 1.25 * Math.min(1, 0.6 + q.t); g.font = `800 ${f.toFixed(1)}px "M PLUS Rounded 1c", Mitr, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = f * 0.18; g.strokeStyle = '#fffaf0'; g.strokeText(q.x, x, y); g.fillText(q.x, x, y); }
      else if (q.k === 'mail') {
        g.save(); g.translate(x, y); g.rotate(q.r + 0.2 * Math.sin(q.t * 3)); const h = w * 0.66;
        g.fillStyle = '#fffdf7'; g.lineWidth = Math.max(1, w * 0.12); g.beginPath(); g.rect(-w, -h, w * 2, h * 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-w, -h); g.lineTo(0, h * 0.25); g.lineTo(w, -h); g.stroke(); g.restore();
      } else { g.beginPath(); g.arc(x, y, w, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
}
