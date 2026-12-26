// ============================================
// villagers.js — ชาวบ้านไวนิล 1 คน + สไลม์ 1 ตัวต่อเกาะ: เดินเล่น/กระโดดดึ๋ง หยุดพัก หันมาทักคนดู (รูปทรง = chibi()/slime() ใน islands.frag.js)
//   ช่อง 0 = คน · 1 = สไลม์ · ไม่มี pathfinding: สุ่มจุดหมายที่เส้นตรงไปถึงโดยไม่ชนวัตถุ (OBJECTS + DECOR + น้ำตก + ที่ยืนกระติ๊บ)
// ============================================
import { ISLANDS, OBJECTS, DECOR, FALLS } from '../data/islands.js';
import { STAND } from './kratib.js';

const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
// [แบบ (ดู chibi()): 0=นักเขียนกิลด์ 1=พิธีกรซากุระ 2=นักเรียนเวท 3=เด็กเห็ด 4=บุรุษไปรษณีย์, -, สีผม, สีชุด, จุดประจำ?]
//   ★ ห้ามผมทอง+ชุดเขียว
const CAST = {
  arcade: [[0, 0, '#8a4a33', '#3f86d8']],
  festival: [[1, 0, '#4b3350', '#f08fb0', [2.1, -0.35, 0.5]]],
  library: [[2, 0, '#c9c3e6', '#2f9d8c']],
  studio: [[3, 0, '#f3cfae', '#f2766a']],
  home: [[4, 0, '#6e4530', '#f0a93a']],
};
// สไลม์ [ของบนหัว 0=ต้นอ่อน 1=มงกุฎ, สี]
const SLIMES = {
  arcade: [[1, '#5cc3f2']], festival: [[0, '#f79abb']], library: [[0, '#5fd3b4']], studio: [[0, '#ff9484']], home: [[0, '#ffc75a']],
};
const SPEED = 0.75, WAIT = [1.2, 3.6];
const rnd = (a, b) => a + Math.random() * (b - a);
const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;

export class Villagers {
  constructor() {
    this.isl = ISLANDS.map((isl, i) => {
      const list = [];
      [...CAST[isl.id], ...SLIMES[isl.id].map(([top, c]) => [top, 0, c, c, null, true])].forEach(([hat, item, hair, cloth, post, slime], n) => {
        const v = { slime: !!slime, sq: 1, sqV: 0, t: 0, hat, item, hair: lin(hair), cloth: lin(cloth), y: post ? post[2] : 0, post: !!post, yaw: 0, swing: 0, ph: n * 1.7, amp: 0, wave: 0, state: 'wait', left: rnd(0.2, 2.5), hop: 9 };
        if (post) [v.x, v.z] = post;
        else for (let k = 0, best = -1; k < 60; k++) {      // เกิดตรงที่เดินต่อได้หลายทาง (ไม่ติดซอก) และไม่เบียดคนอื่น
          let p; do p = this.spot(isl); while (!this.free(isl, i, ...p, 0.05));
          const c = { x: p[0], z: p[1] }; let s = list.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 1.3) ? 12 : 0;
          for (let q = 0; q < 24; q++) s += this.clear(isl, i, c, ...this.spot(isl)) ? 1 : 0;
          if (s > best) { best = s; v.x = c.x; v.z = c.z; }
        }
        list.push(v);
      });
      const F = (n) => new Float32Array(n * 2);
      return { isl, i, list, V: F(4).fill(99), A: F(4), H: F(3), O: F(3) };
    });
    this.write(0);
  }

  spot(isl) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (isl.r - 0.95); return [Math.cos(a) * r, Math.sin(a) * r]; }

  // m = ระยะเผื่อ (วางแผนเดินเผื่อไว้นิด จะได้ไม่เฉี่ยวมุม)
  free(isl, i, x, z, m = 0) {
    if (Math.hypot(x, z) > isl.r - 0.8 - m) return false;
    const s = STAND[isl.id];
    if (Math.hypot(x - s[0], z - s[1]) < 1.1 + m) return false;
    const w = FALLS[i];                                   // แอ่งน้ำ + ลำธาร
    if (x * w[0] + z * w[1] > w[3] - w[2] - 0.35 - m && Math.abs(x * w[1] - z * w[0]) < w[2] + 0.4 + m) return false;
    if (DECOR[i].some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.35 + m)) return false;
    return !OBJECTS.some((o) => { const s = o.solid || [...o.at, o.box[0], o.box[2]]; return o.island === isl.id && Math.abs(x - s[0]) < s[2] + 0.38 + m && Math.abs(z - s[1]) < s[3] + 0.38 + m; });
  }

  // เส้นตรงจาก v ไป (x,z) เดินได้ตลอดทางไหม
  clear(isl, i, v, x, z) {
    const d = Math.hypot(x - v.x, z - v.z), n = Math.ceil(d / 0.12);
    if (d < 0.8 || d > 5) return false;
    for (let q = 1; q <= n; q++) if (!this.free(isl, i, v.x + (x - v.x) * q / n, v.z + (z - v.z) * q / n, q < n && q * 0.12 < 0.3 ? 0 : 0.05)) return false;
    return true;
  }

  // ทุกคนบนเกาะโบกมือต้อนรับ (กระติ๊บมาถึง / ผู้ชมเลือกเกาะ)
  greet(id) { const g = this.isl.find((x) => x.isl.id === id); g?.list.forEach((v, n) => { v.state = 'wave'; v.left = 2.6 + n * 0.25; v.hop = -n * 0.12; }); }
  hello(i, n) { const v = this.isl[i].list[n]; v.state = 'wave'; v.left = 2.4; v.hop = 0; }

  step(dt, camYaw) {
    const f = (r) => 1 - Math.exp(-dt * r);
    for (const g of this.isl) for (const v of g.list) {
      v.left -= dt; v.hop += dt;
      let go = 0;
      if (v.state === 'walk') {
        const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz);
        // มีคนขวางข้างหน้า → หยุดทักทาย ไม่เดินทะลุกัน
        const near = g.list.some((o) => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 0.95 && (o.x - v.x) * dx + (o.z - v.z) * dz > 0);
        if (d < 0.06 || near) { v.state = Math.random() < 0.45 ? 'wave' : 'wait'; v.left = v.state === 'wave' ? 2.2 : rnd(...WAIT); }
        else if (v.slime) {                                  // สไลม์: ย่อ 0.28 วิ → ดีดตัว 0.5 วิ (เคลื่อนที่เฉพาะตอนลอย)
          v.t = (v.t + dt) % 0.95; const s = v.t > 0.28 && v.t < 0.78 ? Math.min(d, 1.5 * dt) : 0;
          v.x += dx / d * s; v.z += dz / d * s; v.yaw = turn(v.yaw, Math.atan2(dx, dz), f(8));
        } else { const s = Math.min(d, SPEED * dt); v.x += dx / d * s; v.z += dz / d * s; v.yaw = turn(v.yaw, Math.atan2(dx, dz), f(8)); go = 1; }
      } else {
        v.yaw = turn(v.yaw, camYaw, f(v.state === 'wave' ? 9 : 2.5));
        if (v.left <= 0) {
          v.state = Math.random() < (v.post ? 0.6 : 0.3) ? 'wave' : 'wait'; v.left = v.state === 'wave' ? 2.2 : rnd(...WAIT);
          if (!v.post && v.state === 'wait') for (let k = 0; k < 40; k++) {
            const [x, z] = this.spot(g.isl);
            if (this.clear(g.isl, g.i, v, x, z)) { v.tx = x; v.tz = z; v.state = 'walk'; break; }
          }
        }
      }
      if (v.slime) {
        const was = v.t; if (v.state !== 'walk' && v.t) v.t = v.t + dt < 0.95 ? v.t + dt : 0;
        const air = v.t > 0.28 && v.t < 0.78, to = air ? 1.16 : v.t > 0.02 && v.t <= 0.28 ? 0.74 : 1 + 0.05 * Math.sin(v.ph);
        if (was < 0.78 && v.t >= 0.78) v.sqV = -4.5;          // แผละตอนลงพื้น แล้วสปริงเด้งคืน
        for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) { const h = Math.min(0.008, left); v.sqV += ((to - v.sq) * 260 - v.sqV * 11) * h; v.sq += v.sqV * h; }
        v.sq = Math.max(0.6, Math.min(1.35, v.sq));
      }
      v.amp += (go - v.amp) * f(10);
      v.ph += dt * (go ? 9.5 : 3);
      v.wave += ((v.state === 'wave' ? 1 : 0) - v.wave) * f(9);
    }
    this.write(camYaw);
  }

  write() {
    for (const g of this.isl) g.list.forEach((v, n) => {
      if (v.slime) {
        const k = v.t > 0.28 && v.t < 0.78 ? (v.t - 0.28) / 0.5 : 0, j = v.hop > 0 && v.hop < 0.5 ? v.hop / 0.5 : 0;
        g.V.set([v.x, v.y + 1.9 * k * (1 - k) + 3 * j * (1 - j), v.z, v.yaw], n * 4); g.A.set([v.sq, 0, v.hat, 0], n * 4);
        g.H.set(v.hair, n * 3); g.O.set(v.cloth, n * 3); return;
      }
      const h = v.hop > 0 && v.hop < 0.45 ? 4 * 0.38 * (v.hop / 0.45) * (1 - v.hop / 0.45) : 0;
      g.V.set([v.x, v.y + h + Math.abs(Math.sin(v.ph)) * 0.06 * v.amp + (v.post ? Math.abs(Math.sin(v.ph * 1.4)) * 0.07 : 0), v.z, v.yaw], n * 4);
      g.A.set([Math.sin(v.ph) * v.amp, v.wave, v.hat, v.item], n * 4);
      g.H.set(v.hair, n * 3); g.O.set(v.cloth, n * 3);
    });
  }
}
