// ============================================
// scene.js — สมองของฉากเกาะ: กล้อง · คลิก · ฉากเปิด · จังหวะ (ตัววาดภาพ = three/render.js ด้วย three.js)
//   poster (ภาพนิ่ง) โชว์ทันที → ปั้นเกาะเบื้องหลัง → เฟดเข้าฉากสด
//   WebGL ใช้ไม่ได้ / การ์ดจอซอฟต์แวร์ / ช้าเกินไป → อยู่กับ poster ต่อ ทุกปุ่มยังใช้ได้
//   ?gl=0 บังคับโหมดภาพนิ่ง · ?scale=0.6 ล็อกความละเอียด (ใช้ตอนเทส)
// ============================================
import { ISLANDS, LANDS, OBJECTS, landsOf, landIx, DRAGON } from '../data/islands.js';
import { Kratib, STAND, KR_SCALE } from './kratib.js';
import { SceneCamera } from './camera.js';
import { Fx } from './fx.js';
import { Villagers } from './villagers.js';

const dpr = () => window.devicePixelRatio || 1, top = (q) => (q === 'low' ? Math.max(0.8, Math.min(1.35, dpr() * 0.6)) : Math.max(1, Math.min(1.75, dpr())));   // ความละเอียดสูงสุด (เท่าของ CSS px)
const SUN = [-0.7060, 0.5480, 0.4488];   // แดดเช้าต่ำจากซ้าย
const spinY = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [c * x + s * z, y, c * z - s * x]; };
export const POSTER = { wide: { w: 1920, h: 1080 }, tall: { w: 900, h: 1600 } };
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const backOut = (k) => 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2;
const SUN_AZ = 0.12;                  // ดวงอาทิตย์อยู่เยื้องซ้ายกลางจอของมุมเปิดเว็บ
const smooth = (k) => k * k * (3 - 2 * k);
const HOME = landIx('home');
const ORDER = ['home', 'arcade', 'library', 'studio', 'festival', 'market', 'quest', 'words'].map(landIx);   // ลำดับเกาะผุดตอนเปิดเว็บ
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

export class IslandScene {
  constructor({ canvas, poster, reduced, onFrame }) {
    this.canvas = canvas;
    this.poster = poster;
    this.fx = new Fx();
    this.reduced = reduced;
    this.onFrame = onFrame;           // เรียกทุกเฟรมหลังกล้องขยับ → วางป้าย HTML
    this.cam = new SceneCamera();
    this.live = false;                // true = ฉากสดทำงานแล้ว
    this.failed = false;
    this.paused = false;              // การ์ด/Resume เปิดอยู่ → หยุดเวลา (กล้องยังบินจนจบ)
    this.covered = false;             // Resume ทับทั้งจอ → ไม่ต้องวาดเลย
    this.time = 4;
    this.hover = null;                // { island } | { object }
    this.lift = LANDS.map(() => 0);
    this.rise = LANDS.map(() => 0);  // เกาะผุดขึ้นจากทะเลเมฆตอนเปิดเว็บ
    this.duck = LANDS.map(() => 0);  // เกาะที่บังกล้องหลบลงใต้เมฆ (หมุนได้ 360° แล้วเกาะอื่นมาขวางหน้าได้)
    this.ready = LANDS.map(() => false);
    this.riseT = LANDS.map(() => -1);
    this.spin = false;                 // หน้าแรก: หมุนชมรอบโลกช้าๆ
    this.kr = new Kratib((id) => {
      const a = STAND[id]; return this.on(landIx(id), [a[0], -0.02, a[1]]);
    });
    this.vil = new Villagers();
    this.vil.onFx = (kind, i, q) => { if (this.intro || !this.live || (this.focusId && LANDS[i].island !== this.focusId)) return; this.fx.npc(kind, this.on(i, q)); this.onNpc?.(kind, LANDS[i].island); };
    this.sunYaw = 0;                   // แสงวิ่งตามกล้องแบบหน่วงๆ → หลังเกาะไม่มืด และเงากวาดตอนหมุน
    this.dragon = { a: 3.9, flap: 0, y: 6, yaw: 0, roll: 0, pos: [0, -99, 0] };
    this.puff = [0, 0, 1]; this.mK = 0; this.reel = { list: [], hold: null };     // ภาพบนจอเรือเหาะ (main.js ใส่ให้)
    this.kr.onLand = () => { this.vil.greet(this.kr.island); this.puff = [this.kr.pos[0], this.kr.pos[2], 0]; this.fx.land(this.kr.pos); this.onLand?.(LANDS[landIx(this.kr.island)].island); };
    this.kr.onLaunch = (fall) => { if (!fall) this.fx.launch(this.kr.pos); this.onLaunch?.(fall); };
    this.hold = 3000;                  // ฉากพร้อมแล้วรอให้แตะ "เริ่ม" นานสุดเท่านี้ (มีเสียงแล้ว = 0)
    this.intro = null;                 // { phase:'wait'|'open', t }
    this.gust = null;                  // เมฆวูบผ่านตอนบิน { t, ms, a }
    this.cloudZ = 0;
    this.hi = 0;
    this.hiObj = null;
    this.dim = 1;
    this.params = new URLSearchParams(location.search);
    this.fixed = parseFloat(this.params.get('scale')) || 0;
    this.dirty = true;
    this.acc = this.n = this.slow = this.gpuMs = 0; this.ticks = []; this.hz = 16.7; this.avg = 16.7; this.full = false;
    this.stats = { ms: 0, scale: 0, compileMs: 0, frames: 0, why: '' };
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.last = 0; this.kick(); });
  }

  get tall() { return this.cam.w / this.cam.h < 0.85; }

  // ---------- เรขาคณิต ----------
  islandPos(i) {
    const isl = LANDS[i];
    const p = this.tall ? isl.tall : isl.pos;
    // ★ รอบ 14: ลอยให้เห็นชัด — ขึ้นลงเป็นคลื่นใหญ่ + ไหลซ้ายขวาหน้าหลังคนละจังหวะ (mK = แรงลอย เบาลงครึ่งหนึ่งตอนเข้าไปดูเกาะ)
    //   ไหลรวมกันสองเกาะต้องไม่เกินช่องว่าง 2.5 ของผัง
    const t = this.time, m = this.live ? this.mK : 0, d = m * (this.tall ? 0.5 : 1.05);
    const bob = m * (0.62 * Math.sin(t * 0.72 + i * 1.7) + 0.16 * Math.sin(t * 1.31 + i * 0.9));
    return [p[0] + d * Math.sin(t * 0.27 + i * 2.4), p[1] + bob + this.lift[i] * 0.3 + (this.live ? this.rise[i] + this.duck[i] : 0), p[2] + d * 0.7 * Math.sin(t * 0.22 + i * 1.3)];
  }
  // เกาะเอียงตามคลื่นลม [x, y, z] เรเดียน (เรือเหาะโคลงมากกว่าหน่อย)
  heel(i) { const t = this.time, m = this.live ? this.mK * (LANDS[i].ship ? 1.25 : 1) : 0; return [m * 0.034 * Math.sin(t * 0.61 + i), m * 0.045 * Math.sin(t * 0.19 + i * 1.9), m * 0.040 * Math.sin(t * 0.53 + i * 2)]; }
  // จุดในพิกัดของเกาะ → โลก (รวมเอียง) — ของที่ยืนบนเกาะทุกอย่างต้องผ่านฟังก์ชันนี้ ไม่งั้นเท้าลอย
  on(i, [x, y, z]) { const p = this.islandPos(i), [a, b, c] = this.heel(i); return [p[0] + x - y * c + z * b, p[1] + y + x * c - z * a, p[2] + z + y * a - x * b]; }

  objectBase(o) {
    return this.on(landIx(o.land), [o.at[0], 0, o.at[1]]);
  }

  labelPoint(target) {
    if (target.at) { const b = this.objectBase(target); return [b[0], b[1] + target.top, b[2]]; }
    const i = landIx(target.id), p = this.islandPos(i);   // ป้ายหมวด = ลอยเหนือเกาะหลักของหมวด
    return [p[0], p[1] + LANDS[i].top, p[2] - 0.4];
  }

  // จุดขอบเขตสำหรับจัดเฟรม
  bounds(list, under = 0.9) {
    const out = [];
    for (const isl of list) {
      const p = this.tall ? isl.tall : isl.pos;
      for (let a = 0; a < 8; a++) out.push([p[0] + Math.cos(a * 0.785) * isl.r, p[1], p[2] + Math.sin(a * 0.785) * isl.r]);
      out.push([p[0], p[1] + isl.top, p[2]], [p[0], p[1] - under * isl.r, p[2]]);
    }
    return out;
  }

  // จัดเฟรมวัตถุเดียว (ตอนเปิดการ์ด) — เผื่อที่ให้กระติ๊บติดในภาพด้วย
  objectBounds(o) {
    const isl = LANDS[landIx(o.land)], p = this.tall ? isl.tall : isl.pos;
    const c = [p[0] + o.at[0], p[1], p[2] + o.at[1]], s = STAND[o.land], out = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0, 1.12]) out.push([c[0] + a * o.box[0] * 1.25, c[1] + y * o.box[1], c[2] + b * o.box[2]]);
    for (const a of [-1.15, 1.15]) for (const y of [-0.3, 2.1]) out.push([p[0] + s[0] + a, p[1] + y, p[2] + s[1]]);
    return out;
  }

  // view = { kind:'hero'|'all'|'island'|'object', id, rect } · keep = ไม่ล้างมุมที่ผู้ใช้หมุนไว้
  // เกาะอื่นยืนขวางระหว่างกล้องกับเกาะนี้ไหม
  occluded(id) {
    if (!this.live || this.mapStatic) return false;
    const i = landIx(id), t = this.islandPos(i), o = this.cam.ro, d = t.map((v, k) => v - o[k] + (k === 1 ? 2 : 0)), L = Math.hypot(...d);
    return LANDS.some((x, j) => { if (j === i) return false; const c = this.islandPos(j).map((v, k) => v - o[k] + (k === 1 ? 1 : 0)), a = (c[0] * d[0] + c[1] * d[1] + c[2] * d[2]) / L; return a > 0 && a < L - 3 && Math.hypot(...c.map((v, k) => v - d[k] / L * a)) < x.r * 0.62; });
  }

  setView(view, ms = 900, keep = false) {
    this.view = view;
    if (!this.live) { this.staticLayout(); this.kick(); return; }
    const k = view.kind, isl = ISLANDS.find((i) => i.id === view.id);
    const points = k === 'object' ? this.objectBounds(OBJECTS.find((o) => o.id === view.id)) : this.bounds(k === 'island' ? (view.land ? [LANDS[landIx(view.land)]] : landsOf(view.id).map((i) => LANDS[i])) : LANDS, k === 'island' ? 0.55 : 0.8);
    const pitch = k === 'object' ? 0.24 : k === 'island' ? (isl.pitch || 0.36) : this.tall ? 0.74 : k === 'hero' ? 0.115 : 0.18;
    this.focusLand = k === 'object' ? landIx(OBJECTS.find((o) => o.id === view.id).land) : k === 'island' && view.land ? landIx(view.land) : -1;   // land = เข้าเกาะย่อยเกาะเดียว
    this.focusId = k === 'island' ? view.id : k === 'object' ? OBJECTS.find((o) => o.id === view.id).island : null;
    this.cam.look({ near: k === 'all' ? 0.72 : 0.5, far: k === 'all' ? 2.5 : 1.8, points, rect: view.rect, pitch, deep: k === 'island' ? LANDS[landIx(view.land || isl.id)].r * 0.75 : 0 }, this.reduced() ? 0 : ms, { keep });
    this.kick();
  }

  finishView() { this.cam.finish(); this.kick(); }

  // ---------- ฉากเปิด: พุ่งในอุโมงค์เมฆ (ระหว่างคอมไพล์) → ระเบิดเมฆออก → เกาะไหนพร้อมก็พุ่งขึ้นมา → กระติ๊บตีลังกาลงเกาะ ----------
  startIntro() { this.intro = { phase: 'wait', t: 0 }; }

  openIntro() {
    if (!this.intro || !this.view) return;
    this.intro = { phase: 'open', t: 0 };
    this.rise = LANDS.map(() => -30);
    this.riseT = LANDS.map(() => -1);
    this.setView(this.view, 0);
    const v = this.cam.v;
    this.cam.yaw = -1.5;                    // วนลงมาครึ่งโลก
    this.cam.look(this.cam.view, 2300, { from: { ta: [v.ta[0], v.ta[1] + 3, v.ta[2]], dist: v.dist * 2.1, pitch: 1.2, off: [0, 0] }, out: true });
    this.onOpen?.();
  }

  endIntro() {
    if (!this.intro) return;
    this.intro = null;
    this.rise = LANDS.map(() => 0);
    if (this.kr.jump) this.kr.rest();
    this.cam.finish();
    this.onReveal?.();
    this.kick();
  }

  stepIntro(dt) {
    const I = this.intro;
    I.t += dt;
    if (I.phase === 'wait') { if (this.live) I.ok = (I.ok || 0) + dt; if (this.live && I.t > 650 && I.ok >= this.hold) this.openIntro(); return; }
    ORDER.forEach((i, n) => {
      if (this.riseT[i] < 0) { if (this.ready[i] && I.t > 180 + n * 90) this.riseT[i] = 0; return; }
      const was = this.riseT[i];
      this.riseT[i] += dt;
      this.rise[i] = -15 * (1 - backOut(clamp01(this.riseT[i] / 780)));
      if (was < 260 && this.riseT[i] >= 260) { const p = this.islandPos(i); this.fx.rise([p[0], Math.min(p[1], (this.tall ? LANDS[i].tall : LANDS[i].pos)[1]), p[2]], LANDS[i].r); }
    });
    if (!I.dropped && this.riseT[HOME] > 420) { I.dropped = true; this.kr.drop(820); }
    if (I.t > 850 && !I.shown) { I.shown = true; this.onReveal?.(); }
    if (I.t > 2400 && I.dropped && !this.kr.jump && this.riseT.every((t) => t > 800)) this.endIntro();
  }

  // เสียงเปิดตัวดังบนหน้าแรก → เมฆวูบ + กระติ๊บกระโดดรับ
  roar() { if (!this.live || this.reduced()) return; this.gust = { t: 0, ms: 900, a: 0.45 }; this.kr.cheer(); this.fx.land(this.kr.pos); this.kick(); }

  // พากระติ๊บไปเกาะอื่น (id = LANDS) + เมฆวูบผ่าน
  travel(id, a = 0.6) {
    this.kr.goTo(id, !this.live || this.reduced());
    if (a && this.live && !this.reduced()) this.gust = { t: 0, ms: 800, a };
    this.kick();
  }

  // คลิก/ชี้โดนอะไร — คำนวณฝั่ง CPU จากกล่องง่ายๆ (ไม่ต้องอ่านพิกเซลกลับจาก GPU = ไม่หน่วง)
  pick(x, y, focusId = null) {
    if (this.mapStatic) [x, y] = this.mapStatic.inv(x, y);
    const { ro, rd } = this.cam.ray(x, y);
    let best = null, bt = 1e9;
    for (const o of OBJECTS) {
      const c = this.objectBase(o);
      const lo = [c[0] - o.box[0], c[1], c[2] - o.box[2]], hi = [c[0] + o.box[0], c[1] + o.box[1], c[2] + o.box[2]];
      let t0 = 0, t1 = 1e9;
      for (let i = 0; i < 3; i++) {
        const a = (lo[i] - ro[i]) / rd[i], b = (hi[i] - ro[i]) / rd[i];
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 < t1 && t0 < bt) { bt = t0; best = { island: o.island, land: o.land, object: o.id, far: t1 }; }
    }
    LANDS.forEach((isl, i) => {
      const c = this.islandPos(i);
      const t = (c[1] - ro[1]) / rd[1];
      if (t > 0 && t < bt && Math.hypot(ro[0] + rd[0] * t - c[0], ro[2] + rd[2] * t - c[2]) < isl.r) { bt = t; best = { island: isl.island, land: isl.id, object: null }; }
      // ตัวดินด้านล่าง ≈ ทรงกลม
      const sc = [c[0], c[1] - isl.r * 0.55, c[2]], r = isl.r * 0.72;
      const oc = ro.map((v, k) => v - sc[k]);
      const b = oc.reduce((s, v, k) => s + v * rd[k], 0), d = b * b - oc.reduce((s, v) => s + v * v, 0) + r * r;
      if (d > 0 && -b - Math.sqrt(d) < bt - 0.01 && -b - Math.sqrt(d) > 0) { bt = -b - Math.sqrt(d); best = { island: isl.island, land: isl.id, object: null }; }
    });
    // ไม่โดนพื้น/วัตถุ แต่ชี้ที่ของสูงๆ บนเกาะ (ชิงช้า บอลลูน ฯลฯ) ก็นับเป็นเกาะนั้น
    if (!best) LANDS.forEach((isl, i) => {
      const c = this.islandPos(i), w = isl.r * 0.72; let t0 = 0, t1 = bt;
      [[c[0] - w, c[0] + w], [c[1], c[1] + isl.top], [c[2] - w, c[2] + w]].forEach(([lo, hi], k) => { const a = (lo - ro[k]) / rd[k], b = (hi - ro[k]) / rd[k]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); });
      if (t0 < t1) { bt = t0; best = { island: isl.island, land: isl.id, object: null }; }
    });
    // ภาพรวม: วัตถุเล็กเกินจะเล็ง → นับเป็นเกาะ
    if (best && best.island !== focusId) best.object = null;
    return best;
  }

  // ชาวบ้านใต้เมาส์ (เฉพาะเกาะที่ดูอยู่) → { i, n } · hello = หันมาโบกมือ + พูดทักทาย
  // ชาวบ้าน + กระติ๊บ · hit = วัตถุที่ชี้โดนอยู่: ตัวละครชนะเฉพาะเมื่อยืนหน้าวัตถุและชี้ตรงตัว
  pickVillager(x, y, hit = null) {
    if (!this.live || !this.focusId) return null;
    const K = this.cam.fl * this.cam.h / 2, far = hit?.object ? hit.far + (OBJECTS.filter((o) => o.island === this.focusId).length > 1 ? 0.4 : 2.5) : 1e9, wide = hit?.object ? 0.36 : 0.55;
    let best = null, bd = 1e9;
    const test = (q, h, who) => { const s = this.cam.project(q); if (!s || s[2] > far || s[2] > bd) return; const u = K / s[2]; if (Math.hypot((s[0] - x) / (wide * u), (s[1] - y) / (h * u)) < 1) { bd = s[2]; best = who; } };
    for (const i of landsOf(this.focusId)) this.vil.isl[i].list.forEach((v, n) => test(this.on(i, [v.x + v.kx, v.y + (v.slime ? 0.4 : 0.95), v.z]), v.slime ? 0.5 : 1, { i, n }));
    const i = landIx(this.kr.island);
    if (LANDS[i].island === this.focusId) test([this.kr.pos[0], this.kr.pos[1] + 1.05, this.kr.pos[2]], 1.1, { i, n: -1, kr: true });
    return best;
  }
  npcPoint(h, up = 2.3) { if (h.kr) return [this.kr.pos[0], this.kr.pos[1] + up, this.kr.pos[2]]; const v = this.vil.isl[h.i].list[h.n]; return this.on(h.i, [v.x + v.kx, v.y + (v.slime ? up - 1.2 : up), v.z]); }
  npcKind(h) { if (h.kr) return 'kratib'; const v = this.vil.isl[h.i].list[h.n]; return v.slime ? 'slime' : v.hat === 5 ? 'knight' : LANDS[h.i].island; }
  hello(h) { if (h.kr) { this.kr.cheer(); this.kick(); return; } this.vil.hello(h.i, h.n); if (!this.reduced()) this.fx.hello(this.npcPoint(h, 1.9)); this.kick(); }

  setHover(h) {
    const same = h?.island === this.hover?.island && h?.land === this.hover?.land && h?.object === this.hover?.object;
    if (same) return false;
    this.hover = h;
    if (h?.object) this.hiObj = OBJECTS.find((o) => o.id === h.object);
    this.kick();
    return true;
  }

  // การ์ดเลื่อนไปชิ้นที่ i → ประกายที่วัตถุ + กระติ๊บดีใจ + กล้องเอียงไปอีกมุมนิดๆ (ไม่สะสม)
  present(o, i, quiet) {
    const a = 0.16 * Math.sin(i * 1.7);
    if (!this.reduced()) this.cam.orbit(a - (this.tilt || 0), 0);
    this.tilt = a;
    if (quiet || this.reduced()) { this.kick(); return; }
    const p = this.labelPoint(o); this.fx.present([p[0], p[1] - o.top * 0.35, p[2] + 0.6], o.color); this.kr.cheer(); this.kick();
  }

  orbit(yaw, pitch = 0, drag = false) { this.cam.orbit(yaw, pitch, drag); this.kick(); }
  turn(v) { this.cam.turn = v; this.cam.soft = false; this.kick(); }       // กดปุ่มหมุนค้าง
  zoomBy(k) { this.cam.zoomBy(k); this.kick(); }

  // project ที่ใช้ได้ทั้งโหมดสดและโหมดภาพนิ่ง
  screen(p) {
    const s = this.cam.project(p);
    return s && this.mapStatic ? this.mapStatic.fwd(s[0], s[1]) : s;
  }

  // ---------- เริ่มทำงาน ----------
  start() {
    this.staticLayout();
    if (this.params.get('gl') === '0') { this.fail('disabled'); return; }
    // ให้หน้าแรก + poster ขึ้นจอก่อน แล้วค่อยคอมไพล์
    requestAnimationFrame(() => setTimeout(() => this.initGL().catch((e) => this.fail(e.message)), 30));
    this.kick();
  }

  fail(why) {
    if (this.failed) return;
    this.failed = true;
    this.live = false;
    this.stats.why = why;
    this.endIntro();
    this.canvas.classList.remove('on'); this.fx.clear();
    if (why !== 'disabled') console.info('[scene] static mode:', why);
    if (this.view) this.setView(this.view, 0);
    this.staticLayout();
    this.kick();
  }

  async initGL() {
    const { World } = await import('./three/render.js');
    let w; try { w = new World(this.canvas); } catch { throw new Error('no webgl2'); }
    const gl = this.gl = w.gl; this.world = w;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail('context lost'); });
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    this.stats.gpu = name;
    if (/swiftshader|llvmpipe|basic render|software/i.test(name) && !this.params.has('gl')) throw new Error('software renderer');
    const cores = navigator.hardwareConcurrency || 4;
    this.q = this.params.get('q') || (matchMedia('(pointer: coarse)').matches || Math.min(this.cam.w, this.cam.h) < 600 || cores <= 4 ? 'low' : 'high');
    if (this.q !== 'low') this.q = 'high';
    this.scale = this.fixed || Math.min(1, top(this.q));
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.ceiling = top(this.q);
    const t0 = performance.now();
    if (this.intro) { this.canvas.classList.add('on'); this.kick(); }   // ม่านเมฆเล่นได้เลยระหว่างปั้นเกาะ
    // รอฟอนต์ของตัวอักษรบนป้าย (มาช้าก็ใช้ฟอนต์เครื่องไปก่อน แล้ววาดทับทีหลัง)
    const fonts = Promise.all([document.fonts.load("800 40px 'M PLUS Rounded 1c'", 'あ祭?'), document.fonts.load("600 40px 'Mitr'", 'ก')]).catch(() => {});
    await Promise.race([fonts, new Promise((r) => setTimeout(r, this.intro ? 250 : 1500))]);
    const go = () => {
      this.live = true;
      this.mapStatic = null;
      this.cam.setViewport(window.innerWidth, window.innerHeight);
      if (this.view) this.setView(this.view, 0);
      this.kr.rest();
      this.kr.step(0.001, this.time);
    };
    // มีฉากเปิด: เริ่มได้เลยเมื่อ "โลก" พร้อม เกาะที่เหลือผุดตามมาเมื่อปั้นเสร็จ
    await w.build(this.q === 'low', this.vil, ORDER, () => { this.airReady = true; if (this.intro) { go(); this.onLive?.(); this.kick(); } }, (i) => { this.ready[i] = true; this.kick(); });
    if (this.failed) return;
    fonts.then(() => { if (!this.failed) { w.fonts(); this.kick(); } });
    this.stats.compileMs = Math.round(performance.now() - t0);
    if (this.live) return;
    // ไม่มีฉากเปิด: เฟรมทดสอบก่อนสลับจากภาพนิ่ง — ช้าเกิน = เครื่องไม่ไหว (gl.finish ไม่รอจริงบนบางเครื่อง จึงใช้ readPixels)
    go();
    const probe = () => { const t = performance.now(); this.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t; };
    probe(); probe();
    const ms = probe();
    this.stats.probe = Math.round(ms);
    if (!this.fixed && ms > 22) this.scale = Math.max(0.5, this.scale * 0.75);
    if (ms > 400) throw new Error(`too slow (${Math.round(ms)}ms)`);
    this.canvas.classList.add('on');
    this.onLive?.();
    this.kick();
  }

  // ---------- โหมดภาพนิ่ง: วาง poster ให้ตรงมุมกล้องที่ต้องการ ----------
  staticLayout() {
    if (this.live) { this.mapStatic = null; return; }
    const w = window.innerWidth, h = window.innerHeight;
    this.cam.setViewport(w, h);
    const key = this.tall ? 'tall' : 'wide';
    const P = POSTER[key];
    if (this.posterKey !== key) { this.posterKey = key; this.poster.src = `assets/v3/islands-${key}.webp`; }
    // ภาพถ่ายด้วยมุม posterView ที่ P.w×P.h — เรียกกล้องด้วยขนาดนั้น แล้วเลื่อน/ซูมภาพแทนการขยับกล้อง
    const rect = this.view?.rect || { l: 0, t: 0, r: w, b: h };
    const kind = this.view?.kind;
    const pv = this.posterView(key);
    this.cam.setViewport(P.w, P.h);
    this.cam.goTo(pv, 0);
    const near = kind === 'object' ? OBJECTS.find((o) => o.id === this.view.id).island : kind === 'island' ? this.view.id : null;
    const list = near ? (this.view.land ? [LANDS[landIx(this.view.land)]] : landsOf(near).map((i) => LANDS[i])) : LANDS;
    const pts = this.bounds(list, near ? 0.55 : 0.8).map((p) => this.cam.project(p));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const cover = Math.max(w / P.w, h / P.h);
    let s = Math.min((rect.r - rect.l) / (bb[2] - bb[0]), (rect.b - rect.t) / (bb[3] - bb[1]));
    s = Math.max(cover, Math.min(s, cover * 2.6));
    const clamp = (v, lo) => Math.min(0, Math.max(lo, v));
    const x = clamp((rect.l + rect.r) / 2 - ((bb[0] + bb[2]) / 2) * s, w - P.w * s);
    const y = clamp((rect.t + rect.b) / 2 - ((bb[1] + bb[3]) / 2) * s, h - P.h * s);
    this.poster.style.width = `${P.w}px`;
    this.poster.style.height = `${P.h}px`;
    this.poster.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    // ★ กล้องค้างอยู่ที่ขนาด poster — setView/initGL ต้องคืนเป็นขนาดจอก่อนใช้เสมอ
    this.mapStatic = { fwd: (a, b) => [a * s + x, b * s + y], inv: (a, b) => [(a - x) / s, (b - y) / s] };
  }

  posterView(key) {
    const P = POSTER[key];
    const c = new SceneCamera();
    c.setViewport(P.w, P.h);
    const m = key === 'tall' ? { l: 60, r: P.w - 60, t: 150, b: P.h - 130 } : { l: 170, r: P.w - 170, t: 110, b: P.h - 60 };
    return c.fit(this.bounds(LANDS, 0.8), m, key === 'tall' ? 0.74 : 0.19);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.cam.setViewport(w, h);
    this.onResize?.();
    this.kick();
  }

  // ---------- ลูป ----------
  // วาดเฉพาะเมื่อมีอะไรเปลี่ยน: หยุดเมื่อแท็บซ่อน / การ์ดเปิด / reduced-motion
  kick() { this.dirty = true; if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t)); }

  frame(now) {
    this.raf = 0;
    if (document.hidden) { this.last = 0; return; }
    const again = () => { this.raf = requestAnimationFrame((t) => this.frame(t)); };
    // จังหวะรีเฟรชของจอ (มัธยฐาน) — จอ 120/144Hz วาดเต็มอัตราถ้าการ์ดจอไหว ไม่ไหวค่อยวาดเฟรมเว้นเฟรม
    if (this.tick && now - this.tick < 60) { this.ticks.push(now - this.tick); if (this.ticks.length > 30) { this.hz = [...this.ticks].sort((a, b) => a - b)[15]; this.ticks.length = 0; } }
    this.tick = now;
    let dt = this.last ? Math.min(100, now - this.last) : 16;
    if (this.last && dt < 12.5 && !this.full) { again(); return; }
    this.last = now;
    // เวลาที่ rAF รายงานสั่นเล็กน้อย → เฉลี่ยให้การเคลื่อนไหวเรียบ
    if (Math.abs(dt - this.avg) < 5) { this.avg += (dt - this.avg) * 0.1; dt = this.avg; }
    const still = this.paused || this.reduced(), sec = dt / 1000;
    let moving = this.dirty;
    this.dirty = false;
    if (!this.live && this.intro && this.world && !this.failed) {   // ยังคอมไพล์อยู่: พุ่งในอุโมงค์เมฆ
      this.stepIntro(dt); this.cloudZ += sec * 2.6;
      this.drawClouds(0, 1); again(); return;
    }
    if (this.live) {
      if (this.intro) this.stepIntro(dt);
      if (this.gust) { this.gust.t += dt; if (this.gust.t >= this.gust.ms) this.gust = null; moving = true; }
      if (this.reduced()) { this.puff[2] = 1; this.kr.rest(); this.kr.step(0.0001, 4, this.cam.yaw); }
      else if (!still) {
        this.time += sec; moving = true;
        this.kr.step(sec, this.time, this.cam.yaw + this.cam.sway);
        this.vil.step(sec, this.cam.yaw);
        this.stepDragon(sec);
        this.blink = this.time % 4.1 < 0.14 ? 0.12 : 1;
        this.puff[2] = Math.min(1, this.puff[2] + dt / 700);
        const shown = (i) => this.ready[i] && this.rise[i] > -1 && this.duck[i] > -1;
        if (!this.intro) this.fx.ambient(sec, this.time, (i) => this.islandPos(i), this.focusId, shown, this.cam);
        this.fx.step(sec, this.kr.airborne && !(this.intro && !this.intro.dropped) ? this.kr.pos : null);
      }
      if (this.spin && !still && !this.intro) { this.spinT = (this.spinT || 0) + sec; this.cam.yawT = 0.34 * Math.sin(this.spinT * 0.16); this.cam.soft = true; }   // หน้าแรก: แกว่งช้าๆ ให้ดวงอาทิตย์อยู่หลังเกาะเสมอ
      this.cam.calm = this.reduced();
      this.cam.sway = this.cam.calm ? 0 : Math.sin(this.time * 0.13) * 0.034 + Math.sin(this.time * 0.31 + 1) * 0.010;
      this.cam.bob = this.cam.calm ? 0 : Math.sin(this.time * 0.19) * 0.012;
      const k = this.reduced() ? 1 : 1 - Math.exp(-dt / 90);
      const ease = (cur, to, f = k) => { const n = cur + (to - cur) * f; if (Math.abs(to - n) < 0.004) return to; moving = true; return n; };
      const k2 = this.reduced() ? 1 : 1 - Math.exp(-dt / 170);
      LANDS.forEach((isl, i) => {
        const h = this.paused ? null : this.hover;
        this.lift[i] = ease(this.lift[i], h && (h.land ? h.land === isl.id : h.island === isl.island) ? 1 : 0);
        this.duck[i] = ease(this.duck[i], this.duckFor(i), k2);
      });
      this.mK = this.reduced() ? 0 : ease(this.mK, this.intro ? 0 : this.focusId ? 0.5 : 1, 1 - Math.exp(-dt / 900));
      this.heroK = ease(this.heroK || 0, this.spin ? 1 : 0, k2);
      this.hi = ease(this.hi, this.hover?.object ? 1 : 0);
      this.dim = ease(this.dim, this.paused ? 0.88 : 1);
      if (this.cam.step(dt)) moving = true;
      const ds = this.cam.yaw - this.sunYaw;
      if (Math.abs(ds) > 0.002) { this.sunYaw += ds * (this.reduced() ? 1 : 1 - Math.exp(-dt / 260)); moving = true; } else this.sunYaw = this.cam.yaw;
      if (!this.covered) {
        this.draw();
        this.adapt(dt, still);
      }
      this.stats.frames++;
    } else moving = false;
    this.onFrame?.();
    if (moving) again(); else this.last = 0;
  }

  // มังกรบินวนนอกเกาะ: ฝั่งไกลบินสูง ฝั่งใกล้กล้องดำลงใต้เกาะ → ไม่บังหน้าจอไม่ว่าหมุนไปมุมไหน
  stepDragon(sec) {
    const D = this.dragon, [rx, rz, cz] = DRAGON[this.tall ? 'tall' : 'wide'], f = 1 - Math.exp(-sec * 1.6);
    // ฝั่งไกล (เห็นอยู่) ร่อนช้าสง่า · ฝั่งใกล้ (ดำอยู่ใต้จอ) บินเร็วขึ้นให้กลับมาไว
    D.t = (D.t || 0) + sec;
    const near = Math.cos(D.a - this.cam.yaw), hide = smooth(clamp01((near + 0.1) / 0.8));
    D.a += sec * (0.105 + 0.20 * hide);
    D.show = 1 - smooth(clamp01((near - 0.2) / 0.4));          // วนมาฝั่งกล้อง = หดหายไป (เหมือนเกาะไกล) ไม่บังเกาะ
    const p0 = D.pos, x = Math.sin(D.a) * rx, z = Math.cos(D.a) * rz + cz, c = this.cam;
    // เลือกความสูงจากตำแหน่งบนจอ: ฝั่งไกลให้ลอยราว 1 ใน 5 จากขอบบนเสมอ ไม่ว่าผัง/มุมก้มเป็นอย่างไร
    const s = (1 - 2 * (0.20 + 0.045 * Math.sin(D.t * 0.33)) - c.off[1]) / c.fl, q = [x - c.ro[0], -c.ro[1], z - c.ro[2]], dt3 = (v) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2];
    const aim = Math.max(-5, Math.min(17, (s * dt3(c.ww) - dt3(c.vv)) / Math.max(0.2, c.vv[1] - s * c.ww[1]))), y = aim - 5 * hide;
    const dy = (y - D.y) * (D.snap ? 1 : f); D.y += dy;
    D.pos = [x, D.y, z];
    D.yaw = Math.atan2(Math.cos(D.a) * rx, -Math.sin(D.a) * rz);
    const g = 1 - Math.exp(-sec * 1.3), climb = sec > 0.002 && !D.snap ? dy / sec : 0; D.snap = false;
    D.nose = (D.nose || 0) + (Math.max(-0.4, Math.min(0.4, climb * 0.11)) + 0.05 * Math.sin(D.t * 0.33 + 1.2) - (D.nose || 0)) * g;
    D.roll = 0.30 + 0.13 * Math.sin(D.t * 0.41);
    // ร่อนกางปีกนิ่งๆ แล้วกระพือเป็นชุดสั้นๆ (หรือเมื่อไต่ขึ้น)
    const beat = Math.max(smooth(clamp01((Math.sin(D.t * 0.55) - 0.35) / 0.4)), clamp01(climb * 0.5));
    D.beat = (D.beat || 0) + (beat - (D.beat || 0)) * g; D.phase = (D.phase || 0) + sec * (2.2 + 2.2 * D.beat);
    D.flap = 0.12 + 0.10 * Math.sin(D.t * 0.9) * (1 - D.beat) + 0.85 * D.beat * Math.sin(D.phase);
    if (this.airReady && p0[1] > -90 && !this.intro && D.show > 0.9) this.fx.dragon(sec, D.pos);
  }

  // เกาะ i บังระหว่างกล้องกับเกาะที่ดูอยู่ไหม → ต้องหลบลงเท่าไร (หมวดที่มีหลายเกาะ = ต้องไม่บังสักเกาะ)
  duckFor(i) {
    if (!this.focusId) return 0;
    const on = this.focusLand >= 0 ? [this.focusLand] : landsOf(this.focusId);
    return on.includes(i) ? 0 : Math.min(...on.map((f) => this.duckPair(i, f)));
  }
  duckPair(i, f) {
    const key = this.tall ? 'tall' : 'pos', a = LANDS[f][key], b = LANDS[i][key], R = LANDS[i].r, y = this.cam.yaw;
    const dx = b[0] - a[0], dz = b[2] - a[2], along = dx * Math.sin(y) + dz * Math.cos(y), lat = Math.abs(dx * Math.cos(y) - dz * Math.sin(y));
    if (along < 1 || lat > R + LANDS[f].r + 1) return 0;
    if (this.cam.v.pitch < 0) {   // มองจากใต้เกาะ: เกาะที่ขวางต้องต่ำกว่าเส้นสายตาที่แหงนขึ้นไปหาก้นเกาะเป้าหมาย
      const up = a[1] - 1.3 * LANDS[f].r + Math.tan(this.cam.v.pitch) * (along + R);
      return Math.max(-34, Math.min(0, up - (b[1] + LANDS[i].top)));
    }
    const sight = a[1] - 1.5 + Math.tan(this.cam.v.pitch) * Math.max(0, along - R - LANDS[f].r * 0.6);
    return Math.max(-16, Math.min(0, sight - (b[1] + LANDS[i].top)));
  }

  // ปรับความละเอียดภายในจากเวลาที่การ์ดจอใช้จริง (มี timer query) — ไม่ไต่ขึ้นจนเฟรมตกแบบเดิม
  //   ★ เปลี่ยนขนาดภาพตอนกล้อง/กระติ๊บกำลังเคลื่อน = กระตุก → เลื่อนไปทำตอนนิ่ง เว้นแต่หนักเกินจริงๆ
  adapt(dt, still) {
    if (this.fixed || still || dt >= 100) { this.acc = this.n = 0; return; }
    this.acc += dt; this.n++;
    if (this.n < 24) return;
    const avg = this.acc / this.n, busy = this.cam.tw || this.cam.busy || this.kr.jump || this.intro, gpu = this.gpuMs;
    this.acc = this.n = 0;
    this.stats.ms = avg; this.stats.gpuMs = gpu; this.stats.hz = this.hz;
    // ★ โปรแกรมอื่นแย่งการ์ดจอ (เปิดเกมค้างไว้) = เวลาขึ้นลงมั่ว → พื้น 0.55 + เปลี่ยนไม่ถี่กว่า 1.5 วิ + ลดแล้วห้ามรีบเพิ่ม
    const now = this.last, floor = avg > 30 || this.q === 'low' ? 0.35 : 0.55;
    const set = (v) => {
      v = Math.round(Math.max(floor, Math.min(top(this.q), v)) * 20) / 20;
      if (Math.abs(v - this.scale) < 0.09) return;
      if (v < this.scale) this.holdUp = now + 12000;
      this.scale = v; this.gpuMs = 0; this.holdAny = now + 1500;
    };
    // วาดเต็มอัตรา 120/144Hz แล้วเฟรมหล่น = มีคนแย่งการ์ดจอ → ล็อก 60 ไว้ 12 วิ (ครั้งต่อไปนานขึ้น) (สลับไปมา = กระตุกกว่าเดิม)
    //   ★ การ์ดจอลดสัญญาณนาฬิกาเองตอนงานเบา → ms ที่วัดได้สูงเกินจริงหลายเท่า จึงตัดสินจาก "เฟรมหล่นจริงติดกัน" ไม่ใช่จาก ms
    this.miss = this.full && avg > this.hz * 1.35 ? (this.miss || 0) + 1 : 0;
    if (this.miss >= 5) { this.full = false; this.miss = 0; this.backoff = Math.min(60000, (this.backoff || 6000) * 2); this.holdFull = now + this.backoff; }
    if (now < (this.holdAny || 0)) return;
    if (gpu) {
      // จอเร็ว: วาดเต็มอัตราได้ก็ต่อเมื่อความละเอียด 0.65 ยังเหลืองบ (120+ มาก่อนความคม — เจ้าของสั่ง 2026-12-26)
      const at8 = gpu * Math.max(0.5, (0.65 / this.scale) ** 2);
      this.full = this.hz < 11.5 && now > (this.holdFull || 0) && (this.full || at8 < this.hz * 1.7);
      const budget = this.full ? this.hz * 0.72 : 9;
      if (gpu > budget * 1.25 && (!busy || gpu > budget * 1.7)) set(this.scale * Math.max(0.65, Math.sqrt(budget / gpu)));
      else if (gpu < budget * 0.6 && !busy && now > (this.holdUp || 0)) set(this.scale * Math.min(1.25, Math.sqrt((budget * 0.8) / gpu)));
    } else if (!this.timer) {
      if (avg > 21) { this.ceiling = Math.max(0.35, this.scale - 0.05); set(this.scale * (avg > 32 ? 0.75 : 0.88)); }
      else if (avg < 17.6 && this.scale + 0.05 <= this.ceiling && !busy) set(this.scale + 0.05);
    }
    this.slow = this.scale <= 0.36 && avg > 90 ? this.slow + 1 : 0;
    if (this.slow >= 5) this.fail('too slow');
  }

  // รวบรวมสถานะทั้งหมดส่งให้ three/render.js วาด
  draw() {
    const { gl, cam, kr, world } = this, { w, h } = cam;
    const out = Math.min(dpr(), 2, 2560 / w), OW = Math.round(w * out), OH = Math.round(h * out);
    const W = Math.max(2, Math.round(w * this.scale)), H = Math.max(2, Math.round(h * this.scale));
    this.stats.scale = this.scale;
    // จับเวลา GPU จริงเป็นระยะ
    const T = this.timer;
    if (T && this.query && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(T.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6; this.gpuMs = this.gpuMs ? this.gpuMs * 0.7 + ms * 0.3 : ms; }
      gl.deleteQuery(this.query); this.query = null;
    }
    const time = T && !this.query;
    if (time) { this.query = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, this.query); }

    const S = [-Math.sin(SUN_AZ), 0.075, -Math.cos(SUN_AZ)], dt3 = (v) => S[0] * v[0] + S[1] * v[1] + S[2] * v[2], sz = dt3(cam.ww), D = this.dragon, hiOn = this.hiObj && this.hi > 0, b = hiOn && this.objectBase(this.hiObj), hc = hiOn ? hex(this.hiObj.color) : [0, 0, 0];
    this.rayK = sz > 0.15 ? smooth(clamp01((sz - 0.15) / 0.5)) * (this.focusId ? 0.30 : 0.42) : 0;
    const dt = Math.min(0.1, Math.max(0, this.time - (this.drawT ?? this.time))); this.drawT = this.time;
    this.dofK = (this.dofK || 0) + ((this.focusId ? 1 : 0) - (this.dofK || 0)) * 0.06;
    { // กรอบเล็งเป้า: วัตถุบนเกาะ หรือทั้งเกาะ (หน้าแผนที่) · การ์ดเปิดอยู่ไม่ต้องมี
      const h = this.hover, o = this.hiObj, card = this.view?.kind === 'object';
      if (!card && o && this.hi > 0.02 && this.focusId) { const b = this.objectBase(o); this.fx.mark = { p: [b[0], b[1] + o.top * 0.5, b[2]], w: Math.max(o.box[0], 0.8) * 1.1 + 0.15, h: o.top * 0.56, k: this.hi }; }
      else if (!card && h?.island && !this.focusId) { const i = landIx(h.land || h.island), q = this.islandPos(i), l = LANDS[i]; this.fx.mark = { p: [q[0], q[1] + l.top * 0.36, q[2]], w: l.r * 1.12, h: l.top * 0.74, k: this.lift[i] }; }
      else this.fx.mark = null;
    }
    if (!this.reduced()) this.fx.lens(cam, this.intro ? 0 : this.heroK || 0);
    world.draw({
      W, H, OW, OH, cam, kr, dt, time: this.time, dragon: D, vil: this.vil, dim: this.dim, blink: this.blink ?? 1, krScale: KR_SCALE, key: this.tall ? 'tall' : 'wide', focus: !!this.focusId, still: this.reduced(), rayK: this.rayK, dof: this.dofK,
      krOn: !(this.intro && !this.intro.dropped), drScale: (this.tall ? 1.35 : 1.8 + 1.1 * (this.heroK || 0)) * (this.intro ? 0 : D.show ?? 1),
      sunH: [-Math.sin(SUN_AZ), -Math.cos(SUN_AZ)], sunDir: spinY(SUN, this.sunYaw), sunP: [((dt3(cam.uu) / sz * cam.fl + cam.off[0]) * h / w + 1) / 2, (dt3(cam.vv) / sz * cam.fl + cam.off[1] + 1) / 2],
      pos: LANDS.map((_, i) => this.islandPos(i)), tilt: LANDS.map((_, i) => this.heel(i)), reel: this.reel, fx: this.fx, fxOn: !this.reduced(), birds: !this.intro && !this.focusId, hero: this.intro ? 0 : this.heroK || 0, show: LANDS.map((_, i) => this.ready[i] && this.rise[i] > -16),
      push: [[...kr.pos, 1.15], this.mouseW ? [...this.mouseW, 1.0] : [0, -99, 0, 1], [0, -99, 0, 1]], wave: [this.puff[0], kr.airborne ? -99 : kr.pos[1], this.puff[1], this.puff[2]],
      hi: hiOn ? [b[0], b[1] + this.hiObj.box[1] * 0.42, b[2], Math.max(this.hiObj.box[0], this.hiObj.box[1] * 0.5) * 1.35] : [0, 0, 0, 0], hiCol: hc.map((v) => v * this.hi), hiA: this.hiObj ? this.hi * (this.focusId && this.view?.kind === 'object' ? 0.35 : 1) : 0,
      away: this.focusId || !this.cam.view ? 0 : Math.min(1, Math.max(0, (this.cam.zoom - 1.05) / 0.85)),
      near: (x, z) => (x - cam.v.ta[0]) * Math.sin(cam.yaw) + (z - cam.v.ta[2]) * Math.cos(cam.yaw),   // ของที่หมุนมาอยู่ฝั่งกล้อง: เมฆจม เกาะจิ๋วหดหาย → ไม่บังเลนส์
    });
    if (time) gl.endQuery(T.TIME_ELAPSED_EXT);

    if (this.intro) {
      const k = this.intro.phase === 'open' ? clamp01(this.intro.t / 1150) : 0;
      this.cloudZ += 0.045 + 0.16 * Math.sin(k * Math.PI);
      if (k < 1) this.drawClouds(k, 1, cam.off);
    } else if (this.gust) {
      const k = this.gust.t / this.gust.ms;
      this.cloudZ += 0.08;
      this.drawClouds(0.3 + 0.5 * k, this.gust.a * Math.sin(k * Math.PI) ** 1.5, cam.off);
    }
  }

  // ยังไม่มีฉากหลัก: ครึ่งความละเอียดพอ เมฆนุ่มอยู่แล้ว
  drawClouds(open, a, cen = [0, 0]) { this.world.drawClouds(this.live ? 0 : Math.round(window.innerWidth * 0.6), Math.round(window.innerHeight * 0.6), this.cloudZ, open, a, [cen[0] * 0.8, cen[1] * 0.8]); }

  // ตากระติ๊บมองตามเมาส์
  lookAt(x, y) {
    if (this.focusId) {   // หญ้าแหวกตามเมาส์: จุดที่รังสีตัดพื้นเกาะที่ดูอยู่
      const { ro, rd } = this.cam.ray(x, y); this.mouseW = null;
      for (const i of landsOf(this.focusId)) { const p = this.islandPos(i), t = (p[1] - ro[1]) / rd[1], q = [ro[0] + rd[0] * t, p[1], ro[2] + rd[2] * t]; if (t > 0 && Math.hypot(q[0] - p[0], q[2] - p[2]) < LANDS[i].r + 1) this.mouseW = q; }
    } else this.mouseW = null;
    const s = this.cam.project([this.kr.pos[0], this.kr.pos[1] + 1.3, this.kr.pos[2]]);
    if (!s) return;
    const dx = x - s[0], dy = y - s[1], l = Math.hypot(dx, dy) || 1, m = Math.min(1, l / 260);
    this.kr.want = [(dx / l) * m * 0.075, (-dy / l) * m * 0.045];
  }

  // ถ่ายภาพนิ่งจากฉากจริง (tools/shoot_scene.py ใช้ทำ poster + OG image)
  async capture(w, h, view, { scale = 1, type = 'image/png' } = {}) {
    const keep = [this.cam.v, this.scale, this.q, this.cam.w, this.cam.h, this.live], view0 = this.view;
    cancelAnimationFrame(this.raf); this.raf = 1; // ล็อกลูป
    this.q = 'high'; this.scale = scale; this.cam.sway = 0; this.dim = 1;
    this.endIntro(); this.gust = null; this.puff = [0, 0, 1]; this.blink = 1; this.fx.clear();
    this.cam.setViewport(w, h);   // ก่อนวางกระติ๊บเสมอ — ผังแนวตั้ง/แนวนอนคนละตำแหน่ง
    this.duck.fill(0); this.time = 4; this.sunYaw = 0; Object.assign(this.dragon, { a: 4.1, y: 8.4, t: 1 }); this.stepDragon(0.0001); this.kr.goTo('home', true); this.kr.rest(); this.kr.step(0.0001, 2.1);
    this.live = false;
    const v = typeof view === 'string' ? this.posterView(view) : this.cam.fit(this.bounds(LANDS, 0.8), view.rect, view.pitch);
    this.cam.goTo(v, 0); this.dragon.snap = true; this.stepDragon(0.0001);
    this.draw(); this.draw();
    const url = this.canvas.toDataURL(type);
    [this.cam.v, this.scale, this.q, this.cam.w, this.cam.h, this.live] = keep;
    this.raf = 0; if (view0 && this.live) this.setView(view0, 0); this.kick();
    return url;
  }
}
