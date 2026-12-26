// ============================================
// camera.js — กล้องของฉากเกาะ: จัดเฟรมให้พอดีพื้นที่ว่างเอง · tween · หมุนรอบ 360° · ซูม · project/ray
//   ★ สูตร basis (ww/uu/vv) ต้องเหมือนใน main() ของ islands.frag.js เป๊ะ — ป้าย HTML กับการคลิกพึ่งมัน
//   look(view) = มองกลุ่มจุดให้พอดีกรอบ → จัดเฟรมใหม่ทุกครั้งที่หมุน เกาะจึงไม่หลุดจอไม่ว่าหันมุมไหน
//   goTo(v)    = วางกล้องตรงๆ (ภาพนิ่ง / ถ่าย poster)
// ============================================
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const glide = (t) => 1 - (1 - t ** 1.35) ** 3.2;   // ออกตัวมีน้ำหนัก แล้วค่อยๆ ร่อนเข้าที่
const TAU = Math.PI * 2;

export class SceneCamera {
  constructor() {
    this.fl = 3.4;
    this.w = 1; this.h = 1;
    this.v = { ta: [0, 0, 0], dist: 30, pitch: 0.56, off: [0, 0] };
    this.sway = 0;
    this.view = null;                          // { points, rect, pitch }
    this.yaw = this.dp = 0; this.zoom = 1;     // ค่าปัจจุบัน (วิ่งตามค่าเป้าแบบนุ่ม)
    this.yawT = this.dpT = 0; this.zoomT = 1;  // ค่าเป้า — ลาก/ปุ่มหมุน/ล้อเมาส์แก้ตัวนี้
    this.tw = null;
    this.vel = { yaw: 0, dp: 0, zoom: 0 };     // ความเร็วของสปริง (หมุนแล้วมีน้ำหนัก ไม่ใช่วิ่งเข้าหาเป้าทื่อๆ)
    this.drag = []; this.fling = 0;            // ปล่อยมือกลางการลาก = โลกหมุนต่อแล้วค่อยหยุด
    this.bob = this.arc = 0; this.calm = false;   // หายใจขึ้นลง · เหวี่ยงโค้งตอนเดินทาง · reduced-motion
    globalThis.addEventListener?.('pointerup', () => {
      const now = performance.now(), d = this.drag.filter((q) => now - q[0] < 90); this.drag.length = 0;
      if (d.length > 2 && !this.calm) this.fling = clamp(d.reduce((s, q) => s + q[1], 0) / 0.09, -3.2, 3.2);
    }, { passive: true, capture: true });
    this.spinV = this.push = 0;                // ความเร็วหมุน (rad/s) · แรงถอยกล้อง 0–1
    this.update();
  }

  setViewport(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.key = ''; }

  // คำนวณ ro + basis จากค่าปัจจุบัน (เรียก 1 ครั้งต่อเฟรม)
  update(v = this.v, yaw = this.sway + this.arc + this.yaw, pitch = v.pitch + this.bob) {
    const cp = Math.cos(pitch);
    this.ro = [
      v.ta[0] + v.dist * Math.sin(yaw) * cp,
      v.ta[1] + v.dist * Math.sin(pitch),
      v.ta[2] + v.dist * Math.cos(yaw) * cp,
    ];
    this.ww = norm(sub(v.ta, this.ro));
    this.uu = norm([-this.ww[2], 0, this.ww[0]]);
    const { ww, uu } = this;
    this.vv = [uu[1] * ww[2] - uu[2] * ww[1], uu[2] * ww[0] - uu[0] * ww[2], uu[0] * ww[1] - uu[1] * ww[0]];
    this.off = v.off;
  }

  // จุดในโลก → [x, y (CSS px), ความลึก]
  project(p) {
    const d = sub(p, this.ro);
    const z = dot(d, this.ww);
    if (z <= 0.1) return null;
    const sx = (dot(d, this.uu) / z) * this.fl + this.off[0];
    const sy = (dot(d, this.vv) / z) * this.fl + this.off[1];
    return [(sx * this.h + this.w) / 2, this.h - (sy * this.h + this.h) / 2, z];
  }

  // พิกัดจอ → รังสี (ใช้หาว่าคลิกโดนอะไร)
  ray(x, y) {
    const sx = (2 * x - this.w) / this.h - this.off[0];
    const sy = (this.h - 2 * y) / this.h - this.off[1];
    const { uu, vv, ww, fl } = this;
    return { ro: this.ro, rd: norm([0, 1, 2].map((i) => sx * uu[i] + sy * vv[i] + fl * ww[i])) };
  }

  // หามุมกล้องที่ทำให้ points ทั้งหมดอยู่พอดีในกรอบ rect {l,t,r,b} (CSS px)
  fit(points, rect, pitch, yaw = 0) {
    const n = points.length;
    const ta = [0, 1, 2].map((i) => points.reduce((s, p) => s + p[i], 0) / n);
    const v = { ta, dist: 20, pitch, off: [0, 0] };
    const bb = () => {
      this.update(v, yaw, pitch);
      let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
      for (const p of points) {
        const s = this.project(p);
        if (!s) return null;
        l = Math.min(l, s[0]); r = Math.max(r, s[0]); t = Math.min(t, s[1]); b = Math.max(b, s[1]);
      }
      return { l, t, r, b };
    };
    let lo = 4, hi = 160;
    for (let i = 0; i < 22; i++) {
      v.dist = (lo + hi) / 2;
      const x = bb();
      if (!x || x.r - x.l > rect.r - rect.l || x.b - x.t > rect.b - rect.t) lo = v.dist; else hi = v.dist;
    }
    v.dist = hi;
    const x = bb();
    v.off = [
      ((rect.l + rect.r) - (x.l + x.r)) / this.h,
      ((x.t + x.b) - (rect.t + rect.b)) / this.h,
    ];
    this.update();
    return v;
  }

  goTo(v, ms, out = false) {
    this.view = null; this.key = '';
    this.yaw = this.yawT = this.dp = this.dpT = 0; this.zoom = this.zoomT = 1;
    if (ms <= 0) { this.v = v; this.tw = null; this.update(); return; }
    this.tw = { a: this.v, b: v, t: 0, ms, out };
  }

  // keep = จัดเฟรมเดิมใหม่ (ย่อ/ขยายหน้าต่าง) ไม่ล้างมุมที่ผู้ใช้หมุนไว้
  look(view, ms, { keep = false, from = null, out = false } = {}) {
    this.view = view; this.key = ''; if (!keep) this.fling = 0;
    if (!keep) { this.yawT = Math.round(this.yaw / TAU) * TAU; this.dpT = 0; this.zoomT = 1; }
    if (ms <= 0) { this.finish(); return; }
    this.tw = { a: from || this.v, t: 0, ms, out };
  }

  orbit(dYaw, dPitch = 0) { const now = performance.now(); this.fling = 0; this.drag = this.drag.filter((q) => now - q[0] < 90); this.drag.push([now, dYaw]); this.yawT += dYaw; this.dpT = clamp(this.dpT + dPitch, -0.95, 1.1); }
  zoomBy(k) { this.zoomT = clamp(this.zoomT * k, 0.55, 1.5); }

  finish() {
    this.vel.yaw = this.vel.dp = this.vel.zoom = this.fling = this.arc = 0;
    this.yaw = this.yawT; this.dp = this.dpT; this.zoom = this.zoomT;
    if (this.view) { this.tw = null; this.v = this.frame(); this.update(); } else if (this.tw) this.goTo(this.tw.b, 0);
  }

  frame() {
    let { points, rect, pitch, deep } = this.view;
    const key = `${this.yaw.toFixed(4)},${this.dp.toFixed(4)}`;
    if (key !== this.key) { this.key = key; 
      // ก้มดูจากบนหัวได้จนเกือบตั้งฉาก · เงยจากใต้เกาะได้ แต่กล้องต้องไม่จมทะเลเมฆ (y −24 ใน sky())
      const lo = -Math.asin(Math.min(0.5, 15 / (this.base?.dist || 60)));
      if (pitch + this.dp < lo) this.dp = this.dpT = lo - pitch;
      const u = clamp(0.5 - (pitch + this.dp) * 2.2, 0, 1);   // ยิ่งเงยยิ่งเผื่อที่ให้ผลึกใต้เกาะ (จุดสุดท้ายของ bounds = ก้นเกาะ)
      if (deep && u) points = points.map((p, i) => (i === points.length - 1 ? [p[0], p[1] - deep * u, p[2]] : p));
      this.base = this.fit(points, rect, Math.min(1.42, pitch + this.dp), this.yaw);
    }
    return { ...this.base, dist: this.base.dist * this.zoom };
  }

  // คืน true ถ้ากล้องยังขยับอยู่
  step(dtMs) {
    const y0 = this.yaw, dt = Math.min(0.1, dtMs / 1000);
    let moving = false;
    if (this.fling) { this.yawT += this.fling * dt; this.fling *= Math.exp(-dt / 0.42); if (Math.abs(this.fling) < 0.02) this.fling = 0; moving = true; }
    for (const [a, w] of [['yaw', 11], ['dp', 12], ['zoom', 10]]) {      // สปริงหน่วงวิกฤต (สูตรตรง ไม่ขึ้นกับเฟรมเรต)
      const T = this[`${a}T`], d = this[a] - T, v = this.vel[a];
      if (this.calm || (Math.abs(d) < 0.0004 && Math.abs(v) < 0.002)) { if (d) moving = true; this[a] = T; this.vel[a] = 0; continue; }
      const j = v + w * d, e = Math.exp(-w * dt);
      this[a] = T + (d + j * dt) * e; this.vel[a] = (v - w * j * dt) * e; moving = true;
    }
    // แรงเหวี่ยง: หมุนเร็ว = กล้องถอยเปิดมุมกว้าง แล้วดูดกลับตอนหยุด (fx.js วาดเส้นลมจาก spinV)
    const sv = (this.yaw - y0) / Math.max(0.004, dtMs / 1000);
    this.spinV += (sv - this.spinV) * (1 - Math.exp(-dtMs / 70));
    if (Math.abs(this.spinV) < 0.003) this.spinV = 0;
    const kick = this.tw || this.calm ? 0 : Math.min(1, Math.max(0, Math.abs(this.spinV) - 0.25) / 2.6);
    this.push += (kick - this.push) * (1 - Math.exp(-dtMs / (kick > this.push ? 120 : 260)));
    if (this.push < 0.002) this.push = 0; else moving = true;
    const b = this.view ? this.frame() : null, w = this.tw;
    if (w) {
      w.t = Math.min(1, w.t + dtMs / w.ms);
      const e = w.out ? 1 - (1 - w.t) ** 3.4 : glide(w.t), to = b || w.b;   // out = พุ่งแรงแล้วค่อยๆ หยุด (ฉากเปิด)
      // เดินทางไกล = ลอยถอยขึ้นเล็กน้อยกลางทาง + เลี้ยวโค้งเข้าหาเกาะ
      const dx = to.ta[0] - w.a.ta[0], dz = to.ta[2] - w.a.ta[2], far = w.out ? 0 : Math.min(1, Math.hypot(dx, dz) / 14), hump = Math.sin(Math.PI * e) * far;
      this.arc = -0.13 * hump * Math.sign(dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) || 1);
      this.v = {
        ta: w.a.ta.map((x, i) => lerp(x, to.ta[i], e)),
        dist: Math.exp(lerp(Math.log(w.a.dist), Math.log(to.dist), e)) * (1 + 0.14 * hump),    // ซูมแบบ log — ความเร็วรู้สึกสม่ำเสมอ
        pitch: lerp(w.a.pitch, to.pitch, e),
        off: [lerp(w.a.off[0], to.off[0], e), lerp(w.a.off[1], to.off[1], e)],
      };
      if (w.t >= 1) { this.v = to; this.tw = null; this.arc = 0; }
    } else if (b) this.v = this.push ? { ...b, dist: b.dist * (1 + 0.13 * this.push) } : b;
    this.update();
    return moving || !!this.tw;
  }
}
