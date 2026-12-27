// ============================================
// camera.js — กล้องของฉากเกาะ: จัดเฟรมให้พอดีพื้นที่ว่างเอง · tween · หมุนรอบ 360° · ซูม · project/ray
//   ★ สูตร basis (ww/uu/vv) ต้องเหมือนใน setCam() ของ three/render.js เป๊ะ — ป้าย HTML กับการคลิกพึ่งมัน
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
    this.held = false; this.turn = this.turnV = 0;   // กำลังลากอยู่ · กดปุ่มหมุนค้าง (rad/s)
    this.mx = this.my = this.mxT = this.myT = 0;     // เอียงตามเมาส์นิดๆ (หน้าแรก)
    this.sm = null;                            // เฟรมที่จัดไว้แบบหน่วง — กล่องขอบเขตเปลี่ยนมุมกะทันหันตอนหมุน ถ้าใช้ตรงๆ ภาพจะสะดุด
    this.bob = this.arc = 0; this.calm = false;   // หายใจขึ้นลง · เหวี่ยงโค้งตอนเดินทาง · reduced-motion
    globalThis.addEventListener?.('pointerup', () => {
      this.held = false; const now = performance.now(), d = this.drag.filter((q) => now - q[0] < 90); this.drag.length = 0;
      if (d.length > 2 && !this.calm) this.fling = clamp(d.reduce((s, q) => s + q[1], 0) / 0.09, -3.2, 3.2);
    }, { passive: true, capture: true });
    this.spinV = this.push = 0;                // ความเร็วหมุน (rad/s) · แรงถอยกล้อง 0–1
    this.update();
  }

  setViewport(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.key = ''; }

  // คำนวณ ro + basis จากค่าปัจจุบัน (เรียก 1 ครั้งต่อเฟรม)
  update(v = this.v, yaw = this.sway + this.arc + this.yaw + this.mx, pitch = v.pitch + this.bob + this.my) {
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
    this.sm = null; this.view = null; this.key = '';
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

  // drag = มาจากนิ้ว/เมาส์ (เก็บความเร็วไว้ไหลต่อตอนปล่อย) · ไม่ใช่ = ปุ่ม/จังหวะของฉาก ค่อยๆ เลี้ยว
  orbit(dYaw, dPitch = 0, drag = false) {
    this.fling = 0; this.soft = !drag;
    if (drag) { const now = performance.now(); this.held = true; this.drag = this.drag.filter((q) => now - q[0] < 90); this.drag.push([now, dYaw]); }
    const p = this.view?.pitch ?? this.v.pitch, lo = this.low() - p, hi = 1.42 - p, t = this.dpT + dPitch;
    this.yawT += dYaw;
    this.dpT = clamp(t < lo && dPitch < 0 ? this.dpT + dPitch * clamp(1 - (lo - t) * 5, 0, 1) : t > hi && dPitch > 0 ? this.dpT + dPitch * clamp(1 - (t - hi) * 5, 0, 1) : t, lo - 0.12, hi + 0.08);   // สุดทางแล้วฝืดขึ้นเรื่อยๆ ไม่ชนกำแพง
  }
  low() { return -Math.asin(Math.min(0.5, 15 / (this.sm?.dist || this.base?.dist || 60))); }   // เงยได้แค่กล้องยังไม่จมทะเลเมฆ
  zoomBy(k) { this.zoomT = clamp(this.zoomT * k, this.view?.near || 0.5, this.view?.far || 1.6); }

  finish() {
    this.vel.yaw = this.vel.dp = this.vel.zoom = this.fling = this.arc = this.turnV = 0;
    this.yaw = this.yawT; this.dp = this.dpT; this.zoom = this.zoomT; this.sm = null;
    if (this.view) { this.tw = null; this.v = this.frame(); this.update(); } else if (this.tw) this.goTo(this.tw.b, 0);
  }

  frame() {
    let { points, rect, pitch, deep } = this.view;
    const key = `${this.yaw.toFixed(4)},${this.dp.toFixed(4)}`;
    if (key !== this.key) { this.key = key; 
      // ก้มดูจากบนหัวได้จนเกือบตั้งฉาก · เงยจากใต้เกาะได้ แต่กล้องต้องไม่จมทะเลเมฆ (y −24 ใน sky())
      const at = Math.max(this.low() - 0.1, pitch + this.dp), u = clamp(0.5 - at * 2.2, 0, 1);   // ยิ่งเงยยิ่งเผื่อที่ให้ผลึกใต้เกาะ (จุดสุดท้ายของ bounds = ก้นเกาะ)
      if (deep && u) points = points.map((p, i) => (i === points.length - 1 ? [p[0], p[1] - deep * u, p[2]] : p));
      this.base = this.fit(points, rect, Math.min(1.5, at), this.yaw);
    }
    const m = this.sm || this.base;
    return { ...this.base, ta: m.ta, off: m.off, dist: m.dist * this.zoom };
  }

  spring(a, w, dt) {
    const T = this[`${a}T`], d = this[a] - T, v = this.vel[a];
    if (this.calm || (Math.abs(d) < 0.0003 && Math.abs(v) < 0.0015)) { this[a] = T; this.vel[a] = 0; return !!d; }
    const j = v + w * d, e = Math.exp(-w * dt);
    this[a] = T + (d + j * dt) * e; this.vel[a] = (v - w * j * dt) * e; return true;
  }
  get busy() { return this.held || this.fling || this.turnV || Math.abs(this.vel.yaw) > 0.03 || Math.abs(this.vel.zoom) > 0.02 || Math.abs(this.vel.dp) > 0.03; }

  // คืน true ถ้ากล้องยังขยับอยู่
  step(dtMs) {
    const y0 = this.yaw, dt = Math.min(0.1, dtMs / 1000);
    let moving = false;
    if (this.fling) { this.yawT += this.fling * dt; this.fling *= Math.exp(-dt / 0.6); if (Math.abs(this.fling) < 0.02) this.fling = 0; moving = true; }
    this.turnV += (this.turn - this.turnV) * (1 - Math.exp(-dt / 0.16)); if (Math.abs(this.turnV) < 0.004 && !this.turn) this.turnV = 0;
    if (this.turnV) { this.yawT += this.turnV * dt; moving = true; }
    const p = this.view?.pitch ?? this.v.pitch;
    if (!this.held && this.view) { const t = clamp(this.dpT, this.low() - p, 1.42 - p); this.dpT += (t - this.dpT) * (1 - Math.exp(-dt / 0.14)); }
    const near = 1 - Math.exp(-dt / 0.35);
    for (const a of ['mx', 'my']) { const d = this[`${a}T`] - this[a]; if (Math.abs(d) > 0.0002) { this[a] += d * near; moving = true; } }
    const live = this.held || this.turnV;
    for (const [a, w] of [['yaw', live ? 26 : this.fling ? 16 : this.soft ? 5.2 : 9], ['dp', live ? 24 : 9], ['zoom', 7.5]]) {      // สปริงหน่วงวิกฤต (สูตรตรง ไม่ขึ้นกับเฟรมเรต) · ลากอยู่ = ติดมือ ปล่อยแล้ว = นุ่ม
      const lg = a === 'zoom';                          // ซูมคิดแบบ log → เข้า/ออกเร็วเท่ากันทุกระยะ
      if (lg) { this.zoom = Math.log(this.zoom); this.zoomT = Math.log(this.zoomT); }
      this.spring(a, w, dt) && (moving = true);
      if (lg) { this.zoom = Math.exp(this.zoom); this.zoomT = Math.exp(this.zoomT); }
    }
    // แรงเหวี่ยง: หมุนเร็ว = กล้องถอยเปิดมุมกว้าง แล้วดูดกลับตอนหยุด (fx.js วาดเส้นลมจาก spinV)
    const sv = (this.yaw - y0) / Math.max(0.004, dtMs / 1000);
    this.spinV += (sv - this.spinV) * (1 - Math.exp(-dtMs / 70));
    if (Math.abs(this.spinV) < 0.003) this.spinV = 0;
    const kick = this.tw || this.calm ? 0 : Math.min(1, Math.max(0, Math.abs(this.spinV) - 0.25) / 2.6);
    this.push += (kick - this.push) * (1 - Math.exp(-dtMs / (kick > this.push ? 120 : 260)));
    if (this.push < 0.002) this.push = 0; else moving = true;
    const b0 = this.view ? this.frame() : null, w = this.tw;
    if (b0) {
      const B = this.base, S = this.sm, k = 1 - Math.exp(-dt / 0.13);
      if (!S || w || this.calm) this.sm = { ta: [...B.ta], off: [...B.off], dist: B.dist };
      else {
        const go = Math.abs(S.dist - B.dist) > 0.002 || Math.abs(S.off[0] - B.off[0]) + Math.abs(S.off[1] - B.off[1]) > 0.0003;
        if (go) { moving = true; S.dist = Math.exp(lerp(Math.log(S.dist), Math.log(B.dist), k)); for (const n of ['ta', 'off']) S[n] = S[n].map((x, i) => lerp(x, B[n][i], k)); }
      }
    }
    const b = b0 && this.frame();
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
