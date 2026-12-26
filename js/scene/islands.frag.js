// ============================================
// islands.frag.js — ★ ฉากทั้งฉาก = fragment shader (raymarching SDF ไม่มีโมเดล)
//   ★★ 2026-12-25 รอบ 3: แยกเป็น 8 โปรแกรมจากซอร์สเดียว — fragFor(0..4) = เกาะละตัว · fragFor(5) = โลก (ฟ้า + กระติ๊บ) · fragFor(6) = ของลอยฟ้า (เมฆ เกาะไกล มังกร พระจันทร์) · fragFor(7) = ตัวละครบนเกาะ
//     → คอมไพล์ขนานกัน เกาะไหนเสร็จก่อนผุดก่อน · แต่ละตัววาดเฉพาะกรอบของเกาะ (scissor) + เทียบความลึกด้วย gl_FragDepth
//   ★★ ห้ามเรียก map() เกิน 1 จุด — D3D/FXC ก๊อปโค้ดไปแปะทุกจุดที่เรียก
//   ★ เงากระติ๊บบนเกาะ = คำนวณสูตรทรงรี (อยู่คนละโปรแกรมกัน จึง march หากันไม่ได้)
//   ★ รอบ 4: ธีมแฟนตาซีอนิเมะ — แสงแบบเซล + เส้นขอบหมึก (POST) · ชาวบ้าน chibi ในโปรแกรมของแต่ละเกาะ (ท่าทาง = villagers.js)
// ============================================

export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

const BODY = `
precision highp float; precision highp int;
uniform vec2  iResolution;
uniform float iTime;
uniform vec3  uRo, uTa;
uniform float uFl, uDist;    // uDist = ระยะกล้อง (หมอกเริ่มหลังระยะนี้)
uniform vec2  uOff;          // เลื่อนภาพทั้งเฟรม (lens shift) — เว้นที่ให้การ์ดข้อมูล
uniform int   uSteps, uShadow;
uniform vec4  uI;            // เกาะของโปรแกรมนี้: xyz + รัศมี
uniform vec4  uKr, uKp;      // กระติ๊บ: xyz+ขนาด · squash, yaw, ฝาเปิด, กะพริบตา
uniform vec3  uFlip;         // ตีลังกา: ทิศ xz + มุม
uniform vec3  uH1, uH2, uPuff; // มือซ้าย/ขวา · วงฝุ่นตอนลงพื้น (x,z,อายุ)
uniform vec2  uLook;
uniform vec4  uCl[4], uIt[3];  // เมฆก้อน · เกาะเล็กไกลๆ (w = ขนาด 0 = ซ่อน)
uniform vec4  uDr, uDp;        // มังกร: xyz+ขนาด · yaw, เอียงตัว, กระพือปีก, เวลาหาง
uniform float uDn;             // มังกรเชิด/ก้มหัวตามแนวบิน
uniform vec3  SUN, RIM;        // ★ แสงหันตามกล้อง (scene.js) — หมุนไปมุมไหนด้านที่เห็นก็สว่างสวย
uniform vec4  uMoon;
uniform vec4  uHi;           // วัตถุที่ชี้อยู่: xyz + รัศมี (0 = ไม่มี)
uniform vec3  uHiCol;
uniform sampler2D uAtlas;
uniform vec4  uV[2], uVa[2];   // 0 = ชาวบ้าน: xyz+yaw · แกว่งขา, โบกมือ, แบบ (0–4 ตามเกาะ), -   1 = สไลม์: xyz+yaw · บี้/ยืด, -, ของบนหัว
uniform vec3  uVh[2], uVo[2];  // สีผม · สีชุด
out vec4 fragColor;

const float PI=3.14159265;
#if ISLE==0
const vec3 TINT=vec3(.055,.36,.87); const vec4 PAVE=vec4(.4,1.6,3.3,1.5); const vec4 FALL=vec4(-.6,.8,.95,4.0);
#elif ISLE==1
const vec3 TINT=vec3(.888,.319,.448); const vec4 PAVE=vec4(.2,1.9,2.6,1.1); const vec4 FALL=vec4(-.8,.6,.60,3.2);
#elif ISLE==2
const vec3 TINT=vec3(.033,.342,.274); const vec4 PAVE=vec4(.1,2.0,1.8,2.7); const vec4 FALL=vec4(0.,-1.,.95,4.1);
#elif ISLE==3
const vec3 TINT=vec3(1.,.18,.147); const vec4 PAVE=vec4(-.7,1.9,1.7,1.4); const vec4 FALL=vec4(-.6,-.8,.65,3.5);
#elif ISLE==7
const vec3 TINT=vec3(.30,.20,.85);
#else
const vec3 TINT=vec3(1.,.448,.064); const vec4 PAVE=vec4(.0,1.4,1.3,1.3); const vec4 FALL=vec4(.5,.866,.55,2.9);
#endif

// วัสดุ (26 ขึ้นไป = เฉพาะเกาะ ใช้เลขซ้ำกันได้)
const float M_GROUND=1., M_WHITE=2., M_WOOD=3., M_LEAF=4., M_STRIPE=5., M_TINT=6., M_DARK=7., M_RED=8., M_GOLD=9.,
  M_WALL=10., M_SCREEN=11., M_LANTERN=12., M_WINDOW=13., M_SIGN=14., M_BOOK=15., M_WATER=16., M_STONE=17., M_BULB=18.,
  M_PURPLE=19., M_PAGE=20., M_NOREN=21., M_PLAY=22., M_ROOF=23., M_MOON=24., M_CLOUD=25., M_SAKURA=24., M_CRYSTAL=25., M_CAP=26., M_FLY=27.,
  V_SKIN=28., V_HAIR=29., V_CLOTH=30., V_BOOT=31., V_HAT=32., V_SLIME=33.,
  I_ROCK=20., I_LEAF=21., I_WATER=22., I_STONE=23., D_BODY=26., D_WING=27., D_HORN=28., D_EYE=29.,
  K_WEAVE=27., K_EYE=28., K_BLACK=29., K_WOOD=30., K_CORD=31.;

vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }

float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
float fbm2(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*noise2(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float wob(vec3 p){ return sin(p.x+sin(p.z*1.3))*sin(p.y*1.2+p.x*.4)*sin(p.z+sin(p.y*1.1)); }

float ball(vec3 p, float r){ return length(p)-r; }
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p, float r, float h, float rr){ vec2 d = vec2(length(p.xz)-r+rr, abs(p.y)-h+rr); return min(max(d.x,d.y),0.)+length(max(d,0.))-rr; }
float seg(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
float rcone(vec3 p, float r1, float r2, float h){
  float b=(r1-r2)/h, a=sqrt(1.-b*b); vec2 q=vec2(length(p.xz),p.y); float k=dot(q,vec2(-b,a));
  return k<0. ? length(q)-r1 : (k>a*h ? length(q-vec2(0.,h))-r2 : dot(q,vec2(a,b))-r1); }
float smax(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec2 rot(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(c*v.x-s*v.y, s*v.x+c*v.y); }
void U(inout vec2 r, float d, float m){ if(d<r.x) r = vec2(d,m); }
float tseg(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r1,r2,h); }
float cryst(vec3 p, float h, float w){ float k=max(abs(p.x)*.866+abs(p.z)*.5,abs(p.z)); return max(max(k-w,(k*1.6+p.y-h)*.53),-p.y-.3); }


#if ISLE<5
int gS=0;   // ขั้นของ trace — หญ้าคิดเฉพาะตอนหาผิว/normal (ใน AO/เงา ช่องตารางหญ้าจะกลายเป็นลายตาราง)
float ground(vec3 p, float R){
  float w = .13*sin(p.x*1.4+R)*sin(p.z*1.2-R), l=length(p.xz);
  vec2 d = vec2(l+w-R+.32, abs(p.y+.40)-.08);
  float top = min(max(d.x,d.y),0.)+length(max(d,0.))-.32;
  // หินใต้เกาะ: กรวยนุ่ม + ชั้นหินกว้างๆ (ไม่ใช่ผิวยับ)
  vec3 u=p+vec3(.10*sin(p.y*1.3),0.,.10*cos(p.y*1.1)); float an=atan(p.z,p.x);
  float und = rcone(vec3(u.x,u.y/.66,u.z)+vec3(0.,1.36*R,0.), .07*R, .80*R, 1.06*R)*.70;
  und += (.055*R*sin(an*5.+R)*sin(an*2.+1.)+.15*sin(p.y*3.4+.7*sin(an*3.)))*smoothstep(-.3,-1.3,p.y)*smoothstep(-.95*R,-.6*R,p.y);
  float d0=smin(top, max(und,p.y+.40), .7);
  // กอหญ้า: ขึ้นเป็นหย่อมๆ ริมขอบเกาะเท่านั้น · ห้ามก้าวเกินขอบช่อง (ไม่งั้นข้ามกอข้างๆ)
  if(gS<2&&l<R-.25&&l>R-2.2){
    if(p.y>.55) d0=min(d0,p.y-.46);
    else if(p.y>-.05){
      vec2 c=p.xz/.58, i=floor(c), f=(fract(c)-.5)*.58; float h=hash2(i+float(ISLE)*7.), e=.29-max(abs(f.x),abs(f.y))+max(.045,.0015*length(uRo-uI.xyz));
      vec2 ce=(i+.5)*.58, fl=ce-FALL.xy*dot(ce,FALL.xy);
      if(noise2(ce*.75+float(ISLE)*3.)>.54&&h>.12&&abs(length(ce)-R+1.2)<.55&&length((ce-PAVE.xy)/PAVE.zw)>1.15&&(length(fl)>FALL.z+.3||dot(ce,FALL.xy)<FALL.w-1.2)){
        f-=(vec2(fract(h*37.),fract(h*91.))-.5)*.12;
        float g=6.2832/5., a=atan(f.y,f.x)+h*9., k=a-g*floor(a/g+.5), r=length(f), y=max(p.y,0.), sw=.16*sin(iTime*1.7+ce.x*.9+ce.y*.6);
        vec3 b=vec3(r*cos(k)-(.05+.62*y*y)-sw*y,y,r*sin(k)); float H=.26+.18*fract(h*53.);
        e=min(e,(length(b.xz*vec2(1.4,1.))-.086*(1.-y/H))*.60); }
      d0=min(d0,max(e,-p.y-.02)); } }
  return d0;
}
// น้ำตก: ม่านน้ำหนาโค้งพ้นขอบเกาะ เส้นน้ำยาว แล้วบางลงเป็นริ้วก่อนถึงเมฆ
float fall(vec3 q, float R){
  vec2 g=vec2(dot(q.xz,FALL.xy),dot(q.xz,vec2(FALL.y,-FALL.x))); float dn=max(-q.y,0.), D=1.35*R+2.;
  float xc=R-.10+.55*(1.-exp(-dn*.8)), w=FALL.z*(1.+.03*dn), d=max(max(abs(g.x-xc)-.36,abs(g.y)-w),q.y-.16);
  if(d>.45) return d;
  float s=noise2(vec2(g.y*2.2+3.,q.y*.16+iTime*1.15)), e=abs(g.y)/w;
  float L=.50+.62*noise2(vec2(g.y*3.6+9.,iTime*.35))-.16*e*e, th=(.20+.13*s)*sqrt(max(0.,1.-e*e))-.42*smoothstep(L-.42,L,dn/D);      // ปลายแยกเป็นริ้วยาวไม่เท่ากัน
  return max(max(abs(g.x-xc)-th,abs(g.y)-w),q.y-.05-.06*s)*.7; }
// ── ชิ้นส่วนใช้ร่วม ──
float tree(vec3 p, float k){ p/=k; return smin(smin(ball(p-vec3(0.,2.05,0.),1.0),ball(p-vec3(.70,1.50,.25),.66),.4),ball(p-vec3(-.66,1.55,-.12),.70),.4)*k; }
float spire(vec3 p, float r, float h){ return max(max((length(p.xz)-r*pow(1.-clamp(p.y/h,0.,1.),1.35)-.03)*.78,-p.y),p.y-h)-.04; }     // หลังคาหมวกปลายงอนโค้ง
vec2 house(vec3 p, float hw, float hy, float hz){                                    // บ้านหน้าจั่วชายคางอน: x = ผนัง, y = หลังคา
  float ax=abs(p.x), y=p.y-hy-.085*ax*ax, g=dot(vec2(ax,y),vec2(.77,.64))-hw*.77-.12, az=abs(p.z);
  return vec2(min(box(p-vec3(0.,hy*.5,0.),vec3(hw,hy*.5+.1,hz),.10),max(max(g+.08,az-hz),-y-.2)*.85),
              (max(max(abs(g)-.10,az-hz-.40),-y-.36)-.07)*.68); }
float arch(vec3 p, float w, float h, float t){ return max(length(vec2(p.x,max(p.y-h,0.)))-w,max(abs(p.z)-t,-p.y))-.02; }                       // บาน/ช่องหัวโค้ง

vec2 props(vec3 q){
  vec2 r = vec2(1e5,0.);
#if ISLE==0
    // ── เมืองกิลด์นักแปล (ฟ้า): ตึกกิลด์หลังคาใหญ่ (งานหลัก) · หอตรวจ+แว่นขยาย (LQA) · บอร์ดเควสต์ (ฟรีแลนซ์) · หีบ (โปรเจกต์ลับ) ──
    vec3 h=q-vec3(-2.3,0.,-1.35); vec2 b=house(h,1.7,2.15,1.5); U(r,b.x,M_WALL); U(r,b.y,M_ROOF);
    vec3 e=h-vec3(0.,0.,1.5);
    U(r, box(e-vec3(0.,2.72,.06),vec3(.80,.66,.09),.09), M_WOOD);
    U(r, box(e-vec3(0.,2.72,.13),vec3(.68,.54,.05),.05), M_SCREEN);
    U(r, arch(e,.46,.95,.10), M_WOOD); U(r, ball(e-vec3(.26,.80,.12),.06), M_GOLD);
    U(r, box(e-vec3(0.,.07,.32),vec3(.72,.09,.34),.05), M_STONE);
    U(r, arch(vec3(abs(h.x)-.72,h.y-.75,h.z+1.5),.26,.45,.05), M_WINDOW);
    vec3 t=q-vec3(1.35,0.,-2.2);
    U(r, cyl(t-vec3(0.,2.3,0.),1.02-.05*t.y+.03*t.y*max(0.,t.y-3.2),2.3,.12), M_WALL);
    U(r, spire(t-vec3(0.,4.45,0.),1.62,2.75), M_ROOF); U(r, ball(t-vec3(0.,7.15,0.),.15), M_GOLD);
    U(r, arch(vec3(t.x,t.y-3.35,abs(t.z)-.92),.26,.40,.10), M_WINDOW);
    vec3 m=t-vec3(0.,1.95+.05*sin(iTime*1.1),1.42);
    U(r, length(vec2(length(m.xy)-.90,m.z))-.13, M_GOLD); U(r, cyl(m.xzy,.86,.05,.03), M_SCREEN);
    U(r, seg(m,vec3(.72,-.72,0.),vec3(1.22,-1.22,0.),.15), M_WOOD);
    vec3 f=q-vec3(4.05,0.,.05);
    U(r, box(vec3(abs(f.x)-1.0,f.y-.95,f.z),vec3(.10,1.0,.10),.06), M_WOOD);
    U(r, box(f-vec3(0.,1.42,0.),vec3(1.12,.80,.09),.08), M_WOOD);
    U(r, box(f-vec3(0.,1.42,.09),vec3(.62,.60,.03),.03), M_SCREEN);
    { vec2 g=vec2(abs(f.z),f.y-2.28-.05*f.x*f.x); U(r, (max(max(abs(dot(g,vec2(.6,.8))-.24)-.06,abs(f.x)-1.42),-g.y-.12)-.05)*.85, M_ROOF); }
    vec3 c=q-vec3(2.5,0.,3.0);
    U(r, box(c-vec3(0.,.42,0.),vec3(.92,.42,.60),.10), M_WOOD);
    float ld=max(length(c.yz-vec2(.90,0.))-.60,.90-c.y);
    U(r, max(ld,abs(c.x)-.90)-.04, M_WOOD);
    U(r, max(min(ld,box(c-vec3(0.,.42,0.),vec3(.94,.44,.62),.08)),abs(abs(c.x)-.66)-.10)-.06, M_GOLD);
    U(r, box(c-vec3(0.,.70,.64),vec3(.38,.38,.06),.05), M_SCREEN);
    vec3 a=q-vec3(3.55,0.,-2.75); U(r, tree(a,1.05), M_LEAF); U(r, tseg(a,vec3(0.),vec3(0.,1.4,0.),.22,.15), M_WOOD);
    // หลังเกาะ: ลูกมังกรหลับบนกองทอง
    vec3 g2=q-vec3(-1.75,0.,-4.15);
    U(r, ball(g2*vec3(1.,2.4,1.3),1.15)*.5, M_GOLD);
    vec3 y=g2-vec3(0.,.62,0.); float br=1.+.035*sin(iTime*1.6);
    float bd2=smin(ball(y*vec3(.78,1.1,1.)/br,.42),ball((y-vec3(.52,.02,-.30))*vec3(1.,1.12,1.),.30),.12);
    bd2=smin(bd2,ball((y-vec3(.66,-.06,-.56))*vec3(1.,1.2,1.),.17),.1);
    bd2=smin(bd2,min(tseg(y,vec3(-.42,-.08,.05),vec3(-.62,-.16,-.45),.24,.15),tseg(y,vec3(-.62,-.16,-.45),vec3(.05,-.20,-.62),.15,.05)),.1);
    U(r, bd2, M_FLY);
    U(r, min(tseg(y,vec3(.40,.24,-.22),vec3(.30,.50,-.10),.07,.015),tseg(y,vec3(.66,.24,-.22),vec3(.76,.50,-.10),.07,.015)), M_WHITE);
#elif ISLE==1
    // ── หมู่บ้านซากุระ (ชมพู): ต้นซากุระยักษ์ · ร้านออกบูธ · เวทีกลม MC ──
    vec3 t=q-vec3(.45,0.,-1.75);
    U(r, smin(smin(tseg(t,vec3(.25,-.2,0.),vec3(-.12,1.7,.05),.62,.36),tseg(t,vec3(-.12,1.6,.05),vec3(1.25,3.4,.25),.33,.18),.25),tseg(t,vec3(-.12,1.6,.05),vec3(-1.25,3.5,.15),.32,.16),.25)*.9, M_WOOD);
    float fo=smin(smin(ball(t-vec3(0.,4.35,-.1),1.62),ball(t-vec3(1.85,3.75,.30),1.18),.6),smin(ball(t-vec3(-1.85,3.90,.15),1.25),ball(t-vec3(.45,4.0,-1.25),1.15),.6),.6);
    fo=smin(fo,ball(t-vec3(-.35,5.35,-.1),1.12),.5); U(r, (fo+.045*wob(t*3.2))*.88, M_SAKURA);
    { vec3 p=(q-vec3(-1.85,0.,.55))/1.12; vec2 r2=vec2(1e5,0.);
    U(r2, box(p-vec3(0.,.48,.12),vec3(1.12,.50,.46),.10), M_WOOD);
    U(r2, box(p-vec3(0.,1.02,.16),vec3(1.24,.07,.58),.06), M_WHITE);
    U(r2, box(p-vec3(0.,1.3,-.55),vec3(1.12,1.25,.06),.05), M_WOOD);
    U(r2, box(p-vec3(0.,1.84,.80),vec3(1.10,.30,.03),.03), M_NOREN);
    U(r2, cyl(vec3(abs(p.x)-1.16,p.y-1.2,p.z-.62),.07,1.25,.03), M_WOOD);
    { vec2 g=vec2(abs(p.z-.05),p.y-2.42-.045*p.x*p.x); U(r2, (max(max(abs(dot(g,vec2(.5,.866))-.40)-.07,abs(p.x)-1.55),-g.y-.10)-.06)*.85, M_ROOF); }
    vec3 l=vec3(abs(p.x)-1.62,p.y-1.62,p.z-.70); l.x+=.05*sin(iTime*1.4)*(1.-l.y);
    U(r2, ball(l*vec3(1.,.84,1.),.27)*.9, M_LANTERN); U(r2, cyl(vec3(l.x,abs(l.y)-.30,l.z),.12,.04,.02), M_GOLD);
    U(r, r2.x*1.12, r2.y); }
    vec3 e=q-vec3(2.2,0.,-.05);
    U(r, cyl(e-vec3(0.,.20,0.),1.30,.24,.10), M_WOOD); U(r, cyl(e-vec3(0.,.45,0.),1.22,.05,.04), M_WHITE);
    U(r, min(cyl(e-vec3(-.75,.95,.45),.03,.5,.01),cyl(e-vec3(-.75,.52,.45),.17,.035,.02)), M_GOLD); U(r, ball(e-vec3(-.75,1.5,.45),.13), M_RED);
    // หลังเกาะ: บ่อออนเซ็นล้อมหิน
    vec3 on=q-vec3(2.35,0.,-2.85); float oa=atan(on.z,on.x), oi=floor(oa/(PI/4.)+.5)*PI/4.; vec2 oc=vec2(cos(oi),sin(oi))*.86;
    U(r, ball((on-vec3(oc.x,.08,oc.y))*vec3(1.,1.3,1.),.30+.05*sin(oi*5.))*.85, M_STONE);
    U(r, cyl(on-vec3(0.,.10,0.),.80,.07,.02), M_WATER);
#elif ISLE==2
    // ── สถาบันเวทมนตร์ (เขียวหยก) = พระเอกของฉาก: ปราสาทยอดสูง · กองหนังสือ+ฟองคำพูด · ตู้เอกสาร ──
    vec3 b=q-vec3(0.,0.,-1.75);
    U(r, box(b-vec3(0.,1.30,0.),vec3(2.15,1.30,1.25),.14), M_STONE);
    U(r, box(b-vec3(0.,2.62,0.),vec3(2.28,.12,1.38),.08), M_WHITE);
    U(r, cyl(b-vec3(0.,3.6,0.),1.22-.04*(b.y-2.6)+.10*max(0.,b.y-4.4),1.45,.10), M_STONE);
    U(r, spire(b-vec3(0.,4.85,0.),1.72,3.0), M_ROOF); U(r, ball(b-vec3(0.,7.78,0.),.13), M_GOLD);
    vec3 ab=vec3(b.x,b.y-3.85,abs(b.z)-1.16);
    U(r, cyl(ab.xzy,.46,.08,.03), M_WINDOW); U(r, length(vec2(length(ab.xy)-.50,ab.z-.05))-.075, M_GOLD);
    vec3 tw=vec3(abs(b.x)-2.25,b.y,b.z-.15);
    U(r, cyl(tw-vec3(0.,2.05,0.),.76-.03*tw.y+.06*max(0.,tw.y-3.4),2.1,.10), M_STONE);
    U(r, spire(tw-vec3(0.,4.0,0.),1.12,2.1), M_ROOF); U(r, ball(tw-vec3(0.,6.05,0.),.10), M_GOLD);
    U(r, arch(vec3(tw.x,tw.y-2.75,abs(tw.z)-.66),.17,.42,.07), M_WINDOW);
    U(r, arch(vec3(abs(b.x)-1.05,b.y-.95,abs(b.z)-1.24),.19,.60,.05), M_WINDOW);
    U(r, (b.z>0.?arch(b-vec3(0.,0.,1.27),.62,1.05,.16):max(arch(b+vec3(0.,0.,1.27),.80,1.05,.16),-arch(b+vec3(0.,0.,1.45),.58,1.02,.4))), M_WHITE);
    U(r, arch(b-vec3(0.,0.,1.40),.45,1.0,.08), M_WOOD);
    U(r, min(box(b-vec3(0.,.09,1.60),vec3(1.0,.10,.42),.05),box(b-vec3(0.,.20,1.5),vec3(.80,.12,.30),.05)), M_STONE);
    // หลังปราสาท: น้ำพุ่งจากซุ้มประตูลงสระ แล้วเป็นน้ำตกยักษ์
    { float ny=noise2(vec2(b.x*3.,b.y*.35+iTime*1.6)); U(r, box(b-vec3(0.,.72,-1.34-.32*(1.35-b.y)*step(b.y,1.35)),vec3(.54,.78,.10+.08*ny),.08)*.7, M_WATER); }
    { vec3 p=(q-vec3(-3.35,0.,1.25))/1.35; float i=clamp(floor(p.y/.32),0.,3.);
    vec3 bk=p-vec3(.05*sin(i*2.4),i*.32+.16,0.); bk.xz=rot(bk.xz,.35*sin(i*1.9+.4));
    U(r, box(bk,vec3(.72-.05*i,.155,.52-.03*i),.05)*1.35, M_BOOK);
    float bb=.04*sin(iTime*1.3); vec3 v=p-vec3(-.36,2.02+bb,.05);
    U(r, min(box(v,vec3(.46,.36,.10),.10),seg(v,vec3(.12,-.3,0.),vec3(.26,-.46,0.),.055))*1.35, M_SIGN);
    v=p-vec3(.56,1.76-bb,.22);
    U(r, min(box(v,vec3(.40,.32,.10),.10),seg(v,vec3(-.1,-.26,0.),vec3(-.22,-.4,0.),.05))*1.35, M_SIGN); }
    vec3 f=q-vec3(3.35,0.,1.25);
    U(r, box(f-vec3(0.,1.05,0.),vec3(.80,1.05,.64),.12), M_WOOD); U(r, box(f-vec3(0.,2.12,0.),vec3(.88,.08,.72),.05), M_WHITE);
    float dy=clamp(floor(f.y/.66),0.,2.); vec3 fd=f-vec3(0.,dy*.66+.40,.64);
    U(r, box(fd,vec3(.64,.26,.05),.05), M_PURPLE); U(r, box(fd-vec3(0.,0.,.09),vec3(.20,.045,.05),.04), M_GOLD);
    U(r, box(f-vec3(-.12,2.42,0.),vec3(.50,.26,.07),.04), M_PAGE);
    vec3 a=vec3(abs(q.x)-4.25,q.y,q.z+1.9); U(r, tree(a,.98), M_LEAF); U(r, tseg(a,vec3(0.),vec3(0.,1.4,0.),.20,.14), M_WOOD);
    float wa=iTime*.22, an=atan(q.z+1.75,q.x)-wa, gi=floor(an/(PI/1.5)+.5), ga=wa+gi*PI/1.5; vec2 cr=vec2(cos(ga),sin(ga)), cq=vec2(q.x,q.z+1.75)-3.5*cr;
    vec3 g=vec3(abs(dot(cq,cr)),q.y-5.6-.3*sin(iTime*.9+gi*2.1),dot(cq,vec2(-cr.y,cr.x))); g.xy=rot(g.xy,-(.25+.45*sin(iTime*3.4+gi*2.)));
    U(r, box(g-vec3(.42,0.,0.),vec3(.43,.04,.38),.03)*.9, M_FLY); U(r, box(g-vec3(.39,.08,0.),vec3(.36,.05,.32),.03)*.9, M_PAGE);
#elif ISLE==3
    // ── สตูดิโอบ้านเห็ด (คอรัล): เห็ดยักษ์มีจอคลิป · สมุดนิยาย+ปากกาขนนก · ถ้วยอีสปอร์ต ──
    vec3 h=q-vec3(-.55,0.,-1.2);
    U(r, cyl(h-vec3(0.,1.15,0.),1.36+.11*(h.y-1.3)*(h.y-1.3),1.25,.18), M_WHITE);
    { vec3 c=h-vec3(0.,2.15,0.); c.y*=1.06; U(r, -smin(-(ball(c,2.72)*.94),c.y+.10*cos(length(c.xz)*1.1),.34)*.92, M_CAP); }
    U(r, box(h-vec3(0.,1.12,1.42),vec3(1.12,.76,.12),.10), M_WOOD);
    U(r, box(h-vec3(0.,1.12,1.52),vec3(.98,.62,.05),.05), M_PLAY);
    // หลังบ้านเห็ด: ประตูกลม + ไฟดวงกลมใต้หมวก
    U(r, cyl(vec3(h.x,h.y-.80,h.z+1.40).xzy,.64,.09,.05), M_WOOD); U(r, length(vec2(length(vec2(h.x,h.y-.80))-.68,h.z+1.42))-.09, M_WHITE); U(r, ball(h-vec3(.34,.80,-1.54),.07), M_GOLD);
    { float a2=atan(h.x,h.z), ai=floor(a2/(PI/6.)+.5)*PI/6.; U(r, max(ball(h-vec3(2.2*sin(ai),1.88,2.2*cos(ai)),.11),h.z-1.2), M_BULB); }
    vec3 o=q-vec3(2.05,.52,1.75); o.xz=rot(o.xz,.18); o.yz=rot(o.yz,-.55);
    vec3 pg=vec3(abs(o.x)-.76,o.y,o.z); pg.xy=rot(pg.xy,-.16);
    U(r, box(pg-vec3(0.,-.10,0.),vec3(.84,.07,.82),.05), M_RED); U(r, box(pg,vec3(.76,.08,.74),.05), M_PAGE);
    vec3 fa=vec3(2.65,.85,1.75), fb=vec3(3.40,3.05,1.05)-fa, fp=q-fa; float ft=clamp(dot(fp,fb)/dot(fb,fb),0.,1.); vec3 fe=fp-fb*ft;
    U(r, (length(fe*vec3(1.,1.,2.2))-.04-.34*pow(sin(PI*clamp(ft*1.35-.35,0.,1.)),.7))*.42, M_WHITE); U(r, length(fe)-.045, M_GOLD);
    vec3 c=(q-vec3(.72,0.,2.75))/1.25;
    float cup=max(rcone(c-vec3(0.,.55,0.),.1,.27,.3),c.y-.92);
    cup=min(cup,min(cyl(c-vec3(0.,.38,0.),.05,.2,.02),cyl(c-vec3(0.,.1,0.),.24,.1,.04)));
    U(r, min(cup,length(vec2(length(vec2(abs(c.x)-.26,c.y-.74))-.12,c.z))-.035)*1.25, M_GOLD);
    vec3 z=q-vec3(-3.45,0.,.55), z2=z-vec3(.85,0.,.75);
    U(r, min(cyl(z-vec3(0.,.55,0.),.24,.6,.08),cyl(z2-vec3(0.,.25,0.),.13,.3,.05)), M_WHITE);
    U(r, min(-smin(-ball(z-vec3(0.,.95,0.),.80),z.y-.95,.14),-smin(-ball(z2-vec3(0.,.45,0.),.42),z2.y-.45,.10))*.9, M_CAP);
#elif ISLE==4
    // ── บ้านไปรษณีย์ (อำพัน): กระท่อมหลังคาใหญ่ · ตู้จดหมาย ──
    vec3 h=q-vec3(-.25,0.,-1.05); vec2 b=house(h,1.55,1.50,1.25); U(r,b.x,M_WALL); U(r,b.y,M_ROOF);
    U(r, arch(h-vec3(-.55,0.,1.25),.42,.82,.09), M_WOOD); U(r, ball(h-vec3(-.32,.70,1.38),.06), M_GOLD);
    U(r, arch(vec3(h.x-.68,h.y-.62,abs(h.z)-1.25),.34,.35,.06), M_WINDOW);
    U(r, box(vec3(h.x-.68,h.y-.55,abs(h.z)-1.36),vec3(.46,.10,.12),.05), M_WOOD);
    U(r, box(h-vec3(0.,2.18,1.30),vec3(.56,.40,.07),.07), M_SIGN);
    U(r, box(h-vec3(.95,2.9,-.55),vec3(.24,.75,.24),.07), M_STONE);
    vec3 m=(q-vec3(-2.70,0.,1.25))/1.2; m.xz=rot(m.xz,-.45);
    U(r, cyl(m-vec3(0.,.42,0.),.09,.44,.03)*1.2, M_WOOD);
    vec3 v=m-vec3(0.,1.12,0.); float a=min(max(length(v.xy)-.38,abs(v.z)-.48),box(v-vec3(0.,-.17,0.),vec3(.38,.2,.48),.03));
    U(r, (a-.05)*1.2, M_RED); U(r, box(v-vec3(0.,-.02,.52),vec3(.25,.16,.05),.03)*1.2, M_WHITE);
    U(r, min(box(v-vec3(.46,.2,-.1),vec3(.035,.26,.035),.02),box(v-vec3(.46,.4,.02),vec3(.035,.11,.16),.03))*1.2, M_GOLD);
    vec3 t=q-vec3(2.45,0.,-1.15); U(r, tree(t,1.05), M_LEAF); U(r, tseg(t,vec3(0.),vec3(0.,1.6,0.),.24,.16), M_WOOD);
    // หลังบ้าน: แปลงฟักทอง
    float px=clamp(floor(q.x/.95+.5),-1.,1.); vec3 pk=q-vec3(px*.95,.24,-3.18+.12*px*px); float ps=.38-.07*px;
    U(r, (ball(pk*vec3(1.,1.3,1.),ps)+.03*cos(atan(pk.z,pk.x)*8.))*.72, M_LANTERN); U(r, seg(pk,vec3(0.,.22,0.),vec3(.06,.42,0.),.05), M_LEAF);
#endif
  return r;
}
vec2 map(vec3 p){ vec3 q=p-uI.xyz; vec2 o=props(q); U(o, ground(q,uI.w), M_GROUND); U(o, fall(q,uI.w), M_WATER);
  // ผลึกแท่งใหญ่ใต้เกาะ (เห็นตอนเงยกล้องจากข้างล่าง)
  vec3 u=vec3(q.x,-q.y-.68*uI.w,q.z); u.xz=rot(u.xz,.5); float k=.1*uI.w;
  U(o, min(cryst(u,.60*uI.w,1.1*k),min(cryst(u-vec3(1.8,-.35,.8)*k,.36*uI.w,.65*k),cryst(u-vec3(-1.5,-.3,-1.1)*k,.42*uI.w,.7*k))), M_CRYSTAL); return o; }
#elif ISLE==5
// ── กระติ๊บ (สูง ~1.8 · หน้าหันไป +z) ──
vec3 kloc(vec3 p){ vec3 k=(p-uKr.xyz)/uKr.w;
  { float a=dot(k.xz,uFlip.xy); vec2 f=rot(vec2(a,k.y-.95),uFlip.z); k.xz+=uFlip.xy*(f.x-a); k.y=f.y+.95; }   // ตีลังกาไปตามทิศที่กระโดด
  k.xz=rot(k.xz,uKp.y); k.y/=uKp.x; k.xz*=sqrt(uKp.x); return k; }
float arms(vec3 q){                                   // พับซ้าย/ขวาเป็นแขนเดียว + พับนิ้ว = คอมไพล์เร็วขึ้นมาก
  float s=q.x<0.?-1.:1.; vec3 h=s<0.?uH1:uH2, a=vec3(s*.46,1.27,.44), e=.5*(a+h)+vec3(s*.30,-.06,.14), f=normalize(h-e);
  float d=smin(min(seg(q,a,e,.075), seg(q,e,h,.062)), ball(q-h,.105), .06);
  vec3 u=normalize(cross(f,vec3(0.,0.,1.))+vec3(.001,0.,0.)), k=q-h; k-=u*(dot(k,u)-abs(dot(k,u)));
  return min(d, min(seg(k,vec3(0.),f*.2+u*.13,.034), seg(k,vec3(0.),f*.25,.034))); }
vec2 kratib(vec3 q){
  vec2 r=vec2(1e5,0.); float L=uKp.z;
  float b=cyl(q-vec3(0.,.27,0.),.61-.04*q.y,.27,.04);
  U(r, max(b,-box(vec3(q.x,q.y-.02,q.z),vec3(.24,.18,2.),.04)), K_WOOD);
  U(r, cyl(q-vec3(0.,.86,0.),.70+.035*sin(q.y*2.6),.40,.07), K_WEAVE);
  U(r, cyl(q-vec3(0.,1.34+.5*L,0.),.63,.2+.5*L,.03), K_BLACK);
  vec3 l=q-vec3(0.,1.62+L,0.); l.yz=rot(l.yz,-L*.7);
  U(r, cyl(l,.80,.15,.10), K_WEAVE);
  U(r, length(vec2(length(l.xz)-.57,l.y-.15))-.032, K_CORD);
  vec3 c=vec3(abs(q.x),q.yz);
  U(r, min(seg(c,vec3(.82,1.6+L,0.),vec3(.76,.5,.12),.026), ball(c-vec3(.82,1.66+L,0.),.062)), K_CORD);
  vec3 e=vec3(abs(q.x)-.205, q.y-1.375-.5*L, q.z-.60);
  U(r, ball(e*vec3(1.,1.12/uKp.w,1.7),.165)*.58*min(1.,uKp.w*1.5), K_EYE);
  U(r, arms(q), K_BLACK);
  return r;
}

vec2 map(vec3 p){
  float w=uKr.w, d=length(p-uKr.xyz-vec3(0.,.98*w,0.))-1.62*w;
  if(d>.3) return vec2(d,0.);
  vec2 k=kratib(kloc(p)); return vec2(k.x*.78*w,k.y);
}
#elif ISLE==7
// ── ชาวบ้านแบบตุ๊กตาไวนิล: เกาะละคน ออกแบบไม่ซ้ำกัน (a.z) · หัวโต แก้มป่อง ตาเม็ดดำ ผมปั้นเป็นก้อนเดียว ──
//    0 นักเขียนกิลด์ (หมวกพ่อมด) · 1 พิธีกรซากุระ (มวย+ดอกไม้) · 2 นักเรียนเวท (ผมยาว+แว่น+หนังสือ) · 3 เด็กเห็ด (หมวกเห็ด) · 4 บุรุษไปรษณีย์ (หมวกแก๊ป+กระเป๋า)
int nearV(vec2 q){ return length(q-uV[0].xz)<length(q-uV[1].xz)?0:1; }
vec3 vloc(vec3 q, int k){ vec3 p=q-uV[k].xyz; p.xz=rot(p.xz,uV[k].w); if(k>0){ p.y/=uVa[k].x; p.xz*=sqrt(uVa[k].x); } return p*(k>0?.92:.86); }
vec2 chibi(vec3 p, vec4 a){
  vec2 r=vec2(1e5,0.); float s=p.x<0.?-1.:1., w=a.y, ax=abs(p.x), z=a.z;
  vec3 f=vec3(ax-.11,p.y,p.z-s*.14*a.x);
  U(r, smin(seg(f,vec3(0.,.085,-.01),vec3(0.,.085,.075),.088),seg(f,vec3(0.,.1,0.),vec3(0.,.27,-s*.07*a.x),.072),.05), V_BOOT);
  float sk=length(p.xz); U(r, smax(rcone(p-vec3(0.,.33,0.),.255,.115,.27),.215-p.y,.05), V_CLOTH);                              // ชุดทรงระฆัง
  vec3 h=s>0.?mix(vec3(.335,.34,-.14*a.x+.07),vec3(.50+.09*sin(iTime*8.)*w,.92,.16),w):vec3(-.335,.34,.14*a.x+.07);
  if(s<0.&&z>1.5&&z<2.5) h=vec3(-.17,.40,.30);                                                                                 // อุ้มหนังสือ
  U(r, tseg(p,vec3(s*.13,.545,0.),mix(vec3(s*.13,.545,0.),h,.78),.062,.088), V_CLOTH);
  vec3 c=p-vec3(0.,.955,0.);
  float hd=smin(ball(c*vec3(.97,1.05,1.04),.385)*.95,ball(vec3(ax-.17,c.y+.13,c.z-.13),.20),.16);                             // กะโหลก + แก้มป่อง
  hd=smin(hd,ball(c-vec3(0.,-.075,.375),.026),.05);
  hd=min(hd,ball((vec3(ax,c.yz)-vec3(.395,-.05,.0))*vec3(1.5,1.,1.),.075)*.7);                                               // หูกลม
  U(r, min(hd,ball(p-h,.082)), V_SKIN);
  // ผม: เปลือกหนาเรียบ เว้นหน้าเป็นขอบมน แล้วปัดหน้าม้าก้อนใหญ่
  float hr=smax(ball((c-vec3(0.,.045,-.05))*vec3(1.,1.,.98),.425),-ball((c-vec3(0.,-.20,.42))*vec3(.80,.92,.86),.415),.06);
  float sd=z<.5||z>3.5?-1.:1.; vec3 k=c-vec3(.09*sd,.245,.245); k.xy=rot(k.xy,.30*sd); hr=smin(hr,ball(k*vec3(.60,1.35,1.15),.185)*.68,.09);
  if(z<.5) hr=smin(hr,ball((c-vec3(0.,-.22,-.20))*vec3(.82,1.,1.),.27)*.85,.10);                                               // บ๊อบสั้น
  else if(z<1.5) hr=smin(min(hr,ball(c-vec3(0.,.47,-.10),.155)),tseg(vec3(ax,c.yz),vec3(.36,.02,.10),vec3(.35,-.27,.12),.055,.02),.05);
  else if(z<2.5) hr=smin(hr,tseg(vec3(ax,c.yz),vec3(.23,-.05,-.20),vec3(.27,-.62+.02*sin(iTime*2.),-.20),.20,.09),.12);      // ผมยาวสองปอย
  else if(z<3.5) hr=smin(hr,tseg(vec3(ax,c.yz),vec3(.33,-.02,-.02),vec3(.44,-.24,.02),.13,.05),.10);                          // ปลายงอน
  U(r, hr, V_HAIR);
  float ht;
  if(z<.5){ vec3 k=c-vec3(0.,.27,-.05); k.yz=rot(k.yz,.20); float b=length(k.xz);                                             // หมวกพ่อมดปีกอ่อน ปลายพับ
    ht=smin(max(abs(k.y+.10*b*b)-.028,b-.55)*.8-.012,rcone(k-vec3(.16*smoothstep(.15,.6,k.y),.03,-.10*smoothstep(.2,.6,k.y)),.325,.045,.50)*.9,.07); }
  else if(z<1.5){ vec3 k=c-vec3(-.30,.30,.17); float an=atan(k.y,k.x); ht=(length(k*vec3(1.,1.,1.6))-.085-.028*cos(an*5.))*.6; }  // ดอกซากุระติดผม
  else if(z<2.5) ht=length(vec2(abs(length(vec2(ax-.150,c.y+.045))-.105),c.z-.375+.10*ax))-.014;                               // แว่นกลม
  else if(z<3.5){ vec3 k=c-vec3(0.,.17,-.05); k.yz=rot(k.yz,.10); ht=smax(ball(k*vec3(1.,1.22,1.),.52)*.82,-k.y,.07); }        // หมวกเห็ด
  else ht=min(smax(ball(c-vec3(0.,.075,-.05),.445),.20-c.y,.04),max(ball((c-vec3(0.,.205,.17))*vec3(1.,1.,.95),.36),abs(c.y-.20+.25*max(c.z-.3,0.))-.022));   // หมวกแก๊ป
  U(r, ht, V_HAT);
  if(z>1.5&&z<2.5) U(r, box(p-vec3(-.06,.42,.315),vec3(.16,.13,.035),.018), M_TINT);
  else if(z>3.5) U(r, min(box(p-vec3(-.285,.30,.02),vec3(.075,.12,.15),.045),max(abs(dot(p-vec3(0.,.46,0.),vec3(.66,-.75,0.)))-.022,max(sk-.255,abs(p.y-.46)-.18))), M_WOOD);
  return r;
}
// สไลม์เยลลี่ (p บี้/ยืดมาแล้วจาก vloc)
vec2 slime(vec3 p, vec4 a){
  float d=smin(ball((p-vec3(0.,.17,0.))*vec3(1.,1.16,1.),.475),ball(p-vec3(.0,.52,-.02),.085),.30); d+=.007*sin(p.y*13.-iTime*4.);
  vec2 r=vec2(smax(d,-p.y,.17),V_SLIME);
  if(a.z<.5){ U(r, seg(p,vec3(0.,.62,0.),vec3(.03,.79,0.),.020), M_LEAF); vec3 l=vec3(abs(p.x-.03)-.12,p.y-.83-.38*abs(p.x-.03),p.z); U(r, ball(l*vec3(1.,2.7,1.6),.125)*.40, M_LEAF); }
  else { float an=atan(p.z,p.x); U(r, max(abs(length(p.xz)-.135)-.016,abs(p.y-.68)-.06-.040*cos(an*5.))*.7, M_GOLD); }
  return r;
}
vec2 map(vec3 p){
  vec3 q=p-uI.xyz; int k=nearV(q.xz); float b=length(q-uV[k].xyz-vec3(0.,.9,0.))-1.2, o=length(q-uV[1-k].xyz-vec3(0.,.9,0.))-1.2;
  vec2 r=vec2(max(o,.12),0.);
  if(b>.4) r.x=min(r.x,b); else { vec3 l=vloc(q,k); vec2 c=k<1?chibi(l,uVa[k]):slime(l,uVa[k]); U(r,c.x*(k<1?.92:.66),c.y); }
  return r;
}
#else
// ── ของลอยฟ้า: เมฆก้อน · เกาะเล็กไกลๆ · มังกร · พระจันทร์ (แต่ละชิ้นคำนวณละเอียดเฉพาะตัวใกล้สุด) ──
int nearC(vec3 p, out float b){ int k=0; b=1e5; for(int i=0;i<4;i++){ float d=length((p-uCl[i].xyz)*vec3(.62,.9,.9))-1.5*uCl[i].w; if(d<b){b=d;k=i;} } return k; }
int nearI(vec3 p, out float b){ int k=0; b=1e5; for(int i=0;i<3;i++){ float d=length(p-uIt[i].xyz)-3.3*uIt[i].w; if(uIt[i].w>.05&&d<b){b=d;k=i;} } return k; }
vec3 dloc(vec3 p){ p-=uDr.xyz; p.xz=rot(p.xz,uDp.x); p.yz=rot(p.yz,uDn); p.xy=rot(p.xy,uDp.y); return p/(uDr.w*.80); }
// แนวกระดูกสันหลังเส้นเดียวตั้งแต่ปลายหางถึงคอ (งูเลื้อย) — จุดเลื่อนต่อ z → ลำตัวเรียบไม่มีรอยต่อ
vec2 spine(float z, float T){ float t=max(-z-.35,0.); return vec2(.17*t*sin(T-t*1.15)*min(t,1.6), .07*t*t*(.35+.25*sin(T*.5))-.05*t+.80*smoothstep(.45,1.65,z)); }
vec2 dragon(vec3 p){
  vec2 r=vec2(1e5,0.); float T=uDp.w, zc=clamp(p.z,-3.7,1.45), t=max(-zc-.35,0.); vec2 sp=spine(zc,T); vec3 q=vec3(p.xy-sp,p.z-zc), m=vec3(abs(p.x),p.yz);
  float rad=mix(.60,.055,smoothstep(0.,1.,pow(t/3.35,.62)))-.27*smoothstep(.35,1.25,zc);                                      // อก → เอว → หางเรียว · คอเพรียว
  float b=(length(q*vec3(1.05,1.,1.))-rad)*.72;
  vec3 h=p-vec3(0.,1.03,1.72); h.yz=rot(h.yz,.10*sin(T*.5));
  b=smin(b,ball(h*vec3(.92,1.02,.96),.50)*.92,.26);                                                                            // หัวกลมโต
  b=smin(b,ball((h-vec3(0.,-.17,.42))*vec3(.88,1.18,.95),.27)*.86,.16);                                                        // จมูกมน
  b=smin(b,tseg(vec3(m.x,p.y,abs(p.z+.02)),vec3(.30,-.34,.40),vec3(.38,-.68,.34),.20,.125),.14);    // ขาเก็บแนบตัว
  U(r, b, D_BODY);
  vec3 e=vec3(abs(h.x),h.yz);
  float hn=tseg(e,vec3(.21,.36,-.10),vec3(.33,.72,-.42),.095,.05); hn=min(hn,tseg(e,vec3(.33,.72,-.42),vec3(.29,1.00,-.58),.05,.012));   // เขาโค้งไปหลัง
  hn=min(hn,ball((e-vec3(.60,.16,-.22))*vec3(.62,1.5,1.05),.17)*.62);                                                           // หูใบไม้
  U(r, hn, D_HORN);
  float fz=clamp(floor(p.z/.40+.5),-6.,2.)*.40, ft=max(-fz-.35,0.); vec2 fs=spine(fz,T); float fr=mix(.60,.055,smoothstep(0.,1.,pow(ft/3.35,.62)))-.27*smoothstep(.35,1.25,fz);
  U(r, ball((p-vec3(fs.x,fs.y+fr+.01,fz-.04))*vec3(2.1,.85,1.),.05+.17*fr)*.46, D_WING);                                         // ครีบหลังไล่ขนาด
  vec2 te=spine(-3.6,T); vec3 tf=p-vec3(te,-3.72); U(r, max(ball(tf*vec3(.80,2.6,.62),.27)*.38,-(length(tf.xz-vec2(0.,-.52))-.24)), D_WING);        // พู่หางแฉก
  // ปีกใหญ่: โค้งขึ้นตามความยาว ปลายปีกตามหลังโคนปีกเล็กน้อย
  vec3 w=m-vec3(.30,.34,.05); float fl=uDp.z, sx=clamp(w.x,0.,3.6); w.xy=rot(w.xy,-(.30+.50*fl)); sx=clamp(w.x,0.,3.6); w.y-=.115*sx*sx*(fl*.55-.22)+.04*sin(T*1.3-sx*1.1)*sx;
  vec2 g=w.xz; float pl=length(g-vec2(1.2,-1.6))-2.5;
  pl=smax(pl,-min(length(g-vec2(.52,-1.42))-.78,min(length(g-vec2(1.72,-1.38))-.66,length(g-vec2(2.78,-1.16))-.60)),.05); pl=max(pl,max(-g.y-1.06,-g.x));
  U(r, smax(pl,abs(w.y)-.018,.03)*.50-.012, D_WING);
  float bn=min(tseg(w,vec3(0.),vec3(1.2,.02,.84),.13,.075),min(tseg(w,vec3(1.2,.02,.84),vec3(2.55,.01,.42),.075,.045),tseg(w,vec3(2.55,.01,.42),vec3(3.52,0.,-.92),.045,.012)));
  U(r, min(bn,tseg(w,vec3(1.2,.02,.84),vec3(1.24,.10,1.08),.05,.012))*.60, D_BODY);
  U(r, ball((e-vec3(.285,.035,.345))*vec3(1.05,.80,1.15),.130)*.8, D_EYE);
  return r;
}
vec2 map(vec3 p){
  vec2 res=vec2(1e5,0.); float b; int k=nearC(p,b); vec4 C=uCl[k];
  if(b>.6) res.x=b;
  else {
    vec3 c=(p-C.xyz)/C.w; if(k%2==1) c.x=-c.x; c.y-=.025*sin(iTime*1.1+float(k))*c.x;
    float d=smin(ball(c-vec3(.05,.16,0.),1.02), ball(c-vec3(1.15,-.12,.10),.70), .34);        // ก้อนกลมใหญ่ 5 ลูก หลอมนุ่ม
    d=smin(d,ball(c-vec3(-1.10,-.08,-.05),.74),.34); d=smin(d,ball(c-vec3(-.48,.62,-.10),.60),.30);
    d=smin(d,ball(c-vec3(1.80,-.30,0.),.40),.26);
    U(res, -smin(-d,c.y+.52,.22)*C.w*.9, M_CLOUD);
  }
  int j=nearI(p,b); C=uIt[j];
  if(b>.6) res.x=min(res.x,b);
  else {
    vec3 c=(p-C.xyz)/C.w; vec2 r=vec2(1e5,0.); float f=float(j);
    float rk=smin(cyl(c+vec3(0.,.22,0.),1.7+.12*sin(atan(c.z,c.x)*5.+f),.2,.16),(rcone(c+vec3(0.,2.3,0.),.12,1.25,1.7)+.10*wob(c*3.+f))*.8,.4);
    U(r, rk, I_ROCK);
    vec3 t=c-vec3(-.75,0.,.3); if(j%3==1) t=vec3(abs(c.x)-.8,c.y,c.z+.2);
    if(j%2==0){ U(r, cyl(t-vec3(0.,.4,0.),.09,.5,.02), I_STONE); U(r, smin(ball(t-vec3(0.,1.15,0.),.55),ball(t-vec3(.3,.9,.2),.38),.2), I_LEAF); }
    else U(r, rcone(t-vec3(0.,.35,0.),.45,.04,1.35), I_LEAF);
    vec3 h=c-vec3(.55,0.,-.35);
    if(j%3==0){ U(r, cyl(h-vec3(0.,.8,0.),.36,.85,.04), I_STONE); U(r, rcone(h-vec3(0.,1.75,0.),.5,.03,.95), I_LEAF); }                                     // หอคอย
    else if(j%3==1){ float o=length(vec2(length(vec2(h.x,h.y-.75))-.8,h.z)); U(r, (o-.17-.03*sin(atan(h.y-.75,h.x)*9.))*.8, I_STONE); }                      // ซุ้มหินวงแหวน
    else U(r, min(cryst(h,1.7,.28),cryst(h-vec3(.45,0.,.2),1.,.2)), I_WATER);                                                                               // ผลึกยักษ์
    float wy=c.y+1.35; U(r, box(c-vec3(.55+.05*wy,-1.35,1.62),vec3(.30-.05*wy,1.42,.07+.05*noise2(vec2(c.x*8.,c.y+iTime*2.))),.06), I_WATER);
    U(res, r.x*C.w*.85, r.y);
  }
  b=length(p-uDr.xyz)-3.4*uDr.w;
  if(b>.5) res.x=min(res.x,b); else { vec2 d=dragon(dloc(p)); U(res,d.x*uDr.w*.68,d.y); }
  return res;
}
#endif

// ── ฟ้าเช้าสีทอง: ไล่สีเรียบ (air) ใช้ทุกโปรแกรมเป็นสีหมอกระยะไกล → เกาะหลังละลายไปกับฟ้าสีเดียวกันพอดี ──
const vec2 SUNH=vec2(-.882,-.471);   // ทิศดวงอาทิตย์บนขอบฟ้า (โลกจริง ไม่หมุนตามกล้อง) = เยื้องซ้ายของมุมเปิดเว็บ
vec3 air(vec3 rd){
  float y=rd.y, g=.5+.5*dot(normalize(rd.xz+1e-5),SUNH); g*=g*g;
  vec3 hor=mix(lin(vec3(.93,.955,.99)),lin(vec3(1.,.885,.690)),g), mid=mix(lin(vec3(.53,.77,.985)),lin(vec3(.96,.82,.865)),g*g*.85);   // ทอง → ชมพูอ่อน → ฟ้า (ผสมทองกับฟ้าตรงๆ ได้เทา)
  if(y>0.) return mix(mix(hor,mid,smoothstep(0.,.20,y)),lin(vec3(.235,.545,.90)),smoothstep(.12,.70,y));
  vec3 c=mix(hor,mix(lin(vec3(.70,.865,.99)),lin(vec3(1.,.880,.835)),g*g),smoothstep(.0,.17,-y));
  return mix(mix(c,lin(vec3(.46,.745,.985)),smoothstep(.10,.34,-y)),lin(vec3(.25,.585,.94)),smoothstep(.32,.80,-y)); }
#if ISLE==5
float puff(vec2 p){ vec2 i=floor(p), f=fract(p); float h=0.;      // ปุยกลมซ้อนกัน
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float r=hash2(i+g+.5);
    vec2 o=g+.5+.6*(vec2(r,fract(r*57.3))-.5)-f; h=max(h,1.-dot(o,o)/(.45+.45*fract(r*13.7))); }
  return sqrt(h); }
float bank1(vec2 w){ return 1.9*noise2(w*.42+vec2(5.1,1.7))+.42*puff(w)+.115; }   // หยาบ (ใช้หาทิศแสง — ประหยัดครึ่งหนึ่ง)
float bank(vec2 w){ return bank1(w)-.115+.17*puff(w*2.7+3.7); }
// เมฆก้อนยักษ์: ลูกกลมซ้อนกัน ได้ normal จริงของแต่ละลูก → แสงปั้นเป็นก้อน ไม่มีลายตาราง
vec4 cumulus(vec2 p, vec2 sz, float sd, float da){
  if(abs(p.x)>sz.x*1.35||p.y>sz.y*1.45||p.y<-.16) return vec4(0.);
  p+=(vec2(noise2(p*34.+sd),noise2(p*34.+sd+7.))-.5)*.022;
  vec2 bd=p/vec2(sz.x*.98,sz.y*.66); float al=1.-dot(bd,bd), ws=0.; vec3 n=vec3(0.);                // ตัวเมฆ (ไม่ให้มีก้อนลอยหลุด)
  if(al>0.){ ws=.02; n=.02*vec3(bd.x*.5,bd.y*.6+.1,.7); }
  for(int i=0;i<20;i++){ float f=float(i), a=fract(sd+f*.6180), b=fract(sd*1.7+f*.7549), e=fract(sd*2.3+f*.5698), x=a*2.-1.;
    float en=pow(max(1.-x*x,0.),.8)*(.62+.38*sin(x*2.6+sd*9.)), yy=en*sqrt(b), r=sz.y*mix(.33,.20,yy)*(.75+.5*e);
    vec2 d=(p-vec2(x*sz.x,yy*sz.y))/r; float q=1.-dot(d,d); al=max(al,q);
    if(q>0.){ float z=sqrt(q), w=exp((z*r+(1.-b)*.22*sz.y)*34./sz.y-6.); n+=w*vec3(d,z); ws+=w; } }
  if(ws<=0.) return vec4(0.);
  n=normalize(n/ws+vec3(0.,0.,.12)); vec3 L=normalize(vec3(sin(da)*1.1+.25,.80,max(.05,.22-.25*cos(da))));
  float l=smoothstep(-.10,.98,dot(n,L))*(.62+.38*smoothstep(-.02,sz.y*.8,p.y));
  vec3 c=mix(lin(vec3(.60,.74,.95)),lin(vec3(.84,.89,.98)),smoothstep(0.,.45,l)); c=mix(c,lin(vec3(1.,.955,.885)),smoothstep(.38,.85,l));
  return vec4(c,smoothstep(0.,.10,al)); }
vec3 sky(vec3 ro, vec3 rd){
  float y=rd.y, az=atan(rd.x,-rd.z), g=.5+.5*dot(normalize(rd.xz+1e-5),SUNH); vec3 base=air(rd), c=base;
  float s=max(dot(rd,normalize(vec3(SUNH.x,.10,SUNH.y))),0.);
  c+=lin(vec3(1.,.80,.52))*(pow(s,7.)*.16+pow(s,60.)*.30);
  float ra=(acos(clamp(dot(rd,normalize(vec3(-SUNH.x,-.16,-SUNH.y))),-1.,1.))-.50)/.045;             // รุ้งจางๆ ฝั่งตรงข้ามแดด
  c+=clamp(.5+.5*cos(6.2832*(.95-ra*.75+vec3(0.,.33,.67))),0.,1.)*smoothstep(0.,.3,ra)*smoothstep(1.,.7,ra)*.13*smoothstep(-.05,.08,y)*smoothstep(.5,.3,y);
  for(int k=0;k<3;k++){                                                                               // [มุม, ฐาน] [กว้าง สูง] — 3 ก้อนรอบโลก ที่เหลือปล่อยฟ้าโล่ง
    vec4 m=k==0?vec4(.52,-.10,.40,.30):k==1?vec4(-1.72,-.07,.34,.15):vec4(2.75,-.10,.46,.36);
    float dx=mod(az-m.x-iTime*.0006+PI,2.*PI)-PI; vec4 q=cumulus(vec2(dx,y-m.y),m.zw,float(k)*.37+.21,-1.081-m.x);
    c=mix(c,mix(q.rgb,base,.10+.90*smoothstep(.17,-.05,y-m.y)),q.a); }
  c+=lin(vec3(1.,.93,.78))*(smoothstep(.9988,.9993,s)*.7+pow(s,420.)*.55)*step(-.02,y);               // ดวงอาทิตย์
  if(y<-.012){                                                                                        // ทะเลเมฆบางๆ คอนทราสต์ต่ำ ละลายหายที่ขอบฟ้า
    float t=(-24.-ro.y)/y; vec2 w=(ro+rd*t).xz*.052+vec2(iTime*.012,0.);
    float n=bank(w), far=smoothstep(-.36,-.07,y);
    float l=clamp((n-bank1(w+SUNH*.22))*1.15+.36+(n-1.6)*.30,0.,1.); vec3 cl=mix(lin(vec3(.66,.82,.985)),mix(lin(vec3(.965,.98,1.)),lin(vec3(1.,.955,.90)),g*g),smoothstep(.12,.72,l));
    c=mix(c,mix(cl,base,far*.88+.06),smoothstep(1.60,1.70+.45*far,n)*.92*smoothstep(-.03,-.12,y)); }
  return c;
}
#else
vec3 sky(vec3 ro, vec3 rd){ return air(rd); }
#endif

vec4 atlas(float cell, vec2 uv, float pxPerUnit, float size){   // uv 0..1 · 4×2 ช่อง
  uv=clamp(uv,.02,.98);
  float l=clamp(log2(256./(size*pxPerUnit)),0.,5.);
  return textureLod(uAtlas, (vec2(mod(cell,4.),floor(cell/4.))+uv)/vec2(4.,2.), l);
}

vec3 cabOf(float i){ return i<.5?vec3(.20,.82,.98):i<1.5?vec3(1.,.40,.80):i<2.5?vec3(.60,.42,1.):vec3(1.,.79,.22); }

vec3 material(float id, vec3 p, vec3 n, float ppu, vec3 bg, out vec3 emi, out float gl){
  // ★ ออกทางเดียว + อ่าน atlas จุดเดียว — return กลางทาง/อ่านภาพหลายจุดทำให้ D3D คอมไพล์ช้า
  emi=vec3(0.); gl=.12; vec3 o=vec3(.8); float m=id; vec4 at=vec4(-1.,0.,0.,.6); vec2 am=vec2(1.,0.);   // at = ช่อง,uv,ขนาด · am = คูณสีพื้น,แสง
#if ISLE==6
  if(m<20.5){ gl=0.; float b; int k=nearI(p,b); vec3 c=(p-uIt[k].xyz)/uIt[k].w;
    o=mix(lin(vec3(.82,.56,.74)),lin(vec3(.58,.52,.90)),smoothstep(-.3,-2.,c.y)); o=mix(o,lin(vec3(.60,.88,.45)),smoothstep(-.30,-.24,c.y+.06*sin(atan(c.z,c.x)*9.))); }
  else if(m<21.5){ gl=.05; float b; int k=nearI(p,b); o=k==0?lin(vec3(1.,.68,.80)):k==3?lin(vec3(.45,.62,.95)):k==4?lin(vec3(1.,.74,.36)):mix(lin(vec3(.20,.68,.46)),lin(vec3(.56,.88,.42)),n.y*.5+.5); }
  else if(m<22.5){ gl=.6; o=mix(lin(vec3(.45,.82,1.)),vec3(1.),smoothstep(.4,.6,noise2(vec2(p.x*3.,p.y*.8+iTime*2.4)))); emi=o*.25; }
  else if(m<23.5) o=lin(vec3(.93,.90,.97));
  else if(m<25.5){ gl=0.; emi=lin(vec3(.80,.88,1.))*.10; o=lin(vec3(.98,.965,.95)); float b; int k=nearC(p,b);                       // เมฆมีหน้า (บางก้อน) หันหาคนดูเสมอ
    vec3 c=(p-uCl[k].xyz)/uCl[k].w; vec3 f=normalize(vec3(uRo.x-uCl[k].x,0.,uRo.z-uCl[k].z)); vec2 e=vec2(dot(c.xz,vec2(f.z,-f.x)),c.y+.06);
    if(dot(c,f)>0.&&k<2){ vec2 q=vec2(abs(e.x)-.30,e.y); vec3 ink=lin(vec3(.34,.27,.55));
      float ey=k==0?max(abs(length(q-vec2(0.,-.03))-.085)-.022,-(q.y+.03)):length(q*vec2(1.25,.85))-.075;                 // ตายิ้มหลับ / ตาเม็ด
      float mt=max(abs(length(vec2(abs(e.x)-.05,e.y+.10))-.05)-.016,e.y+.10);
      o=mix(o,lin(vec3(1.,.58,.70)),.75*smoothstep(.10,.07,length((q-vec2(.15,-.12))*vec2(.8,1.3)))); float a=smoothstep(.012,-.006,min(ey,mt)); o=mix(o,ink,a); emi*=1.-a; } }
  else { vec3 l=dloc(p); gl=.45; float T=uDp.w; vec2 sp=spine(clamp(l.z,-3.7,1.45),T); vec3 h=l-vec3(0.,1.03,1.72); h.yz=rot(h.yz,.10*sin(T*.5));      // มังกร
    if(m<26.5){ float be=smoothstep(.06,-.06,mix(l.y-sp.y+.10,h.y+.12,smoothstep(1.15,1.5,l.z)))*step(abs(l.x-sp.x),.60)*step(-.75,l.y-sp.y-.0);
      float jd=smoothstep(-.35,.45,l.y-sp.y); o=mix(lin(vec3(.16,.62,.66)),lin(vec3(.38,.88,.76)),jd); o=mix(o,lin(vec3(1.,.94,.80))*(.93+.07*smoothstep(.2,.35,abs(fract(l.z*3.2)-.5))),be);
      vec2 e=vec2(abs(h.x)-.36,h.y+.17); if(h.z>.10) o=mix(o,lin(vec3(1.,.52,.50)),.60*smoothstep(.12,.05,length(e*vec2(.9,1.2))));
      if(h.z>.52){ o=mix(o,lin(vec3(.12,.34,.40)),smoothstep(.030,.020,length(vec2(abs(h.x)-.085,h.y+.09)))); float mt=max(abs(length(vec2(abs(h.x)-.055,h.y+.235))-.052)-.009,h.y+.235); o=mix(o,lin(vec3(.36,.16,.20)),smoothstep(.008,0.,mt)); } emi=o*.07; }
    else if(m<27.5){ float x=clamp(abs(l.x)/3.,0.,1.); o=mix(lin(vec3(1.,.80,.52)),lin(vec3(.98,.50,.42)),smoothstep(.10,.85,x)); emi=o*.24; gl=.2; }                 // เยื่อปีกโปร่งแสงสีส้มพีช
    else if(m<28.5) o=lin(vec3(1.,.92,.74));
    else { gl=1.; vec2 e=vec2(abs(h.x)-.285,h.y-.035); o=lin(vec3(.06,.05,.12)); o=mix(o,lin(vec3(.20,.42,.50)),smoothstep(.0,-.09,e.y)*.8); float hl=min(length(e-vec2(h.x>0.?-.026:.026,.055)),length(e-vec2(h.x>0.?.03:-.03,-.045))+.018); o=mix(o,vec3(1.),smoothstep(.044,.032,hl)); emi=o*.3; } }
#elif ISLE==7
  vec3 q=p-uI.xyz;
  if(m<3.5) o=lin(vec3(.62,.40,.24));
  else if(m<4.5) o=lin(vec3(.36,.78,.40));
  else if(m<6.5) o=TINT;
  else if(m<9.5){ gl=.7; o=lin(vec3(1.,.79,.30)); }
  else if(m<25.5){ gl=1.; o=lin(vec3(.55,.80,1.)); emi=o*.4; }
  else { int k=nearV(q.xz); vec3 l=vloc(q,k); vec3 hc=uVh[k], oc=uVo[k]; float z=uVa[k].z; gl=.30; float bl=fract(iTime*.23+float(k)*.31)>.965?.12:1.;      // ชาวบ้าน/สไลม์
    if(m<28.5){ o=lin(vec3(1.,.83,.70)); gl=.16; vec2 e=vec2(abs(l.x)-.150,l.y-.905);
      if(l.y>.55&&l.z>.05&&abs(l.x)<.36){
        o=mix(o,lin(vec3(1.,.50,.45)),.55*smoothstep(.095,.02,length((e-vec2(.075,-.115))*vec2(.8,1.15))));
        float ed=length(e/vec2(.052,.088*bl)); o=mix(o,lin(vec3(.06,.045,.09)),smoothstep(1.06,.94,ed));
        o=mix(o,vec3(1.),smoothstep(.026,.018,length((e-vec2(l.x>0.?-.013:.013,.036))*vec2(1.,.85)))*step(.5,bl));
        o=mix(o,hc*.50,.85*smoothstep(.006,-.004,max(abs(e.y-.135+2.*e.x*e.x)-.012,abs(e.x)-.055)));
        float mt=max(abs(length(vec2(l.x,l.y-.800))-.048)-.010,l.y-.790); if(uVa[k].y>.4) mt=max(length(vec2(l.x,l.y-.795))-.060,l.y-.795); o=mix(o,lin(vec3(.60,.17,.18)),smoothstep(.006,.0,mt)); }
      emi=o*.12; }
    else if(m<29.5){ gl=.55; o=hc*mix(.70,1.15,smoothstep(.70,1.30,l.y)); emi=o*.06; }
    else if(m<30.5){ o=mix(oc,lin(vec3(1.,.96,.88)),step(l.y,.262)*step(length(l.xz),.30)); o=mix(o,lin(vec3(1.,.96,.88)),smoothstep(.012,.0,abs(l.y-.555+.45*abs(l.x))-.022)*step(.05,l.z)*step(abs(l.x),.14)); }   // ชายชุด + ปกเสื้อครีม
    else if(m<31.5){ gl=.45; o=lin(vec3(.47,.30,.22)); }
    else if(m<32.5){ gl=.35; vec3 c=l-vec3(0.,.955,0.);
      if(z<.5) o=mix(oc*.80,lin(vec3(1.,.80,.38)),smoothstep(.006,0.,abs(c.y-.36-.05*c.z)-.030)*step(length(c.xz),.36));
      else if(z<1.5) o=mix(lin(vec3(1.,.95,.92)),lin(vec3(1.,.72,.30)),smoothstep(.035,.025,length(c.xy-vec2(-.30,.30))));
      else if(z<2.5) o=lin(vec3(.95,.72,.30));
      else if(z<3.5){ vec2 u=vec2(atan(c.x,c.z)*1.05,c.y*2.6); u.x+=.5*mod(floor(u.y),2.); vec2 f=fract(u)-.5; o=mix(lin(vec3(.96,.42,.38)),lin(vec3(1.,.95,.88)),smoothstep(.25,.21,length(f*vec2(1.,.85)))*step(.21,c.y)); if(c.y<.19) o=lin(vec3(1.,.93,.84)); }
      else o=mix(oc*.85,lin(vec3(.36,.24,.22)),step(c.y,.235)); }
    else { gl=1.9; float cr=1.-clamp(dot(n,normalize(uRo-p)),0.,1.);                  // เยลลี่: ขอบเข้ม กลางใสสว่าง ฐานรับแสงทะลุ
      o=mix(oc*.92,mix(oc,vec3(1.),.42),smoothstep(.55,.0,l.y)*.8); o=mix(o,oc*oc*1.05,.45*smoothstep(.45,.95,cr)); emi=mix(oc,vec3(1.),.25)*.24*(1.-.6*cr);
      float wl=length((l-vec3(-.15,.47,.26))*vec3(1.,1.6,1.)); o=mix(o,vec3(1.),.9*smoothstep(.075,.055,wl)); emi+=.35*smoothstep(.075,.055,wl);
      if(l.z>0.){ vec2 e=vec2(abs(l.x)-.135,l.y-.285); o=mix(o,lin(vec3(1.,.45,.52)),.50*smoothstep(.065,.03,length((e-vec2(.080,-.075))*vec2(.8,1.3))));
        float a=smoothstep(1.08,.94,length(e/vec2(.040,.066*bl))); a=max(a,smoothstep(.006,0.,max(abs(length(vec2(l.x,l.y-.250))-.040)-.010,l.y-.247))); o=mix(o,lin(vec3(.07,.05,.13)),a); emi*=1.-a;
        o=mix(o,vec3(1.),smoothstep(.021,.014,length(e-vec2(l.x>0.?-.010:.010,.027)))*step(.5,bl)); } } }
#elif ISLE==5
  {
    vec3 l=kloc(p);
    if(m<27.5){ gl=.08; bool top=n.y>.75; float a=atan(l.x,l.z);
      vec2 g=top?l.xz*8.5:vec2(a*5.73,l.y*8.5); float cx=floor(g.x), fx=fract(g.x);
      float tw=fract(g.y+(mod(cx,2.)<.5?fx:1.-fx)), sd=smoothstep(0.,.22,tw)*smoothstep(1.,.8,tw)*(.75+.25*smoothstep(0.,.12,fx)*smoothstep(1.,.88,fx));
      sd=mix(.72,sd,smoothstep(14.,34.,ppu));
      o=mix(lin(vec3(.62,.40,.20)),lin(vec3(.96,.77,.50)),sd)*(.92+.12*hash2(vec2(cx,floor(g.y)))); }
    else if(m<28.5){ gl=.9; vec2 e=vec2(l.x-sign(l.x)*.205,l.y-1.375-.5*uKp.z)-uLook;
      float pu=smoothstep(1.1,.85,length(e/vec2(.042,.095))), hl=smoothstep(.034,.022,length(e-vec2(.04,.055)));
      vec3 c=mix(lin(vec3(1.,.96,.25)),lin(vec3(.80,.92,.15)),smoothstep(.02,.14,length(e))); c=mix(c,vec3(.01),pu); c=mix(c,vec3(1.),hl);
      emi=c*.75; o=c*.5; }
    else if(m<29.5){ gl=.8; o=lin(vec3(.13,.12,.19)); }
    else if(m<30.5){ gl=.1; o=lin(vec3(.80,.56,.33))*(.88+.16*sin(l.y*30.+2.*sin(atan(l.x,l.z)*3.))); }
    else { gl=.3; o=lin(vec3(.88,.20,.22)); }
  }
#else
  vec3 q=p-uI.xyz; float R=uI.w;
  if(m<1.5){
    gl=0.;
    float an=atan(q.z,q.x), r=length(q.xz), grass=smoothstep(-.52,-.46,q.y+.09*sin(an*R*2.6)+.05*sin(an*R*6.+1.));
    vec3 g=mix(lin(vec3(.55,.75,.40)),lin(vec3(.71,.84,.46)),smoothstep(.25,.75,noise2(q.xz*.45+7.)));                  // หญ้าสีเดียวกันทุกเกาะ ไล่นุ่มผืนใหญ่
    g=mix(g,lin(vec3(.84,.92,.58)),.45*smoothstep(R-1.,R-.1,r));
    { float wv=sin(dot(q.xz,vec2(.75,.5))*.9-iTime*1.1+1.6*noise2(q.xz*.5)); g=mix(g,lin(vec3(.86,.95,.60)),.22*smoothstep(.3,1.,wv)); }
    g=mix(g,lin(vec3(.82,.93,.52)),.7*smoothstep(.05,.40,q.y));
#if ISLE==1
    g=mix(g,lin(vec3(1.,.80,.86)),.75*smoothstep(3.0,1.2,length((q.xz-vec2(.45,-1.5))*vec2(.9,1.))+1.1*noise2(q.xz*2.2)-.4)*step(q.y,.04));   // พรมกลีบซากุระ
#endif
    if(n.y>.6){
      float pl=length((q.xz-PAVE.xy)/PAVE.zw)+.035*sin(q.x*3.)*sin(q.z*3.);
      vec3 st=mix(lin(vec3(.98,.90,.77)),lin(vec3(.95,.84,.70)),smoothstep(.3,.7,noise2(q.xz*1.4)));
      g=mix(g,g*.86,smoothstep(1.10,1.03,pl)); g=mix(g,st,smoothstep(1.02,.98,pl));
      // แอ่งต้นน้ำ + ลำธารลงน้ำตก
      { float along=dot(q.xz,FALL.xy), ac=dot(q.xz,vec2(FALL.y,-FALL.x))+.10*sin(along*2.); float e=min(max(abs(ac)-FALL.z*.92,FALL.w-along),length(vec2(ac,along-FALL.w))-FALL.z*1.12);
        float wt=smoothstep(.02,-.02,e), fo=max(smoothstep(-.12,-.07,e),.7*smoothstep(.58,.72,noise2(vec2(ac*2.6,along*.6-iTime*1.3))));
        vec3 wc=mix(mix(lin(vec3(.30,.70,.94)),lin(vec3(.56,.88,.98)),smoothstep(-.7,-.1,e)),vec3(1.),fo*.85);
        g=mix(g,lin(vec3(.93,.86,.76)),smoothstep(.17,.13,e)); g=mix(g,wc,wt); gl=wt*.8; }
    }
    float tt=clamp(-q.y/(.95*R),0.,1.);
    vec3 d=mix(lin(vec3(1.,.85,.69)), lin(vec3(.92,.74,.72)), smoothstep(.05,.40,tt));
    d=mix(d, lin(vec3(.70,.67,.93)), smoothstep(.30,.95,tt));
    d*=.86+.20*smoothstep(-.3,.5,sin(q.y*3.4+.7*sin(an*3.)));                                                          // ชั้นหินจางๆ
    o=mix(d, g, grass); emi=mix(TINT,vec3(.6,.55,.95),.6)*.16*smoothstep(.35,.95,tt)*(1.-grass);
  }
  else if(m<2.5) o=lin(vec3(1.,.965,.91));
  else if(m<3.5){ gl=.05; o=lin(vec3(.76,.54,.35))*(.92+.10*smoothstep(-.6,.6,sin(q.y*7.+1.5*sin(q.x*1.4)))); }
  else if(m<4.5){ gl=.04; o=mix(lin(vec3(.27,.57,.40)),lin(vec3(.62,.80,.42)),smoothstep(-.3,1.,n.y+.35*(noise2(q.xz*2.+q.y)-.5))); }
  else if(m<6.5) o=TINT;
  else if(m<7.5) o=lin(vec3(.24,.19,.34));
  else if(m<8.5){ gl=.3; o=lin(vec3(.88,.36,.31)); emi=o*.06; }
  else if(m<9.5){ gl=.7; o=lin(vec3(.98,.78,.36)); }
  else if(m<10.5) o=mix(lin(vec3(.93,.80,.70)),lin(vec3(1.,.945,.85)),smoothstep(-.1,1.6,q.y));                       // ผนังครีม โคนอุ่น
#if ISLE==0
  else if(m<11.5){ vec4 c=q.x<-.5?vec4(-2.3,2.72,1.36,0.):q.z>1.8?vec4(2.5,.70,.76,3.):q.x<2.7?vec4(1.35,1.95+.05*sin(iTime*1.1),1.66,1.):vec4(4.05,1.42,1.22,2.);   // ป้าย: กลาง xy, ขนาด, ช่อง
    vec2 uv=vec2((q.x-c.x)/c.z+.5,.5-(q.y-c.y)/(c.w<.5?1.10:c.z)); at=vec4(c.w,uv,c.z); am=vec2(.62,.40); }
#endif
  else if(m<12.5){
#if ISLE==4
    o=mix(lin(vec3(.93,.50,.22)),lin(vec3(1.,.70,.34)),smoothstep(0.,.6,q.y)); }                                       // ฟักทอง
#else
    emi=lin(vec3(1.,.45,.28))*.5; o=lin(vec3(.96,.42,.33)); }
#endif
  else if(m<13.5){ emi=lin(vec3(1.,.80,.46))*.55; o=lin(vec3(1.,.87,.62)); }
#if ISLE==2
  else if(m<14.5){ gl=.2; vec3 u=(q-vec3(-3.35,0.,1.25))/1.35; float right=step(.12,u.x);
    vec2 c=right<.5?vec2(-.36,2.02+.04*sin(iTime*1.3)):vec2(.56,1.76-.04*sin(iTime*1.3));
    vec2 uv=vec2(sign(n.z)*(u.x-c.x)/.70+.5,.5-(u.y-c.y)/.70);
    if(abs(n.z)<.6||abs(uv.x-.5)>.5||abs(uv.y-.5)>.5) o=vec3(.97); else at=vec4(6.+right,uv,.95); }
#elif ISLE==4
  else if(m<14.5){ vec2 u=vec2(abs(q.x+.25),q.y-2.18)/1.28; o=vec3(.97);                                             // ป้ายรูปซองจดหมาย
    float e=min(abs(u.y-(-.06+.72*u.x)),max(abs(u.x-.43),0.)); e=min(e,abs(abs(u.y)-.30)); o=mix(lin(vec3(.88,.36,.31)),o,smoothstep(.022,.034,e));
    o=mix(o,lin(vec3(.88,.36,.31)),step(length(vec2(u.x,u.y+.05)),.085)); }
#endif
#if ISLE==2
  else if(m<15.5){ float y=(q.y/1.35)/.32, i=clamp(floor(y),0.,3.), f=abs(y-i-.5);                                     // กองหนังสือ: หยก/ครีม/ทอง
    vec3 c=i<.5?vec3(.16,.50,.46):i<1.5?vec3(.95,.76,.42):i<2.5?vec3(.30,.66,.58):vec3(.12,.40,.42);
    o=f<.30&&(n.x>.5||n.z<-.5) ? lin(vec3(1.,.95,.86)) : lin(c); }
#endif
  else if(m<16.5){ gl=.7; float ac=dot(q.xz,vec2(FALL.y,-FALL.x)), al=dot(q.xz,FALL.xy), dn=clamp(-q.y/(1.35*R+1.),0.,1.);
    bool calm=n.y>.75&&q.y>.02&&al<R-.7; float f=calm?.5*noise2(q.xz*3.+iTime*.5):noise2(vec2(ac*3.4,q.y*.17+iTime*1.15))*.62+noise2(vec2(ac*8.+4.,q.y*.30+iTime*2.0))*.38;
    float v=f+(calm?0.:.22*dn+.26*smoothstep(-.45,.05,q.y)*step(R-.7,al)); o=mix(lin(vec3(.36,.74,.96)),lin(vec3(.66,.91,1.)),smoothstep(.25,.50,v)); o=mix(o,vec3(1.),smoothstep(.52,.80,v)); o=mix(o,bg,.65*smoothstep(.40,1.,dn)); emi=o*.24; }
  else if(m<17.5){ gl=.05; o=mix(lin(vec3(.80,.76,.84)),lin(vec3(.985,.94,.88)),smoothstep(-.2,3.2,q.y)); }            // หินอุ่น โคนอมม่วง
  else if(m<18.5){ o=lin(vec3(1.,.86,.48)); emi=o*(.55+.15*sin(iTime*1.6)); }
  else if(m<19.5) o=lin(vec3(.86,.66,.45));                                                                             // หน้าลิ้นชัก
  else if(m<20.5){ o=lin(vec3(1.,.97,.90));
    if(ISLE==3){ vec2 u=(q.xz-vec2(2.05,1.75)); u=rot(u,.18); float l=step(.40,abs(fract(u.y*4.2)-.5)); o=mix(o,lin(vec3(.80,.72,.70)),l*.55*step(.16,abs(u.x))*step(abs(u.x),1.32)*step(.5,n.y)); } }
#if ISLE==1
  else if(m<21.5){ vec2 u=(q.xy-vec2(-1.85,0.))/1.12, uv=vec2(fract(u.x/.73+.5),  .5-(u.y-1.84)/.60); at=vec4(4.,uv,.7); }
#elif ISLE==3
  else if(m<22.5){ vec2 uv=vec2((q.x+.55)/1.96+.5,.5-(q.y-1.12)/1.24); at=vec4(5.,uv,1.8); am=vec2(.5,.5); }
#endif
  else if(m<23.5){ vec3 c=ISLE==1?lin(vec3(.80,.40,.50)):TINT; float hh=ISLE==0?smoothstep(2.,6.8,q.y):ISLE==2?smoothstep(4.,7.6,q.y):smoothstep(1.3,3.8,q.y);   // หลังคา: ไล่สีสว่างขึ้นยอด + แถวกระเบื้องจางมาก
    o=mix(c*.82,mix(c,vec3(1.),.24),hh); o*=.955+.045*smoothstep(.0,.25,fract(q.y*2.6)); }
  else if(m<24.5){ float k=.5+.5*n.y; o=mix(lin(vec3(.93,.56,.70)),lin(vec3(1.,.86,.90)),smoothstep(.15,.95,k+.35*(noise2(q.xz*1.6+q.y*1.3)-.5))); emi=o*.10; }
  else if(m<25.5){ gl=1.; o=mix(lin(vec3(.62,.84,1.)),mix(TINT,vec3(1.),.35),.30); o*=.82+.18*step(0.,n.x+n.z*.4); emi=o*.36; }
#if ISLE==0
  else if(m<27.5){ vec3 y=q-vec3(-1.75,.62,-4.15); o=mix(lin(vec3(1.,.93,.78)),lin(vec3(.38,.72,.90)),smoothstep(-.22,-.10,y.y)); gl=.4;             // ลูกมังกรหลับ
    vec2 e=vec2(abs(y.x-.52)-.15,y.y-.04); if(y.z<-.44&&y.x>.2) o=mix(o,lin(vec3(.10,.22,.28)),smoothstep(.02,.008,max(abs(length(e)-.055),e.y))); }
#endif
#if ISLE==3
  else if(m<26.5){ vec3 u=q-vec3(-.55,1.55,-1.2); float big=step(length(u.xz),2.95)*step(1.9,q.y); if(big<.5) u=q-(q.x<-3.0||q.z<1.0&&q.x<-2.9?vec3(-3.45,.75,.55):vec3(-2.6,.30,1.3));
    float la=acos(clamp(normalize(u).y,-1.,1.)), az=atan(u.x,u.z)/6.2832, r2=la<.72?0.:la<1.12?6.:9., L=r2<.5?0.:r2<7.?.92:1.36;                      // จุดขาวเรียงสวย: ยอด 1 · วงกลาง 6 · วงล่าง 9
    float sx=r2<.5?la:length(vec2((fract(az*r2+(r2>7.?.5:.0))-.5)*6.2832/r2*sin(la),la-L)); o=mix(TINT*.86,mix(TINT,vec3(1.),.10),smoothstep(1.4,.2,la));
    o=mix(o,lin(vec3(1.,.95,.88)),smoothstep(.012,-.012,sx-(r2<.5?.30:r2<7.?.17:.13))); if(n.y<-.4) o=lin(vec3(1.,.90,.82)); }
#elif ISLE==2
  else if(m<27.5) o=mix(TINT,vec3(1.),.06);
#endif
#endif
  if(at.x>-.5){ vec3 a=lin(atlas(at.x,at.yz,ppu,at.w).rgb); o=a*am.x; emi=a*am.y; }
  return o;
}

void main(){
  vec3 ww=normalize(uTa-uRo), uu=normalize(cross(ww,vec3(0.,1.,0.))), vv=cross(uu,ww);
  vec2 sp=(2.*gl_FragCoord.xy-iResolution)/iResolution.y-uOff;
  vec3 ro=uRo, rd=normalize(sp.x*uu+sp.y*vv+uFl*ww);

  // ช่วงรังสีที่มีของจริง → ไม่ต้องเดินผ่านอากาศเปล่า
  float t=1e5, tF=0.;
#if ISLE<5
  { float R=uI.w; vec3 a=(uI.xyz+vec3(-R-.75,-1.35*R-2.,-R-.75)-ro)/rd, b=(uI.xyz+vec3(R+.75,8.,R+.75)-ro)/rd, lo=min(a,b), hi=max(a,b);
    t=max(max(lo.x,lo.y),max(lo.z,.3)); tF=min(hi.x,min(hi.y,hi.z)); }
  if(t>=tF) discard;
#else
#if ISLE==5
  const int NS=1;
#elif ISLE==7
  const int NS=2;
#else
  const int NS=8;
#endif
  for(int i=0;i<NS;i++){
#if ISLE==5
    vec4 s=vec4(uKr.xyz+vec3(0.,.98*uKr.w,0.),1.75*uKr.w);
#elif ISLE==7
    vec4 s=vec4(uI.xyz+uV[i].xyz+vec3(0.,.9,0.),1.25);
#else
    vec4 s=i<4?vec4(uCl[min(i,3)].xyz,uCl[min(i,3)].w*2.5):i<7?vec4(uIt[clamp(i-4,0,2)].xyz,uIt[clamp(i-4,0,2)].w*3.3):vec4(uDr.xyz,uDr.w*3.4);
#endif
    if(s.w<.1) continue;
    vec3 oc=ro-s.xyz; float b=dot(oc,rd), h=b*b-dot(oc,oc)+s.w*s.w;
    if(h>0.&&-b+sqrt(h)>0.){ h=sqrt(h); t=min(t,max(.3,-b-h)); tF=max(tF,-b+h); }
  }
#if ISLE>5
  if(t>=tF) discard;
#endif
#endif
  vec3 bg=sky(ro,rd);

  // ── trace: march → normal(4) → AO(4) → เงา ในลูปเดียว (map เรียกจุดเดียว) ──
  float id=-1., occ=0., sca=1., sh=1., ts=.06, dif=0.;
  int st=0, j=0, steps=0;
  vec3 q=ro+rd*t, p=q, n=vec3(0.);
  int total=t<tF ? uSteps+8+(uShadow==1?26:0) : 0;
  for(int i=0;i<total;i++){
#if ISLE<5
    gS=st;
#endif
    vec2 h=map(q);
    if(st==0){
      if(h.x<.0009*t){ id=h.y; p=q; st=1; q=p+vec3(1.,-1.,-1.)*.004; }
      else { t+=h.x*.88; steps++; if(t>tF||steps>=uSteps) break; q=ro+rd*t; }
    } else if(st==1){
      vec3 e = j==0?vec3(1.,-1.,-1.):j==1?vec3(-1.,-1.,1.):j==2?vec3(-1.,1.,-1.):vec3(1.);
      n+=e*h.x; j++;
      if(j==4){ n=normalize(n);
#if ISLE<5
        if(id<1.5&&p.y>uI.y+.03) n=normalize(n*.22+vec3(0.,1.,0.));       // หญ้ารับแสงแบบพื้น ไม่ดำเป็นเส้นๆ
#endif
        st=2; j=0; q=p+n*.05; dif=clamp((dot(n,SUN)+.12)/1.12,0.,1.); }
      else q=p+(j==1?vec3(-1.,-1.,1.):j==2?vec3(-1.,1.,-1.):vec3(1.))*.004;
    } else if(st==2){
      float hh=.05+.17*float(j); occ+=max(hh-h.x,0.)*sca; sca*=.72; j++;
      if(j==4){ if(uShadow==0||dif<.01||ISLE==6) break; st=3; q=p+n*.04+SUN*ts; }
      else q=p+n*(.05+.17*float(j));
    } else {
      sh=min(sh,9.*h.x/ts); ts+=clamp(h.x,.07,.9);
      if(sh<.01||ts>9.) break; q=p+n*.04+SUN*ts;
    }
  }
#if ISLE!=5
  if(id<0.) discard;
#endif
  gl_FragDepth = id>=0. ? min(t/300.,.9999) : 1.;

  vec3 col=bg;
  float ppu=.5*iResolution.y*uFl/t;
  if(id>=0.){
    vec3 emi; float gl; vec3 alb=material(id,p,n,ppu,bg,emi,gl);
    float ao=clamp(1.-1.25*occ,0.,1.), m=id;
    sh=clamp(sh,0.,1.); sh=sh*sh*(3.-2.*sh);
#if ISLE<5
    { vec3 s=vec3(1.,.62,1.), v=(uKr.xyz+vec3(0.,.92*uKr.w,0.)-p)*s, d=normalize(SUN*s); float b=dot(v,d);      // เงากระติ๊บ
      if(b>0.&&uShadow==1) sh*=smoothstep(.66,.90+.05*b,length(v-d*b)/uKr.w);
      vec2 f=p.xz-uKr.xz; ao*=1.-.5*exp(-dot(f,f)*2.6)*smoothstep(1.2,0.,abs(uKr.y-p.y));
      for(int i=0;i<2;i++){ vec3 A=uI.xyz+uV[i].xyz; float hh=i<1?.85:.32, rr=i<1?.42:.44; vec3 e=vec3(1.,i<1?.5:1.,1.), z=(A+vec3(0.,hh,0.)-p)*e, c=normalize(SUN*e); float g=dot(z,c);   // เงาชาวบ้าน/สไลม์
        if(g>0.&&uShadow==1) sh*=smoothstep(.85,1.1+.08*g,length(z-c*g)/rr);
        z=p-A; ao*=1.-.45*exp(-dot(z.xz,z.xz)*7.)*smoothstep(.6,0.,abs(z.y)); } }
#endif
    float lt=dif*sh; lt=mix(lt,.94*smoothstep(.16,.40,lt)+.06*lt,.62);          // แสงสองชั้นขอบนุ่ม
#if ISLE==6
    if(m>24.5&&m<25.5) lt=smoothstep(-.35,.95,dot(n,SUN))*.9;                   // เมฆ: ไล่แสงนุ่ม ไม่มีขอบเงาแข็ง
#endif
    vec3 amb=mix(lin(vec3(1.,.83,.76)), lin(vec3(.70,.85,1.)), n.y*.5+.5);
    float fre=pow(1.-clamp(dot(n,-rd),0.,1.),3.);
    vec3 shc=mix(lin(vec3(.62,.68,.97)),vec3(1.),lt);          // เงาอมม่วงฟ้า ไม่เทา
    col=alb*(amb*ao*.60*shc+vec3(1.,.895,.70)*.92*lt);
    col+=lin(vec3(1.,.84,.70))*fre*clamp(dot(n,RIM)*.6+.4,0.,1.)*.38*ao;
    col+=gl*pow(clamp(dot(reflect(rd,n),SUN),0.,1.),28.)*sh;
    col+=emi;
#if ISLE<5
    if(m<1.5&&n.y>.6&&uPuff.z<1.){ float w=length(p.xz-uPuff.xy); col=mix(col,vec3(1.),.75*(1.-uPuff.z)*smoothstep(.22,.0,abs(w-.6-2.*sqrt(uPuff.z)))); }
    if(uHi.w>0.){ float g=1.-smoothstep(uHi.w*.86,uHi.w,length((p-uHi.xyz)*vec3(1.,.8,1.)));
      col=mix(col, col*1.12+uHiCol*(.10+.6*fre), g);
      col+=uHiCol*.5*smoothstep(.10,.0,abs(length(p.xz-uHi.xz)-uHi.w*.8))*step(.8,n.y)*step(m,1.5); }
#endif
    { float hz=1.-exp(-.021*max(t-uDist-3.,0.)); hz=1.-(1.-hz)*(1.-.62*smoothstep(-6.5,-17.,p.y)); col=mix(col,air(rd),min(hz,.86)); }   // หมอกอากาศ: ไกล/ต่ำ = ละลายเข้าฟ้า
  }

#if ISLE==5
  // ละอองแสง
  vec2 g=gl_FragCoord.xy/iResolution.y*16.+vec2(0.,-iTime*.22), gi=floor(g), gf=fract(g)-.5; float r=hash2(gi);
  if(r>.985){ vec2 o=vec2(hash2(gi+3.1),hash2(gi+7.7))-.5; col+=lin(vec3(1.,.96,.76))*smoothstep(.07,0.,length(gf-o*.7))*(.5+.5*sin(iTime*1.8+r*400.))*.7; }
#endif

  // tone: เส้นตรงจนถึง .75 แล้วค่อยโค้ง — ACES ทำให้พาสเทลซีดเทา (เจอในต้นแบบ)
  vec3 ov=max(col-.82,0.); col=min(col,.82)+.18*(1.-exp(-ov/.18));
  col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.07);
  col=max(col,0.); col=mix(col*12.92, 1.055*pow(col,vec3(1./2.4))-.055, step(.0031308,col));
  col+=(hash2(gl_FragCoord.xy)-.5)/255.;
  fragColor=vec4(col, dot(col,vec3(.299,.587,.114)));
}`;

export const WORLD = 5, AIR = 6, ACT = 7;   // ACT = ชาวบ้าน+สไลม์ วาดซ้ำทีละเกาะด้วยโปรแกรมเดียว
export const fragFor = (k) => `#version 300 es\n#define ISLE ${k}\n${BODY}`;

// ขั้นที่ 2: ลบขอบหยัก (FXAA) + ขยายจากความละเอียดภายในขึ้นเต็มจอ
export const POST = `#version 300 es
precision highp float;
uniform sampler2D uTex, uDepth, uGlow; uniform vec2 uOut; uniform float uDim;
out vec4 o;
vec4 S(vec2 p){ return textureLod(uTex,p,0.); }
void main(){
  vec2 px=1./vec2(textureSize(uTex,0)), uv=gl_FragCoord.xy/uOut;
  vec4 m=S(uv);
  float nw=S(uv+vec2(-.5,-.5)*px*1.5).a, ne=S(uv+vec2(.5,-.5)*px*1.5).a, sw=S(uv+vec2(-.5,.5)*px*1.5).a, se=S(uv+vec2(.5,.5)*px*1.5).a;
  float lo=min(m.a,min(min(nw,ne),min(sw,se))), hi=max(m.a,max(max(nw,ne),max(sw,se)));
  vec3 c=m.rgb;
  if(hi-lo>max(.035,hi*.09)){
    vec2 d=vec2(-((nw+ne)-(sw+se)), (nw+sw)-(ne+se));
    float k=1./(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03125,.0078));
    d=clamp(d*k,-6.,6.)*px;
    vec4 a=.5*(S(uv+d*(1./3.-.5))+S(uv+d*(2./3.-.5)));
    vec4 b=a*.5+.25*(S(uv-d*.5)+S(uv+d*.5));
    c=(b.a<lo||b.a>hi)?a.rgb:b.rgb;
  }
  // เส้นขอบเฉพาะเงาร่าง: ความลึกต้องกระโดดจริง (ไม่ใช่รอยพับในตัว) · ย้อมด้วยสีของของชิ้นนั้นเอง · เมฆขาวไม่มีเส้น
  { float d0=texture(uDepth,uv).r, e=0.;
    for(int i=0;i<4;i++){ vec2 a=(i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(.7,.7):vec2(.7,-.7))*px*.9;
      float l=texture(uDepth,uv+a).r+texture(uDepth,uv-a).r-2.*d0; e=max(e,smoothstep(.045,.11,l/max(d0,.001))); }
    if(d0<.99) c=mix(c,c*c*vec3(.72,.66,.86),e*.55*smoothstep(.34,.12,d0)*(1.-smoothstep(.70,.88,min(c.r,min(c.g,c.b))))); }
  vec3 gw=texture(uGlow,uv).rgb; c=1.-(1.-c)*(1.-gw*.55);                       // แสงฟุ้ง
  float Y=dot(c,vec3(.3,.59,.11)); c=mix(c,c*vec3(.975,.995,1.03),smoothstep(.55,.1,Y)); c=mix(c,c*vec3(1.012,1.,.975),smoothstep(.55,.95,Y));
  vec2 q=uv; c*=mix(vec3(.93,.94,.97),vec3(1.),pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.22));
  o=vec4(c*uDim,1.);
}`;

// แสงฟุ้ง 2 รอบที่ความละเอียดต่ำ: ย่อ+คัดเฉพาะส่วนสว่าง → เบลอแนวนอน/แนวตั้ง
export const GLOW = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uOut, uDir; uniform float uCut;
out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uOut; vec3 s=vec3(0.); float w=0.;
  for(int i=-6;i<=6;i++){ float f=float(i), k=exp(-f*f*.075); vec3 c=textureLod(uTex,uv+uDir*f,0.).rgb; float Y=max(c.r,max(c.g,c.b));
    s+=k*c*mix(1.,smoothstep(uCut,1.,dot(c,vec3(.5,.4,.1))),step(.01,uCut)); w+=k; }
  o=vec4(s/w,1.); }`;
