// ============================================
// materials.js — วัสดุเดียวของทั้งโลก: แสงอนิเมะสองชั้น + เงาจริง + ลม + เงาเมฆวิ่งผ่าน + หมอกสีฟ้า
//   ทุกชิ้นใช้ uniform ชุดเดียวกัน (U) · ต่างกันแค่ define: GROUND GRASS FLOWER LEAF FACE DRAGON WING CLOTH
//   attribute aM = [ลายพื้นผิว (ช่องใน detail), เงาวาว, เรืองแสง, ไหวตามลม]
// ============================================
import { ShaderMaterial, Matrix4, Vector2, Vector3, Vector4, DoubleSide, FrontSide } from '../../vendor/three.js';
import { NOISE, AIR } from './sky.glsl.js';

export const WIND = [0.86, 0.51];       // ทิศลมของทั้งโลก (xz)
export const U = {
  iTime: { value: 0 }, uSun: { value: new Vector3(0, 1, 0) }, uSunH: { value: new Vector2(0, -1) },
  uShadowM: { value: new Matrix4() }, uShadow: { value: null }, uTexel: { value: 1 / 2048 }, uSoft: { value: 1.4 },
  uDist: { value: 60 }, uFog: { value: 0.0095 }, uDetail: { value: null }, uCam: { value: new Vector3() },
  uHi: { value: new Vector4() }, uHiCol: { value: new Vector3() }, uHiA: { value: 0 },
  uPush: { value: [0, 1, 2].map(() => new Vector4(0, -99, 0, 0)) },     // ของที่หญ้าต้องแหวก: xyz + รัศมี
  uWave: { value: new Vector4(0, -99, 0, 1) },                         // คลื่นตอนกระติ๊บลงพื้น: xyz + อายุ 0–1
  uDr: { value: new Vector4() },                                       // มังกร: เวลาหาง, กระพือปีก
};

const GUST = `
const vec2 WD=vec2(${WIND});
// ลมเป็นระลอก: คลื่นยาววิ่งข้ามทุกเกาะพร้อมกัน → เห็นลมพัดผ่านทุ่งหญ้า
float gust(vec2 p){ float a=dot(p,WD), b=dot(p,vec2(-WD.y,WD.x));
  float g=.5+.5*sin(a*.62-iTime*1.75+1.9*sin(b*.33+iTime*.21)+.8*sin(b*.9-a*.2)); return g*g*(.65+.35*sin(a*.17-iTime*.5)); }`;

const VERT = `
uniform float iTime; uniform vec4 uPush[3], uWave, uDr; uniform vec3 uCam;
attribute vec3 color; attribute vec4 aM;
varying vec3 vW, vN, vC, vL; varying vec4 vM; varying vec2 vUv; varying float vA;
#ifdef INST
attribute vec4 aP;            // จุดเกิด xyz + มุมหมุน
attribute vec4 aS;            // กว้าง, สูง, สุ่ม, (ใบไม้: ความลึกในพุ่ม)
attribute vec3 aC, aN;
#endif
${NOISE}
${GUST}
void main(){
  vec3 p=position, n=normal; vC=color; vM=aM; vUv=uv; vA=1.;
#if defined(GRASS)||defined(FLOWER)
  float c=cos(aP.w), s=sin(aP.w), h=p.y;                      // h 0..1 โคน → ปลาย
  vec3 root=(modelMatrix*vec4(aP.xyz,1.)).xyz;
  p*=vec3(aS.x,aS.y,aS.x); p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);
  float g=gust(root.xz), fl=sin(iTime*(4.+3.*aS.z)+aS.z*40.)*.06;
  vec2 off=WD*(.10+.62*g)+vec2(fl,-fl*.6);
  #ifdef GRASS
  off+=vec2(c,-s)*(.18*(aS.z-.5));                             // ใบเอนคนละทาง ไม่ตั้งเป็นแปรง
  #else
  off*=.55;
  #endif
  for(int i=0;i<3;i++){ vec2 d=root.xz-uPush[i].xz; float l=length(d); if(abs(root.y-uPush[i].y)<1.6) off+=d/max(l,.05)*1.15*smoothstep(uPush[i].w,.12,l); }
  { vec2 d=root.xz-uWave.xz; float l=length(d), w=l-uWave.w*6.5; if(abs(root.y-uWave.y)<1.6) off+=d/max(l,.05)*1.4*exp(-w*w*2.2)*(1.-uWave.w); }
  float bend=h*h*aS.y; p.xz+=off*bend; p.y-=dot(off,off)*bend*.30;
  p+=aP.xyz;
  #ifdef GRASS
  n=normalize(vec3(off.x*.5,1.,off.y*.5)); vC=mix(aC*.78,aC*(1.10+.50*g*g),h); vC=mix(vC,vec3(1.,.98,.80)*max(max(aC.r,aC.g),aC.b),.20*g*h); vM=vec4(0.,.12*h,0.,0.);
  #else
  n=normalize(n+vec3(0.,.8,0.)); vC=mix(color,aC,step(.5,uv.x)); vM=vec4(0.,.1,.04,0.);
  #endif
#endif
#ifdef LEAF
  vec3 ctr=(modelMatrix*vec4(aP.xyz,1.)).xyz; float g=gust(ctr.xz), w=.05+.16*g;
  ctr+=vec3(WD.x,.10,WD.y)*(sin(iTime*1.9+ctr.x*.8+aS.z*5.)*.5+.9*g)*w*(.5+aS.w);
  float a=aP.w+.22*sin(iTime*(2.2+2.*aS.z)+aS.z*30.)*(.35+g), cc=cos(a), ss=sin(a);
  vec3 f=normalize(uCam-ctr), r=normalize(cross(vec3(0.,1.,0.),f)), u=cross(f,r);
  vec2 q=vec2(cc*p.x-ss*p.y,ss*p.x+cc*p.y)*aS.xy; vec3 nw=normalize(mat3(modelMatrix)*aN);
  // กลุ่มใบหันตามผิวพุ่มครึ่งหนึ่ง หันหากล้องครึ่งหนึ่ง → ฟูทุกมุม ไม่เห็นเป็นแผ่น
  vec3 wp=ctr+r*q.x+u*q.y; vN=nw; vC=aC; vM=vec4(0.,.05,0.,0.); vL=aP.xyz;
#else
  #ifdef DRAGON
  { float t=max(-p.z-.35,0.), T=uDr.x; p.x+=.17*t*sin(T-t*1.15)*min(t,1.6); p.y+=.07*t*t*.25*sin(T*.5); }
  #endif
  #ifdef WING
  { float sx=abs(p.x), F=uDr.y; p.y+=.115*sx*sx*(F*.55-.22)+.04*sin(uDr.x*1.3-sx*1.1)*sx; n=normalize(n-vec3(sign(p.x)*.23*sx*(F*.55-.22),0.,0.)); }
  #endif
  #ifdef CLOTH
  { float k=aM.w, q=p.y*3.1+p.x*2.3+p.z*2.; p.z+=k*.10*sin(q-iTime*4.2); p.x+=k*.05*sin(q*.8-iTime*3.4); n=normalize(n+vec3(0.,0.,1.)*k*.35*cos(q-iTime*4.2)); }
  #endif
  vec3 wp=(modelMatrix*vec4(p,1.)).xyz; vN=mat3(modelMatrix)*n; vL=p;
#endif
  vW=wp; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

const FRAG = `
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float iTime, uTexel, uSoft, uDist, uFog, uHiA; uniform vec3 uSun, uCam, uHiCol; uniform vec2 uSunH; uniform vec4 uHi, uWave;
uniform mat4 uShadowM; uniform sampler2DShadow uShadow; uniform sampler2DArray uDetail;
varying vec3 vW, vN, vC, vL; varying vec4 vM; varying vec2 vUv; varying float vA;
#ifdef FACE
uniform sampler2D uFace; uniform float uBlink; uniform vec4 uFaceR;    // uFaceR = กลางหน้า xy + ขนาด
#endif
#ifdef LEAF
uniform sampler2D uLeaf;
#endif
#ifdef SIGN
uniform sampler2D uAtlas;
#endif
#ifdef SCREEN
uniform sampler2D uA,uB; uniform float uK;
#endif
#ifdef GROUND
uniform vec3 GA,GB,GC,KA,KB,SA,SB; uniform vec4 PAVE; uniform float uR;
#endif
${NOISE}
${AIR}
${GUST}
float shadow(vec3 w, vec3 n){
  vec3 q=(uShadowM*vec4(w+n*.05,1.)).xyz; if(q.z>.999||any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998)))) return 1.;
  q.z-=.0009; float s=0.; float a=hash2(gl_FragCoord.xy)*6.2832; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<6;i++){ float f=float(i)+.5, r=sqrt(f/6.)*2.1*uSoft*uTexel, t=f*2.39996; s+=texture(uShadow,vec3(q.xy+m*vec2(cos(t),sin(t))*r,q.z)); }
  return s/6.; }
void main(){
  vec3 alb=vC, N=normalize(vN); vec4 M=vM; vec3 V=normalize(uCam-vW); float ao=1., thin=0.;
  #ifndef LEAF
  if(!gl_FrontFacing) N=-N;
  #endif
#ifdef LEAF
  float al=texture(uLeaf,vUv).a; al=(al-.5)/max(fwidth(al),.0001)+.5; if(al<.05) discard; gl_FragColor.a=clamp(al,0.,1.); float outA=clamp(al,0.,1.);
  float k=N.y*.5+.5; ao=mix(.62,1.,k); alb*=.92+.16*texture(uLeaf,vUv).r; thin=.55;
#else
  float outA=1.;
#endif
#ifdef GRASS
  thin=.45;
#endif
#ifdef GROUND
  { vec3 q=vL; float an=atan(q.z,q.x), r=length(q.xz), grass=smoothstep(-.52,-.44,q.y+.09*sin(an*uR*2.6)+.05*sin(an*uR*6.+1.));
    vec3 g=mix(GA,GB,.75*smoothstep(.25,.75,noise2(q.xz*.45+7.))); g=mix(g,GC,.55*smoothstep(.50,.62,noise2(q.xz*.62+21.)));
    g*=.80; g=mix(g,GB,.6*smoothstep(uR-.7,uR+.1,r));
    float gg=gust(vW.xz); g*=1.+.22*gg*gg;
    float pl=length((q.xz-PAVE.xy)/PAVE.zw)+.05*sin(q.x*3.)*sin(q.z*3.);
    vec3 det=texture(uDetail,vec3(q.xz*.36,6.)).rgb; vec3 st=mix(SA,SB,det.g)*mix(.50,1.05,det.r);
    float edge=smoothstep(1.06,.96,pl+.25*(1.-det.r)); g=mix(g,g*.70,smoothstep(1.22,1.02,pl)*step(.6,N.y)); g=mix(g,st,edge*step(.6,N.y)); M.y=mix(0.,.18,edge);
    float tt=clamp(-q.y/(1.05*uR),0.,1.); float rk=noise2(vec2(an*uR*1.4,q.y*2.6))*.6+noise2(vec2(an*uR*3.7,q.y*6.))*.4;
    vec3 d=mix(KA,mix(KA,KB,.35),smoothstep(.05,.40,tt)); d=mix(d,KB,smoothstep(.28,.90,tt)); d*=.70+.55*rk; d*=.86+.2*smoothstep(-.2,.6,sin(q.y*4.2+1.6*sin(an*3.)+2.*rk));
    d=mix(d,GC*.8,.75*smoothstep(.62,.80,noise2(vec2(an*uR*.9,q.y*1.1+3.)))*smoothstep(.55,.0,tt));   // มอสเกาะหน้าผา
    d*=mix(.62,1.,smoothstep(-.45,-1.25,q.y));                                                     // เงาใต้ชายหญ้า
    alb=mix(d,g,grass);
    if(N.y>.6){ float w=length(vW.xz-uWave.xz)-uWave.w*6.5; if(abs(vW.y-uWave.y)<1.6) alb=mix(alb,vec3(1.),.35*(1.-uWave.w)*smoothstep(.35,.0,abs(w))); } }
#elif !defined(LEAF) && !defined(GRASS) && !defined(FLOWER)
  if(M.x>.5){ vec3 det=texture(uDetail,vec3(vUv,floor(M.x+.5))).rgb; alb*=det.r*1.18;
    vec3 dx=dFdx(vW), dy=dFdy(vW); float hx=dFdx(det.r), hy=dFdy(det.r); vec3 r1=cross(dy,N), r2=cross(N,dx); float dt=dot(dx,r1);   // นูนตามลาย
    float px=length(dx)+length(dy); vec3 gr=sign(dt)*(hx*r1+hy*r2); N=normalize(max(abs(dt),1e-9)*N-gr*.030*smoothstep(.06,.015,px)); }
#endif
#ifdef SIGN
  { vec3 t=texture(uAtlas,vUv).rgb; alb=t*t*(t*.305306+.682171)+t*.012523; }
#endif
#ifdef FACE
  if(vL.z>0.){ vec2 u=(vL.xy-uFaceR.xy)/uFaceR.z+.5; if(all(greaterThan(u,vec2(.01)))&&all(lessThan(u,vec2(.99)))){ vec4 t=texture(uFace,vec2((u.x+step(uBlink,.5))*.5,u.y)); alb=mix(alb,t.rgb*t.rgb*(t.rgb*.305306+.682171)+t.rgb*.012523,t.a); M.z=mix(M.z,.10,t.a); } }
#endif
  // ── แสง: แดดอุ่นขอบคมนุ่ม · เงาฟ้าอมม่วง · ขอบเรือง ──
  float nl=dot(N,uSun), sh=shadow(vW,N);
  float cs=smoothstep(.30,.62,noise2(vW.xz*.055-WD*iTime*.055)*.65+noise2(vW.xz*.13-WD*iTime*.09)*.35); cs=mix(.62,1.,cs);      // เงาเมฆวิ่งผ่าน
  float w=mix(.10,.34,thin), l=smoothstep(-w,.22+w,nl)*sh*cs;
  vec3 amb=mix(vec3(.50,.36,.40),vec3(.52,.62,.98),N.y*.5+.5)*mix(.80,1.,ao)*.80;
  vec3 sun=vec3(1.17,.93,.64);
  vec3 c=alb*(amb+sun*l*1.02);
  c+=alb*vec3(1.,.36,.18)*.30*smoothstep(0.,.5,l)*smoothstep(1.,.5,l);                                 // ขอบเงาอมส้ม
  c+=alb*sun*thin*.55*pow(max(dot(-V,uSun),0.),2.)*sh;                                                 // แสงทะลุใบ
  float fr=1.-max(dot(N,V),0.); c+=mix(vec3(.55,.72,1.),vec3(1.,.80,.50),max(dot(-V,uSun)*.5+.5,0.))*pow(fr,3.5)*.42*(.35+.65*sh)*(alb*.6+.18)*(1.-thin*.7);
  vec3 H=normalize(uSun+V); float sp=pow(max(dot(N,H),0.),mix(18.,90.,clamp(M.y,0.,1.))); c+=vec3(1.,.93,.78)*smoothstep(.25,.75,sp)*M.y*.85*sh*mix(vec3(1.),alb*1.6,.5);
  c+=alb*M.z*2.2;
#ifdef SCREEN
  { vec2 G=vec2(16.,9.), id=floor(vUv*G), q=fract(vUv*G)-.5; float d=(id.x/16.*.7+(1.-id.y/9.)*.3)*.62+.12*hash2(id), k=clamp((uK-d)/.26,0.,1.), f=abs(cos(k*PI)); bool vert=mod(id.x+id.y,2.)<.5;   // ช่องสาน: พลิกแนวตั้ง/แนวนอนสลับช่อง
    vec2 s=vert?vec2(q.x,q.y/max(f,.04)):vec2(q.x/max(f,.04),q.y), u=(id+.5+s)/G, gx=dFdx(vUv), gy=dFdy(vUv); vec3 t=k<.5?textureGrad(uA,u,gx,gy).rgb:textureGrad(uB,u,gx,gy).rgb; if(any(greaterThan(abs(s),vec2(.5)))) t=vec3(.09,.10,.27);
    t=t*t*(t*.305306+.682171)+t*.012523; c=t*mix(1.02,.72,sin(k*PI))+vec3(.55,.72,1.)*pow(fr,3.)*.20; }
#endif
  // ── ชี้วัตถุ: รอบข้างหรี่ ของที่ชี้เรือง ──
  if(uHi.w>0.){ float d=length(vW-uHi.xyz)/uHi.w, k=smoothstep(1.25,.85,d); c=mix(c*mix(1.,.66,uHiA),c*(1.+.10*uHiA),k); c+=uHiCol*k*pow(fr,2.)*.8; }
  float dist=length(uCam-vW), f=1.-exp(-uFog*max(0.,dist-uDist*.97)); f=max(f,smoothstep(-9.,-26.,vW.y)*.85);
  c=mix(c,air(-V),f*.92);
  if(!(dot(c,c)<1e4)) c=alb; gl_FragColor=vec4(max(c,0.),outA);
}`;

const F = { grass: 'GRASS', flower: 'FLOWER', leaf: 'LEAF' };
export function mat(kind = '', uniforms = {}, o = {}) {
  const defines = {}; for (const k of kind.split(' ').filter(Boolean)) { defines[(F[k] || k).toUpperCase()] = 1; if (F[k]) defines.INST = 1; }
  const m = new ShaderMaterial({ defines, uniforms: Object.assign({}, U, uniforms), vertexShader: VERT, fragmentShader: FRAG, side: /grass|leaf|flower|wing|cloth/i.test(kind) ? DoubleSide : FrontSide, ...o });
  if (/leaf/.test(kind)) m.alphaToCoverage = true;
  return m;
}
// แผนที่เงา: เฉพาะก้อนทึบ (หญ้า/ใบไม้ไม่ทอดเงา — มีแกนพุ่มทอดให้แล้ว)
export const depthMat = new ShaderMaterial({
  vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: DoubleSide, colorWrite: false,
});
