// ============================================
// villagers.js — ชาวบ้านไวนิล ไม่เกิน 1 คน + สไลม์ 1 ตัวต่อเกาะ: เดินเล่น/กระโดดดึ๋ง หยุดพัก หันมาทักคนดู (รูปทรง = chibi()/slime() ใน three/actors.js)
//   ช่อง 0 = คน · 1 = สไลม์ (2 = ว่าง) · ไม่มี pathfinding: สุ่มจุดหมายที่เส้นตรงไปถึงโดยไม่ชนวัตถุ (OBJECTS + DECOR + ที่ยืนกระติ๊บ)
// ============================================
import { LANDS, OBJECTS, DECOR } from '../data/islands.js';
import { STAND } from './kratib.js';

const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
// [แบบ = ท่ากับของในมือ (0 แฟ้มเควสต์ · 1 ไม้กวาด · 2 คทา · 3 เต้น · 4 จดหมาย · 5 อัศวิน · 6 กล้องดูดาว), สัตว์ (SP ใน actors.js), สีชุด, จุดประจำ?]
//   ★ สีชุดต้องตัดกับสีเกาะ (รอบ 14: เดิมกลืนกับฉาก)
const CAST = {   // ตาม LANDS · เกาะภาษามีแต่สไลม์
  arcade: [0, 'fox', '#2f62d9', [0.35, 1.85, 0]],
  quest: [5, 'bear', '#2b57c0', [-2.45, 1.75, 0]],
  market: [6, 'penguin', '#ffffff', [0.15, 2.35, 0]],
  festival: [1, 'bunny', '#3f6fd8', [2.75, 0.4, 0.5]],
  library: [2, 'cat', '#e0453f', [1.35, 2.5, 0]],   // ประจำข้างประตู ไม่ให้กระติ๊บยืนบัง
  studio: [3, 'hamster', '#26357e', [-3.1, 1.35, 0]],
  home: [4, 'shiba', '#2a52b8'],
};
// สไลม์ [ของบนหัว 0=ต้นอ่อน 1=มงกุฎ, สี]
const SLIMES = { quest: [1, '#5cc3f2'], words: [0, '#7fd66b'] };
const DUEL = [-0.95, 1.75];             // ที่ยืนของสไลม์คู่ซ้อมอัศวิน (อัศวินยืนตาม CAST)
const SPEED = 0.75, WAIT = [1.2, 3.6];
const rnd = (a, b) => a + Math.random() * (b - a);
const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;

export class Villagers {
  constructor() {
    this.onFx = null;                   // (ชนิด, เกาะ, [x,y,z ในเกาะ]) → scene ส่งต่อให้ fx.js
    this.isl = LANDS.map((isl, i) => {
      const list = [];
      const who = CAST[isl.id], sl = SLIMES[isl.id];
      [who && [0, who[0], who[1], who[2], who[3], false], sl && [1, sl[0], '', sl[1], null, true]].filter(Boolean).forEach(([slot, hat, sp, cloth, post, slime]) => {
        const n = slot;
        const v = { slot, slime, sq: 1, sqV: 0, t: 0, hat, sp, hair: [1, 1, 1], cloth: lin(cloth), y: post ? post[2] : 0, post: !!post, yaw: 0, swing: 0, ph: n * 1.7, amp: 0, act: 0, actT: 0, hurt: 0, kx: 0, beat: 0, wave: 0, state: 'wait', left: rnd(0.2, 2.5), hop: 9 };
        if (slime && isl.id === 'quest') { [v.x, v.z] = DUEL; v.post = true; v.sparring = true; }
        else if (post) [v.x, v.z] = post;   // ประจำจุด
        else for (let k = 0, best = -1; k < 60; k++) {      // เกิดตรงที่เดินต่อได้หลายทาง (ไม่ติดซอก) และไม่เบียดคนอื่น
          let p; do p = this.spot(isl); while (!this.free(isl, i, ...p, 0.05));
          const c = { x: p[0], z: p[1] }; let s = list.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 1.3) ? 12 : 0;
          for (let q = 0; q < 24; q++) s += this.clear(isl, i, c, ...this.spot(isl)) ? 1 : 0;
          if (s > best) { best = s; v.x = c.x; v.z = c.z; }
        }
        list.push(v);
      });
      const F = (n) => new Float32Array(n * 3);
      return { isl, i, list, V: F(4).fill(99), A: F(4), H: F(3), O: F(3) };
    });
    this.write(0);
  }

  spot(isl) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (isl.r - 0.95); return [Math.cos(a) * r, Math.sin(a) * r]; }

  // m = ระยะเผื่อ (วางแผนเดินเผื่อไว้นิด จะได้ไม่เฉี่ยวมุม)
  free(isl, i, x, z, m = 0) {
    if (isl.ship ? Math.hypot(x / 4.6, z / 2.5) > 1 - m * 0.3 : Math.hypot(x, z) > isl.r - 0.8 - m) return false;
    const s = STAND[isl.id];
    if (Math.hypot(x - s[0], z - s[1]) < 1.1 + m) return false;
    if (DECOR[i].some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.35 + m)) return false;
    return !OBJECTS.some((o) => { const s = o.solid || [...o.at, o.box[0], o.box[2]]; return o.land === isl.id && Math.abs(x - s[0]) < s[2] + 0.38 + m && Math.abs(z - s[1]) < s[3] + 0.38 + m; });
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
  hello(i, n) { const v = this.isl[i].list[n]; v.state = 'wave'; v.left = 3.2; v.hop = 0; }

  // อัศวินซ้อมดาบกับสไลม์: ตั้งท่า → เงื้อ → ฟาด (สไลม์กระเด็น) → สไลม์กระโดดกลับ · ทุก 3 ดาบสไลม์เอาคืน 1 ที · ครบ 4 ดาบพักโบกมือ
  duel(g, dt, camYaw, f) {
    const k = g.list.find((v) => v.hat === 5 && !v.slime), s = g.list.find((v) => v.sparring);
    if (!k || !s) return;
    const D = g.duel || (g.duel = { t: 0, n: 0, rest: 1 }), rest = k.state === 'wave' || s.state === 'wave' || D.rest > 0;
    if (rest) { D.rest -= dt; D.t = 0; k.act += (0 - k.act) * f(8); k.kx += (0 - k.kx) * f(6); s.kx += (0 - s.kx) * f(6); return false; }
    const was = D.t; D.t += dt;
    const at = (x) => was < x && D.t >= x, T = D.t, back = D.n % 3 === 2;
    const aim = T < 0.55 ? 1.75 : T < 0.95 ? 2.95 : T < 1.45 ? 0.95 : 1.75;
    k.act += (aim - k.act) * f(T >= 0.95 && T < 1.45 ? 34 : 11);
    k.kx += ((T >= 0.9 && T < 1.3 ? 0.42 : back && T > 2.45 && T < 2.9 ? -0.45 : 0) - k.kx) * f(T >= 0.9 && T < 1.3 ? 22 : 7);
    if (at(1.0)) { s.hurt = 0.75; s.sqV = -7; s.hop = 0; this.onFx?.('hit', g.i, [s.x - 0.1, 0.62, s.z + 0.2]); }
    s.kx += ((T >= 1.0 && T < 1.75 ? 1.05 : back && T > 2.15 && T < 2.6 ? -0.72 : 0) - s.kx) * f(T >= 1.0 && T < 1.5 ? 13 : 7);
    if (at(1.85) || at(2.15)) s.hop = 0;
    if (back && at(2.42)) { k.hop = 0; s.sqV = -4; this.onFx?.('bonk', g.i, [k.x + 0.35, 0.95, k.z + 0.2]); }
    if (T > 3.1) { D.t = 0; D.n++; if (D.n % 4 === 0) { D.rest = 5; k.state = 'wave'; k.left = 2.6; k.hop = 0; } }
    k.yaw = turn(k.yaw, Math.PI / 2 - 0.62, f(9)); s.yaw = turn(s.yaw, -Math.PI / 2 + 0.55, f(9));   // หันหากัน เฉียงให้คนดูเห็นหน้า
    return true;
  }

  step(dt, camYaw) {
    const f = (r) => 1 - Math.exp(-dt * r);
    for (const g of this.isl) { const fight = this.duel(g, dt, camYaw, f); for (const v of g.list) {
      v.left -= dt; v.hop += dt; v.hurt = Math.max(0, v.hurt - dt); v.actT += dt;
      let go = 0;
      const duelist = v.sparring || (v.hat === 5 && !v.slime);
      if (!duelist) this.busyWork(g, v, dt, f);
      if (duelist && fight) { /* ท่าทางมาจาก duel() */ }
      else if (v.state === 'walk') {
        const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz);
        // มีคนขวางข้างหน้า → หยุดทักทาย ไม่เดินทะลุกัน
        const near = g.list.some((o) => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 0.95 && (o.x - v.x) * dx + (o.z - v.z) * dz > 0);
        if (d < 0.06 || near) { v.state = Math.random() < 0.45 ? 'wave' : 'wait'; v.left = v.state === 'wave' ? 2.2 : rnd(...WAIT); }
        else if (v.slime) {                                  // สไลม์: ย่อ 0.28 วิ → ดีดตัว 0.5 วิ (เคลื่อนที่เฉพาะตอนลอย)
          v.t = (v.t + dt) % 0.95; const s = v.t > 0.28 && v.t < 0.78 ? Math.min(d, 1.5 * dt) : 0;
          v.x += dx / d * s; v.z += dz / d * s; v.yaw = turn(v.yaw, Math.atan2(dx, dz), f(8));
        } else { const s = Math.min(d, SPEED * dt); v.x += dx / d * s; v.z += dz / d * s; v.yaw = turn(v.yaw, Math.atan2(dx, dz), f(8)); go = 1; }
      } else {
        v.yaw = turn(v.yaw, camYaw + (v.lean || 0), f(v.state === 'wave' ? 9 : 4));
        if (v.left <= 0) {
          const r = Math.random(), can = v.state !== 'act' && !duelist;
          v.state = can && r < 0.42 ? 'act' : r < 0.52 ? 'wave' : 'wait'; v.left = v.state === 'act' ? rnd(5, 8) : v.state === 'wave' ? 2.2 : rnd(...WAIT); v.actT = 0; v.beat = 0;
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
    } }
    this.write(camYaw);
  }

  // กิจกรรมประจำตัว: ชูแฟ้มเควสต์ · กวาดกลีบซากุระ · ร่ายเวท · เต้นหน้ากล้อง · โปรยจดหมาย · สไลม์กระโดดหมุนตัว
  busyWork(g, v, dt, f) {
    const on = v.state === 'act', t = v.actT, every = (p) => { if (on && t > v.beat) { v.beat += p; return true; } return false; };
    v.lean = 0;
    if (v.slime) { if (on && every(1.05)) { v.hop = 0; v.sqV = 3; } if (on) v.lean = Math.floor(t / 1.05) * Math.PI / 2 * (t < 4.2 ? 1 : 0); return; }
    const side = [Math.cos(v.yaw), -Math.sin(v.yaw)], out = (x, y, z) => [v.x + side[0] * x + Math.sin(v.yaw) * z, v.y + y, v.z + side[1] * x + Math.cos(v.yaw) * z];
    let to = 0;
    if (v.hat === 0) { to = on ? 0.5 + 0.5 * Math.sin(t * 2.6) : 0; }
    else if (v.hat === 1) { to = v.state === 'wave' ? 0 : Math.sin(v.ph * 1.15); v.lean = v.state === 'wave' ? 0 : 0.35 * Math.sin(v.ph * 0.38); if (on && every(0.55)) this.onFx?.('petals', g.i, out(-0.1, 0.12, 0.7)); }
    else if (v.hat === 2) { to = on ? 1 : 0; if (every(1.15)) this.onFx?.('cast', g.i, out(0.55, 1.35, 0.55)); }
    else if (v.hat === 3) { to = on ? 1 : 0; if (on) v.lean = 0.55 * Math.sin(t * 3.5); if (every(0.45)) { v.hop = 0.12; if (Math.round(v.beat / 0.45) % 3 === 0) this.onFx?.('note', g.i, out(0, 1.75, 0.2)); } }
    else if (v.hat === 4) { to = on && t % 1.7 < 1.05 ? 1 : 0; if (on && every(1.7)) v.toss = true; if (v.toss && t % 1.7 >= 1.05) { v.toss = false; this.onFx?.('letter', g.i, out(0.45, 1.5, 0.4)); } }
    else if (v.hat === 6) { to = on ? 1 : 0; if (on) v.lean = 0.5 * Math.sin(t * 0.9); if (every(1.6)) this.onFx?.('cast', g.i, out(0, 1.9, 0.9)); }
    v.act += (to - v.act) * f(v.hat === 1 ? 14 : 9);
  }

  write() {
    for (const g of this.isl) g.list.forEach((v) => { const n = v.slot;
      if (v.slime) {
        const k = v.t > 0.28 && v.t < 0.78 ? (v.t - 0.28) / 0.5 : 0, j = v.hop > 0 && v.hop < 0.5 ? v.hop / 0.5 : 0;
        g.V.set([v.x + v.kx, v.y + 1.9 * k * (1 - k) + 3 * j * (1 - j), v.z, v.yaw], n * 4); g.A.set([v.sq, v.hurt > 0 ? 1 : 0, v.hat, 0], n * 4);
        g.H.set(v.hair, n * 3); g.O.set(v.cloth, n * 3); return;
      }
      const h = v.hop > 0 && v.hop < 0.45 ? 4 * 0.38 * (v.hop / 0.45) * (1 - v.hop / 0.45) : 0;
      g.V.set([v.x + v.kx, v.y + h + Math.abs(Math.sin(v.ph)) * 0.06 * v.amp + (v.hat === 0 ? Math.abs(Math.sin(v.ph * 1.4)) * 0.05 : 0), v.z, v.yaw], n * 4);
      g.A.set([Math.sin(v.ph) * v.amp, v.wave, v.hat, v.act], n * 4);
      g.H.set(v.hair, n * 3); g.O.set(v.cloth, n * 3);
    });
  }
}
