// ============================================
// render.js — ตัววาดภาพด้วย three.js: เงาแดด → ฉาก (MSAA) → ชั้นเมฆ/ลม → แสงฟุ้ง + ลำแสงเช้า → เกรดสี
//   scene.js เป็นคนคุมเวลา กล้อง และตรรกะทั้งหมด ไฟล์นี้รับสถานะมาวาดอย่างเดียว
// ============================================
import * as T from '../../vendor/three.js';
import { LANDS, ISLETS } from '../../data/islands.js';
import { CLOUDS_FRAG } from '../clouds.frag.js';
import { drawAtlas } from '../atlas.js';
import { U, depthMat } from './materials.js';
import { detail } from './kit.js';
import { buildLand, setAtlas } from './lands.js';
import { chibi, slime, kratib, dragon } from './actors.js';
import { Vfx } from './vfx.js';
import { vista, VISTA } from './vista.js';
import { skyMesh, cam3, screenTri, Clouds, windLines, seeds, islets } from './sky.js';

const NEAR = 0.5, FAR = 640, FS = 'precision highp float; varying vec2 vUv;', VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (frag, uniforms, o = {}) => new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: FS + frag, depthTest: false, depthWrite: false, ...o });
const pause = () => new Promise((r) => setTimeout(r, 0));

export class World {
  constructor(canvas) {
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    R.outputColorSpace = T.LinearSRGBColorSpace; R.toneMapping = T.NoToneMapping; R.setPixelRatio(1); R.autoClear = true; R.setClearColor(0, 1); R.info.autoReset = false;
    this.gl = R.getContext(); this.err = '';
    R.debug.onShaderError = (gl, p, vs, fs) => { this.err = `${gl.getShaderInfoLog(vs) || ''} ${gl.getShaderInfoLog(fs) || ''}`.slice(0, 900); console.error('[scene] shader', this.err); };
    this.cam = new T.Camera(); this.sun = new T.Camera(); for (const c of [this.cam, this.sun]) c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; this.sun.layers.set(1);
    this.scene = new T.Scene(); this.over = new T.Scene(); this.fs = new T.Mesh(screenTri); this.fs.frustumCulled = false; this.fsScene = new T.Scene(); this.fsScene.add(this.fs);
    this.clouds = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uOut: { value: new T.Vector2() }, uCen: { value: new T.Vector2() }, uZ: { value: 0 }, uOpen: { value: 0 }, uA: { value: 1 } },
      vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: CLOUDS_FRAG.replace(/^#version.*\n/, ''), depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    this.land = LANDS.map(() => null); this.W = this.H = 0;
  }

  full(mat, rt) { this.fs.material = mat; this.R.setRenderTarget(rt); this.R.render(this.fsScene, this.cam); }
  size(w, h) { const c = this.R.domElement; if (c.width !== w || c.height !== h) this.R.setSize(w, h, false); }

  drawClouds(w, h, z, open, a, cen) { const u = this.clouds.uniforms; if (w) this.size(w, h); const c = this.R.domElement; u.uOut.value.set(c.width, c.height); u.uCen.value.set(cen[0], cen[1]); u.uZ.value = z; u.uOpen.value = open; u.uA.value = a; this.R.autoClear = false; this.full(this.clouds, null); this.R.autoClear = true; }

  // สร้างของที่ใช้ร่วม + เกาะทีละเกาะ (เว้นจังหวะให้หน้าเว็บตอบสนองระหว่างนั้น)
  async build(low, vil, order, onBase, onLand) {
    const { R, scene } = this; this.low = low;
    U.uDetail.value = detail(); this.atlas = new T.CanvasTexture(drawAtlas()); this.atlas.colorSpace = T.NoColorSpace; this.atlas.generateMipmaps = true; this.atlas.minFilter = T.LinearMipmapLinearFilter; this.atlas.anisotropy = 8; setAtlas(this.atlas);
    await pause();
    const S = this.S = low ? 2048 : 4096; this.shadow = new T.WebGLRenderTarget(S, S, { depthTexture: new T.DepthTexture(S, S, T.UnsignedIntType), generateMipmaps: false });
    const d = this.shadow.depthTexture; d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; U.uShadow.value = d; U.uTexel.value = 1 / S;
    this.sky = skyMesh(); scene.add(this.sky); await R.compileAsync(scene, this.cam); await pause();
    this.kr = kratib(); this.dr = dragon(); scene.add(this.kr, this.dr); await pause();
    this.cl = new Clouds(low); this.wind = windLines(low ? 5 : 7); this.seed = seeds(low ? 80 : 130); this.vfx = new Vfx(); this.over.add(this.cl.mesh, this.wind, this.seed, this.vfx.group);
    this.post(); this.fsx = [this.down, this.up, this.ray, this.fin]; await Promise.all([R.compileAsync(this.over, this.cam), ...this.fsx.map((m) => { const s = new T.Scene(), q = new T.Mesh(screenTri, m); s.add(q); return R.compileAsync(s, this.cam); })]);
    await R.compileAsync(scene, this.cam); if (this.err) throw new Error(`shader: ${this.err}`);
    onBase();
    for (const i of order) {
      await pause(); const g = buildLand(i, low); await pause();
      g.userData.who = vil.isl[i].list.map((v) => { const o = v.slime ? slime(v.hat, v.cloth) : chibi(v.hat, v.hair, v.cloth, v.sp); g.add(o); return [v, o]; });
      await R.compileAsync(g, this.cam, scene); if (this.err) throw new Error(`shader: ${this.err}`);
      g.matrixAutoUpdate = true; this.land[i] = g; scene.add(g); onLand(i);
    }
    await pause(); this.it = islets(); for (const g of this.it) { g.visible = false; scene.add(g); }
    this.vi = []; for (const [i, g] of vista(low)) { await pause(); this.vi[i] = g; g.visible = false; scene.add(g); } await R.compileAsync(scene, this.cam);
  }
  fonts() { this.atlas.image = drawAtlas(); this.atlas.needsUpdate = true; this.vfx.fonts(); }

  post() {
    const D = cam3.uDepth, t = () => ({ value: null });
    this.down = pass(`uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i%2,i/2)*2.-1.; vec3 c=min(texture2D(uTex,vUv+o*uPx).rgb,vec3(6.)); if(uCut>0.){ float y=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut+.9,y); } s+=c; } gl_FragColor=vec4(s*.25,1.); }`, { uTex: t(), uPx: { value: new T.Vector2() }, uCut: { value: 0 } });
    this.up = pass(`uniform sampler2D uTex; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=float((2-abs(x))*(2-abs(y))); s+=w*texture2D(uTex,vUv+vec2(x,y)*uPx).rgb; } gl_FragColor=vec4(s/16.*uK,1.); }`, { uTex: t(), uPx: { value: new T.Vector2() }, uK: { value: 1 } }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
    this.ray = pass(`uniform sampler2D uDepth; uniform vec2 uOut,uSunP; void main(){ vec2 d=(uSunP-vUv)/28.; float s=0.,w=0.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
      for(int i=0;i<28;i++){ vec2 p=vUv+d*(float(i)+j); float k=.35+float(i)/28.; bool o=any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))); s+=k*(o?.8:step(.99999,textureLod(uDepth,p,0.).r)); w+=k; }
      float r=length((vUv-uSunP)*vec2(uOut.x/uOut.y,1.)); gl_FragColor=vec4(vec3(pow(s/w,1.6)*exp(-r*1.55)),1.); }`, { uDepth: D, uOut: { value: new T.Vector2() }, uSunP: { value: new T.Vector2() } });
    this.fin = pass(`uniform sampler2D uTex,uOver,uGlow,uRay,uDepth; uniform vec2 uPx,uNF; uniform float uRays,uDim,uFoc,uDof,uAsp;
      float Z(vec2 u){ float d=textureLod(uDepth,u,0.).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
      vec3 S(vec2 u){ vec4 o=texture2D(uOver,u); return texture2D(uTex,u).rgb*(1.-o.a)+o.rgb; }
      void main(){ vec3 c=S(vUv);
        if(uDof>.01){ float z=Z(vUv), k=uDof*smoothstep(uFoc*1.22,uFoc*2.3,z); if(k>.02){ vec3 s=c; float w=1.; for(int i=0;i<14;i++){ float f=float(i)+.5, r=sqrt(f/14.)*k*.0052, a=f*2.39996; vec2 u=vUv+vec2(cos(a)/uAsp,sin(a))*r; float q=smoothstep(uFoc*1.1,uFoc*1.4,Z(u)); s+=S(u)*q; w+=q; } c=s/w; } }
        else { vec3 a=S(vUv+vec2(uPx.x,0.)),b=S(vUv-vec2(uPx.x,0.)),d=S(vUv+vec2(0.,uPx.y)),e=S(vUv-vec2(0.,uPx.y)); vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c-.25*(a+b+d+e))*.35,lo,hi); }
        c+=texture2D(uGlow,vUv).rgb*.085; c+=vec3(1.,.70,.40)*texture2D(uRay,vUv).r*uRays*.20; c*=1.02;
        float Y=dot(c,vec3(.3,.59,.11)); c=max(vec3(0.),mix(vec3(Y),c,1.13));                                  // อิ่มสีขึ้นนิด
        c=mix(c,.70+(1.-exp(-(c-.70)*1.9))*.36,step(.70,c));                                                    // ไหล่นุ่ม: ส่วนสว่างไม่ขาวโพลน
        c=mix(c*12.92,1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055,step(.0031,c));
        c=mix(c,c*c*(3.-2.*c),.16); float y2=dot(c,vec3(.3,.59,.11)); c*=mix(vec3(.985,.985,1.035),vec3(1.012,1.,.975),smoothstep(.2,.9,y2));
        vec2 q=vUv; c*=mix(vec3(.90,.91,.96),vec3(1.),pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.22));
        c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.; gl_FragColor=vec4(c*uDim,1.); }`,
      { uTex: t(), uOver: t(), uGlow: t(), uRay: t(), uDepth: D, uPx: { value: new T.Vector2() }, uNF: cam3.uNF, uRays: { value: 0 }, uDim: { value: 1 }, uFoc: { value: 30 }, uDof: { value: 0 }, uAsp: cam3.uAsp });
    cam3.uNF.value.set(NEAR, FAR);
  }

  targets(W, H, OW, OH) {
    if (this.W !== W || this.H !== H) {
      for (const r of [this.main, this.ov, ...(this.mips || [])]) r?.dispose(); this.main?.depthTexture?.dispose(); this.W = W; this.H = H; const hf = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false };
      this.main = new T.WebGLRenderTarget(W, H, { ...hf, depthBuffer: true, samples: 4, depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) }); cam3.uDepth.value = this.main.depthTexture;
      this.ov = new T.WebGLRenderTarget(W, H, hf); this.mips = []; for (let i = 0, w = W, h = H; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(new T.WebGLRenderTarget(w, h, hf)); }
    }
    const rw = Math.max(2, OW >> 2), rh = Math.max(2, OH >> 2); if (!this.rt || this.rt.width !== rw || this.rt.height !== rh) { this.rt?.dispose(); this.rt = new T.WebGLRenderTarget(rw, rh, { depthBuffer: false }); }
  }

  setCam(c) {
    const { uu, vv, ww, ro, fl, off, w, h } = c, a = w / h, m = this.cam;
    m.matrixWorld.set(uu[0], vv[0], -ww[0], ro[0], uu[1], vv[1], -ww[1], ro[1], uu[2], vv[2], -ww[2], ro[2], 0, 0, 0, 1); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.set(fl / a, 0, -off[0] / a, 0, 0, fl, -off[1], 0, 0, 0, -(FAR + NEAR) / (FAR - NEAR), -2 * FAR * NEAR / (FAR - NEAR), 0, 0, -1, 0); m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    U.uCam.value.set(...ro); U.uDist.value = c.v.dist; cam3.uUu.value.set(...uu); cam3.uVv.value.set(...vv); cam3.uWw.value.set(...ww); cam3.uOff.value.set(...off); cam3.uAsp.value = a; cam3.uFl.value = fl;
  }

  setSun(L, ctr, r) {      // กล้องของดวงอาทิตย์: ครอบเฉพาะที่กล้องเห็น → เงาคมตอนซูม
    const z = new T.Vector3(...L).normalize(), x = new T.Vector3(z.z, 0, -z.x).normalize(), y = new T.Vector3().crossVectors(z, x), s = this.sun, D = 90, k = 2 * r / this.S * 4;
    const c = new T.Vector3(...ctr); for (const a of [x, y]) { const d = c.dot(a); c.addScaledVector(a, Math.round(d / k) * k - d); }   // ล็อกตามพิกเซลของเงา กันเงาสั่น
    const p = c.clone().addScaledVector(z, D); s.matrixWorld.makeBasis(x, y, z).setPosition(p); s.matrixWorldInverse.copy(s.matrixWorld).invert();
    s.projectionMatrix.set(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / D, -1, 0, 0, 0, 1); s.projectionMatrixInverse.copy(s.projectionMatrix).invert();
    U.uSun.value.copy(z); U.uShadowM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(s.projectionMatrix).multiply(s.matrixWorldInverse); U.uSoft.value = Math.max(0.8, Math.min(3, 0.05 / (2 * r / this.S)));
  }

  // s = สถานะจาก scene.js
  draw(s) {
    const { R, scene, cam } = this, c = s.cam; R.info.reset();
    this.targets(s.W, s.H, s.OW, s.OH); this.size(s.OW, s.OH); this.setCam(c);
    U.iTime.value = s.time; U.uSunH.value.set(...s.sunH); U.uDr.value.set((s.dragon.t || 0) * 1.5, s.dragon.flap, 0, 0);
    s.push.forEach((p, i) => U.uPush.value[i].set(...p)); U.uWave.value.set(...s.wave); U.uHi.value.set(...s.hi); U.uHiCol.value.set(...s.hiCol); U.uHiA.value = s.hiA;
    for (const g of this.land) { const q = g?.userData.screen; if (q) { q.set(s.reel.list); q.show(s.reel.hold); } }
    this.land.forEach((g, i) => { if (!g) return; g.visible = s.show[i]; const p = s.pos[i]; g.position.set(...p); g.rotation.set(...s.tilt[i]); if (!g.visible) return; g.userData.tick(s.time, s.dt); const v = s.vil.isl[i]; g.userData.who.forEach(([q, o], n) => { const k = q.slot * 4; o.userData.pose(v.V.subarray(k, k + 4), v.A.subarray(k, k + 4), s.time, i + n * 0.4); }); });
    this.kr.visible = s.krOn; this.kr.userData.pose(s.kr, s.blink, s.krScale); this.dr.visible = s.drScale > 0.05; this.dr.userData.pose({ ...s.dragon, pos: [s.dragon.pos[0], s.dragon.pos[1] - 0.28 * s.dragon.flap, s.dragon.pos[2]] }, s.drScale);
    this.it?.forEach((g, i) => { const [a, r, y, k] = ISLETS[i], x = Math.sin(a * 6.2832) * r, z = Math.cos(a * 6.2832) * r, q = Math.max(0, Math.min(1, (6 - s.near(x, z)) / 12)), f = q * q * (3 - 2 * q); g.visible = f > 0.1; g.position.set(x, y + 0.5 * Math.sin(s.time * 0.4 + i * 2), z); g.scale.setScalar(k * 0.62 * f); g.userData.tick?.(s.time, s.dt); });
    // ฉากหลังยักษ์: ฝั่งหน้ากล้องย่อหาย · ถอยไกล = หมอกเปิดให้เห็นชัด
    U.uFog.value = 0.0095 * (1 - 0.62 * s.away); this.vi?.forEach((g, i) => { const [, a, r, y, k, yaw] = VISTA[i], x = Math.sin(a * 6.2832) * r, z = Math.cos(a * 6.2832) * r, q = Math.max(0, Math.min(1, (44 - s.near(x, z)) / 40)), f = q * q * (3 - 2 * q); g.visible = f > 0.05; g.position.set(x, y + 1.3 * Math.sin(s.time * 0.17 + i * 1.9), z); g.rotation.y = yaw + 0.05 * Math.sin(s.time * 0.05 + i); g.scale.setScalar(k * f); });
    this.cl.update(s.time, s.key, c, s.near, 1 - 0.6 * s.dof); this.wind.visible = !s.still; this.wind.userData.tick(s.dt, c.v.ta, s.focus ? 7 : 24); this.seed.userData.at(c.v.ta, s.focus ? 17 : 62);
    this.vfx.update(s.fx, c, s.birds, s.hero, s.fxOn); scene.updateMatrixWorld();

    this.setSun(s.sunDir, c.v.ta, Math.max(8, Math.min(46, c.v.dist * 0.56 * Math.max(0.9, Math.min(1.1, c.w / c.h)))));
    scene.overrideMaterial = depthMat; R.setRenderTarget(this.shadow); R.render(scene, this.sun); scene.overrideMaterial = null;
    R.setRenderTarget(this.main); R.render(scene, cam); this.tris = R.info.render.triangles;
    R.setClearColor(0, 0); R.setRenderTarget(this.ov); R.render(this.over, cam); R.setClearColor(0, 1);

    const M = this.mips, dn = this.down.uniforms, up = this.up.uniforms; let src = this.main;
    for (const m of M) { dn.uTex.value = src.texture; dn.uPx.value.set(0.5 / src.width, 0.5 / src.height).multiplyScalar(src === this.main ? 1 : 1.0); dn.uCut.value = src === this.main ? 1.0 : 0; this.full(this.down, m); src = m; }
    R.autoClear = false; for (let i = M.length - 1; i > 0; i--) { up.uTex.value = M[i].texture; up.uPx.value.set(1 / M[i].width, 1 / M[i].height); up.uK.value = 0.9; this.full(this.up, M[i - 1]); } R.autoClear = true;
    if (s.rayK) { this.ray.uniforms.uOut.value.set(this.rt.width, this.rt.height); this.ray.uniforms.uSunP.value.set(...s.sunP); this.full(this.ray, this.rt); }
    const f = this.fin.uniforms; f.uTex.value = this.main.texture; f.uOver.value = this.ov.texture; f.uGlow.value = M[0].texture; f.uRay.value = this.rt.texture; f.uPx.value.set(1 / s.W, 1 / s.H); f.uRays.value = s.rayK; f.uDim.value = s.dim; f.uFoc.value = c.v.dist; f.uDof.value = s.dof; this.full(this.fin, null);
  }
}
