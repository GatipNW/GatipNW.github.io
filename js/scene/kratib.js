// ============================================
// kratib.js — ท่าทางของกระติ๊บ 3D (รูปทรงอยู่ใน three/lands.js)
//   ย่อเก็บแรง → พุ่ง+ตีลังกา → ลงพื้นบี้แล้วเด้งคืน (สปริง) · อยู่เฉยก็หายใจ/กระโดดเล่น/ชะโงก/โบกมือ
//   ★ ทุกค่าท่าทางวิ่งผ่านตัวกรอง (สปริง/หน่วง) ห้ามเซ็ตตรงๆ — เซ็ตตรง = เฟรมกระชากตอนเปลี่ยนท่า
// ============================================
// จุดยืนบนแต่ละเกาะ (พิกัดของเกาะ) — ต้องไม่ทับวัตถุ และชาวบ้านจะเว้นที่ตรงนี้ให้
export const STAND = {
  arcade: [-1.4, 3.1], quest: [0.0, 2.75], market: [-1.55, 2.65], festival: [0.4, 3.0],
  library: [-1.15, 3.2], words: [0.75, 2.3], studio: [-0.7, 1.85], home: [0.1, 2.4],
};
export const KR_SCALE = 0.8;
const CROUCH = 190;
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const TAU = Math.PI * 2;

export class Kratib {
  constructor(ground) {
    this.ground = ground;          // (land id) → จุดยืนในโลกตอนนี้
    this.island = 'home';
    this.jump = null;              // { from, t(ms), air(ms), h, dir, fall }
    this.look = [0, 0]; this.want = [0, 0];
    this.pos = [0, 0, 0];
    this.rest();
  }

  // ท่ายืนนิ่งพร้อมถ่ายภาพ
  rest() {
    this.jump = null; this.idleT = 0; this.cheerT = 9;
    this.sq = 1; this.sqV = 0; this.face = 0; this.turn = 0; this.lid = 0.09; this.wave = 0.5;
    this.flip = [0, 0, 0];
    this.h1 = [-0.42, 0.84, 0.98]; this.h2 = [1.02, 1.3, 0.75];
    this.pos = this.ground(this.island);
  }

  get airborne() { return !!this.jump && this.jump.t > 0; }

  goTo(id, instant) {
    if (id === this.island) { this.cheer(); return; }
    this.island = id;
    if (instant) { this.jump = null; this.pos = this.ground(id); return; }
    const to = this.ground(id), dx = to[0] - this.pos[0], dz = to[2] - this.pos[2], d = Math.hypot(dx, dz) || 1;
    this.jump = { from: [...this.pos], t: this.airborne ? 0 : -CROUCH, air: 700 + d * 30, h: 3.4 + d * 0.16, dir: [dx / d, dz / d], turns: d > 14 ? 2 : 1 };
  }

  // หล่นจากฟ้าลงเกาะ (ตอนเปิดเว็บ)
  drop(ms) { const g = this.ground(this.island); this.jump = { from: [g[0], g[1] + 15, g[2]], t: 0, air: ms, h: 0, dir: [0, 1], turns: 1, fall: true }; this.onLaunch?.(true); }

  cheer() { if (!this.jump) { this.cheerT = 0; this.sqV -= 3.2; } }

  step(dt, time, camYaw = 0) {
    const g = this.ground(this.island), f = (r) => 1 - Math.exp(-dt * r);
    let y = 0, sqTo = 1 + 0.02 * Math.sin(time * 4.2), lidTo = 0.09 + 0.02 * Math.sin(time * 2.1), waveTo = 0.5 + 0.5 * Math.sin(time * 1.3), up = 0;
    this.cheerT += dt;
    const j = this.jump;
    if (j) {
      const was = j.t;
      j.t += dt * 1000;
      if (j.t < 0) {                                   // ย่อเก็บแรง
        this.pos = j.from; sqTo = 0.62; lidTo = 0; waveTo = 0;
      } else {
        if (was <= 0 && !j.fall) { this.sqV = 5.5; this.onLaunch?.(false); }
        const k = Math.min(1, j.t / j.air), e = j.fall ? k * k : k;
        this.pos = [mix(j.from[0], g[0], e), mix(j.from[1], g[1], e) + j.h * 4 * k * (1 - k), mix(j.from[2], g[2], e)];
        sqTo = 1 + 0.16 * Math.abs(1 - 2 * k) ** 1.5;  // ยืดตอนพุ่งขึ้น/ดิ่งลง
        this.flip = [j.dir[0], j.dir[1], -smooth(Math.min(1, k * 1.12)) * TAU * j.turns];
        lidTo = 0.1 + 0.24 * Math.sin(k * Math.PI); up = 1;
        if (k >= 1) {
          this.jump = null; this.flip = [0, 0, 0]; this.idleT = 0; this.cheerT = 9;
          this.sqV = -7.5;                             // บี้ลงพื้นแล้วปล่อยให้สปริงเด้งคืนเอง
          this.onLand?.();
        }
      }
    } else {
      this.idleT += dt;
      const b = this.idleT % 3.6 - 2.6;                // กระโดดเล่นเองเป็นระยะ (เริ่มนับใหม่ทุกครั้งที่ลงพื้น)
      if (b > 0 && b < 0.6) { const k = b / 0.6; y = 0.45 * 4 * k * (1 - k); sqTo += 0.1 * Math.abs(1 - 2 * k); }
      else if (b > -0.16 && b <= 0) sqTo = 0.82;
      if (this.wasIdleAir && !(b > 0 && b < 0.6)) this.sqV = -3;
      this.wasIdleAir = b > 0 && b < 0.6;
      if (this.idleT % 7.2 > 4.6 && this.idleT % 7.2 < 6) lidTo += 0.2 * Math.sin(((this.idleT % 7.2) - 4.6) / 1.4 * Math.PI);
      if (this.cheerT < 1.1) { const k = this.cheerT / 1.1; y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.8 * (1 - k * 0.45); lidTo = 0.24; waveTo = 1; up = 1; }
      this.pos = [g[0], g[1] + y, g[2]];
    }
    // สปริงบี้/ยืด — ซอยย่อยให้เสถียรแม้เฟรมยาว
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.006) {
      const h = Math.min(0.006, left);
      this.sqV += ((sqTo - this.sq) * 330 - this.sqV * 15) * h;
      this.sq += this.sqV * h;
    }
    this.sq = Math.max(0.55, Math.min(1.4, this.sq));
    // หันหน้าหาคนดูเสมอ ไม่ว่าหมุนฉากไปมุมไหน
    this.face += Math.atan2(Math.sin(camYaw - this.face), Math.cos(camYaw - this.face)) * f(6);
    this.turn += ((this.cheerT < 0.9 ? TAU : 0) - this.turn) * f(7);
    if (this.cheerT >= 0.9 && this.turn > Math.PI) this.turn -= TAU;
    this.look = this.look.map((v, i) => mix(v, this.want[i], f(9)));
    this.yaw = this.face + this.turn + 0.16 * Math.sin(time * 0.9) + this.look[0] * 2.6;
    this.lid = mix(this.lid, lidTo, f(14));
    this.wave = mix(this.wave, waveTo, f(10));
    const w = Math.max(0, this.wave - 0.55) * 1.4;
    const h2 = up ? [1.05, 1.5 + 0.1 * Math.sin(time * 15), 0.55] : [1.02 + 0.12 * Math.sin(time * 9) * w, 0.92 + 0.62 * Math.min(1.2, w * 1.6), 0.82 - 0.2 * w];
    const h1 = up ? [-1.05, 1.5 + 0.1 * Math.sin(time * 15 + 1), 0.55] : [-0.42 + 0.05 * Math.sin(time * 2.3), 0.84 + 0.07 * Math.sin(time * 3.1), 0.98];
    this.h1 = this.h1.map((v, i) => mix(v, h1[i], f(13)));
    this.h2 = this.h2.map((v, i) => mix(v, h2[i], f(13)));
  }
}
