// ============================================
// vfx.js — วาดเอฟเฟกต์ของ fx.js ด้วย three.js (เดิมเป็น canvas 2D ซ้อนจอ — รอบ 14 ย้ายเข้าฉากจริงทั้งหมด)
//   อนุภาค = แผ่นภาพ instancing ผืนเดียว (อ่าน depth → หลบหลังตึกได้ ฝุ่นจางนุ่มตรงที่ชนพื้น) · หางรุ้ง = ริบบิ้น mesh
//   ฝูงนก = mesh กระพือปีกใน shader · กรอบเล็งเป้า = แผ่นเดียวหันหากล้อง
//   แผ่นภาพ: R = ส่วนที่ย้อมสี · G = ส่วนครีม/ขาว · B = ส่วนเส้นเข้ม · A = ทึบ
// ============================================
import * as T from '../../vendor/three.js';
import { U } from './materials.js';
import { NOISE, AIR } from './sky.glsl.js';
import { canvasTex, col } from './kit.js';
import { cam3, SOFT, over } from './sky.js';

const TAU = Math.PI * 2, { sin, cos, min, max, abs } = Math;
const CHARS = ['あ', 'ก', 'A', '文', 'ฮ', 'ん', 'ค', '訳', '♪', '♫'], CELL = { puff: 0, star: 1, boom: 2, petal: 3, mail: 4, glint: 5, ring: 6, dot: 7, streak: 8, petalS: 9, bulb: 20 }, NX = 6, NY = 4;
const hexes = new Map(), lin = (c) => { let v = hexes.get(c); if (!v) hexes.set(c, v = col(c.length === 4 ? `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}` : c)); return v; };

function atlas() {
  return canvasTex(NX * 128, NY * 128, (g) => {
    const cell = (i, fn) => { g.save(); g.translate((i % NX) * 128 + 64, Math.floor(i / NX) * 128 + 64); g.beginPath(); g.rect(-63, -63, 126, 126); g.clip(); fn(); g.restore(); };
    const RD = '#ff0000', GR = '#00ff00', BL = '#0000ff', poly = (n, f) => { g.beginPath(); for (let i = 0; i < n; i++) { const [r, a] = f(i); g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); };
    const soft = (x, y, r, a = 0.95) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,255,0,${a})`); q.addColorStop(0.5, `rgba(0,255,0,${a * 0.6})`); q.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); };
    cell(0, () => { soft(0, -6, 54); soft(-25, 12, 36); soft(26, 12, 34); });
    cell(1, () => { poly(8, (i) => [i % 2 ? 17 : 58, i * TAU / 8]); g.fillStyle = RD; g.fill(); });
    cell(2, () => { for (const [m, c] of [[1.22, BL], [1.08, RD], [0.66, GR]]) { poly(18, (i) => [48 * m * (i % 2 ? 0.56 : 0.86 + 0.18 * ((i * 7) % 3) / 2), i * TAU / 18]); g.fillStyle = c; g.fill(); } });
    const petal = (w) => { g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w * 0.6, -w * 0.75, w * 0.6, -w * 0.7, w, -w * 0.12); g.lineTo(w * 0.72, 0); g.lineTo(w, w * 0.12); g.bezierCurveTo(w * 0.6, w * 0.7, -w * 0.6, w * 0.75, -w, 0); g.fill(); };
    cell(3, () => { g.fillStyle = RD; petal(56); });
    cell(4, () => { g.fillStyle = GR; g.strokeStyle = RD; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); g.rect(-54, -36, 108, 72); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-54, -36); g.lineTo(0, 10); g.lineTo(54, -36); g.stroke(); });
    cell(5, () => { soft(0, 0, 42, 0.5); poly(8, (i) => [i % 2 ? 7 : i % 4 ? 38 : 60, i * TAU / 8]); g.fillStyle = GR; g.fill(); });
    cell(6, () => { g.strokeStyle = RD; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 55, 0, 7); g.stroke(); });
    cell(7, () => { g.fillStyle = RD; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fill(); });
    cell(8, () => { const q = g.createLinearGradient(-62, 0, 62, 0); q.addColorStop(0, 'rgba(0,255,0,0)'); q.addColorStop(0.5, 'rgba(0,255,0,1)'); q.addColorStop(1, 'rgba(0,255,0,0)'); g.strokeStyle = q; g.lineWidth = 26; g.beginPath(); g.moveTo(-62, 0); g.lineTo(62, 0); g.stroke(); });
    cell(9, () => { for (const [m, a] of [[1.12, 0.16], [1.04, 0.2], [0.96, 0.24], [0.88, 0.3]]) { g.fillStyle = `rgba(255,0,0,${a})`; petal(54 * m); } });
    cell(20, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 62); q.addColorStop(0, 'rgba(255,0,0,.9)'); q.addColorStop(0.3, 'rgba(255,0,0,.35)'); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); });
    CHARS.forEach((c, i) => cell(10 + i, () => { g.font = '800 88px "M PLUS Rounded 1c", Mitr, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 17; g.strokeStyle = GR; g.strokeText(c, 0, 4); g.fillStyle = RD; g.fillText(c, 0, 4); }));
  });
}

const N = 330, TR = 48;
export class Vfx {
  constructor() {
    this.group = new T.Group(); this.tex = atlas();
    // ── อนุภาค ──
    const q = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    for (const k of ['aA', 'aB', 'aC']) { this[k] = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this[k].setUsage?.(35048); g.setAttribute(k, this[k]); }   // A = xyz+ขนาด · B = ช่อง, หมุน, ทึบ, ยืดตั้ง · C = สี + แบบ (0 หันหากล้อง 1 นอนกับพื้น 2 หน้าเลนส์)
    g.instanceCount = 0; this.g = g;
    this.ps = new T.Mesh(g, over({ uniforms: { ...U, ...cam3, uTex: { value: this.tex } },
      vertexShader: `attribute vec4 aA,aB,aC; uniform vec3 uUu,uVv; varying vec2 vT; varying vec3 vC; varying float vA,vK;
        void main(){ vec2 c=position.xy*vec2(1.,aB.w); float s=sin(aB.y),k=cos(aB.y); c=vec2(k*c.x-s*c.y,s*c.x+k*c.y); vec3 X=aC.w==1.?vec3(1.,0.,0.):uUu, Y=aC.w==1.?vec3(0.,0.,-1.):uVv;
          vec2 id=vec2(mod(aB.x,${NX}.),floor(aB.x/${NX}.)); vT=(id+vec2(position.x,-position.y)*.49+.5)/vec2(${NX}.,${NY}.); vT.y=1.-vT.y; vC=aC.rgb; vA=aB.z; vK=aB.x==0.?1.:0.; if(aC.w==2.) vK=2.;
          gl_Position=projectionMatrix*viewMatrix*vec4(aA.xyz+(X*c.x+Y*c.y)*aA.w,1.); }`,
      fragmentShader: `precision highp float; uniform sampler2D uTex; varying vec2 vT; varying vec3 vC; varying float vA,vK; ${SOFT}
        void main(){ vec4 t=texture2D(uTex,vT); if(t.a<.004) discard; vec3 w=t.rgb/max(t.r+t.g+t.b,.001); float z=1./gl_FragCoord.w, a=t.a*vA*(vK==2.?1.:clamp((sceneZ()-z)*(vK==1.?1.2:8.)+(vK==1.?.15:1.2),0.,1.));
          vec3 c=w.r*vC*1.08+w.g*vec3(1.04,1.,.93)+w.b*vec3(.19,.045,.01); gl_FragColor=vec4(c*a,a); }` }));
    this.ps.frustumCulled = false; this.ps.renderOrder = 6;
    // ── หางรุ้ง ──
    const t = new T.BufferGeometry(), ix = []; this.tp = new T.BufferAttribute(new Float32Array(TR * 2 * 3), 3); this.tu = new T.BufferAttribute(new Float32Array(TR * 2 * 2), 2); for (let i = 0; i < TR - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    t.setAttribute('position', this.tp); t.setAttribute('uv', this.tu); t.setIndex(ix); t.setDrawRange(0, 0);
    this.trail = new T.Mesh(t, over({ uniforms: { ...cam3 }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; varying vec2 vU; ${SOFT} void main(){ float b=clamp(vU.x*6.,0.,5.999); int i=int(b); vec3 c=i==0?vec3(1.,.30,.40):i==1?vec3(1.,.58,.24):i==2?vec3(1.,.90,.35):i==3?vec3(.34,.86,.55):i==4?vec3(.32,.68,1.):vec3(.55,.45,1.); c=mix(c,vec3(1.),.10+.25*(1.-abs(fract(b)*2.-1.)));
        float a=.80*min(1.,vU.y*1.5)*smoothstep(0.,.05,vU.x)*smoothstep(1.,.95,vU.x)*clamp((sceneZ()-1./gl_FragCoord.w)*3.+1.,0.,1.); gl_FragColor=vec4(c*a,a); }` })); this.trail.frustumCulled = false; this.trail.renderOrder = 5;
    // ── ฝูงนก (ตัว V 9 ตัว) ──
    const w = [], bi = []; for (let i = 0; i <= 8; i++) { const x = i / 4 - 1, c = 0.30 * (1 - abs(x)) ** 0.7 + 0.02; w.push(x, 0, c - 0.25 * abs(x), x, 0, -c * 0.8 - 0.25 * abs(x)); if (i < 8) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const b = new T.InstancedBufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(w, 3)); b.setIndex(bi); b.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array(9).map((_, i) => i), 1)); b.instanceCount = 9;
    this.birds = new T.Mesh(b, over({ uniforms: { ...U, ...cam3 }, vertexShader: `attribute float aI; uniform float iTime; varying vec3 vW;
        void main(){ float m=floor((aI+1.)*.5), a=iTime*.045+3.6-.036*m, r=40.+(mod(aI,2.)<.5?1.25:-1.25)*m; vec3 C=vec3(cos(a)*r,13.+.4*sin(iTime*.6+aI),sin(a)*r), F=vec3(-sin(a),0.,cos(a)), S=vec3(cos(a),0.,sin(a));
          float x=position.x, f=sin(iTime*5.5+aI*.7)*(.25+.75*max(0.,sin(iTime*.7+aI*.25))), y=abs(x)*(.10+.55*f)-x*x*.18*f; vW=C+(S*x*(1.-.12*abs(f))+vec3(0.,1.,0.)*y+F*position.z)*.62; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `precision highp float; uniform vec2 uSunH; uniform vec3 uCam; uniform float uDist; varying vec3 vW; ${NOISE}${AIR}${SOFT} void main(){ float z=1./gl_FragCoord.w, a=smoothstep(uDist+4.,uDist+16.,z)*clamp((sceneZ()-z)*2.,0.,1.); if(a<.01) discard; vec3 c=mix(vec3(.17,.15,.40),air(normalize(vW-uCam)),.42); gl_FragColor=vec4(c*a,a); }` })); this.birds.frustumCulled = false; this.birds.renderOrder = 0;
    // ── กรอบเล็งเป้า: เชือกแดงขมวดสี่มุม ──
    const uM = { value: new T.Vector4(1, 1, 0, 1) }; this.mk = new T.Mesh(new T.PlaneGeometry(2, 2), over({ uniforms: { uM, ...cam3, uP: { value: new T.Vector3() } }, vertexShader: 'uniform vec4 uM; uniform vec3 uP,uUu,uVv; varying vec2 vP; void main(){ vP=position.xy*(uM.xy+uM.w*8.); gl_Position=projectionMatrix*viewMatrix*vec4(uP+uUu*vP.x+uVv*vP.y,1.); }',
      fragmentShader: `precision highp float; uniform vec4 uM; varying vec2 vP; float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
        void main(){ vec2 p=abs(vP), h=uM.xy; float L=min(h.x,h.y)*.34, u=uM.w, d=min(seg(p,h,vec2(h.x-L,h.y)),seg(p,h,vec2(h.x,h.y-L))); d=min(d,abs(length(p-h)-u*3.)); float o=smoothstep(3.4*u,2.4*u,d), i=smoothstep(2.1*u,1.1*u,d), a=o*uM.z; gl_FragColor=vec4(mix(vec3(1.,.985,.95),vec3(.72,.022,.055),i)*a,a); }` })); this.mk.frustumCulled = false; this.mk.renderOrder = 8;
    this.group.add(this.birds, this.trail, this.ps, this.mk);
  }
  fonts() { const t = atlas(); this.tex.image = t.image; this.tex.needsUpdate = true; }

  update(fx, cam, birds, hero, on) {
    this.group.visible = on; if (!on) return;
    const K = cam.fl * cam.h / 2, A = this.aA.array, B = this.aB.array, C = this.aC.array; let n = 0;
    const put = (x, y, z, s, cell, r, a, st, c, md) => { if (n >= N || a < 0.004) return; const i = n++ * 4; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = s; B[i] = cell; B[i + 1] = r; B[i + 2] = a; B[i + 3] = st; C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; C[i + 3] = md; };
    for (const q of fx.ps) {
      const k = q.t / q.life, x = q.p[0] + (q.wob !== undefined ? 0.22 * sin(q.t * 2.4 + q.wob) : 0), [, y, z] = q.p, c = lin(q.c), late = min(1, (1 - k) * 2.2), a = late * (q.k === 'text' || q.k === 'mail' || q.k === 'petal' ? min(1, q.t * 2) : 1);
      if (q.k === 'puff') put(x, y, z, q.s * (1.1 + 1.3 * k), 0, q.r, 0.8 * (1 - k) ** 1.3, 1, c, 0);
      else if (q.k === 'glint') { const e = max(0, sin(k * Math.PI)) ** 1.5; put(x, y, z, q.s * e * 1.05, 5, k * 0.5 - 0.25, e, 1, c, 0); }
      else if (q.k === 'ring') put(x, y + 0.02, z, q.s * (1 - (1 - k) ** 3) * 1.1 + 0.01, 6, 0, 1 - k, 1, c, q.flat === false ? 0 : 1);
      else if (q.k === 'boom') put(x, y, z, q.s * min(1, 0.45 + k * 2.2) * 1.28, 2, q.r, min(1, (1 - k) * 2.5), 1, c, 0);
      else if (q.k === 'star') put(x, y, z, q.s * (1 - k * 0.6) * 1.1, 1, -q.r, a, 1, c, 0);
      else if (q.k === 'petal') put(x, y, z, q.s * 1.15, 3, -q.r, a, 0.25 + 0.75 * abs(cos(q.r * 0.7)), c, 0);
      else if (q.k === 'text') put(x, y, z, q.s * 0.92 * min(1, 0.6 + q.t), 10 + max(0, CHARS.indexOf(q.x)), 0, a, 1, c, 0);
      else if (q.k === 'mail') put(x, y, z, q.s * 1.18, 4, -(q.r + 0.2 * sin(q.t * 3)), a, 1, c, 0);
      else put(x, y, z, q.s, 7, 0, a, 1, c, 0);
    }
    // ของหน้าเลนส์: แปลงพิกัดจอ → โลก ที่ระยะ d
    const lens = (px, py, d, s, cell, r, a, st, c) => { const sx = ((2 * px - cam.w) / cam.h - cam.off[0]) * d / cam.fl, sy = ((cam.h - 2 * py) / cam.h - cam.off[1]) * d / cam.fl, p = [0, 1, 2].map((i) => cam.ro[i] + cam.ww[i] * d + cam.uu[i] * sx + cam.vv[i] * sy); put(...p, s * d / K, cell, r, a, st, c, 2); };
    if (hero > 0.02) for (const q of fx.pet) { const w = (5 + 19 * q.z * q.z) * min(1.2, cam.h / 800); lens(q.x * cam.w, q.y * cam.h, 6 - 3 * q.z, w * 1.14, q.z > 0.75 ? 9 : 3, -q.r * 0.6, (q.z > 0.75 ? 0.8 : 0.85) * hero, 0.25 + 0.75 * abs(cos(q.r * 0.9)), lin(q.c)); }
    for (const q of fx.wind) { const e = sin(min(1, q.t) * Math.PI), l = q.l * (0.35 + e) / 2; lens(q.x, q.y, 3, l, 8, q.c * 0.0012, 0.42 * e, q.w * (0.4 + e) * 2.4 / l, [1, 1, 1]); }
    this.g.instanceCount = n; this.ps.visible = n > 0; for (const k of ['aA', 'aB', 'aC']) this[k].needsUpdate = true;
    // หางรุ้ง
    const t = fx.trail, m = min(TR, t.length), o = t.length - m, P = this.tp.array, V = this.tu.array; this.trail.visible = m > 2;
    if (m > 2) { for (let i = 0; i < m; i++) { const q = t[o + i], a = t[o + max(0, i - 1)].p, b = t[o + min(m - 1, i + 1)].p, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [cam.ro[0] - q.p[0], cam.ro[1] - q.p[1], cam.ro[2] - q.p[2]], s = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]], k = max(0, 1 - q.t / 0.55), l = 0.42 * k ** 0.8 / (Math.hypot(...s) || 1);
      for (const e of [0, 1]) { const j = i * 2 + e; for (let u = 0; u < 3; u++) P[j * 3 + u] = q.p[u] + s[u] * l * (e ? 1 : -1); V[j * 2] = e; V[j * 2 + 1] = k; } } this.tp.needsUpdate = this.tu.needsUpdate = true; this.trail.geometry.setDrawRange(0, (m - 1) * 6); }
    this.birds.visible = birds;
    const M = fx.mark; this.mk.visible = !!M && M.k > 0.03; if (this.mk.visible) { const u = this.mk.material.uniforms, z = max(1, (M.p[0] - cam.ro[0]) * cam.ww[0] + (M.p[1] - cam.ro[1]) * cam.ww[1] + (M.p[2] - cam.ro[2]) * cam.ww[2]), e = 1 + 0.35 * (1 - M.k) + 0.025 * sin(U.iTime.value * 5), px = z / K; u.uP.value.set(...M.p); u.uM.value.set(M.w * e, M.h * e, M.k, px * min(1.5, max(1, M.w / px * 0.012))); }
  }
}
