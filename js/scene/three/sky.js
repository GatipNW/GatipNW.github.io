// ============================================
// sky.js — ทุกอย่างที่ไม่ใช่เกาะ: ฟ้า · เมฆก้อน · เมฆบางลอยผ่าน · เส้นลม · ดอกหญ้าปลิว · เกาะจิ๋วไกลๆ
//   ของโปร่งแสงวาดแยกเป็นชั้น "over" อ่าน depth ของฉาก → จางนุ่มตรงที่ชนเกาะ ไม่เห็นรอยตัด
//   ★ เจ้าของสั่ง: ลม/ดอกหญ้า/เมฆผ่าน ต้องมีตลอดแต่ "ไม่ให้เห็นชัด" — อย่าเพิ่มความทึบ
// ============================================
import * as T from '../../vendor/three.js';
import { U, WIND } from './materials.js';
import { NOISE, AIR, SKY } from './sky.glsl.js';
import { terrain, meadow, windmill } from './lands.js';
import { Kit, TEX, foliage, sph, cyl } from './kit.js';
import { ISLETS, CLOUDS } from '../../data/islands.js';

const { sin, cos, abs, max, min, PI } = Math;
export const cam3 = { uUu: { value: new T.Vector3() }, uVv: { value: new T.Vector3() }, uWw: { value: new T.Vector3() }, uOff: { value: new T.Vector2() }, uAsp: { value: 1 }, uFl: { value: 3.4 }, uDepth: { value: null }, uNF: { value: new T.Vector2(0.5, 400) } };
const tri = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
export const screenTri = tri();

export function skyMesh() {
  const m = new T.Mesh(screenTri, new T.ShaderMaterial({ uniforms: { ...U, ...cam3 }, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `precision highp float; uniform float iTime,uAsp,uFl; uniform vec2 uSunH,uOff; uniform vec3 uCam,uUu,uVv,uWw; varying vec2 vP;${NOISE}${AIR}${SKY}
      void main(){ vec2 s=vec2(vP.x*uAsp,vP.y)-uOff; vec3 rd=normalize(s.x*uUu+s.y*uVv+uFl*uWw); vec3 c=sky(uCam,rd); if(!(dot(c,c)<1e4)) c=air(rd); gl_FragColor=vec4(c,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 10; return m;
}

export const SOFT = `uniform sampler2D uDepth; uniform vec2 uNF; uniform float uSunK;
float sceneZ(){ float d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }`;
export const over = (o) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide, ...o });

// ---------- เมฆ (ปุยกลมหันหากล้อง เรียงไกล → ใกล้ทุกเฟรม) ----------
const rnd = (i, k = 0) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
export class Clouds {
  constructor(low) {
    this.p = [];                                         // [ก้อน, dx, dy, dz, ขนาด, สุ่ม]
    for (let c = 0; c < 4; c++) for (let i = 0; i < 26; i++) { const x = rnd(i, c) * 2 - 1, e = (1 - x * x) ** 0.8, y = rnd(i, c + 9) ** 1.2 * e; this.p.push([c, x * 2.5, y * 1.15, (rnd(i, c + 5) - 0.5) * 1.7 * e, (0.95 - 0.42 * y) * (0.55 + 0.55 * e), rnd(i, c + 3)]); }
    this.w = low ? 7 : 12;                               // กลุ่มเมฆบางที่ลอยผ่านตลอดเวลา
    this.v = low ? 8 : 16;                               // แพรเมฆ: แผ่นบางยาวลอยพาดระหว่างเกาะ (รอบ 14)
    const n = this.n = this.p.length + this.w * 5 + this.v * 4, q = new T.PlaneGeometry(2, 2), g = this.g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aA', this.A); g.setAttribute('aB', this.B); g.instanceCount = n;
    this.list = Array.from({ length: n }, () => new Float32Array(9));
    this.mesh = new T.Mesh(g, over({ uniforms: { ...U, ...cam3 },
      vertexShader: 'attribute vec4 aA,aB; varying vec2 vU; varying vec4 vB; varying vec3 vW; uniform vec3 uUu,uVv; void main(){ vU=position.xy; vB=aB; vec3 p=aA.xyz+uUu*position.x*aA.w*aB.w+uVv*position.y*aA.w; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `precision highp float; varying vec2 vU; varying vec4 vB; varying vec3 vW; uniform float iTime,uDist; uniform vec2 uSunH; uniform vec3 uCam,uUu,uVv,uWw,uSun;${NOISE}${AIR}${SOFT}
      void main(){ float r=length(vU); if(r>1.) discard; float s=vB.y*40.; vec2 q=vU*vec2(max(1.7,vB.w*.62),1.7)+s; float n=noise2(q)*.55+noise2(q*2.3+iTime*.05)*.30+noise2(q*5.1)*.15;
        float body=step(.5,vB.z), d=1.-r-(n-.30)*mix(.95,.42,body), a=smoothstep(0.,mix(.75,.16,body),d); if(a<.004) discard;
        vec3 N=normalize(uUu*(vU.x+(n-.5)*.9)+uVv*(vU.y+(n-.5)*.9)-uWw*sqrt(max(0.,1.-r*r)));
        float l=dot(N,uSun)*.5+.5, h=vB.z>.5?vB.z-1.:.6; l=l*.70+.30*h+.12*(n-.5);
        vec3 c=mix(lin(vec3(.68,.80,.985)),lin(vec3(.90,.93,1.)),smoothstep(.12,.48,l)); c=mix(c,vec3(1.08,.99,.86),smoothstep(.42,.78,l));
        float z=dot(vW-uCam,uWw), dist=length(vW-uCam); a*=vB.x*clamp((sceneZ()-z)*mix(.35,1.1,body),0.,1.)*smoothstep(uDist*.10,uDist*.34,z);
        c=mix(c,air(normalize(vW-uCam)),1.-exp(-.011*max(0.,dist-uDist*.9))); gl_FragColor=vec4(c*a,a); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  // near(x,z) = ระยะเข้าหากล้องจากกลางโลก → ก้อนฝั่งกล้องจมลง
  update(t, key, cam, near, foc = 1) {
    const C = CLOUDS[key].map((c, i) => { const x = c[0] + sin(t * 0.07 + i * 2) * 1.6; return [x, c[1] + 0.25 * sin(t * 0.5 + i) - max(0, near(x, c[2]) - 4) * 0.42, c[2], c[3]]; });
    let k = 0; const L = this.list, put = (x, y, z, s, a, sd, b, st) => { const q = L[k++]; q[0] = x; q[1] = y; q[2] = z; q[3] = s; q[4] = a; q[5] = sd; q[6] = b; q[7] = st; q[8] = (x - cam.ro[0]) * cam.ww[0] + (y - cam.ro[1]) * cam.ww[1] + (z - cam.ro[2]) * cam.ww[2]; if (b < 0.5) q[4] *= 0.38 + 0.62 * max(0, min(1, q[8] / cam.v.dist * 2.2 - 1.75)); };   // เมฆบางที่ผ่านหน้าเกาะ = จางมาก ไม่บังของ
    const yw = cam.uu; for (const [c, dx, dy, dz, s, sd] of this.p) { const o = C[c]; put(o[0] + (yw[0] * dx - yw[2] * dz) * o[3], o[1] + dy * o[3], o[2] + (yw[2] * dx + yw[0] * dz) * o[3], s * o[3], 1, sd, 1 + min(1, dy + 0.15), 1); }
    for (let i = 0; i < this.w; i++) {                   // เมฆบาง: ลอยตามลมข้ามโลกแล้ววนกลับ (จางเข้า-ออกที่ปลายทาง)
      const S = 120, u = (rnd(i, 21) + 0.42 + t * (0.0065 + 0.004 * rnd(i, 22))) % 1, a = (u - 0.5) * S, b = (rnd(i, 23) - 0.5) * (key === 'tall' ? 62 : 74), y = -9 + 22 * rnd(i, 24), z0 = 3 + 3 * rnd(i, 25), A = foc * (0.17 + 0.11 * rnd(i, 26)) * min(1, sin(u * PI) * 2.4);
      for (let j = 0; j < 5; j++) put(WIND[0] * a - WIND[1] * b + (j - 2) * z0 * 0.75 * WIND[0], y + sin(j * 2.1 + i) * 0.7, WIND[1] * a + WIND[0] * b + (j - 2) * z0 * 0.75 * WIND[1], z0 * (0.62 + 0.3 * rnd(i * 5 + j, 27)), A, rnd(i * 5 + j, 28), 0, 2.1);
    }
    for (let i = 0; i < this.v; i++) {                   // แพรเมฆ: ยาวแบน ส่วนใหญ่อยู่ใต้/หลังเกาะ
      const S = 150, u = (rnd(i, 31) + 0.3 + t * (0.0040 + 0.0032 * rnd(i, 32))) % 1, a = (u - 0.5) * S, b = ((i + 0.5) / this.v - 0.5) * (key === 'tall' ? 92 : 104) + 5 * rnd(i, 33), y = -13 + 17 * rnd(i, 34), z0 = 1.5 + 1.2 * rnd(i, 35), A = foc * (0.24 + 0.14 * rnd(i, 36)) * min(1, sin(u * PI) * 2.2), l = z0 * 3.4;
      for (let j = 0; j < 4; j++) put(WIND[0] * a - WIND[1] * b + (j - 1.5) * l * cam.uu[0], y + 0.45 * sin(j * 1.9 + i), WIND[1] * a + WIND[0] * b + (j - 1.5) * l * cam.uu[2], z0 * (0.75 + 0.5 * rnd(i * 4 + j, 37)), A * (j % 3 ? 1 : 0.7), rnd(i * 4 + j, 38), 0, 5.2);
    }
    L.sort((a, b) => b[8] - a[8]); for (let i = 0; i < k; i++) { const q = L[i]; this.A.array.set(q.subarray(0, 4), i * 4); this.B.array.set(q.subarray(4, 8), i * 4); }
    this.A.needsUpdate = this.B.needsUpdate = true;
  }
}

// ---------- เส้นลมม้วนแบบอนิเมะ ----------
export function windLines(n = 7) {
  const S = 56, p = [], ix = [], uS = { value: Array.from({ length: n }, () => new T.Vector4(0, -99, 0, 0)) }, uA = { value: new Float32Array(n) };
  for (let k = 0; k < n; k++) for (let i = 0; i <= S; i++) { p.push(i / S, -1, k, i / S, 1, k); if (i < S) { const a = (k * (S + 1) + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new T.Mesh(g, over({ uniforms: { ...U, ...cam3, uS, uA }, vertexShader: `uniform vec4 uS[${n}]; uniform float uA[${n}],uDist; uniform vec3 uCam; varying float vA,vV;
    vec3 path(float u, vec4 q){ vec3 W=vec3(${WIND[0]},0.,${WIND[1]}), P=vec3(-W.z,0.,W.x); float x=(u-.5)*17., k=smoothstep(.42,.72,u)*6.2832; 
      return q.xyz+W*(x-2.1*smoothstep(.42,.72,u)+1.25*sin(k))+vec3(0.,1.25*(1.-cos(k))+.7*sin(u*5.+q.w*9.),0.)+P*(1.5*sin(u*3.4+q.w*20.)+.5*sin(k*.5)); }
    void main(){ int i=int(position.z+.5); float pr=uA[i], s=position.x, u=pr*1.42-.42+s*.40; vec3 a=path(u,uS[i]), b=path(u+.004,uS[i]); vec3 d=normalize(b-a), v=normalize(uCam-a), o=normalize(cross(d,v));
      float t=sin(3.1416*s); vA=pow(max(t,0.),1.3)*max(0.,sin(3.1416*clamp(pr,0.,1.)))*.62; vV=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(a+o*position.y*(.0011*uDist+.014)*(.3+t),1.); }`,
    fragmentShader: `precision highp float; varying float vA,vV; ${SOFT} void main(){ float z=1./gl_FragCoord.w; float a=vA*(1.-vV*vV)*clamp((sceneZ()-z)*2.,0.,1.); gl_FragColor=vec4(vec3(1.05,1.03,.97)*a,a); }` }));
  m.frustumCulled = false; m.renderOrder = 2; const life = Array.from({ length: n }, (_, i) => -i * 1.3);
  m.userData.tick = (dt, C, R) => { for (let i = 0; i < n; i++) { life[i] += dt / 4.6; if (life[i] > 1 || (life[i] >= 0 && uS.value[i].y < -90)) { if (life[i] > 1) life[i] = -Math.random() * 0.7; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R; uS.value[i].set(C[0] + cos(a) * r, C[1] + 0.8 + Math.random() * R * 0.30, C[2] + sin(a) * r, Math.random()); } uA.value[i] = max(0, life[i]); } };
  return m;
}

// ---------- ดอกหญ้า/แดนดิไลออนปลิวตามลม ----------
export function seeds(n = 130) {
  const q = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
  const A = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) A[i] = Math.random(); g.setAttribute('aA', new T.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const uC = { value: new T.Vector4(0, 0, 0, 40) }, m = new T.Mesh(g, over({ uniforms: { ...U, ...cam3, uC },
    vertexShader: `attribute vec4 aA; uniform vec4 uC; uniform float iTime,uDist; uniform vec3 uUu,uVv; varying vec2 vU; varying float vA,vK; void main(){ float B=uC.w; vec3 b=vec3(B,B*.55,B);
      vec3 p=aA.xyz*b+vec3(${WIND[0]},.10,${WIND[1]})*iTime*(.75+.9*aA.w)*(1.+B*.012)+vec3(.5*sin(iTime*.9+aA.w*40.),.55*sin(iTime*.7+aA.x*50.),.5*sin(iTime*.6+aA.z*30.));
      p=mod(p-uC.xyz+b*.5,b)-b*.5; vec3 e=abs(p)/(b*.5); vA=smoothstep(1.,.70,max(e.x,max(e.y,e.z))); p+=uC.xyz; vK=aA.w;
      float a=.5*sin(iTime*1.3+aA.w*60.), s=(.036+.036*aA.y)*max(1.,uDist/24.); vec2 r=vec2(cos(a)*position.x-sin(a)*position.y,sin(a)*position.x+cos(a)*position.y); vU=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p+(uUu*r.x+uVv*r.y)*s,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vU; varying float vA,vK; ${SOFT} void main(){ vec2 p=vU; float a=0.;
      vec2 q=p-vec2(0.,.25); float r=length(q), an=atan(q.x,q.y); a=smoothstep(.72,.60,r)*smoothstep(.35,.95,.5+.5*cos(an*9.))*step(-.35,q.y+.1)*smoothstep(.02,.3,r+.1)*.9; a=max(a,exp(-r*r*9.)*.55); a=max(a,smoothstep(.055,.02,abs(p.x))*step(p.y,.25)*step(-.75,p.y)); a=max(a,smoothstep(.13,.07,length(p+vec2(0.,.78))));
      vec3 c=mix(vec3(1.08,1.04,.95),vec3(1.05,.82,.88),step(.72,vK)); float z=1./gl_FragCoord.w; a*=vA*.62*clamp((sceneZ()-z)*3.,0.,1.)*smoothstep(3.,12.,z); if(a<.004) discard; gl_FragColor=vec4(c*a,a); }` }));
  m.frustumCulled = false; m.renderOrder = 3; m.userData.at = (C, B) => uC.value.set(C[0], C[1], C[2], B); return m;
}

// ---------- เกาะจิ๋วไกลๆ (มีกังหันหมุน/ต้นไม้) ----------
const IP = [{ G: ['#6cc06a', '#b9e678', '#3d9468'], K: ['#e6c3a2', '#5a72c4'], S: ['#d9cdbd', '#fff4e0'], F: ['#ffffff', '#ffd566'], P: [0, 0, 0.01, 0.01], h: 0.5 }, { G: ['#f08cb0', '#ffc2d4', '#cd5c8d'], K: ['#eec3bd', '#8a68b8'], S: ['#d2a273', '#eec490'], F: ['#fff2f5', '#ff5c8f'], P: [0, 0, 0.01, 0.01], h: 0.4 }, { G: ['#d9c04a', '#ffe982', '#a88a34'], K: ['#ffcf8c', '#a8658a'], S: ['#f0c78e', '#ffedc4'], F: ['#ff8a4c', '#ffffff'], P: [0, 0, 0.01, 0.01], h: 0.5 }];
export function islets() {
  return ISLETS.map((d, i) => {
    const g = new T.Group(), K = new Kit(), R = 2.7; g.add(terrain(R, IP[i], 30 + i)); g.add(...meadow(R, IP[i], 50 + i, { avoid: [[0, 0, 0.9]], dens: 0.7 }));
    if (i !== 1) { const w = windmill(0.85, i ? '#f0a02e' : '#4a8ce8'); w.position.set(i ? 0.3 : -0.3, 0, 0); g.add(w); g.userData.tick = w.userData.tick; }
    const tx = i === 1 ? 0 : i ? -1.6 : 1.55, s = i === 1 ? 1.25 : 0.62, b = [[tx, 2.1 * s, 0, 1.05 * s], [tx - 0.75 * s, 1.65 * s, 0.2, 0.7 * s], [tx + 0.8 * s, 1.75 * s, -0.1, 0.72 * s]]; K.add(cyl(0.26 * s, 0.14 * s, 1.6 * s, 0.04, 10), { c: '#7d523a', tex: TEX.wood, m: [tx, -0.05, 0] }); for (const q of b) K.add(sph(q[3] * 0.9, 12, 8), { c: i === 1 ? '#d9709a' : '#2c7a55', m: q.slice(0, 3) });
    g.add(K.mesh(), foliage([{ blobs: b, a: i === 1 ? '#e8739f' : '#2b8258', b: i === 1 ? '#ffe3ee' : '#a5e86f' }], R, i === 1)); return g;
  });
}
void abs;
