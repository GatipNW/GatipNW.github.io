// ============================================
// fx.js — ตรรกะ VFX ของฉาก: อนุภาคเกิด/เคลื่อน/ดับในพิกัดโลก 3D (ตัววาด = three/vfx.js)
//   หางรุ้งตอนกระติ๊บกระโดด · ระเบิดฝุ่น/กระดาษตอนลงพื้น · ชีวิตประจำเกาะ (กลีบซากุระ ควัน โน้ตเพลง จดหมาย ตัวอักษรลอย)
//   ★ จุดเกิดอนุภาคเป็นพิกัดในเกาะ — ย้ายปล่องไฟ/ต้นไม้ใน three/lands.js ต้องแก้ใน ambient() ด้วย
// ============================================
import { LANDS } from '../data/islands.js';

const TAU = Math.PI * 2;
const R = (a = 1, b = 0) => b + Math.random() * (a - b);
const GOLD = ['#fff6d8', '#ffe49a', '#ffffff'];
const pick = (a) => a[(Math.random() * a.length) | 0];
const CAP = 260;

export class Fx {
  constructor() {
    this.ps = [];
    this.trail = [];
    this.next = LANDS.map(() => 0.5);
    this.wind = [];                    // เส้นลมตอนหมุนโลก (พิกัดจอ)
    this.mark = null;                  // กรอบเล็งเป้า { p, w, h, k }
    this.pet = Array.from({ length: 22 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: i < 4 ? R(1, 0.8) : R(0.6, 0.18), r: R(TAU), s: R(1.6, 0.7), c: pick(['#ffb3cf', '#ffc6da', '#ffdfeb', '#fff1d0']) }));   // กลีบหน้าเลนส์ (หน้าแรก)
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

  // ท่าทางชาวบ้าน (villagers.js onFx)
  npc(kind, p) {
    if (kind === 'hit' || kind === 'bonk') {
      this.add({ p: [...p], life: 0.32, s: kind === 'hit' ? 0.95 : 0.6, k: 'boom', c: '#ffd65c', r: R(TAU) });
      this.burst(p, kind === 'hit' ? 8 : 5, 3.4, { up: -0.1, f: (i) => ({ k: 'star', c: i % 2 ? '#fff' : '#ffd65c', s: R(0.2, 0.11), g: -6, d: 1.4, life: R(0.7, 0.4), vr: 2 }) });
    } else if (kind === 'petals') for (let i = 0; i < 4; i++) this.add({ p: [...p], v: [R(1.3, -1.3), R(1.5, 0.7), R(0.9, -0.3)], g: -2.2, d: 1.2, life: R(1.7, 1.1), s: R(0.11, 0.07), k: 'petal', c: pick(['#ffb3cf', '#ffc6da', '#ffdfeb']), r: R(TAU), vr: R(3, -3) });
    else if (kind === 'cast') {
      this.add({ p: [...p], life: 0.7, s: 0.75, k: 'ring', flat: false, c: '#7ff0da' });
      this.add({ p: [...p], v: [R(0.3, -0.3), 0.85, 0], life: 2.4, s: 0.3, k: 'text', x: pick(['あ', 'ก', 'A', '文', 'ฮ', '訳', 'ค']), c: '#1b7f6d', wob: R(TAU) });
      this.burst(p, 7, 1.8, { up: -0.2, f: () => ({ k: 'star', c: pick(['#c9fff2', '#fff', '#ffe49a']), s: R(0.15, 0.08), g: -0.6, d: 1.5, life: R(1.2, 0.7), vr: 2 }) });
    } else if (kind === 'note') this.add({ p: [...p], v: [R(0.6, -0.6), 0.9, 0], life: 1.6, s: 0.26, k: 'text', x: pick(['♪', '♫']), c: pick(['#e0574f', '#c2417e', '#8a5b00']), wob: R(TAU) });
    else if (kind === 'letter') for (let i = 0; i < 3; i++) this.add({ p: [...p], v: [R(1.1, -0.4), R(2.4, 1.7), R(0.6, -0.4)], g: -1.5, d: 0.9, life: R(3.2, 2.4), s: 0.2, k: 'mail', c: '#e8a13c', r: R(0.6, -0.6), vr: R(1.2, -1.2), wob: R(TAU) });
  }

  hello(p) { for (let i = 0; i < 5; i++) this.add({ p: [...p], v: [R(1.6, -1.6), R(1.9, 0.8), R(0.6, -0.6)], g: -2, d: 1, life: R(1, 0.6), s: R(0.16, 0.09), k: 'star', c: pick(GOLD), vr: 1.5 }); }

  // เกาะผุดทะลุเมฆ
  rise(p, r) {
    for (let i = 0; i < 16; i++) { const a = R(TAU); this.add({ p: [p[0] + Math.cos(a) * r * 0.8, p[1] - 0.6, p[2] + Math.sin(a) * r * 0.8], v: [Math.cos(a) * R(6, 2), R(4, 1), Math.sin(a) * R(6, 2)], g: -4, d: 2.2, life: R(1.1, 0.6), s: R(1, 0.5), k: 'puff', c: '#fff' }); }
    this.burst([p[0], p[1] + 2, p[2]], 8, 7, { up: 0.1, f: () => ({ k: 'star', c: pick(GOLD), s: R(0.3, 0.16), g: -6, d: 1 }) });
  }

  // ชีวิตประจำเกาะ — เกาะที่กำลังดูอยู่ถี่กว่า
  ambient(dt, time, pos, focus, shown, cam) {
    LANDS.forEach((isl, i) => {
      this.next[i] -= dt;
      if (this.next[i] > 0 || !shown(i) || (focus && focus !== isl.island)) return;
      const p = pos(i), at = (x, y, z) => [p[0] + x, p[1] + y, p[2] + z], near = focus === isl.island;
      const wait = (a, b) => { this.next[i] = R(b, a) * (near ? 1 : 2.4); }, front = Math.cos(cam.yaw) > -0.15;
      // ★ เกาะละอย่างเดียว ช้าๆ (เจ้าของ: ของลอยเยอะ = รก)
      if (isl.id === 'festival') {                                          // กลีบซากุระร่วงตามลม
        const l = Math.random() < 0.5;
        this.add({ p: at(0.45 + (l ? -1.6 : 1.6) + R(1, -1), R(3.4, 2.6), -1.2 + R(0.9, -0.6)), v: [R(0.75, 0.3), R(-0.3, -0.55), R(0.45, 0)], life: R(6, 4.5), s: R(0.15, 0.10), k: 'petal', c: pick(['#ffb3cf', '#ffc6da', '#ffdfeb']), r: R(TAU), vr: R(1.8, -1.8), wob: R(TAU) });
        wait(0.3, 0.6);
      } else if (isl.id === 'quest') {                                     // แสงวาบเดียวบนหีบสมบัติ
        if (front) this.add({ p: at(2.35 + R(0.55, -0.55), 1.3, 1.8), life: 1.3, s: 0.46, k: 'glint', c: '#fff3c4' });
        wait(2.8, 4.6);
      } else if (isl.id === 'words') {                                      // ตัวอักษรลอยขึ้นจากกองหนังสือ นานๆ ตัว
        this.add({ p: at(-1.55 + R(0.7, -0.7), 3.2, -0.6), v: [R(0.12, -0.12), 0.42, 0], life: 5, s: 0.32, k: 'text', x: pick(['あ', 'ก', 'A', '文', 'ฮ', 'ん', 'ค']), c: '#1b7f6d', wob: R(TAU) });
        wait(2.4, 3.6);
      } else if (isl.id === 'studio') {                                     // โน้ตเพลงลอยจากลำโพงข้างจอบนเรือเหาะ
        this.add({ p: at((Math.random() < 0.5 ? -1 : 1) * 3.1, 2.4, -0.9), v: [0.22, 0.45, 0.05], life: 4.5, s: 0.34, k: 'text', x: pick(['♪', '♫']), c: '#e0574f', wob: R(TAU) });
        wait(2.4, 3.6);
      } else if (isl.id === 'market') {                                     // ดาวระยิบเหนือกล้องส่องดาว
        this.add({ p: at(-0.75 + R(2.4, -2.4), R(6, 4.6), -1 + R(1.4, -1.4)), life: 1.6, s: R(0.42, 0.26), k: 'glint', c: '#ffe9a8' });
        wait(1.4, 2.6);
      } else if (isl.id === 'home') {                                       // จดหมายพับปลิวจากตู้ไปรษณีย์
        if (front) this.add({ p: at(-3.0, 1.9, 1.7), v: [R(0.5, -0.7), 1.25, R(0.7, 0.2)], g: -0.13, d: 0.12, life: 5, s: 0.25, k: 'mail', c: '#e8a13c', r: R(0.25, -0.25), vr: R(0.25, -0.25), wob: R(TAU) });
        wait(4, 6.5);
      } else wait(9, 9);
    });
  }

  // ประกายตามหลังมังกร
  dragon(dt, p) { if (Math.random() < dt * 2.2) this.add({ p: [p[0] + R(0.8, -0.8), p[1] + R(0.4, -0.6), p[2] + R(0.8, -0.8)], v: [0, R(-0.15, -0.5), 0], life: R(2.2, 1.4), s: R(0.24, 0.14), k: 'star', c: pick(GOLD), vr: 0.8 }); }

  // สไลด์ในการ์ดเปลี่ยน → วัตถุในฉากพ่นประกายสีของตัวเอง
  present(p, col) {
    this.add({ p: [...p], life: 0.6, s: 1.7, k: 'ring', flat: false, c: col });
    this.burst(p, 12, 3.6, { up: -0.1, f: (i) => ({ k: i % 3 ? 'star' : 'dot', c: i % 2 ? col : pick(GOLD), s: i % 3 ? R(0.2, 0.12) : R(0.09, 0.05), g: -5, d: 1.6, life: R(1, 0.6), vr: 1.5 }) });
  }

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

  // ของหน้าเลนส์: เส้นลมตอนหมุนโลก (หมุนแรง = ถี่และยาว) + กลีบซากุระหน้าแรก (ใกล้ = ใหญ่ เบลอ เร็ว)
  lens(cam, hero) {
    const v = cam.spinV, a = Math.min(1, Math.max(0, Math.abs(v) - 0.9) / 2.4), now = performance.now(), dt = Math.min(0.05, (now - (this.wt || now)) / 1000); this.wt = now;
    if (a > 0.03 && Math.random() < a * dt * 26 && this.wind.length < 12) this.wind.push({ x: R(1.1, -0.1) * cam.w, y: Math.random() < 0.5 ? R(0.3) * cam.h : R(1, 0.68) * cam.h, l: R(0.34, 0.16) * cam.w, w: R(1.5, 0.7), t: 0, s: R(1.3, 0.8), c: R(40, -40) });
    for (const q of this.wind) { q.t += dt * 1.8; q.x -= v * q.s * dt * cam.w * 0.55; }
    this.wind = this.wind.filter((q) => q.t < 1);
    if (hero > 0.02) for (const q of this.pet) {
      q.x += dt * (0.035 + 0.10 * q.z); q.y += dt * (0.018 + 0.05 * q.z) + 0.0007 * Math.sin(now / 900 + q.r * 3); q.r += dt * q.s;
      if (q.x > 1.06 || q.y > 1.06) { if (Math.random() < 0.6) { q.x = -0.05; q.y = R(0.8, -0.1); } else { q.y = -0.05; q.x = R(0.8, -0.1); } }
    }
  }
}
