// ============================================
// scene.js — ตัวเรนเดอร์ฉากเกาะ (WebGL2 ดิบ ไม่มีไลบรารี)
//   poster (ภาพนิ่ง) โชว์ทันที → คอมไพล์ shader เบื้องหลัง → เฟดเข้าฉากสด
//   WebGL ใช้ไม่ได้ / การ์ดจอซอฟต์แวร์ / ช้าเกินไป → อยู่กับ poster ต่อ ทุกปุ่มยังใช้ได้
//   ?gl=0 บังคับโหมดภาพนิ่ง · ?scale=0.6 ล็อกความละเอียด (ใช้ตอนเทส)
// ============================================
import { ISLANDS, OBJECTS, MOON, CLOUDS, ISLETS, DRAGON } from '../data/islands.js';
import { VERT, POST, GLOW, WORLD, AIR, ACT, fragFor } from './islands.frag.js';
import { CLOUDS_FRAG } from './clouds.frag.js';
import { Kratib, STAND, KR_SCALE } from './kratib.js';
import { SceneCamera } from './camera.js';
import { Fx } from './fx.js';
import { Villagers } from './villagers.js';
import { drawAtlas } from './atlas.js';

const Q = {
  high: { steps: 110, shadow: 1, max: 1.2 },
  low: { steps: 72, shadow: 0, max: 0.8 },
};
const SUN = [-0.7060, 0.5480, 0.4488], RIM = [0.6656, 0.256, -0.701];   // แดดเช้าต่ำจากซ้าย
const spinY = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [c * x + s * z, y, c * z - s * x]; };
export const POSTER = { wide: { w: 1920, h: 1080 }, tall: { w: 900, h: 1600 } };
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const backOut = (k) => 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2;
const smooth = (k) => k * k * (3 - 2 * k);
const TOP = 8;                        // ความสูงกล่องของเกาะใน shader (main ของ islands.frag.js)
const ORDER = [4, 0, 2, 1, 3];        // ลำดับเกาะผุดตอนเปิดเว็บ
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

export class IslandScene {
  constructor({ canvas, fx, poster, reduced, onFrame }) {
    this.canvas = canvas;
    this.poster = poster;
    this.fx = new Fx(fx);
    this.reduced = reduced;
    this.onFrame = onFrame;           // เรียกทุกเฟรมหลังกล้องขยับ → วางป้าย HTML
    this.cam = new SceneCamera();
    this.live = false;                // true = shader ทำงานแล้ว
    this.failed = false;
    this.paused = false;              // การ์ด/Resume เปิดอยู่ → หยุดเวลา (กล้องยังบินจนจบ)
    this.covered = false;             // Resume ทับทั้งจอ → ไม่ต้องวาดเลย
    this.time = 4;
    this.hover = null;                // { island } | { object }
    this.lift = ISLANDS.map(() => 0);
    this.rise = ISLANDS.map(() => 0);  // เกาะผุดขึ้นจากทะเลเมฆตอนเปิดเว็บ
    this.duck = ISLANDS.map(() => 0);  // เกาะที่บังกล้องหลบลงใต้เมฆ (หมุนได้ 360° แล้วเกาะอื่นมาขวางหน้าได้)
    this.ready = ISLANDS.map(() => false);
    this.riseT = ISLANDS.map(() => -1);
    this.spin = false;                 // หน้าแรก: หมุนชมรอบโลกช้าๆ
    this.kr = new Kratib((id) => {
      const p = this.islandPos(ISLANDS.findIndex((x) => x.id === id)), a = STAND[id];
      return [p[0] + a[0], p[1] - 0.02, p[2] + a[1]];
    });
    this.vil = new Villagers();
    this.sunYaw = 0;                   // แสงวิ่งตามกล้องแบบหน่วงๆ → หลังเกาะไม่มืด และเงากวาดตอนหมุน
    this.dragon = { a: 3.9, flap: 0, y: 6, yaw: 0, roll: 0, pos: [0, -99, 0] };
    this.puff = [0, 0, 1];
    this.kr.onLand = () => { this.vil.greet(this.kr.island); this.puff = [this.kr.pos[0], this.kr.pos[2], 0]; this.fx.land(this.kr.pos); this.onLand?.(this.kr.island); };
    this.kr.onLaunch = (fall) => { if (!fall) this.fx.launch(this.kr.pos); this.onLaunch?.(fall); };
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
    const isl = ISLANDS[i];
    const p = this.tall ? isl.tall : isl.pos;
    const bob = this.live ? Math.sin(this.time * 0.8 + i * 1.7) * 0.09 : 0;
    return [p[0], p[1] + bob + this.lift[i] * 0.16 + (this.live ? this.rise[i] + this.duck[i] : 0), p[2]];
  }

  objectBase(o) {
    const p = this.islandPos(ISLANDS.findIndex((x) => x.id === o.island));
    return [p[0] + o.at[0], p[1], p[2] + o.at[1]];
  }

  labelPoint(target) {
    if (target.at) { const b = this.objectBase(target); return [b[0], b[1] + target.top, b[2]]; }
    const p = this.islandPos(ISLANDS.indexOf(target));
    return [p[0], p[1] + target.top, p[2] - 0.4];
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
    const i = ISLANDS.findIndex((x) => x.id === o.island), isl = ISLANDS[i], p = this.tall ? isl.tall : isl.pos;
    const c = [p[0] + o.at[0], p[1], p[2] + o.at[1]], s = STAND[o.island], out = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0, 1.12]) out.push([c[0] + a * o.box[0] * 1.25, c[1] + y * o.box[1], c[2] + b * o.box[2]]);
    for (const a of [-1.15, 1.15]) for (const y of [-0.3, 2.1]) out.push([p[0] + s[0] + a, p[1] + y, p[2] + s[1]]);
    return out;
  }

  // view = { kind:'hero'|'all'|'island'|'object', id, rect } · keep = ไม่ล้างมุมที่ผู้ใช้หมุนไว้
  setView(view, ms = 900, keep = false) {
    this.view = view;
    if (!this.live) { this.staticLayout(); this.kick(); return; }
    const k = view.kind, isl = ISLANDS.find((i) => i.id === view.id);
    const points = k === 'object' ? this.objectBounds(OBJECTS.find((o) => o.id === view.id)) : this.bounds(k === 'island' ? [isl] : ISLANDS, k === 'island' ? 0.55 : 0.8);
    const pitch = k === 'object' ? 0.24 : k === 'island' ? (isl.pitch || 0.36) : this.tall ? 0.74 : k === 'hero' ? 0.19 : 0.18;
    this.focusId = k === 'island' ? view.id : k === 'object' ? OBJECTS.find((o) => o.id === view.id).island : null;
    this.cam.look({ points, rect: view.rect, pitch, deep: k === 'island' ? isl.r * 0.75 : 0 }, this.reduced() ? 0 : ms, { keep });
    this.kick();
  }

  finishView() { this.cam.finish(); this.kick(); }

  // ---------- ฉากเปิด: พุ่งในอุโมงค์เมฆ (ระหว่างคอมไพล์) → ระเบิดเมฆออก → เกาะไหนพร้อมก็พุ่งขึ้นมา → กระติ๊บตีลังกาลงเกาะ ----------
  startIntro() { this.intro = { phase: 'wait', t: 0 }; }

  openIntro() {
    if (!this.intro || !this.view) return;
    this.intro = { phase: 'open', t: 0 };
    this.rise = ISLANDS.map(() => -30);
    this.riseT = ISLANDS.map(() => -1);
    this.setView(this.view, 0);
    const v = this.cam.v;
    this.cam.yaw = -1.5;                    // วนลงมาครึ่งโลก
    this.cam.look(this.cam.view, 2300, { from: { ta: [v.ta[0], v.ta[1] + 3, v.ta[2]], dist: v.dist * 2.1, pitch: 1.2, off: [0, 0] }, out: true });
    this.onOpen?.();
  }

  endIntro() {
    if (!this.intro) return;
    this.intro = null;
    this.rise = ISLANDS.map(() => 0);
    if (this.kr.jump) this.kr.rest();
    this.cam.finish();
    this.onReveal?.();
    this.kick();
  }

  stepIntro(dt) {
    const I = this.intro;
    I.t += dt;
    if (I.phase === 'wait') { if (this.live && I.t > 650) this.openIntro(); return; }
    ORDER.forEach((i, n) => {
      if (this.riseT[i] < 0) { if (this.ready[i] && I.t > 180 + n * 110) this.riseT[i] = 0; return; }
      const was = this.riseT[i];
      this.riseT[i] += dt;
      this.rise[i] = -15 * (1 - backOut(clamp01(this.riseT[i] / 780)));
      if (was < 260 && this.riseT[i] >= 260) { const p = this.islandPos(i); this.fx.rise([p[0], Math.min(p[1], (this.tall ? ISLANDS[i].tall : ISLANDS[i].pos)[1]), p[2]], ISLANDS[i].r); }
    });
    if (!I.dropped && this.riseT[4] > 420) { I.dropped = true; this.kr.drop(820); }
    if (I.t > 850 && !I.shown) { I.shown = true; this.onReveal?.(); }
    if (I.t > 2400 && I.dropped && !this.kr.jump && this.riseT.every((t) => t > 800)) this.endIntro();
  }

  // พากระติ๊บไปเกาะอื่น + เมฆวูบผ่าน
  travel(id, a = 0.6) {
    this.kr.goTo(id, !this.live || this.reduced());
    if (this.live && !this.reduced()) this.gust = { t: 0, ms: 800, a };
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
      if (t0 < t1 && t0 < bt) { bt = t0; best = { island: o.island, object: o.id }; }
    }
    ISLANDS.forEach((isl, i) => {
      const c = this.islandPos(i);
      const t = (c[1] - ro[1]) / rd[1];
      if (t > 0 && t < bt && Math.hypot(ro[0] + rd[0] * t - c[0], ro[2] + rd[2] * t - c[2]) < isl.r) { bt = t; best = { island: isl.id, object: null }; }
      // ตัวดินด้านล่าง ≈ ทรงกลม
      const sc = [c[0], c[1] - isl.r * 0.55, c[2]], r = isl.r * 0.72;
      const oc = ro.map((v, k) => v - sc[k]);
      const b = oc.reduce((s, v, k) => s + v * rd[k], 0), d = b * b - oc.reduce((s, v) => s + v * v, 0) + r * r;
      if (d > 0 && -b - Math.sqrt(d) < bt - 0.01 && -b - Math.sqrt(d) > 0) { bt = -b - Math.sqrt(d); best = { island: isl.id, object: null }; }
    });
    // ไม่โดนพื้น/วัตถุ แต่ชี้ที่ของสูงๆ บนเกาะ (ชิงช้า บอลลูน ฯลฯ) ก็นับเป็นเกาะนั้น
    if (!best) ISLANDS.forEach((isl, i) => {
      const c = this.islandPos(i), w = isl.r * 0.72; let t0 = 0, t1 = bt;
      [[c[0] - w, c[0] + w], [c[1], c[1] + isl.top], [c[2] - w, c[2] + w]].forEach(([lo, hi], k) => { const a = (lo - ro[k]) / rd[k], b = (hi - ro[k]) / rd[k]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); });
      if (t0 < t1) { bt = t0; best = { island: isl.id, object: null }; }
    });
    // ภาพรวม: วัตถุเล็กเกินจะเล็ง → นับเป็นเกาะ
    if (best && best.island !== focusId) best.object = null;
    return best;
  }

  // ชาวบ้านใต้เมาส์ (เฉพาะเกาะที่ดูอยู่) → { i, n } · hello = หันมาโบกมือ + พูดทักทาย
  pickVillager(x, y) {
    const i = ISLANDS.findIndex((s) => s.id === this.focusId);
    if (!this.live || i < 0) return null;
    const p = this.islandPos(i), K = this.cam.fl * this.cam.h / 2;
    let best = null, bd = 1e9;
    this.vil.isl[i].list.forEach((v, n) => { const s = this.cam.project([p[0] + v.x, p[1] + v.y + 0.75, p[2] + v.z]); if (!s) return; const d = Math.hypot(s[0] - x, s[1] - y); if (d < 0.6 * K / s[2] && s[2] < bd) { bd = s[2]; best = { i, n }; } });
    return best;
  }
  hello(h, text) {
    const v = this.vil.isl[h.i].list[h.n];
    if (this.reduced() || (v.state === 'wave' && v.hop < 1.6)) return false;
    const p = this.islandPos(h.i);
    if (v.slime) text = '♪';
    this.vil.hello(h.i, h.n); this.fx.hello([p[0] + v.x, p[1] + v.y + 1.75, p[2] + v.z], text); this.kick();
    return true;
  }

  setHover(h) {
    const same = h?.island === this.hover?.island && h?.object === this.hover?.object;
    if (same) return false;
    this.hover = h;
    if (h?.object) this.hiObj = OBJECTS.find((o) => o.id === h.object);
    this.kick();
    return true;
  }

  orbit(yaw, pitch = 0) { this.cam.orbit(yaw, pitch); this.kick(); }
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
    this.canvas.classList.remove('on'); this.fx.clear(); this.fx.c.width = 1;
    if (why !== 'disabled') console.info('[scene] static mode:', why);
    if (this.view) this.setView(this.view, 0);
    this.staticLayout();
    this.kick();
  }

  async initGL() {
    const gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail('context lost'); });
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    this.stats.gpu = name;
    if (/swiftshader|llvmpipe|basic render|software/i.test(name) && !this.params.has('gl')) throw new Error('software renderer');
    const cores = navigator.hardwareConcurrency || 4;
    this.q = this.params.get('q') || (matchMedia('(pointer: coarse)').matches || Math.min(this.cam.w, this.cam.h) < 600 || cores <= 4 ? 'low' : 'high');
    if (!Q[this.q]) this.q = 'high';
    this.scale = this.fixed || (this.q === 'low' ? 0.5 : 0.8);
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.ceiling = Q[this.q].max;

    const par = gl.getExtension('KHR_parallel_shader_compile');
    const t0 = performance.now();
    const make = (fs) => {
      const p = gl.createProgram();
      const shaders = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s;
      });
      gl.linkProgram(p);
      return { p, shaders };
    };
    // ม่านเมฆคอมไพล์ก่อน (~เฟรมเดียว) แล้วเริ่มบินได้เลยระหว่างรอฉากหลัก
    const link = (x) => {
      if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(x.shaders[1]) || gl.getProgramInfoLog(x.p)}`);
      x.u = {};
      const n = gl.getProgramParameter(x.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(x.p, i).name; x.u[nm.replace('[0]', '')] = gl.getUniformLocation(x.p, nm); }
      return x;
    };
    gl.bindVertexArray(gl.createVertexArray());
    this.clouds = link(make(CLOUDS_FRAG));
    if (this.intro) { this.canvas.classList.add('on'); this.kick(); }
    this.post = make(POST); this.glow = make(GLOW); this.world = make(fragFor(WORLD)); this.air = make(fragFor(AIR)); this.act = make(fragFor(ACT));
    this.isl = []; for (const i of ORDER) this.isl[i] = make(fragFor(i));
    // ถามสถานะแบบไม่บล็อกเธรดหลัก — หน้าแรกจึงกดได้ตลอดระหว่างรอ
    const done = (x) => !par || gl.getProgramParameter(x.p, par.COMPLETION_STATUS_KHR);
    const until = async (fn) => { while (!fn()) { await new Promise((r) => setTimeout(r, 16)); if (gl.isContextLost() || this.failed) return false; } return true; };

    const tex = (unit, src, mip) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    };
    // รอฟอนต์ของตัวอักษรบนจอตู้ (มาช้าก็ใช้ฟอนต์เครื่องไปก่อน แล้ววาดทับทีหลัง)
    const fonts = Promise.all([document.fonts.load("800 40px 'M PLUS Rounded 1c'", 'あ祭?'), document.fonts.load("600 40px 'Mitr'", 'ก')]).catch(() => {});
    await Promise.race([fonts, new Promise((r) => setTimeout(r, this.intro ? 250 : 1500))]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); // กันขอบมืดตอนย่อ (shader หารคืนเอง)
    tex(1, drawAtlas(), true);
    fonts.then(() => { if (this.failed) return; gl.activeTexture(gl.TEXTURE1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas()); gl.generateMipmap(gl.TEXTURE_2D); this.kick(); });
    this.rt = tex(2, null, false);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.rt, 0);
    this.depth = tex(3, null, false);   // เท็กซ์เจอร์ (ไม่ใช่ renderbuffer) เพราะ POST อ่านไปวาดเส้นขอบ
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);

    if (!(await until(() => done(this.post) && done(this.glow) && done(this.world)))) return;
    link(this.post); link(this.glow); link(this.world);
    this.gt = [4, 5].map((n) => { const t = tex(n, null, false), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; });
    const arrive = () => { if (!this.airReady && done(this.air)) { link(this.air); this.airReady = true; this.kick(); }
      if (!this.actReady && done(this.act)) { link(this.act); this.actReady = true; this.kick(); } ISLANDS.forEach((x, i) => { if (!this.ready[i] && done(this.isl[i])) { link(this.isl[i]); this.ready[i] = true; this.kick(); } }); return this.airReady && this.actReady && this.ready.every(Boolean); };
    const go = () => {
      this.live = true;
      this.mapStatic = null;
      this.cam.setViewport(window.innerWidth, window.innerHeight);
      if (this.view) this.setView(this.view, 0);
      this.kr.rest();
      this.kr.step(0.001, this.time);
    };
    // มีฉากเปิด: เริ่มได้เลยเมื่อ "โลก" พร้อม เกาะที่เหลือผุดตามมาเมื่อคอมไพล์เสร็จ
    if (this.intro) { go(); this.onLive?.(); this.kick(); }
    if (!(await until(arrive))) return;
    this.stats.compileMs = Math.round(performance.now() - t0);
    if (this.live) return;
    // ไม่มีฉากเปิด: เฟรมทดสอบก่อนสลับจากภาพนิ่ง — ช้าเกิน = เครื่องไม่ไหว (gl.finish ไม่รอจริงบนบางเครื่อง จึงใช้ readPixels)
    go();
    const probe = () => { const t = performance.now(); this.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t; };
    probe();
    const ms = probe();
    this.stats.probe = Math.round(ms);
    if (!this.fixed) {
      if (ms > 45 && this.q === 'high') { this.q = 'low'; this.ceiling = Q.low.max; this.scale = 0.5; }
      else if (ms > 22) this.scale = Math.max(0.4, this.scale * 0.75);
    }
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
    const list = near ? ISLANDS.filter((i) => i.id === near) : ISLANDS;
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
    return c.fit(this.bounds(ISLANDS, 0.8), m, key === 'tall' ? 0.74 : 0.19);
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
    if (!this.live && this.intro && this.clouds && !this.failed) {   // ยังคอมไพล์อยู่: พุ่งในอุโมงค์เมฆ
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
      if (this.spin && !still && !this.intro) this.cam.yawT += sec * 0.07;
      this.cam.calm = this.reduced();
      this.cam.sway = this.cam.calm ? 0 : Math.sin(this.time * 0.13) * 0.034 + Math.sin(this.time * 0.31 + 1) * 0.010;
      this.cam.bob = this.cam.calm ? 0 : Math.sin(this.time * 0.19) * 0.012;
      const k = this.reduced() ? 1 : 1 - Math.exp(-dt / 90);
      const ease = (cur, to, f = k) => { const n = cur + (to - cur) * f; if (Math.abs(to - n) < 0.004) return to; moving = true; return n; };
      const k2 = this.reduced() ? 1 : 1 - Math.exp(-dt / 170);
      ISLANDS.forEach((isl, i) => {
        this.lift[i] = ease(this.lift[i], !this.paused && this.hover?.island === isl.id ? 1 : 0);
        this.duck[i] = ease(this.duck[i], this.duckFor(i), k2);
      });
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

  // เกาะ i บังระหว่างกล้องกับเกาะที่ดูอยู่ไหม → ต้องหลบลงเท่าไร
  duckFor(i) {
    const f = ISLANDS.findIndex((x) => x.id === this.focusId);
    if (f < 0 || f === i) return 0;
    const key = this.tall ? 'tall' : 'pos', a = ISLANDS[f][key], b = ISLANDS[i][key], R = ISLANDS[i].r, y = this.cam.yaw;
    const dx = b[0] - a[0], dz = b[2] - a[2], along = dx * Math.sin(y) + dz * Math.cos(y), lat = Math.abs(dx * Math.cos(y) - dz * Math.sin(y));
    if (along < 1 || lat > R + ISLANDS[f].r + 1) return 0;
    if (this.cam.v.pitch < 0) {   // มองจากใต้เกาะ: เกาะที่ขวางต้องต่ำกว่าเส้นสายตาที่แหงนขึ้นไปหาก้นเกาะเป้าหมาย
      const up = a[1] - 1.3 * ISLANDS[f].r + Math.tan(this.cam.v.pitch) * (along + R);
      return Math.max(-34, Math.min(0, up - (b[1] + ISLANDS[i].top)));
    }
    const sight = a[1] - 1.5 + Math.tan(this.cam.v.pitch) * Math.max(0, along - R - ISLANDS[f].r * 0.6);
    return Math.max(-16, Math.min(0, sight - (b[1] + ISLANDS[i].top)));
  }

  // ปรับความละเอียดภายในจากเวลาที่การ์ดจอใช้จริง (มี timer query) — ไม่ไต่ขึ้นจนเฟรมตกแบบเดิม
  //   ★ เปลี่ยนขนาดภาพตอนกล้อง/กระติ๊บกำลังเคลื่อน = กระตุก → เลื่อนไปทำตอนนิ่ง เว้นแต่หนักเกินจริงๆ
  adapt(dt, still) {
    if (this.fixed || still || dt >= 100) { this.acc = this.n = 0; return; }
    this.acc += dt; this.n++;
    if (this.n < 24) return;
    const avg = this.acc / this.n, busy = this.cam.tw || this.kr.jump || this.intro, gpu = this.gpuMs;
    this.acc = this.n = 0;
    this.stats.ms = avg; this.stats.gpuMs = gpu; this.stats.hz = this.hz;
    // ★ โปรแกรมอื่นแย่งการ์ดจอ (เปิดเกมค้างไว้) = เวลาขึ้นลงมั่ว → พื้น 0.55 + เปลี่ยนไม่ถี่กว่า 1.5 วิ + ลดแล้วห้ามรีบเพิ่ม
    const now = this.last, floor = avg > 30 || this.q === 'low' ? 0.35 : 0.55;
    const set = (v) => {
      v = Math.round(Math.max(floor, Math.min(Q[this.q].max, v)) * 20) / 20;
      if (Math.abs(v - this.scale) < 0.09) return;
      if (v < this.scale) this.holdUp = now + 12000;
      this.scale = v; this.gpuMs = 0; this.holdAny = now + 1500;
    };
    // วาดเต็มอัตรา 120/144Hz แล้วเฟรมหล่น = มีคนแย่งการ์ดจอ → ล็อก 60 ไว้ 30 วิ (สลับไปมา = กระตุกกว่าเดิม)
    if (this.full && avg > this.hz * 1.4) { this.full = false; this.holdFull = now + 30000; }
    if (now < (this.holdAny || 0)) return;
    if (gpu) {
      // จอเร็ว: วาดเต็มอัตราได้ก็ต่อเมื่อความละเอียด 0.8 ยังเหลืองบ
      const at8 = gpu * Math.max(1, (0.8 / this.scale) ** 2);
      this.full = this.hz < 11.5 && now > (this.holdFull || 0) && at8 < this.hz * (this.full ? 0.8 : 0.5);
      const budget = this.full ? this.hz * 0.6 : 9;
      if (gpu > budget * 1.25 && (!busy || gpu > budget * 1.7)) set(this.scale * Math.max(0.65, Math.sqrt(budget / gpu)));
      else if (gpu < budget * 0.6 && !busy && now > (this.holdUp || 0)) set(this.scale * Math.min(1.25, Math.sqrt((budget * 0.8) / gpu)));
    } else if (!this.timer) {
      if (avg > 21) { this.ceiling = Math.max(0.35, this.scale - 0.05); set(this.scale * (avg > 32 ? 0.75 : 0.88)); }
      else if (avg < 17.6 && this.scale + 0.05 <= Math.min(this.ceiling, 0.9) && !busy) set(this.scale + 0.05);
    }
    this.slow = this.scale <= 0.36 && avg > 90 ? this.slow + 1 : 0;
    if (this.slow >= 5) this.fail('too slow');
  }

  // กรอบบนจอของเกาะ i (พิกเซลของ RT) — null = ไม่อยู่ในจอ
  scissor(i, W, H) {
    const p = this.islandPos(i), R = ISLANDS[i].r, r = R + 0.8, c = this.cam;
    let l = 1e9, t = 1e9, rr = -1e9, b = -1e9;
    for (const x of [-r, r]) for (const y of [-1.35 * R - 2, TOP]) for (const z of [-r, r]) {
      const s = c.project([p[0] + x, p[1] + y, p[2] + z]);
      if (!s) return [0, 0, W, H];
      l = Math.min(l, s[0]); rr = Math.max(rr, s[0]); t = Math.min(t, s[1]); b = Math.max(b, s[1]);
    }
    const k = W / c.w, x0 = Math.max(0, Math.floor(l * k)), x1 = Math.min(W, Math.ceil(rr * k)), y0 = Math.max(0, Math.floor(H - b * k)), y1 = Math.min(H, Math.ceil(H - t * k));
    return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
  }

  uniforms(prog, W, H) {
    const { gl, cam, kr } = this, u = prog.u, q = Q[this.q], key = this.tall ? 'tall' : 'wide';
    gl.useProgram(prog.p);
    gl.uniform2f(u.iResolution, W, H);
    gl.uniform1f(u.iTime, this.time);
    gl.uniform3fv(u.uRo, cam.ro);
    gl.uniform3fv(u.uTa, cam.v.ta);
    gl.uniform1f(u.uFl, cam.fl);
    gl.uniform1f(u.uDist, cam.v.dist);
    gl.uniform2fv(u.uOff, cam.off);
    gl.uniform1i(u.uSteps, q.steps);
    gl.uniform1i(u.uShadow, q.shadow);
    gl.uniform4f(u.uKr, kr.pos[0], kr.pos[1] + (this.intro && !this.intro.dropped ? 80 : 0), kr.pos[2], KR_SCALE);   // ฉากเปิด: ยังไม่ถึงคิวหล่น = อยู่นอกจอ
    gl.uniform4f(u.uKp, kr.sq, kr.yaw, kr.lid, this.blink ?? 1);
    gl.uniform3fv(u.uFlip, kr.flip);
    gl.uniform3fv(u.uH1, kr.h1); gl.uniform3fv(u.uH2, kr.h2);
    gl.uniform2fv(u.uLook, kr.look);
    gl.uniform3fv(u.uPuff, this.puff);
    const sy = this.sunYaw;
    if (u.SUN) gl.uniform3fv(u.SUN, spinY(SUN, sy));
    if (u.RIM) gl.uniform3fv(u.RIM, spinY(RIM, sy));
    if (u.uCl) {   // ของที่หมุนมาอยู่ฝั่งกล้อง: เมฆจมต่ำลง · เกาะไกลหดหาย → ไม่มีอะไรมาบังเลนส์
      const near = (x, z) => (x - cam.v.ta[0]) * Math.sin(cam.yaw) + (z - cam.v.ta[2]) * Math.cos(cam.yaw), D = this.dragon, t = this.time;
      gl.uniform4fv(u.uCl, CLOUDS[key].flatMap((c, i) => { const x = c[0] + Math.sin(t * 0.07 + i * 2) * 1.2; return [x, c[1] + 0.25 * Math.sin(t * 0.5 + i) - Math.max(0, near(x, c[2]) - 4) * 0.42, c[2], c[3]]; }));
      gl.uniform4fv(u.uIt, ISLETS.flatMap(([a, r, y, s], i) => { const x = Math.sin(a * 6.2832) * r, z = Math.cos(a * 6.2832) * r; return [x, y + 0.5 * Math.sin(t * 0.4 + i * 2), z, s * smooth(clamp01((6 - near(x, z)) / 12))]; }));
      gl.uniform4f(u.uDr, D.pos[0], D.pos[1] - 0.28 * D.flap - (D.show < 0.02 ? 90 : 0), D.pos[2], (this.tall ? 1.35 : 1.7) * Math.max(0.02, D.show ?? 1));
      gl.uniform1f(u.uDn, D.nose || 0);
      gl.uniform4f(u.uDp, D.yaw, D.roll, D.flap, (D.t || 0) * 1.5);
    }
    gl.uniform4fv(u.uMoon, MOON[key]);
    if (this.hiObj && this.hi > 0) {
      const b = this.objectBase(this.hiObj), c = hex(this.hiObj.color);
      gl.uniform4f(u.uHi, b[0], b[1] + this.hiObj.box[1] * 0.42, b[2], Math.max(this.hiObj.box[0], this.hiObj.box[1] * 0.5) * 1.35);
      gl.uniform3f(u.uHiCol, c[0] * this.hi, c[1] * this.hi, c[2] * this.hi);
    } else { gl.uniform4f(u.uHi, 0, 0, 0, 0); gl.uniform3f(u.uHiCol, 0, 0, 0); }
    gl.uniform1i(u.uAtlas, 1);
  }

  draw() {
    const { gl, post, cam } = this;
    const { w, h } = cam;
    gl.disable(gl.BLEND);
    const out = Math.min(window.devicePixelRatio || 1, 2, 2560 / w);
    const OW = Math.round(w * out), OH = Math.round(h * out);
    const W = Math.max(2, Math.round(w * this.scale)), H = Math.max(2, Math.round(h * this.scale));
    if (this.canvas.width !== OW || this.canvas.height !== OH) { this.canvas.width = OW; this.canvas.height = OH; }
    gl.activeTexture(gl.TEXTURE2);
    if (this.rw !== W || this.rh !== H) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, W, H, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.activeTexture(gl.TEXTURE2);
      this.rw = W; this.rh = H;
    }
    this.stats.scale = this.scale;

    // จับเวลา GPU จริงเป็นระยะ
    const T = this.timer;
    if (T && this.query && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(T.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6; this.gpuMs = this.gpuMs ? this.gpuMs * 0.7 + ms * 0.3 : ms; }
      gl.deleteQuery(this.query); this.query = null;
    }
    const time = T && !this.query;
    if (time) { this.query = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, this.query); }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
    this.uniforms(this.world, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LESS);
    if (this.airReady) { this.uniforms(this.air, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.SCISSOR_TEST);
    ISLANDS.forEach((isl, i) => {
      if (!this.ready[i] || this.rise[i] < -16) return;
      const sc = this.scissor(i, W, H);
      if (!sc) return;
      gl.scissor(...sc);
      for (const prog of this.actReady ? [this.isl[i], this.act] : [this.isl[i]]) {
        this.uniforms(prog, W, H);
        const u = prog.u, v = this.vil.isl[i];
        gl.uniform4f(u.uI, ...this.islandPos(i), isl.r);
        gl.uniform4fv(u.uV, v.V); gl.uniform4fv(u.uVa, v.A); gl.uniform3fv(u.uVh, v.H); gl.uniform3fv(u.uVo, v.O);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    });
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST);

    // แสงฟุ้ง: 1/5 ของภาพ · คัดส่วนสว่าง+เบลอแนวนอน แล้วเบลอแนวตั้ง
    const gw = Math.max(2, W / 5 | 0), gh = Math.max(2, H / 5 | 0), G = this.glow;
    if (this.gw !== gw || this.gh !== gh) { this.gw = gw; this.gh = gh; for (const n of [4, 5]) { gl.activeTexture(gl.TEXTURE0 + n); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } gl.activeTexture(gl.TEXTURE2); }
    gl.useProgram(G.p); gl.viewport(0, 0, gw, gh); gl.uniform2f(G.u.uOut, gw, gh);
    for (const n of [0, 1]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.gt[n]); gl.uniform1i(G.u.uTex, n ? 4 : 2);
      gl.uniform2f(G.u.uDir, n ? 0 : 1.5 / gw, n ? 1.5 / gh : 0); gl.uniform1f(G.u.uCut, n ? 0 : 0.86);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.useProgram(post.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, OW, OH);
    gl.uniform1i(post.u.uTex, 2); gl.uniform1i(post.u.uDepth, 3); gl.uniform1i(post.u.uGlow, 5);
    gl.uniform2f(post.u.uOut, OW, OH);
    gl.uniform1f(post.u.uDim, this.dim);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
    if (!this.reduced()) this.fx.draw(cam, this.time, !this.intro && !this.focusId);
  }

  drawClouds(open, a, cen = [0, 0]) {
    const { gl, clouds } = this, c = this.canvas;
    if (!this.live) {   // ยังไม่มีฉากหลัก: ตั้งขนาดแคนวาสเอง (ครึ่งความละเอียดพอ เมฆนุ่มอยู่แล้ว)
      const W = Math.round(window.innerWidth * 0.6), H = Math.round(window.innerHeight * 0.6);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    }
    gl.useProgram(clouds.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, c.width, c.height);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(clouds.u.uOut, c.width, c.height);
    gl.uniform2f(clouds.u.uCen, cen[0] * 0.8, cen[1] * 0.8);
    gl.uniform1f(clouds.u.uZ, this.cloudZ);
    gl.uniform1f(clouds.u.uOpen, open);
    gl.uniform1f(clouds.u.uA, a);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  // ตากระติ๊บมองตามเมาส์
  lookAt(x, y) {
    const s = this.cam.project([this.kr.pos[0], this.kr.pos[1] + 1.3, this.kr.pos[2]]);
    if (!s) return;
    const dx = x - s[0], dy = y - s[1], l = Math.hypot(dx, dy) || 1, m = Math.min(1, l / 260);
    this.kr.want = [(dx / l) * m * 0.075, (-dy / l) * m * 0.045];
  }

  // ถ่ายภาพนิ่งจาก shader จริง (tools/shoot_scene.py ใช้ทำ poster + OG image)
  async capture(w, h, view, { scale = 1, type = 'image/png' } = {}) {
    const keep = [this.cam.v, this.scale, this.q, this.cam.w, this.cam.h, this.live], view0 = this.view;
    cancelAnimationFrame(this.raf); this.raf = 1; // ล็อกลูป
    this.q = 'high'; this.scale = scale; this.cam.sway = 0; this.dim = 1;
    this.endIntro(); this.gust = null; this.puff = [0, 0, 1]; this.blink = 1; this.fx.clear();
    this.cam.setViewport(w, h);   // ก่อนวางกระติ๊บเสมอ — ผังแนวตั้ง/แนวนอนคนละตำแหน่ง
    this.duck.fill(0); this.time = 4; this.sunYaw = 0; Object.assign(this.dragon, { a: 3.75, y: 8.4, t: 1 }); this.stepDragon(0.0001); this.kr.goTo('home', true); this.kr.rest(); this.kr.step(0.0001, 2.1);
    this.live = false;
    const v = typeof view === 'string' ? this.posterView(view) : this.cam.fit(this.bounds(ISLANDS, 0.8), view.rect, view.pitch);
    this.cam.goTo(v, 0); this.dragon.snap = true; this.stepDragon(0.0001);
    this.draw();
    const url = this.canvas.toDataURL(type);
    [this.cam.v, this.scale, this.q, this.cam.w, this.cam.h, this.live] = keep;
    this.raf = 0; if (view0 && this.live) this.setView(view0, 0); this.kick();
    return url;
  }
}
