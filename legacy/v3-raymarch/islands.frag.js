// ============================================
// islands.frag.js — ★ ฉากทั้งฉาก = fragment shader (raymarching SDF ไม่มีโมเดล)
//   ★★ 2026-12-25 รอบ 3: แยกเป็น 8 โปรแกรมจากซอร์สเดียว — fragFor(0..7) = เกาะละตัว (ลำดับเดียวกับ LANDS) · fragFor(WORLD) = โลก (ฟ้า + กระติ๊บ) · fragFor(AIR) = ของลอยฟ้า (เมฆ เกาะไกล มังกร พระจันทร์) · fragFor(ACT) = ตัวละครบนเกาะ
//     → คอมไพล์ขนานกัน เกาะไหนเสร็จก่อนผุดก่อน · แต่ละตัววาดเฉพาะกรอบของเกาะ (scissor) + เทียบความลึกด้วย gl_FragDepth
//   ★★ ห้ามเรียก map() เกิน 1 จุด — D3D/FXC ก๊อปโค้ดไปแปะทุกจุดที่เรียก
//   ★ เงากระติ๊บบนเกาะ = คำนวณสูตรทรงรี (อยู่คนละโปรแกรมกัน จึง march หากันไม่ได้)
//   ★ รอบ 4: ธีมแฟนตาซีอนิเมะ — แสงแบบเซล + เส้นขอบหมึก (POST) · ชาวบ้าน chibi ในโปรแกรมของแต่ละเกาะ (ท่าทาง = villagers.js)
// ============================================

export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

const BODY = `
precision highp float; precision highp int;
uniform vec2  iResolution, uJit;   // uJit = เลื่อนจุดเก็บตัวอย่างในพิกเซลทีละเฟรม (TAA)
uniform float uFr;
uniform float iTime;
uniform vec3  uRo, uTa;
uniform float uFl, uDist;    // uDist = ระยะกล้อง (หมอกเริ่มหลังระยะนี้)
uniform vec2  uOff;          // เลื่อนภาพทั้งเฟรม (lens shift) — เว้นที่ให้การ์ดข้อมูล
uniform int   uSteps, uShadow;
uniform vec4  uI;            // เกาะของโปรแกรมนี้: xyz + รัศมี
uniform vec4  uKr, uKp;      // กระติ๊บ: xyz+ขนาด · squash, yaw, ฝาเปิด, กะพริบตา
uniform vec3  uFlip;         // ตีลังกา: ทิศ xz + มุม
uniform vec3  uH1, uH2, uPuff; // มือซ้าย/ขวา · วงฝุ่นตอนลงพื้น (x,z,อายุ)
uniform vec2  uLook, uSunH;  // uSunH = ทิศดวงอาทิตย์บนขอบฟ้า
uniform vec4  uCl[4], uIt[3];  // เมฆก้อน · เกาะเล็กไกลๆ (w = ขนาด 0 = ซ่อน)
uniform vec4  uDr, uDp;        // มังกร: xyz+ขนาด · yaw, เอียงตัว, กระพือปีก, เวลาหาง
uniform float uDn;             // มังกรเชิด/ก้มหัวตามแนวบิน
uniform vec3  SUN, RIM;        // ★ แสงหันตามกล้อง (scene.js) — หมุนไปมุมไหนด้านที่เห็นก็สว่างสวย
uniform vec4  uMoon;
uniform vec4  uHi;           // วัตถุที่ชี้อยู่: xyz + รัศมี (0 = ไม่มี)
uniform vec3  uHiCol;
uniform float uHiA;          // 0..1 ความแรงไฮไลต์ (ของรอบข้างหรี่ลงตามนี้)
uniform sampler2D uAtlas;
uniform vec4  uV[3], uVa[3];   // ช่อง 2 = คนที่สอง (มีเฉพาะเมืองกิลด์ · ไม่มี = x 99)
//   // 0 = ชาวบ้าน: xyz+yaw · แกว่งขา, โบกมือ, แบบ (0–5), ท่ากิจกรรม   1 = สไลม์: xyz+yaw · บี้/ยืด, โดนตี (ตา ><), ของบนหัว
uniform vec3  uVh[3], uVo[3];  // สีผม · สีชุด
out vec4 fragColor;

const float PI=3.14159265;
#define GUILD 0
#define QUEST 1
#define MARKET 2
#define FEST 3
#define CASTLE 4
#define WORDS 5
#define STUDIO 6
#define HOME 7
#define WORLD 20
#define AIR 21
#define ACT 22
// ★ ชุดสีประจำเกาะ (sRGB): TINT หลังคา/ของเด่น · GA หญ้า GB หญ้าโดนแดด GC หญ้าเข้ม · LA/LB ใบไม้ เข้ม/สว่าง · KA/KB หิน บน/ล่าง · SA/SB หินปูทาง · FA/FB ดอกไม้ · QA–QD สีสัตว์/ของเฉพาะเกาะ
//   PAVE = วงรีลานหิน (กลาง xz, ครึ่งกว้าง xz) — ทั้งเกาะต้องใช้สีจากชุดนี้เท่านั้น ไม่งั้นกลับไปสะเปะสะปะ
#if ISLE==GUILD
const vec3 TINT=vec3(.10,.38,.90), GA=vec3(.36,.74,.52),GB=vec3(.58,.87,.58),GC=vec3(.22,.60,.46), LA=vec3(.10,.42,.40),LB=vec3(.30,.70,.50), KA=vec3(.93,.80,.68),KB=vec3(.42,.52,.86), SA=vec3(.90,.86,.80),SB=vec3(1.,.97,.90), FA=vec3(.36,.58,1.),FB=vec3(1.), QA=vec3(.15,.13,.21),QB=vec3(1.,.88,.24),QC=vec3(.62,.44,.34),QD=vec3(.42,.28,.24); const vec4 PAVE=vec4(.1,1.75,3.7,1.6);
#elif ISLE==QUEST
const vec3 TINT=vec3(.88,.30,.14), GA=vec3(.86,.72,.30),GB=vec3(.98,.86,.44),GC=vec3(.76,.56,.22), LA=vec3(.82,.26,.12),LB=vec3(1.,.60,.20), KA=vec3(.92,.66,.44),KB=vec3(.56,.30,.42), SA=vec3(.90,.76,.58),SB=vec3(1.,.90,.74), FA=vec3(1.,.42,.20),FB=vec3(1.,.95,.80), QA=vec3(1.,.74,.20),QB=vec3(.88,.24,.20),QC=vec3(1.),QD=vec3(1.); const vec4 PAVE=vec4(-.1,1.7,2.3,1.35);
#elif ISLE==MARKET
const vec3 TINT=vec3(.17,.15,.50), GA=vec3(.50,.46,.86),GB=vec3(.70,.66,.98),GC=vec3(.38,.34,.74), LA=vec3(.22,.20,.56),LB=vec3(.46,.46,.86), KA=vec3(.74,.66,.88),KB=vec3(.28,.24,.62), SA=vec3(.80,.78,.94),SB=vec3(.95,.93,1.), FA=vec3(1.,.86,.36),FB=vec3(1.,.72,.88), QA=vec3(.36,.80,.96),QB=vec3(1.,.50,.70),QC=vec3(.56,.44,1.),QD=vec3(1.); const vec4 PAVE=vec4(-.1,1.7,2.0,1.35);
#elif ISLE==FEST
const vec3 TINT=vec3(.95,.60,.70), GA=vec3(.94,.54,.69),GB=vec3(1.,.71,.81),GC=vec3(.85,.40,.59), LA=vec3(.40,.62,.42),LB=vec3(.66,.82,.52), KA=vec3(.95,.80,.78),KB=vec3(.62,.42,.70), SA=vec3(.86,.66,.47),SB=vec3(.95,.78,.58), FA=vec3(1.,.36,.56),FB=vec3(1.,.95,.96), QA=vec3(.93,.56,.24),QB=vec3(1.),QC=vec3(1.),QD=vec3(1.); const vec4 PAVE=vec4(-.2,2.2,2.7,1.35);
#elif ISLE==CASTLE
const vec3 TINT=vec3(.05,.56,.46), GA=vec3(.36,.72,.42),GB=vec3(.60,.86,.50),GC=vec3(.20,.56,.38), LA=vec3(.07,.40,.30),LB=vec3(.26,.66,.42), KA=vec3(.90,.88,.82),KB=vec3(.30,.52,.62), SA=vec3(.80,.90,.85),SB=vec3(.97,.96,.90), FA=vec3(1.),FB=vec3(1.,.84,.42), QA=vec3(.99,.96,.92),QB=vec3(1.),QC=vec3(1.),QD=vec3(1.); const vec4 PAVE=vec4(0.,2.0,1.45,2.5);
#elif ISLE==WORDS
const vec3 TINT=vec3(.20,.56,.95), GA=vec3(.62,.82,.32),GB=vec3(.80,.93,.44),GC=vec3(.44,.70,.26), LA=vec3(.22,.56,.26),LB=vec3(.52,.80,.32), KA=vec3(1.,.82,.58),KB=vec3(.84,.44,.46), SA=vec3(1.,.86,.62),SB=vec3(1.,.95,.80), FA=vec3(1.,.40,.36),FB=vec3(1.,.84,.24), QA=vec3(.95,.26,.24),QB=vec3(.16,.52,.95),QC=vec3(1.,.76,.18),QD=vec3(1.); const vec4 PAVE=vec4(1.35,1.25,1.25,1.25);
#elif ISLE==STUDIO
const vec3 TINT=vec3(.96,.25,.22), GA=vec3(.26,.56,.44),GB=vec3(.44,.74,.48),GC=vec3(.16,.42,.38), LA=vec3(.10,.38,.34),LB=vec3(.26,.60,.42), KA=vec3(.86,.70,.64),KB=vec3(.36,.30,.56), SA=vec3(.93,.80,.68),SB=vec3(1.,.93,.82), FA=vec3(1.,.62,.44),FB=vec3(1.,.94,.84), QA=vec3(1.,.60,.16),QB=vec3(.24,.62,.94),QC=vec3(.70,.42,.92),QD=vec3(.52,.84,.24); const vec4 PAVE=vec4(-.7,2.3,2.4,1.7);
#elif ISLE==HOME
const vec3 TINT=vec3(1.,.55,.10), GA=vec3(.70,.80,.30),GB=vec3(.90,.92,.44),GC=vec3(.54,.68,.24), LA=vec3(.34,.56,.18),LB=vec3(.68,.80,.28), KA=vec3(1.,.82,.56),KB=vec3(.78,.46,.40), SA=vec3(.97,.82,.60),SB=vec3(1.,.93,.78), FA=vec3(1.,.70,.16),FB=vec3(1.,.97,.88), QA=vec3(1.,.82,.14),QB=vec3(.42,.24,.12),QC=vec3(1.),QD=vec3(1.); const vec4 PAVE=vec4(.0,1.8,1.9,1.5);
#else
const vec3 TINT=vec3(.30,.20,.85);
#endif
const vec3 BOOKS=vec3(-1.55,0.,-.75);     // กองหนังสือบนเกาะภาษา

// วัสดุ (26 ขึ้นไป = เฉพาะเกาะ ใช้เลขซ้ำกันได้)
const float M_GROUND=1., M_WHITE=2., M_WOOD=3., M_LEAF=4., M_STRIPE=5., M_TINT=6., M_DARK=7., M_RED=8., M_GOLD=9.,
  M_WALL=10., M_SCREEN=11., M_LANTERN=12., M_WINDOW=13., M_SIGN=14., M_BOOK=15., M_WATER=16., M_STONE=17., M_BULB=18.,
  M_PURPLE=19., M_PAGE=20., M_NOREN=21., M_PLAY=22., M_ROOF=23., M_MOON=24., M_CLOUD=25., M_SAKURA=24., M_CRYSTAL=25., M_CAP=26., M_FLY=27.,
  V_SKIN=28., V_HAIR=29., V_CLOTH=30., V_BOOT=31., V_HAT=32., V_SLIME=33.,
  I_ROCK=20., I_LEAF=21., I_WATER=22., I_STONE=23., D_BODY=26., D_WING=27., D_HORN=28., D_EYE=29.,
  M_BUSH=40., M_TULIP=41., P_A=42., P_B=43., P_C=44., P_D=45.,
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


#if ISLE<WORLD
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
  if(gS<2&&l<R-.25&&l>R-2.6){
    if(p.y>.62) d0=min(d0,p.y-.54);
    else if(p.y>-.05){
      vec2 c=p.xz/.58, i=floor(c), f=(fract(c)-.5)*.58; float h=hash2(i+float(ISLE)*7.), e=.29-max(abs(f.x),abs(f.y))+max(.045,.0015*length(uRo-uI.xyz));
      vec2 ce=(i+.5)*.58;
      if(noise2(ce*.75+float(ISLE)*3.7)>.64&&h>.12&&abs(length(ce)-R+1.35)<.80&&length((ce-PAVE.xy)/PAVE.zw)>1.15){
        f-=(vec2(fract(h*37.),fract(h*91.))-.5)*.12;
        if(h<.42){ float H=.30+.36*(h-.12), s2=.10*sin(iTime*1.5+ce.x+ce.y*.7); vec3 b=vec3(f.x-s2*p.y,p.y,f.y);      // ดอกไม้ก้านเดียว
          e=min(e,min(max(length(b.xz)-.016,b.y-H),(length((b-vec3(0.,H,0.))*vec3(1.,1.9,1.))-.105)*.52)); }
        else {
        float g=6.2832/5., a=atan(f.y,f.x)+h*9., k=a-g*floor(a/g+.5), r=length(f), y=max(p.y,0.), sw=.16*sin(iTime*1.7+ce.x*.9+ce.y*.6);
        vec3 b=vec3(r*cos(k)-(.05+.62*y*y)-sw*y,y,r*sin(k)); float H=.26+.18*fract(h*53.);
        e=min(e,(length(b.xz*vec2(1.4,1.))-.086*(1.-y/H))*.60); } }
      d0=min(d0,max(e,-p.y-.02)); } }
  return d0;
}
// ── ชิ้นส่วนใช้ร่วม ──
float tree(vec3 p, float k){ p/=k; return smin(smin(ball(p-vec3(0.,2.05,0.),1.0),ball(p-vec3(.70,1.50,.25),.66),.4),ball(p-vec3(-.66,1.55,-.12),.70),.4)*k; }
float pine(vec3 p, float h){ float y=clamp((p.y-.35)/h,0.,1.), f=fract(y*2.999); float r=.40*h*(1.-y)*(.62+.50*(1.-f))+.03; return max((length(p.xz)-r)*.62,max(.35-p.y,p.y-h-.35))-.05; }   // สน 3 ชั้น
float bush(vec3 p, float r){ p/=r; return smin(smin(ball(p-vec3(0.,.62,0.),.80),ball(p-vec3(.70,.42,.18),.56),.3),ball(p-vec3(-.68,.40,.10),.58),.3)*r; }
float spire(vec3 p, float r, float h){ return max(max((length(p.xz)-r*pow(1.-clamp(p.y/h,0.,1.),1.35)-.03)*.78,-p.y),p.y-h)-.04; }     // หลังคาหมวกปลายงอนโค้ง
vec2 house(vec3 p, float hw, float hy, float hz){                                    // บ้านหน้าจั่วชายคางอน: x = ผนัง, y = หลังคา
  float ax=abs(p.x), y=p.y-hy-.085*ax*ax, g=dot(vec2(ax,y),vec2(.77,.64))-hw*.77-.12, az=abs(p.z);
  return vec2(min(box(p-vec3(0.,hy*.5,0.),vec3(hw,hy*.5+.1,hz),.10),max(max(g+.08,az-hz),-y-.2)*.85),
              (max(max(abs(g)-.10,az-hz-.40),-y-.36)-.07)*.68); }
float arch(vec3 p, float w, float h, float t){ return max(length(vec2(p.x,max(p.y-h,0.)))-w,max(abs(p.z)-t,-p.y))-.02; }                       // บาน/ช่องหัวโค้ง
// เห็ด: x = ก้าน, y = หมวก
vec2 shroom(vec3 p, float r, float h){ return vec2(cyl(p-vec3(0.,h*.5,0.),r*.30,h*.55,r*.08),-smin(-ball(p-vec3(0.,h,0.),r),p.y-h,r*.17)*.9); }
// แปลงดอกไม้เป็นแถว (ช่องละ s, กี่ช่อง n): x = ก้าน, y = ดอก · สีดอกตามแถวใน material
vec2 bed(vec3 p, float s, vec2 n, float h, float r){ vec2 i=clamp(floor(p.xz/s+.5),-n,n); p.xz-=i*s; h*=.88+.24*hash2(i+3.); p.x-=.05*sin(iTime*1.4+i.x+i.y*.7)*p.y; return vec2(max(length(p.xz)-.025,abs(p.y-h*.5)-h*.5-.05),ball((p-vec3(0.,h+r*.6,0.))*vec3(1.,.78,1.),r)*.8); }

// ดาบปักพื้น (จุดปัก = 0, สูง ~2.5): x = ใบดาบ, y = ทอง
vec2 sword(vec3 p){ float b=max((abs(p.x)*.62+abs(p.z)*1.7-.125),abs(p.y-.85)-.95)*.55; float g=min(box(p-vec3(0.,1.86,0.),vec3(.44,.075,.10),.05),ball(p-vec3(0.,2.52,0.),.12)); g=min(g,ball(vec3(abs(p.x)-.44,p.y-1.90,p.z),.10)); return vec2(b,g); }
vec2 props(vec3 q){
  vec2 r = vec2(1e5,0.);
#if ISLE==GUILD
    // ── เมืองกิลด์นักแปล (น้ำเงินไพลิน): ตึกกิลด์ (Sticky Rice/Cherry Kiss) ซ้าย · หอตรวจ LQA + แว่นขยาย (DIGITAL HEARTS) ขวา · ดาบในหิน · แมวดำ · นกฮูก ──
    vec3 h=q-vec3(-1.85,0.,-1.5); vec2 b=house(h,1.95,2.35,1.6); U(r,b.x,M_WALL); U(r,b.y,M_ROOF);
    vec3 e=h-vec3(0.,0.,1.6);
    U(r, box(e-vec3(0.,2.95,.06),vec3(.92,.74,.09),.09), M_WOOD);
    U(r, box(e-vec3(0.,2.95,.13),vec3(.80,.62,.05),.05), M_SCREEN);
    U(r, arch(e,.50,1.05,.10), M_WOOD); U(r, ball(e-vec3(.28,.88,.12),.06), M_GOLD);
    U(r, box(e-vec3(0.,.07,.34),vec3(.80,.09,.36),.05), M_STONE);
    U(r, arch(vec3(abs(h.x)-.80,h.y-.85,h.z+1.6),.28,.48,.05), M_WINDOW);
    U(r, box(h-vec3(1.15,3.35,-.55),vec3(.27,.85,.27),.07), M_STONE);
    { vec3 k=vec3(abs(h.x)-1.32,h.y-1.42,h.z-1.70); float wv=.035*sin(iTime*2.+h.y*3.); U(r, max(box(k-vec3(0.,0.,wv),vec3(.27,.66,.03),.02),-(k.y+.62-abs(k.x)*.9))*.8, M_TINT);
      U(r, min(cyl((k-vec3(0.,.68,0.)).yxz,.045,.35,.02),ball((k-vec3(0.,.12,.05+wv))*vec3(1.,1.,2.),.11)*.6), M_GOLD); }
    { vec3 a=q-vec3(.35,0.,-3.7); U(r, pine(a,3.1), M_LEAF); U(r, cyl(a-vec3(0.,.2,0.),.15,.3,.02), M_WOOD); }
    { vec3 c=(q-vec3(-3.15,0.,2.5))/1.15; c.xz=rot(c.xz,.35); float bb=length(c-vec3(0.,.45,0.))-.72; if(bb>.3) U(r,bb*1.1,P_A); else {      // แมวดำ (เพื่อนกระติ๊บ)
      float d=smin(rcone(c-vec3(0.,.22,-.04),.25,.14,.30),ball(c-vec3(0.,.70,.07),.215),.08); vec3 m=vec3(abs(c.x),c.yz); d=min(d,tseg(m,vec3(.115,.82,.05),vec3(.165,1.0,.03),.075,.012)); d=smin(d,tseg(m,vec3(.09,.30,.16),vec3(.09,.06,.22),.07,.065),.05);
      float w=.22*sin(iTime*1.5); vec3 t0=vec3(.24,.08,-.22), t1=vec3(.46,.30+.1*w,-.24); d=smin(d,min(tseg(c,t0,t1,.06,.055),tseg(c,t1,vec3(.40+w*.6,.60,-.24),.055,.05)),.06);
      U(r, d*1.05, P_A); U(r, ball((m-vec3(.085,.735,.255))*vec3(1.,.85,1.),.042), P_B); U(r, length(vec2(length(c.xz-vec2(0.,.02))-.165,c.y-.53))-.028, M_RED); U(r, ball(c-vec3(0.,.50,.20),.045), M_GOLD); } }
    { vec3 t=q-vec3(2.55,0.,-1.35); float tb=length((t-vec3(0.,3.55,0.))*vec3(1.,.42,1.))-2.35; if(tb>.4) U(r,tb,M_WALL); else {
    U(r, cyl(t-vec3(0.,2.3,0.),1.02-.05*t.y+.03*t.y*max(0.,t.y-3.2),2.3,.12), M_WALL); U(r, cyl(t-vec3(0.,.10,0.),1.32,.18,.08), M_STONE);
    U(r, spire(t-vec3(0.,4.45,0.),1.62,2.75), M_ROOF); U(r, ball(t-vec3(0.,7.15,0.),.15), M_GOLD); U(r, length(vec2(length(t.xz)-1.04,t.y-3.05))-.07, M_GOLD);
    U(r, arch(vec3(t.x,t.y-3.45,abs(t.z)-.92),.26,.40,.10), M_WINDOW); U(r, arch(vec3(t.x,t.y,t.z+1.02),.38,.85,.10), M_WOOD);
    vec3 m=t-vec3(0.,1.95+.05*sin(iTime*1.1),1.42);
    U(r, length(vec2(length(m.xy)-.95,m.z))-.13, M_GOLD); U(r, cyl(m.xzy,.91,.05,.03), M_SCREEN);
    U(r, seg(m,vec3(.75,-.75,0.),vec3(1.25,-1.25,0.),.15), M_WOOD);
      } }
#elif ISLE==QUEST
    // ── ลานเควสต์ (ฤดูใบไม้ร่วง): บอร์ดงานฟรีแลนซ์ · หีบโปรเจกต์ลับที่ลูกมังกรเฝ้า · ต้นเมเปิล ──
    vec3 f=(q-vec3(-1.75,0.,-.55))/1.12;
    { float tb=length(f-vec3(0.,1.3,0.))-2.05; if(tb>.5) U(r,tb,M_WOOD); else {
    U(r, box(vec3(abs(f.x)-1.0,f.y-.95,f.z),vec3(.10,1.0,.10),.06)*1.1, M_WOOD);
    U(r, box(f-vec3(0.,1.42,0.),vec3(1.12,.80,.09),.08)*1.1, M_WOOD);
    U(r, box(f-vec3(0.,1.42,.09),vec3(.62,.60,.03),.03)*1.1, M_SCREEN);
    { vec2 g=vec2(abs(f.z),f.y-2.28-.05*f.x*f.x); U(r, (max(max(abs(dot(g,vec2(.6,.8))-.24)-.06,abs(f.x)-1.42),-g.y-.12)-.05)*.9, M_ROOF); }
    } }
    vec3 c=q-vec3(2.35,0.,1.05); c.xz=rot(c.xz,.22);
    { float tb=length(c-vec3(0.,.75,0.))-1.45; if(tb>.5) U(r,tb,M_WOOD); else {
    U(r, box(c-vec3(0.,.42,0.),vec3(.92,.42,.60),.10), M_WOOD);
    float ld=max(length(c.yz-vec2(.90,0.))-.60,.90-c.y);
    U(r, max(ld,abs(c.x)-.90)-.04, M_WOOD);
    U(r, max(min(ld,box(c-vec3(0.,.42,0.),vec3(.94,.44,.62),.08)),abs(abs(c.x)-.66)-.10)-.06, M_GOLD);
    U(r, box(c-vec3(0.,.70,.64),vec3(.38,.38,.06),.05), M_SCREEN);
    } }
    vec3 g2=(q-vec3(1.05,0.,-1.75))/1.15;
    { float gb=length(g2-vec3(0.,.4,0.))-1.45; if(gb>.4) U(r,gb,M_GOLD); else {
    U(r, ball(g2*vec3(1.,2.4,1.3),1.15)*.5, M_GOLD);
    vec3 y=g2-vec3(0.,.62,0.); y.x=-y.x; y.z=-y.z; float br=1.+.035*sin(iTime*1.6);
    float bd2=smin(ball(y*vec3(.78,1.1,1.)/br,.42),ball((y-vec3(.52,.02,-.30))*vec3(1.,1.12,1.),.30),.12);
    bd2=smin(bd2,ball((y-vec3(.66,-.06,-.56))*vec3(1.,1.2,1.),.17),.1);
    bd2=smin(bd2,min(tseg(y,vec3(-.42,-.08,.05),vec3(-.62,-.16,-.45),.24,.15),tseg(y,vec3(-.62,-.16,-.45),vec3(.05,-.20,-.62),.15,.05)),.1);
    U(r, bd2, M_FLY);
    U(r, min(tseg(y,vec3(.40,.24,-.22),vec3(.30,.50,-.10),.07,.015),tseg(y,vec3(.66,.24,-.22),vec3(.76,.50,-.10),.07,.015)), M_WHITE); } }
    { vec3 a=q-vec3(3.05,0.,-1.35); U(r, tree(a,1.02), M_LEAF); U(r, tseg(a,vec3(0.),vec3(0.,1.4,0.),.21,.14), M_WOOD); }
#elif ISLE==MARKET
    // ── หอดูดาวตลาดเกม (กรมท่า/ทองคำ): โดม + กล้องส่องดาว · กราฟแท่งเรืองแสง · กระต่ายจันทร์ ──
    vec3 b=q-vec3(-.75,0.,-1.05);
    U(r, cyl(b-vec3(0.,1.15,0.),1.92-.05*b.y,1.20,.10), M_WALL); U(r, cyl(b-vec3(0.,2.36,0.),2.02,.14,.07), M_GOLD); U(r, cyl(b-vec3(0.,.10,0.),2.15,.16,.07), M_STONE);
    { vec3 d=b-vec3(0.,2.42,0.); d.xz=rot(d.xz,-.42); float dm=max(abs(ball(d,1.90))-.07,-d.y); dm=max(dm,-max(abs(d.x)-.42,-d.z-.25)); U(r, dm*.9, M_ROOF);
      U(r, max(ball(d,1.72),-d.y), M_DARK);
      vec3 a=vec3(0.,.55,.45), e=vec3(0.,1.95,2.30); U(r, tseg(d,a,e,.30,.36), M_WHITE); vec3 ax=normalize(e-a); float al=dot(d-e,ax), rr=length(d-e-ax*al); U(r, max(abs(rr-.38)-.06,abs(al)-.16)-.02, M_GOLD); U(r, max(rr-.33,abs(al-.08)-.03), M_WINDOW);
      U(r, length(vec2(length(d-a-ax*.95-ax*dot(d-a-ax*.95,ax))-.36,dot(d-a-ax*.95,ax)))-.06, M_GOLD); }
    vec3 e=b-vec3(0.,0.,1.84); U(r, arch(e,.44,.92,.12), M_WOOD); U(r, max(arch(e,.56,.98,.08),-arch(e,.44,.92,.3)), M_GOLD);
    U(r, arch(vec3(abs(b.x)-1.18,b.y-.95,b.z-1.42),.20,.42,.10), M_WINDOW);
    { vec3 c=q-vec3(2.25,0.,.95); float bb=length((c-vec3(0.,1.1,0.))*vec3(1.,.8,1.))-1.6; if(bb>.4) U(r,bb,M_WHITE); else {        // กราฟแท่งโตขึ้นทุกปี
      U(r, box(c-vec3(0.,.12,0.),vec3(1.22,.13,.52),.08), M_WHITE); float i=clamp(floor(c.x/.56+.5),-1.5+.5,1.); i=clamp(floor((c.x+.84)/.56+.5),0.,3.); float bh=.36+.42*i+.10*i*i, gr=bh*(1.+.02*sin(iTime*2.+i));
      U(r, box(c-vec3(i*.56-.84,.24+gr*.5,0.),vec3(.19,gr*.5,.24),.06), i<.5?P_A:i<1.5?P_B:i<2.5?P_C:M_GOLD); } }
    { vec3 c=q-vec3(.95,0.,2.75); float kk=1.; c.xz=rot(c.xz,kk<.9?-.5:.25); float bb=length(c-vec3(0.,.42,0.))-.66; if(bb>.3) U(r,bb*kk*.9,M_WHITE); else {     // กระต่ายแม่ลูก
      float hp=max(0.,sin(iTime*2.2+(kk<.9?1.5:0.)))*max(0.,sin(iTime*.6)); c.y-=.16*hp; vec3 m=vec3(abs(c.x),c.yz); float w=.05*sin(iTime*3.);
      float d=smin(ball((c-vec3(0.,.24,-.06))*vec3(1.,1.1,.9),.25),ball(c-vec3(0.,.50,.10),.185),.07); d=min(d,ball(c-vec3(0.,.22,-.33),.085)); d=smin(d,ball((m-vec3(.10,.06,.14))*vec3(1.,1.3,.8),.075),.04);
      d=smin(d,tseg(m,vec3(.065,.62,.08),vec3(.115+w,.93,.02),.045,.055),.04); U(r, d*kk*.85, M_WHITE); U(r, ball(m-vec3(.085,.525,.262),.030)*kk*.9, M_DARK); U(r, ball(c-vec3(0.,.475,.285),.022)*kk*.9, P_B); } }
#elif ISLE==FEST
    // ── หมู่บ้านซากุระ (ชมพู): ต้นซากุระยักษ์ · ร้านออกบูธ · เวทีกลม MC · ชิบะ ──
    vec3 t=q-vec3(.45,0.,-1.75);
    U(r, smin(smin(tseg(t,vec3(.25,-.2,0.),vec3(-.12,1.7,.05),.62,.36),tseg(t,vec3(-.12,1.6,.05),vec3(1.25,3.4,.25),.33,.18),.25),tseg(t,vec3(-.12,1.6,.05),vec3(-1.25,3.5,.15),.32,.16),.25)*.9, M_WOOD);
    float fo=smin(smin(ball(t-vec3(0.,4.35,-.1),1.62),ball(t-vec3(1.85,3.75,.30),1.18),.6),smin(ball(t-vec3(-1.85,3.90,.15),1.25),ball(t-vec3(.45,4.0,-1.25),1.15),.6),.6);
    fo=smin(fo,ball(t-vec3(-.35,5.35,-.1),1.12),.5); U(r, (fo+.045*wob(t*3.2))*.88, M_SAKURA);
    { vec3 p=(q-vec3(-2.2,0.,.25))/1.12; vec2 r2=vec2(1e5,0.);
    U(r2, box(p-vec3(0.,.48,.12),vec3(1.12,.50,.46),.10), M_WOOD);
    U(r2, box(p-vec3(0.,1.02,.16),vec3(1.24,.07,.58),.06), M_WHITE);
    U(r2, box(p-vec3(0.,1.3,-.55),vec3(1.12,1.25,.06),.05), M_WOOD);
    U(r2, box(p-vec3(0.,1.84,.80),vec3(1.10,.30,.03),.03), M_NOREN);
    U(r2, cyl(vec3(abs(p.x)-1.16,p.y-1.2,p.z-.62),.07,1.25,.03), M_WOOD);
    { vec2 g=vec2(abs(p.z-.05),p.y-2.42-.045*p.x*p.x); U(r2, (max(max(abs(dot(g,vec2(.5,.866))-.40)-.07,abs(p.x)-1.55),-g.y-.10)-.06)*.85, M_ROOF); }
    vec3 l=vec3(abs(p.x)-1.62,p.y-1.62,p.z-.70); l.x+=.05*sin(iTime*1.4)*(1.-l.y);
    U(r2, ball(l*vec3(1.,.84,1.),.27)*.9, M_LANTERN); U(r2, cyl(vec3(l.x,abs(l.y)-.30,l.z),.12,.04,.02), M_GOLD);
    U(r, r2.x*1.12, r2.y); }
    vec3 e=q-vec3(2.7,0.,.45);
    U(r, cyl(e-vec3(0.,.20,0.),1.30,.24,.10), M_WOOD); U(r, cyl(e-vec3(0.,.45,0.),1.22,.05,.04), M_WHITE);
    U(r, min(cyl(e-vec3(-.75,.95,.45),.03,.5,.01),cyl(e-vec3(-.75,.52,.45),.17,.035,.02)), M_GOLD); U(r, ball(e-vec3(-.75,1.5,.45),.13), M_RED);
    { vec3 c=(q-vec3(-3.15,0.,2.45))/1.2; c.xz=rot(c.xz,-.30); float bb=length(c-vec3(0.,.45,0.))-.74; if(bb>.3) U(r,bb*1.1,P_A); else {                              // ชิบะนั่ง ผ้าพันคอแดง
      vec3 m=vec3(abs(c.x),c.yz); float d=smin(rcone(c-vec3(0.,.24,-.08),.27,.17,.28),ball((c-vec3(0.,.70,.06))*vec3(.95,1.05,1.),.235),.09); d=min(d,tseg(m,vec3(.13,.84,.03),vec3(.17,1.0,.02),.085,.025)); d=smin(d,tseg(m,vec3(.10,.34,.14),vec3(.10,.06,.20),.075,.07),.05);
      float w=.12*sin(iTime*9.)*step(.3,sin(iTime*.8)); vec3 tl=c-vec3(w,.50,-.36); d=min(d,length(vec2(length(tl.yz)-.11,tl.x))-.075);
      U(r, d*1.05, P_A); U(r, smin(ball((c-vec3(0.,.635,.235))*vec3(.9,1.1,1.),.115),ball((c-vec3(0.,.36,.10))*vec3(1.,.8,1.),.19),.05)*1.05, M_WHITE); U(r, min(ball(m-vec3(.095,.745,.262),.030),ball(c-vec3(0.,.675,.345),.036)), M_DARK);
      U(r, length(vec2(length(c.xz-vec2(0.,.0))-.19,c.y-.50))-.045, M_RED); } }
#elif ISLE==CASTLE
    // ── สถาบันเวทมนตร์ (มรกต/ขาว/ทอง): ปราสาทเดี่ยวๆ · กวางขาวเขาทอง · สวนตัดแต่ง ──
    vec3 b=q-vec3(0.,0.,-1.3);
    U(r, box(b-vec3(0.,1.30,0.),vec3(2.15,1.30,1.25),.14), M_STONE);
    U(r, box(b-vec3(0.,2.62,0.),vec3(2.28,.12,1.38),.08), M_WHITE);
    U(r, cyl(b-vec3(0.,3.6,0.),1.22-.04*(b.y-2.6)+.10*max(0.,b.y-4.4),1.45,.10), M_STONE);
    U(r, spire(b-vec3(0.,4.85,0.),1.72,2.85), M_ROOF); U(r, ball(b-vec3(0.,7.65,0.),.13), M_GOLD);
    vec3 ab=vec3(b.x,b.y-3.85,abs(b.z)-1.16);
    U(r, cyl(ab.xzy,.46,.08,.03), M_WINDOW); U(r, length(vec2(length(ab.xy)-.50,ab.z-.05))-.075, M_GOLD);
    vec3 tw=vec3(abs(b.x)-2.25,b.y,b.z-.15);
    U(r, cyl(tw-vec3(0.,2.05,0.),.76-.03*tw.y+.06*max(0.,tw.y-3.4),2.1,.10), M_STONE);
    U(r, spire(tw-vec3(0.,4.0,0.),1.12,2.1), M_ROOF); U(r, ball(tw-vec3(0.,6.05,0.),.10), M_GOLD);
    U(r, arch(vec3(tw.x,tw.y-2.75,abs(tw.z)-.66),.17,.42,.07), M_WINDOW);
    U(r, arch(vec3(abs(b.x)-1.05,b.y-.95,abs(b.z)-1.24),.19,.60,.05), M_WINDOW);
    U(r, arch(vec3(b.x,b.y,abs(b.z)-1.27),.62,1.05,.16), M_WHITE); U(r, arch(vec3(b.x,b.y,abs(b.z)-1.40),.45,1.0,.08), M_WOOD);
    U(r, min(box(b-vec3(0.,.09,1.60),vec3(1.0,.10,.42),.05),box(b-vec3(0.,.20,1.5),vec3(.80,.12,.30),.05)), M_STONE);
    { vec3 a=vec3(abs(q.x)-3.55,q.y,q.z-.55); U(r, min(ball(a-vec3(0.,.62,0.),.46),min(ball(a-vec3(0.,1.32,0.),.35),ball(a-vec3(0.,1.84,0.),.24))), M_LEAF); U(r, cyl(a-vec3(0.,.14,0.),.36,.18,.05), M_WHITE);          // ไม้ดัดสามชั้นในกระถาง
      }
    { vec3 c=(q-vec3(2.75,0.,2.35))/1.12; c.xz=rot(c.xz,.75); float bb=length(c-vec3(0.,.95,.1))-1.12; if(bb>.3) U(r,bb*1.05,P_A); else {                              // กวางขาว
      vec3 m=vec3(abs(c.x),c.yz); float nd=.05*sin(iTime*.8); float d=ball((c-vec3(0.,.78,-.08))*vec3(1.25,1.15,.72),.30)*.85;
      d=smin(d,tseg(vec3(m.xy,abs(c.z+.08)),vec3(.11,.62,.24),vec3(.10,.05,.25),.075,.045),.05); d=smin(d,tseg(c,vec3(0.,.86,.20),vec3(0.,1.30+nd,.40),.14,.10),.10);
      vec3 hd=c-vec3(0.,1.40+nd,.47); d=smin(d,smin(ball(hd,.155),ball((hd-vec3(0.,-.05,.17))*vec3(1.1,1.2,.9),.095),.08),.05); d=min(d,tseg(vec3(abs(hd.x),hd.yz),vec3(.12,.07,-.05),vec3(.30,.13,-.10),.055,.02)); d=min(d,ball(c-vec3(0.,.88,-.52),.08));
      U(r, d*1.02, P_A); vec3 a=vec3(abs(hd.x),hd.yz); U(r, min(tseg(a,vec3(.07,.13,-.04),vec3(.26,.46,-.14),.035,.025),min(tseg(a,vec3(.26,.46,-.14),vec3(.22,.74,-.10),.027,.012),tseg(a,vec3(.19,.34,-.10),vec3(.10,.54,.02),.024,.012))), M_GOLD);
      U(r, min(ball(a-vec3(.118,.02,.095),.030),ball(hd-vec3(0.,-.03,.262),.030)), M_DARK); } }
    float wa=iTime*.22, an=atan(q.z+1.3,q.x)-wa, gi=floor(an/(PI/1.5)+.5), ga=wa+gi*PI/1.5; vec2 cr=vec2(cos(ga),sin(ga)), cq=vec2(q.x,q.z+1.3)-3.4*cr;
    vec3 g=vec3(abs(dot(cq,cr)),q.y-5.6-.3*sin(iTime*.9+gi*2.1),dot(cq,vec2(-cr.y,cr.x))); g.xy=rot(g.xy,-(.25+.45*sin(iTime*3.4+gi*2.)));
    U(r, box(g-vec3(.42,0.,0.),vec3(.43,.04,.38),.03)*.9, M_FLY); U(r, box(g-vec3(.39,.08,0.),vec3(.36,.05,.32),.03)*.9, M_PAGE);
#elif ISLE==WORDS
    // ── เกาะภาษา (ทุ่งทิวลิปหลากสี): กองหนังสือ+ฟองคำพูด · ตู้ลิ้นชัก · นกแก้ว ──
    { vec3 p=(q-BOOKS)/1.35; float i=clamp(floor(p.y/.32),0.,3.);
    vec3 bk=p-vec3(.05*sin(i*2.4),i*.32+.16,0.); bk.xz=rot(bk.xz,.35*sin(i*1.9+.4));
    U(r, box(bk,vec3(.72-.05*i,.155,.52-.03*i),.05)*1.35, M_BOOK);
    float bb=.04*sin(iTime*1.3); vec3 v=p-vec3(-.36,2.02+bb,.05);
    U(r, min(box(v,vec3(.46,.36,.10),.10),seg(v,vec3(.12,-.3,0.),vec3(.26,-.46,0.),.055))*1.35, M_SIGN);
    v=p-vec3(.56,1.76-bb,.22);
    U(r, min(box(v,vec3(.40,.32,.10),.10),seg(v,vec3(-.1,-.26,0.),vec3(-.22,-.4,0.),.05))*1.35, M_SIGN); }
    vec3 f=q-vec3(1.75,0.,-.75); f.xz=rot(f.xz,.14);
    U(r, box(f-vec3(0.,1.05,0.),vec3(.80,1.05,.64),.12), M_WOOD); U(r, box(f-vec3(0.,2.12,0.),vec3(.88,.08,.72),.05), M_WHITE);
    float dy=clamp(floor(f.y/.66),0.,2.); vec3 fd=f-vec3(0.,dy*.66+.40,.64);
    U(r, box(fd,vec3(.64,.26,.05),.05), dy<.5?P_A:dy<1.5?P_B:P_C); U(r, box(fd-vec3(0.,0.,.09),vec3(.20,.045,.05),.04), M_GOLD);
    { vec3 a=q-vec3(.25,0.,-2.35); U(r, tree(a,.86), M_LEAF); U(r, tseg(a,vec3(0.),vec3(0.,1.2,0.),.18,.12), M_WOOD); vec3 k=a-vec3(0.,1.62,0.); float an=atan(k.x,k.z), ai=floor(an/1.0472+.5)*1.0472; U(r, ball(k-vec3(.86*sin(ai),.22*sin(ai*3.+1.),.86*cos(ai)),.13), M_GOLD); }      // ต้นส้ม
    { vec2 s=bed(q-vec3(-1.45,0.,1.72),.44,vec2(2.,1.),.50,.125); U(r, s.x, M_LEAF); U(r, s.y, M_TULIP); }
#elif ISLE==STUDIO
    // ── สตูดิโอบ้านเห็ด (คอรัลบนมอสเข้ม): เห็ดยักษ์มีจอคลิป · สมุดนิยาย+ปากกาขนนก · ถ้วยอีสปอร์ต · กบ ──
    vec3 h=q-vec3(-.55,0.,-1.2);
    U(r, cyl(h-vec3(0.,1.15,0.),1.36+.11*(h.y-1.3)*(h.y-1.3),1.25,.18), M_WHITE);
    { vec3 c=h-vec3(0.,2.15,0.); c.y*=1.06; U(r, -smin(-(ball(c,2.72)*.94),c.y+.10*cos(length(c.xz)*1.1),.34)*.92, M_CAP); }
    U(r, box(h-vec3(0.,1.12,1.42),vec3(1.12,.76,.12),.10), M_WOOD);
    U(r, box(h-vec3(0.,1.12,1.52),vec3(.98,.62,.05),.05), M_PLAY);
    U(r, cyl(vec3(h.x,h.y-.80,h.z+1.40).xzy,.64,.09,.05), M_WOOD); U(r, length(vec2(length(vec2(h.x,h.y-.80))-.68,h.z+1.42))-.09, M_WHITE); U(r, ball(h-vec3(.34,.80,-1.54),.07), M_GOLD);
    { float a2=atan(h.x,h.z), ai=floor(a2/(PI/6.)+.5)*PI/6.; U(r, max(ball(h-vec3(2.2*sin(ai),1.88,2.2*cos(ai)),.11),h.z-1.2), M_BULB); }
    vec3 o=q-vec3(2.7,.52,2.1); o.xz=rot(o.xz,.18); o.yz=rot(o.yz,-.55);
    vec3 pg=vec3(abs(o.x)-.76,o.y,o.z); pg.xy=rot(pg.xy,-.16);
    U(r, box(pg-vec3(0.,-.10,0.),vec3(.84,.07,.82),.05), M_RED); U(r, box(pg,vec3(.76,.08,.74),.05), M_PAGE);
    vec3 fa=vec3(3.3,.85,2.1), fb=vec3(4.05,3.05,1.4)-fa, fp=q-fa; float ft=clamp(dot(fp,fb)/dot(fb,fb),0.,1.); vec3 fe=fp-fb*ft;
    U(r, (length(fe*vec3(1.,1.,2.2))-.04-.34*pow(sin(PI*clamp(ft*1.35-.35,0.,1.)),.7))*.42, M_WHITE); U(r, length(fe)-.045, M_GOLD);
    vec3 c=(q-vec3(.95,0.,3.35))/1.25;
    float cup=max(rcone(c-vec3(0.,.55,0.),.1,.27,.3),c.y-.92);
    cup=min(cup,min(cyl(c-vec3(0.,.38,0.),.05,.2,.02),cyl(c-vec3(0.,.1,0.),.24,.1,.04)));
    U(r, min(cup,length(vec2(length(vec2(abs(c.x)-.26,c.y-.74))-.12,c.z))-.035)*1.25, M_GOLD);
    { vec3 z=q-vec3(-4.0,0.,.75); vec2 s=shroom(z,.80,.95); U(r, s.x, M_WHITE); U(r, s.y, P_A); }           // เห็ดเพื่อนบ้าน: ส้ม + ฟ้า
#elif ISLE==HOME
    // ── บ้านไปรษณีย์ (อำพัน): กระท่อมหลังคาใหญ่ · ตู้จดหมาย · ทานตะวัน · ครอบครัวเป็ด ──
    vec3 h=q-vec3(-.25,0.,-1.05); vec2 b=house(h,1.55,1.50,1.25); U(r,b.x,M_WALL); U(r,b.y,M_ROOF);
    U(r, arch(h-vec3(-.55,0.,1.25),.42,.82,.09), M_WOOD); U(r, ball(h-vec3(-.32,.70,1.38),.06), M_GOLD);
    U(r, arch(vec3(h.x-.68,h.y-.62,abs(h.z)-1.25),.34,.35,.06), M_WINDOW);
    U(r, box(vec3(h.x-.68,h.y-.55,abs(h.z)-1.36),vec3(.46,.10,.12),.05), M_WOOD);
    U(r, box(h-vec3(0.,2.18,1.30),vec3(.56,.40,.07),.07), M_SIGN);
    U(r, box(h-vec3(.95,2.9,-.55),vec3(.24,.75,.24),.07), M_STONE);
    vec3 m=(q-vec3(-3.0,0.,1.6))/1.2; m.xz=rot(m.xz,-.45);
    U(r, cyl(m-vec3(0.,.42,0.),.09,.44,.03)*1.2, M_WOOD);
    vec3 v=m-vec3(0.,1.12,0.); float a=min(max(length(v.xy)-.38,abs(v.z)-.48),box(v-vec3(0.,-.17,0.),vec3(.38,.2,.48),.03));
    U(r, (a-.05)*1.2, M_RED); U(r, box(v-vec3(0.,-.02,.52),vec3(.25,.16,.05),.03)*1.2, M_WHITE);
    U(r, min(box(v-vec3(.46,.2,-.1),vec3(.035,.26,.035),.02),box(v-vec3(.46,.4,.02),vec3(.035,.11,.16),.03))*1.2, M_GOLD);
    vec3 t=q-vec3(3.0,0.,-1.5); U(r, tree(t,1.0), M_LEAF); U(r, tseg(t,vec3(0.),vec3(0.,1.6,0.),.24,.16), M_WOOD);
    { vec3 s=q-vec3(-3.05,0.,-.75); float i=clamp(floor(s.z/.72+.5),-1.,1.); s.z-=i*.72; s.x-=.18*i*i; float sh2=1.75+.22*sin(i*2.+1.), sw2=.06*sin(iTime*1.1+i); s.x-=sw2*s.y; U(r, cyl(s-vec3(0.,sh2*.5,0.),.05,sh2*.5,.02), M_LEAF);      // ทานตะวัน
      vec3 l=vec3(abs(s.x)-.20,s.y-.75-.35*abs(s.x),s.z); U(r, ball(l*vec3(1.,3.,1.6),.21)*.36, M_LEAF); vec3 k=s-vec3(.06,sh2,.10); k.yz=rot(k.yz,.22); k.xz=rot(k.xz,-.25); float an=atan(k.y,k.x), rr=length(k.xy);
      U(r, max(rr-.40-.055*cos(an*12.),abs(k.z)-.035)*.7-.01, P_A); U(r, ball((k-vec3(0.,0.,.03))*vec3(1.,1.,2.),.215)*.55, P_B); }
#endif
  return r;
}
vec2 map(vec3 p){ vec3 q=p-uI.xyz; vec2 o=props(q); U(o, ground(q,uI.w), M_GROUND); return o; }
#elif ISLE==WORLD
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
#elif ISLE==ACT
// ── ชาวบ้านแบบตุ๊กตาไวนิล: เกาะละคน ออกแบบไม่ซ้ำกัน (a.z) · หัวโต แก้มป่อง ตาเม็ดดำ ผมปั้นเป็นก้อนเดียว ──
//    0 สาวเคาน์เตอร์กิลด์ (โบว์แดง+เปีย+แฟ้มเควสต์) · 5 อัศวิน (หมวกเหล็ก+พู่แดง+ดาบ) · 1 พิธีกรซากุระ (มวย+ดอกไม้) · 2 นักเรียนเวท (ผมยาว+แว่น+หนังสือ) · 3 เด็กเห็ด (หมวกเห็ด) · 4 บุรุษไปรษณีย์ (หมวกแก๊ป+กระเป๋า)
int nearV(vec2 q){ vec3 d=vec3(length(q-uV[0].xz),length(q-uV[1].xz),length(q-uV[2].xz)); return d.z<min(d.x,d.y)?2:d.x<d.y?0:1; }
vec3 vloc(vec3 q, int k){ vec3 p=q-uV[k].xyz; p.xz=rot(p.xz,uV[k].w); if(k==1){ p.y/=uVa[k].x; p.xz*=sqrt(uVa[k].x); } return p*(k==1?.92:.86); }
vec2 chibi(vec3 p, vec4 a){
  vec2 r=vec2(1e5,0.); float s=p.x<0.?-1.:1., w=a.y, ax=abs(p.x), z=a.z;
  vec3 f=vec3(ax-.11,p.y,p.z-s*.14*a.x);
  U(r, smin(seg(f,vec3(0.,.085,-.01),vec3(0.,.085,.075),.088),seg(f,vec3(0.,.1,0.),vec3(0.,.27,-s*.07*a.x),.072),.05), V_BOOT);
  float sk=length(p.xz); U(r, smax(rcone(p-vec3(0.,.33,0.),.255,.115,.27),.215-p.y,.05), V_CLOTH);                              // ชุดทรงระฆัง
  float ac=a.w; vec3 up=vec3(.52+.10*sin(iTime*8.)*w,1.0,.18), h=s>0.?vec3(.335,.34,-.14*a.x+.07):vec3(-.335,.34,.14*a.x+.07);
  // ท่ากิจกรรม (a.w จาก villagers.js): 0 ชูแฟ้มเควสต์ · 1 กวาดกลีบซากุระ · 2 ร่ายเวท · 3 เต้น · 4 ชูจดหมาย · 5 มุมดาบ (0 = ปักลง, 1.6 = ชี้หน้า, 2.9 = เงื้อ)
  vec3 kh=vec3(-.30,.60+.24*smoothstep(1.1,2.7,ac),.29);
  if(s<0.){ if(z<.5) h=vec3(-.17,.40+.30*ac,.30); else if(z<1.5) h=vec3(-.02,.46,.34); else if(z<2.5) h=vec3(-.17,.40,.30); else if(z>4.5) h=kh; }
  else { if(z<.5) h=mix(h,vec3(.24,.44+.26*ac,.31),step(.02,ac)); else if(z<1.5) h=vec3(.13,.68,.31); else if(z<2.5) h=mix(h,vec3(.42,.78,.32),ac); else if(z>3.5&&z<4.5) h=mix(h,vec3(.36,.98,.26),ac); else if(z>4.5) h=mix(h,vec3(.10,kh.y-.02,.33),smoothstep(.4,1.4,ac)); }
  if(z>2.5&&z<3.5) h=mix(h,vec3(s*.50,.86+.16*sin(iTime*7.+s*1.57),.16),ac);
  if(s>0.) h=mix(h,up,w);                                                                                 // อุ้มหนังสือ
  U(r, tseg(p,vec3(s*.13,.545,0.),mix(vec3(s*.13,.545,0.),h,.78),.062,.088), V_CLOTH);
  const float HK=1.14; vec3 c=(p-vec3(0.,.92,0.))*HK; ax*=HK;                    // หัวเล็กลงจากเดิม (เจ้าของ: แบ๊วไป) — ทุกอย่างบนหัวคิดในพิกัด c
  float hd=smin(smin(ball(c*vec3(1.01,1.05,1.04),.385)*.95,ball(vec3(ax-.11,c.y+.14,c.z-.12),.150),.12),ball(c-vec3(0.,-.262,.150),.125),.16);                             // กะโหลก + แก้มนิดเดียว (เจ้าของ: แก้มใหญ่เกิน)
  hd=smin(hd,ball(c-vec3(0.,-.075,.378),.030),.05);
  hd=min(hd,ball((vec3(ax,c.yz)-vec3(.395,-.05,.0))*vec3(1.5,1.,1.),.075)*.7);                                               // หูกลม
  U(r, min(hd/HK,ball(p-h,.082)), V_SKIN);
  // ผม: เปลือกหนาเรียบ เว้นหน้าเป็นขอบมน แล้วปัดหน้าม้าก้อนใหญ่
  float hr=smax(ball((c-vec3(0.,.045,-.05))*vec3(1.,1.,.98),.425),-ball((c-vec3(0.,-.20,.42))*vec3(.80,.92,.86),.415),.06);
  float sd=z<.5||z>3.5?-1.:1.; vec3 k=c-vec3(.09*sd,.245,.245); k.xy=rot(k.xy,.30*sd); hr=smin(hr,ball(k*vec3(.60,1.35,1.15),.185)*.68,.09);
  if(z>4.5) hr=ball(c,.28);
  else if(z<.5) hr=smin(smin(hr,ball((c-vec3(0.,-.18,-.20))*vec3(.82,1.,1.),.27)*.85,.10),tseg(vec3(ax,c.yz),vec3(.33,-.12,.10),vec3(.27,-.50+.012*sin(iTime*2.),.20),.085,.05)+.012*sin(c.y*48.),.05);   // บ๊อบ + เปียสองข้าง
  else if(z<1.5) hr=smin(min(hr,ball(c-vec3(0.,.47,-.10),.155)),tseg(vec3(ax,c.yz),vec3(.36,.02,.10),vec3(.35,-.27,.12),.055,.02),.05);
  else if(z<2.5) hr=smin(hr,tseg(vec3(ax,c.yz),vec3(.23,-.05,-.20),vec3(.27,-.62+.02*sin(iTime*2.),-.20),.20,.09),.12);      // ผมยาวสองปอย
  else if(z<3.5) hr=smin(hr,tseg(vec3(ax,c.yz),vec3(.33,-.02,-.02),vec3(.44,-.24,.02),.13,.05),.10);                          // ปลายงอน
  U(r, hr/HK, V_HAIR);
  float ht; vec3 sw=p-kh; sw.yz=rot(sw.yz,-ac); sw.xy=rot(sw.xy,-.30*smoothstep(1.,2.,ac));
  if(z<.5){ vec3 k=c-vec3(0.,.43,-.10); vec3 w2=vec3(abs(k.x)-.17,k.y-.05,k.z); w2.xy=rot(w2.xy,-.35); ht=min(ball(w2*vec3(1.,1.45,1.9),.165)*.52,ball(k,.070)); }   // โบว์แดงใหญ่
  else if(z<1.5){ vec3 k=c-vec3(-.30,.30,.17); float an=atan(k.y,k.x); ht=(length(k*vec3(1.,1.,1.6))-.085-.028*cos(an*5.))*.6; }  // ดอกซากุระติดผม
  else if(z<2.5) ht=length(vec2(abs(length(vec2(ax-.150,c.y+.045))-.105),c.z-.375+.10*ax))-.014;                               // แว่นกลม
  else if(z<3.5){ vec3 k=c-vec3(0.,.17,-.05); k.yz=rot(k.yz,.10); ht=smax(ball(k*vec3(1.,1.22,1.),.52)*.82,-k.y,.07); }        // หมวกเห็ด
  else if(z>4.5){ ht=smax(ball((c-vec3(0.,.035,-.02))*vec3(1.,.96,1.),.462),-ball((c-vec3(0.,-.13,.44))*vec3(.92,.98,.8),.335),.05);        // หมวกเหล็กเปิดหน้า + สันกลาง + บ่าเกราะ + ดาบ
    ht=min(ht,box(c-vec3(0.,.30,.18),vec3(.035,.20,.26),.03)); ht=min(ht,ball((vec3(abs(p.x),p.yz)-vec3(.215,.53,0.))*vec3(1.,1.25,1.),.135)*.9);
    ht=min(ht,max(abs(sw.x)*.8+abs(sw.z)*1.6-.056,abs(sw.y+.42)-.36)*.68); }
  else ht=min(smax(ball(c-vec3(0.,.075,-.05),.445),.20-c.y,.04),max(ball((c-vec3(0.,.205,.17))*vec3(1.,1.,.95),.36),abs(c.y-.20+.25*max(c.z-.3,0.))-.022));   // หมวกแก๊ป
  U(r, ht/HK, V_HAT);
  if(z>4.5){ U(r, tseg(c,vec3(0.,.50,.10),vec3(0.,.56,-.36),.055,.125)/HK, M_RED); U(r, min(box(sw+vec3(0.,.055,0.),vec3(.150,.030,.042),.02),ball(sw-vec3(0.,.14,0.),.047)), M_GOLD); U(r, seg(sw,vec3(0.,-.05,0.),vec3(0.,.12,0.),.028), M_WOOD); }
  if(z>.5&&z<1.5){ vec3 A=vec3(.17,.86,.28), B=vec3(-.12+.26*ac,.09,.60); U(r, seg(p,A,B,.021), M_WOOD); U(r, max(tseg(p,mix(A,B,.80),B,.045,.125)*.8,.03-p.y), M_GOLD); }                    // ไม้กวาด
  if(z>1.5&&z<2.5&&s>0.){ vec3 d=vec3(.05,.27,.12); U(r, tseg(p,h-d*.25,h+d,.024,.013), M_WOOD); U(r, ball(p-h-d*1.12,.052+.045*ac), M_WATER); }                                          // ไม้เท้า + ลูกแก้ว
  if(z>3.5&&z<4.5&&s>0.&&ac>.05) U(r, box(p-h-vec3(0.,.13,.03),vec3(.150,.100,.016)*min(1.,ac*2.),.010), M_WHITE);                                                                       // จดหมาย
  if(z<.5) U(r, box(p-vec3(-.06,.42+.30*ac,.315),vec3(.15,.17,.022),.018), M_WOOD);
  if(z>1.5&&z<2.5) U(r, box(p-vec3(-.06,.42,.315),vec3(.16,.13,.035),.018), M_TINT);
  else if(z>3.5&&z<4.5) U(r, min(box(p-vec3(-.285,.30,.02),vec3(.075,.12,.15),.045),max(abs(dot(p-vec3(0.,.46,0.),vec3(.66,-.75,0.)))-.022,max(sk-.255,abs(p.y-.46)-.18))), M_WOOD);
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
  vec3 q=p-uI.xyz; int k=nearV(q.xz); float b=length(q-uV[k].xyz-vec3(0.,.9,0.))-1.2, o=min(length(q-uV[(k+1)%3].xyz-vec3(0.,.9,0.)),length(q-uV[(k+2)%3].xyz-vec3(0.,.9,0.)))-1.2;
  vec2 r=vec2(max(o,.12),0.);
  if(b>.4) r.x=min(r.x,b); else { vec3 l=vloc(q,k); vec2 c=k!=1?chibi(l,uVa[k]):slime(l,uVa[k]); U(r,c.x*(k!=1?.92:.66),c.y); }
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
    else U(r, rcone(h-vec3(0.,.3,0.),.42,.04,1.5), I_LEAF);
    U(res, r.x*C.w*.85, r.y);
  }
  b=length(p-uDr.xyz)-3.4*uDr.w;
  if(b>.5) res.x=min(res.x,b); else { vec2 d=dragon(dloc(p)); U(res,d.x*uDr.w*.68,d.y); }
  return res;
}
#endif

// ── ฟ้าเช้าสีทอง: ไล่สีเรียบ (air) ใช้ทุกโปรแกรมเป็นสีหมอกระยะไกล → เกาะหลังละลายไปกับฟ้าสีเดียวกันพอดี ──
#define SUNH uSunH   // ทิศดวงอาทิตย์บนขอบฟ้า ตั้งใน scene.js
vec3 air(vec3 rd){
  float y=rd.y, g=.5+.5*dot(normalize(rd.xz+1e-5),SUNH); g*=g*g;
  vec3 hor=mix(lin(vec3(.93,.955,.99)),lin(vec3(1.,.885,.690)),g), mid=mix(lin(vec3(.53,.77,.985)),lin(vec3(.96,.82,.865)),g*g*.85);   // ทอง → ชมพูอ่อน → ฟ้า (ผสมทองกับฟ้าตรงๆ ได้เทา)
  if(y>0.) return mix(mix(hor,mid,smoothstep(0.,.20,y)),lin(vec3(.235,.545,.90)),smoothstep(.12,.70,y));
  vec3 c=mix(hor,mix(lin(vec3(.70,.865,.99)),lin(vec3(1.,.880,.835)),g*g),smoothstep(.0,.17,-y));
  return mix(mix(c,lin(vec3(.46,.745,.985)),smoothstep(.10,.34,-y)),lin(vec3(.25,.585,.94)),smoothstep(.32,.80,-y)); }
#if ISLE==WORLD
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
  float s=max(dot(rd,normalize(vec3(SUNH.x,.075,SUNH.y))),0.);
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
  float l=clamp(log2(512./(size*pxPerUnit))-.5,0.,5.);
  return textureLod(uAtlas, (vec2(mod(cell,4.),floor(cell/4.))+uv)/vec2(4.,2.), l);
}

vec3 cabOf(float i){ return i<.5?vec3(.20,.82,.98):i<1.5?vec3(1.,.40,.80):i<2.5?vec3(.60,.42,1.):vec3(1.,.79,.22); }

#if ISLE<WORLD
float ln(float d, float w, float ppu){ float a=1.2/ppu; return smoothstep(w+a,w-a,d)*clamp(2.*w*ppu-.5,0.,1.); }   // เส้นกว้าง w ขอบนุ่มเท่าพิกเซล
// จุดกลมกระจายในช่อง 3 มิติ (<0 = ในจุด) — ใช้กับพุ่มดอก/หมวกเห็ด/ใบไม้ ลายเลยเป็นวงกลมชุดเดียวกันทั้งโลก
float dots(vec3 p){ vec3 i=floor(p); float h=hash2(i.xy+i.z*17.); return length(fract(p)-.5-.22*(vec3(h,fract(h*37.),fract(h*91.))-.5))-(h>.25?.20+.14*fract(h*53.):-1.); }
vec3 bricks(vec2 u, vec2 sz, float w, float ppu){                                                                  // x = ร่องปูน, y = สุ่มต่อก้อน, z = ขอบบนรับแสง
  u/=sz; float row=floor(u.y); u.x+=.5*mod(row,2.)+.13*hash2(vec2(row,3.)); vec2 i=vec2(floor(u.x),row), f=(fract(u)-.5); vec2 e=(.5-abs(f))*sz; float d=min(e.x,e.y);
  return vec3(ln(d,w,ppu),hash2(i+17.),ln(abs((.5-f.y)*sz.y-w*2.2),w*.8,ppu)*step(w,e.x)); }
vec2 cobble(vec2 u){ vec2 i=floor(u), f=fract(u); float a=9., b=9., id=0.;                                           // หินปูทางมน: x = ห่างขอบ, y = สุ่มต่อก้อน
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float h=hash2(i+g); vec2 o=g+.5+.34*(vec2(h,fract(h*47.3))-.5)*2.-f; float d=length(o); if(d<a){ b=a; a=d; id=h; } else b=min(b,d); }
  return vec2(b-a,id); }
#endif

vec3 material(float id, vec3 p, vec3 n, float ppu, vec3 bg, out vec3 emi, out float gl){
  // ★ ออกทางเดียว + อ่าน atlas จุดเดียว — return กลางทาง/อ่านภาพหลายจุดทำให้ D3D คอมไพล์ช้า
  emi=vec3(0.); gl=.12; vec3 o=vec3(.8); float m=id; vec4 at=vec4(-1.,0.,0.,.6); vec2 am=vec2(1.,0.);   // at = ช่อง,uv,ขนาด · am = คูณสีพื้น,แสง
#if ISLE==AIR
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
#elif ISLE==ACT
  vec3 q=p-uI.xyz;
  if(m<2.5) o=lin(vec3(1.,.97,.90));
  else if(m<3.5) o=lin(vec3(.62,.40,.24));
  else if(m<4.5) o=lin(vec3(.36,.78,.40));
  else if(m<6.5) o=TINT;
  else if(m<8.5){ gl=.2; o=lin(vec3(.93,.22,.25)); }
  else if(m<9.5){ gl=.7; o=lin(vec3(1.,.79,.30)); }
  else if(m<25.5){ gl=1.; o=lin(vec3(.55,.80,1.)); emi=o*.4; }
  else { int k=nearV(q.xz); vec3 l=vloc(q,k); vec3 hc=uVh[k], oc=uVo[k]; float z=uVa[k].z; gl=.30; float bl=fract(iTime*.23+float(k)*.31)>.965?.12:1.;      // ชาวบ้าน/สไลม์
    if(m<28.5){ o=mix(lin(vec3(.93,.66,.52)),lin(vec3(1.,.82,.68)),smoothstep(-.5,.5,n.y)); gl=.14; l=(l-vec3(0.,.92,0.))*1.14+vec3(0.,.955,0.); vec2 e=vec2(abs(l.x)-.148,l.y-.915);
      if(l.y>.55&&l.z>.05&&abs(l.x)<.36){
        // หน้าเข้มแบบอนิเมะ: เปลือกตาคมเฉียงขึ้น ม่านตาสี คิ้วหนา แก้มแดงนิดเดียว
        float lid=e.y-(z<.5?.058:.045)-(z<4.5?.06:.17)*e.x+1.6*e.x*e.x, hap=step(.4,uVa[k].y), act=step(.5,uVa[k].w)*step(4.5,z); vec3 ink=lin(vec3(.10,.055,.09));
        o=mix(o,lin(vec3(.98,.52,.44)),.20*smoothstep(.09,.02,length((e-vec2(.075,-.125))*vec2(.8,1.25))));
        float in1=smoothstep(1.05,.95,length(e/vec2(.064,.088*bl)))*smoothstep(.004,-.004,lid);
        vec3 ir=z<.5?lin(vec3(.18,.42,.72)):z<1.5?lin(vec3(.62,.16,.30)):z<2.5?lin(vec3(.12,.46,.42)):z<3.5?lin(vec3(.60,.24,.12)):z<4.5?lin(vec3(.45,.26,.10)):lin(vec3(.13,.32,.62));
        vec2 ie=e+vec2(.007,.004); vec3 ey=mix(vec3(.95),mix(ir*.35,ir*1.35,smoothstep(.03,-.06,ie.y)),smoothstep(1.06,.94,length(ie/vec2(.043,.074)))); ey=mix(ey,ink,smoothstep(1.1,.9,length(ie/vec2(.020,.036))));
        o=mix(o,ey,in1); o=mix(o,vec3(1.),in1*smoothstep(.019,.012,length(ie-vec2(l.x>0.?-.016:.016,.026))));
        o=mix(o,ink,smoothstep(.005,-.002,max(abs(lid)-.0125*(1.-.5*step(e.x,-.03)),abs(e.x-.006)-.070)));                   // ขนตาบน
        o=mix(o,hc*.26,smoothstep(.005,-.003,max(abs(e.y-.124-((z<4.5?-.06:.07)+.30*act)*e.x+2.2*e.x*e.x)-.016*(1.1-4.*abs(e.x)),abs(e.x)-.070)));   // คิ้ว
        float mt=max(abs(l.y-.776-4.2*l.x*l.x*(1.-act)-.07*l.x)-.0085,abs(l.x)-.056); if(hap+act>.5) mt=max(length(vec2(l.x,(l.y-.802)*.85))-.056,l.y-.802); o=mix(o,lin(vec3(.46,.13,.14)),smoothstep(.006,.0,mt)); }
      emi=o*.06; }
    else if(m<29.5){ gl=.55; o=hc*mix(.70,1.15,smoothstep(.70,1.30,l.y)); emi=o*.06; }
    else if(m<30.5){ o=mix(oc,lin(vec3(1.,.96,.88)),step(l.y,.262)*step(length(l.xz),.30)); o=mix(o,lin(vec3(1.,.96,.88)),smoothstep(.012,.0,abs(l.y-.555+.45*abs(l.x))-.022)*step(.05,l.z)*step(abs(l.x),.14));
      if(z<.5) o=mix(o,lin(vec3(1.,.97,.92)),step(l.y,.47)*step(abs(l.x),.145)*step(.03,l.z));                       // ผ้ากันเปื้อนสาวกิลด์
      if(z>4.5){ gl=.9; o=mix(lin(vec3(.74,.80,.90)),oc,step(abs(l.x),.15)*step(l.y,.52)); o=mix(o,lin(vec3(1.,.80,.34)),step(abs(abs(l.x)-.15),.016)*step(l.y,.52)); } }   // ชายชุด + ปกเสื้อครีม
    else if(m<31.5){ gl=.45; o=lin(vec3(.47,.30,.22)); }
    else if(m<32.5){ gl=.35; vec3 c=l-vec3(0.,.955,0.);
      if(z<.5) o=lin(vec3(.95,.26,.32));
      else if(z>4.5){ gl=1.6; o=mix(lin(vec3(.60,.67,.80)),lin(vec3(.93,.96,1.)),smoothstep(-.4,.8,n.y)); emi=o*.05; o=mix(o,lin(vec3(1.,.80,.34)),smoothstep(.010,0.,abs(length((c.xy-vec2(0.,-.11))*vec2(.92,.98))-.315)-.020)*step(.1,c.z)); }
      else if(z<1.5) o=mix(lin(vec3(1.,.95,.92)),lin(vec3(1.,.72,.30)),smoothstep(.035,.025,length(c.xy-vec2(-.30,.30))));
      else if(z<2.5) o=lin(vec3(.95,.72,.30));
      else if(z<3.5){ vec2 u=vec2(atan(c.x,c.z)*1.05,c.y*2.6); u.x+=.5*mod(floor(u.y),2.); vec2 f=fract(u)-.5; o=mix(lin(vec3(.96,.42,.38)),lin(vec3(1.,.95,.88)),smoothstep(.25,.21,length(f*vec2(1.,.85)))*step(.21,c.y)); if(c.y<.19) o=lin(vec3(1.,.93,.84)); }
      else o=mix(oc*.85,lin(vec3(.36,.24,.22)),step(c.y,.235)); }
    else { gl=1.9; float cr=1.-clamp(dot(n,normalize(uRo-p)),0.,1.);                  // เยลลี่: ขอบเข้ม กลางใสสว่าง ฐานรับแสงทะลุ
      o=mix(oc*.92,mix(oc,vec3(1.),.42),smoothstep(.55,.0,l.y)*.8); o=mix(o,oc*oc*1.05,.45*smoothstep(.45,.95,cr)); emi=mix(oc,vec3(1.),.25)*.24*(1.-.6*cr);
      float wl=length((l-vec3(-.15,.47,.26))*vec3(1.,1.6,1.)); o=mix(o,vec3(1.),.9*smoothstep(.075,.055,wl)); emi+=.35*smoothstep(.075,.055,wl);
      if(l.z>0.){ vec2 e=vec2(abs(l.x)-.135,l.y-.285); o=mix(o,lin(vec3(1.,.45,.52)),.50*smoothstep(.065,.03,length((e-vec2(.080,-.075))*vec2(.8,1.3))));
        float a=smoothstep(1.08,.94,length(e/vec2(.040,.066*bl))); if(uVa[k].y>.5) a=smoothstep(.006,-.004,max(abs(abs(e.y)-.55*(e.x+.045))-.013,abs(e.x)-.045)); a=max(a,smoothstep(.006,0.,max(abs(length(vec2(l.x,l.y-.250))-.040)-.010,l.y-.247))); o=mix(o,lin(vec3(.07,.05,.13)),a); emi*=1.-a;
        o=mix(o,vec3(1.),smoothstep(.021,.014,length(e-vec2(l.x>0.?-.010:.010,.027)))*step(.5,bl)*step(uVa[k].y,.5)); } } }
#elif ISLE==WORLD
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
    vec3 g=mix(lin(GA),lin(GB),.75*smoothstep(.25,.75,noise2(q.xz*.45+7.)));                                         // หญ้า = 3 เฉดของเกาะตัวเอง ไล่นุ่มผืนใหญ่ ไม่มีลายจุกจิก
    g=mix(g,lin(GC),.55*smoothstep(.50,.62,noise2(q.xz*.62+21.))*step(q.y,.05));
    g=mix(g,lin(GB)*1.06,.55*smoothstep(R-.9,R-.1,r));
    { float wv=sin(dot(q.xz,vec2(.75,.5))*.9-iTime*1.1+1.6*noise2(q.xz*.5)); g=mix(g,lin(GB)*1.08,.20*smoothstep(.3,1.,wv)); }
    g=mix(g,lin(GB)*1.05,.7*smoothstep(.05,.40,q.y));
    { vec2 i=floor(q.xz/.58); float h=hash2(i+float(ISLE)*7.); if(q.y>.05&&h>.12&&h<.42&&q.y>.215+.36*(h-.12)){          // หัวดอกไม้ 3 มิติ: ใช้แค่ 2 สีของเกาะ
        vec3 fc=h<.27?lin(FA):lin(FB); g=mix(fc,lin(vec3(1.,.76,.24)),smoothstep(.30,.40,q.y-.30-.36*(h-.12)+.33)*step(.5,fract(h*31.))); g*=.86+.2*n.y; } }
    if(n.y>.6){
      float pl=length((q.xz-PAVE.xy)/PAVE.zw)+.035*sin(q.x*3.)*sin(q.z*3.);
      { vec2 c=q.xz*1.35, i=floor(c); float h=hash2(i+float(ISLE)*13.+5.); vec2 f=(fract(c)-.5-.45*(vec2(fract(h*71.),fract(h*131.))-.5))/1.35; float a=atan(f.y,f.x)+h*20., rr=length(f), sz=.075+.035*fract(h*17.);
        if(h>.52&&pl>1.12&&noise2(i*.31+float(ISLE)*1.7)>.60){ vec3 fc=h<.74?lin(FB):lin(FA); float aa=1.3/ppu;                    // ดอกไม้แบนเป็นหย่อม
          g=mix(g,g*.72,.6*smoothstep(sz*1.5,sz*.5,length(f-vec2(.02,-.02)))); g=mix(g,fc,smoothstep(aa,-aa,rr-sz*(.72+.30*cos(a*5.)))); g=mix(g,lin(vec3(1.,.70,.18)),smoothstep(aa,-aa,rr-sz*.34)); } }
#if ISLE==FEST
      vec3 bk=bricks(q.xz,vec2(1.05,.26),.012,ppu); vec3 st=mix(lin(SA),lin(SB),bk.y); st=mix(st,lin(vec3(.48,.32,.24)),bk.x);                                       // ชานไม้งานเทศกาล
#elif ISLE==CASTLE
      vec3 bk=bricks(rot(q.xz,.785),vec2(.62),.018,ppu); vec3 st=mix(lin(SA),lin(SB),step(.45,bk.y)); st=mix(st,lin(SA)*.62,bk.x);        // ลานหินสถาบัน
#else
      vec2 cb=cobble(q.xz*2.0); vec3 st=mix(lin(SA),lin(SB),cb.y); st=mix(lin(SA)*.62,st,mix(.80,smoothstep(.03,.16+1.5/ppu,cb.x),smoothstep(9.,22.,ppu)));   // หินปูทางแบบเดียวกันทุกเกาะ ต่างแค่สี
#endif
      g=mix(g,g*.86,smoothstep(1.10,1.03,pl)); g=mix(g,st,smoothstep(1.02,.98,pl));
#if ISLE==WORDS
      { vec2 u=ISLE==HOME?(q.xz-vec2(0.,-3.45))/vec2(1.75,.72):ISLE==WORDS?(q.xz-vec2(-1.45,1.72))/vec2(1.30,.86):(q.xz-vec2(-2.85,1.55))/vec2(.95); float so=smoothstep(1.06,.98,pow(pow(abs(u.x),4.)+pow(abs(u.y),4.),.25)); g=mix(g,mix(lin(vec3(.50,.32,.24)),lin(vec3(.66,.45,.32)),.5+.5*sin(q.z*14.)),so*(ISLE==MARKET?.0:1.)); }   // ดินแปลงปลูก
#endif
    }
    float tt=clamp(-q.y/(.95*R),0.,1.);
    vec3 d=mix(lin(KA),mix(lin(KA),lin(KB),.35),smoothstep(.05,.40,tt)); d=mix(d,lin(KB),smoothstep(.28,.90,tt));
    d*=.88+.18*smoothstep(-.3,.5,sin(q.y*3.4+.7*sin(an*3.)));                                                          // ชั้นหินจางๆ
    o=mix(d, g, grass); emi=lin(KB)*.14*smoothstep(.35,.95,tt)*(1.-grass);
  }
  else if(m<2.5) o=lin(vec3(1.,.965,.91));  // ขาวครีม
  else if(m<3.5){ gl=.05; vec2 u=abs(n.y)>.6?q.xz:vec2(abs(n.x)>abs(n.z)?q.z:q.x,q.y); float pk=floor(u.x/.24), h=hash2(vec2(pk,2.)), gr=noise2(vec2(u.x*26.,u.y*2.6+h*9.));   // ไม้: แผ่นกระดาน + เสี้ยน
    o=lin(vec3(.76,.54,.35))*(.90+.16*h); o*=1.-.09*smoothstep(.45,.75,gr)*smoothstep(14.,34.,ppu); o=mix(o,o*.55,ln(abs(fract(u.x/.24+.5)-.5)*.24,.010,ppu)); }
  else if(m<4.5||m>39.5&&m<40.5){ gl=.04; float k=.5+.5*n.y; o=mix(lin(LA),lin(LB),smoothstep(.15,1.,k+.30*(noise2(q.xz*1.7+q.y*1.4)-.5)));      // ใบไม้: ไล่สองเฉดนุ่มๆ + ปุยใบบางๆ
    float dt=dots(q*(m>39.5?3.4:2.1)); if(m<39.5) o=mix(o,o*1.13+.012,.7*smoothstep(.06,-.10,dt)*smoothstep(6.,20.,ppu));      // กระจุกใบกลมๆ จางๆ
    else { vec3 c=q*3.4; o=mix(o,mix(lin(FA),lin(FB),step(.6,hash2(floor(c.xy)+floor(c.z)*17.+3.)))*(.86+.18*k),smoothstep(.03,-.03,dt)); } }      // พุ่มดอก = ดอกกลม
  else if(m<6.5) o=lin(TINT);
  else if(m<7.5) o=lin(vec3(.24,.19,.34));
  else if(m<8.5){ gl=.3; o=lin(vec3(.88,.36,.31)); emi=o*.06; }
  else if(m<9.5){ gl=.7; o=lin(vec3(.98,.78,.36)); }
  else if(m<10.5){ o=mix(lin(vec3(.93,.80,.70)),lin(vec3(1.,.945,.85)),smoothstep(-.1,1.6,q.y));                      // ผนังปูน + อิฐโผล่เป็นหย่อม
    vec2 u=vec2(abs(n.x)>abs(n.z)?q.z:q.x,q.y); vec3 b=bricks(u,vec2(.44,.22),.014,ppu); float ex=smoothstep(.70,.68,q.y); o=mix(o,mix(lin(KA)*.92,lin(KA),b.y),ex); o=mix(o,o*.72,b.x*ex); o=mix(o,o*.74,ln(abs(q.y-.70),.022,ppu)); }                       // ผนังครีม โคนอุ่น
#if ISLE==GUILD
  else if(m<11.5){ at=q.x>.9?vec4(1.,(q.x-2.55)/1.76+.5,.5-(q.y-1.95-.05*sin(iTime*1.1))/1.76,1.76):vec4(0.,(q.x+1.85)/1.60+.5,.5-(q.y-2.95)/1.28,1.6); am=vec2(.62,.40); }
#elif ISLE==QUEST
  else if(m<11.5){ vec3 k=q-vec3(2.35,0.,1.05); k.xz=rot(k.xz,.22); bool ch=q.x>.8; at=ch?vec4(3.,k.x/.76+.5,.5-(q.y-.70)/.76,.76):vec4(2.,(q.x+1.75)/1.36+.5,.5-(q.y-1.59)/1.36,1.36); am=vec2(.62,.40); }
#endif
  else if(m<12.5){
#if ISLE==HOME
    o=mix(lin(vec3(.93,.50,.22)),lin(vec3(1.,.70,.34)),smoothstep(0.,.6,q.y)); }                                       // ฟักทอง
#else
    emi=lin(vec3(1.,.45,.28))*.5; o=lin(vec3(.96,.42,.33)); }
#endif
  else if(m<13.5){ emi=lin(vec3(1.,.80,.46))*.55; o=lin(vec3(1.,.87,.62)); }
#if ISLE==WORDS
  else if(m<14.5){ gl=.2; vec3 u=(q-BOOKS)/1.35; float right=step(.12,u.x);
    vec2 c=right<.5?vec2(-.36,2.02+.04*sin(iTime*1.3)):vec2(.56,1.76-.04*sin(iTime*1.3));
    vec2 uv=vec2(sign(n.z)*(u.x-c.x)/.70+.5,.5-(u.y-c.y)/.70);
    if(abs(n.z)<.6||abs(uv.x-.5)>.5||abs(uv.y-.5)>.5) o=vec3(.97); else at=vec4(6.+right,uv,.95); }
#elif ISLE==HOME
  else if(m<14.5){ vec2 u=vec2(abs(q.x+.25),q.y-2.18)/1.28; o=vec3(.97);                                             // ป้ายรูปซองจดหมาย
    float e=min(abs(u.y-(-.06+.72*u.x)),max(abs(u.x-.43),0.)); e=min(e,abs(abs(u.y)-.30)); o=mix(lin(vec3(.88,.36,.31)),o,smoothstep(.022,.034,e));
    o=mix(o,lin(vec3(.88,.36,.31)),step(length(vec2(u.x,u.y+.05)),.085)); }
#endif
#if ISLE==WORDS
  else if(m<15.5){ float y=(q.y/1.35)/.32, i=clamp(floor(y),0.,3.), f=abs(y-i-.5);                                     // กองหนังสือ: หยก/ครีม/ทอง
    vec3 c=i<.5?QB:i<1.5?QC:i<2.5?QA:vec3(.30,.72,.46);
    o=f<.30&&(n.x>.5||n.z<-.5) ? lin(vec3(1.,.95,.86)) : lin(c); }
#endif
  else if(m<16.5){ gl=.7; float v=.5*noise2(q.xz*3.+iTime*.5); o=mix(lin(vec3(.36,.74,.96)),lin(vec3(.66,.91,1.)),smoothstep(.1,.4,v)); emi=o*.24; }
  else if(m<17.5){ gl=.05; o=mix(lin(vec3(.80,.76,.84)),lin(vec3(.985,.94,.88)),smoothstep(-.2,3.2,q.y));
#if ISLE==CASTLE
    if(abs(n.y)<.7){ vec2 u=vec2(abs(n.x)>abs(n.z)?q.z:q.x,q.y); vec3 b=bricks(u,vec2(.62,.31),.013,ppu); o*=.96+.06*b.y; o=mix(o,o*.80,b.x*.8); o=mix(o,vec3(1.),b.z*.35);                     // หินก่อปราสาท + เถาวัลย์
      float iv=.95+.35*sin(u.x*2.1+1.)-q.y+.5*noise2(u*2.5); vec2 cb=cobble(u*6.5); o=mix(o,mix(lin(LA),lin(LB),cb.y)*(.80+.24*smoothstep(.02,.35,cb.x)),smoothstep(.0,.04+1./ppu,iv+.30*(cb.y-.5))); }        // เถาวัลย์คลุมเฉพาะโคนผนัง
#endif
  }            // หินอุ่น โคนอมม่วง
  else if(m<18.5){ o=lin(vec3(1.,.86,.48)); emi=o*(.55+.15*sin(iTime*1.6)); }
  else if(m<19.5) o=lin(vec3(.86,.66,.45));                                                                             // หน้าลิ้นชัก
  else if(m<20.5){ o=lin(vec3(1.,.97,.90));
    if(ISLE==GUILD){ gl=2.2; o=mix(lin(vec3(.62,.74,.92)),lin(vec3(.95,.98,1.)),step(0.,n.x)); emi=vec3(.55,.80,1.)*.16; }                      // ใบดาบ
    if(ISLE==STUDIO){ vec2 u=(q.xz-vec2(2.7,2.1)); u=rot(u,.18); float l=step(.40,abs(fract(u.y*4.2)-.5)); o=mix(o,lin(vec3(.80,.72,.70)),l*.55*step(.16,abs(u.x))*step(abs(u.x),1.32)*step(.5,n.y)); } }
#if ISLE==FEST
  else if(m<21.5){ vec2 u=(q.xy-vec2(-2.2,0.))/1.12, uv=vec2(fract(u.x/.73+.5),  .5-(u.y-1.84)/.60); at=vec4(4.,uv,.7); }
#elif ISLE==STUDIO
  else if(m<22.5){ vec2 uv=vec2((q.x+.55)/1.96+.5,.5-(q.y-1.12)/1.24); at=vec4(5.,uv,1.8); am=vec2(.5,.5); }
#endif
  else if(m<23.5){ vec3 c=ISLE==FEST?lin(vec3(.90,.26,.36)):lin(TINT); bool tw=ISLE==GUILD&&q.x>.9; if(tw) c=lin(vec3(.30,.20,.80)); float hh=tw||ISLE==CASTLE?smoothstep(4.,7.4,q.y):smoothstep(1.6,4.6,q.y);   // หลังคา: ไล่สีสว่างขึ้นยอด + แถวกระเบื้องจางมาก
    o=mix(c*.82,mix(c,vec3(1.),.24),hh);
    if(ISLE==MARKET){ vec3 d=q-vec3(-.75,2.42,-1.05); gl=.6; d.xz=rot(d.xz,-.42); vec2 u=vec2(atan(d.x,d.z)*3.82,asin(clamp(d.y/1.9,0.,1.))*6.); vec2 i=floor(u), f=fract(u)-.5; float h=hash2(i); o=mix(o,lin(vec3(1.,.86,.42)),smoothstep(.02,-.02,length(f*vec2(max(.15,cos(u.y/6.)),1.))-.13)*step(.66,h)); emi=o*.12; o=mix(o,lin(vec3(1.,.80,.36)),ln(abs(abs(d.x)-.50),.06,ppu)*step(-.25,d.z)); }   // โดมดาวทอง
    else { float U=abs(n.x)>abs(n.z)?q.z:q.x, V=q.y/.30, rw=floor(V), h=hash2(vec2(floor(U/.34+.5*mod(rw,2.)),rw)); vec2 f=vec2(abs(fract(U/.34+.5*mod(rw,2.))-.5)*.34,fract(V)*.30); float e=f.y-.17+sqrt(max(.0289-f.x*f.x,0.));   // กระเบื้องเกล็ดปลา
      o*=.95+.10*h; o=mix(o,o*.62,ln(abs(e),.016,ppu)*.8); o*=mix(1.,.90+.16*smoothstep(.0,.30,f.y),smoothstep(8.,20.,ppu)); } }
  else if(m<24.5){ float k=.5+.5*n.y; o=mix(lin(vec3(.92,.42,.62)),lin(vec3(1.,.76,.85)),smoothstep(.15,.95,k+.35*(noise2(q.xz*1.6+q.y*1.3)-.5))); emi=o*.10; }
#if ISLE==QUEST
  else if(m<27.5){ vec3 y=(q-vec3(1.05,0.,-1.75))/1.15-vec3(0.,.62,0.); y.xz=-y.xz; o=mix(lin(vec3(1.,.93,.78)),lin(vec3(.38,.72,.90)),smoothstep(-.22,-.10,y.y)); gl=.4;             // ลูกมังกรหลับ
    vec2 e=vec2(abs(y.x-.52)-.15,y.y-.04); if(y.z<-.44&&y.x>.2) o=mix(o,lin(vec3(.10,.22,.28)),smoothstep(.02,.008,max(abs(length(e)-.055),e.y))); }
#endif
#if ISLE==STUDIO
  else if(m<26.5){ vec3 u=q-vec3(-.55,1.55,-1.2); float big=step(length(u.xz),2.95)*step(1.9,q.y); 
    float la=acos(clamp(normalize(u).y,-1.,1.)), az=atan(u.x,u.z)/6.2832, r2=la<.72?0.:la<1.12?6.:9., L=r2<.5?0.:r2<7.?.92:1.36;                      // จุดขาวเรียงสวย: ยอด 1 · วงกลาง 6 · วงล่าง 9
    float sx=r2<.5?la:length(vec2((fract(az*r2+(r2>7.?.5:.0))-.5)*6.2832/r2*sin(la),la-L)); o=mix(lin(TINT)*.86,mix(lin(TINT),vec3(1.),.10),smoothstep(1.4,.2,la));
    o=mix(o,lin(vec3(1.,.95,.88)),smoothstep(.012,-.012,sx-(r2<.5?.30:r2<7.?.17:.13))); if(n.y<-.4) o=lin(vec3(1.,.90,.82)); }
#elif ISLE==CASTLE
  else if(m<27.5) o=mix(lin(TINT),vec3(1.),.06);
#endif
  else if(m<41.5){ float i=floor((q.x+1.45)/.44+.5), k=floor((q.z-1.72)/.44+.5); o=lin(i<-1.5?vec3(1.,.34,.34):i<-.5?vec3(1.,.62,.22):i<.5?vec3(1.,.86,.28):i<1.5?vec3(1.,.55,.76):vec3(.68,.46,.96)); o*=.90+.12*n.y; gl=.25; }   // ทิวลิป: แถวละสีเหมือนรุ้ง
  else { gl=.22; o=lin(m<42.5?QA:m<43.5?QB:m<44.5?QC:QD);
#if ISLE==STUDIO||ISLE==QUEST
    if(n.y>-.3&&(ISLE==QUEST?m>42.5:m<44.5))o=mix(o,lin(vec3(1.,.95,.88)),smoothstep(.03,-.03,dots(q*(ISLE==QUEST?4.6:2.7)))*step(.1,n.y));                       // จุดขาวบนหมวกเห็ดเล็ก
#endif
#if ISLE==QUEST
    if(m<42.5) o=mix(lin(vec3(.92,.52,.12)),o,smoothstep(-.3,.8,n.y));
#endif
#if ISLE==MARKET
    emi=o*.28;                                                                                                             // แท่งกราฟเรืองแสง
#endif
  }
#endif
  if(at.x>-.5){ vec3 a=lin(atlas(at.x,at.yz,ppu,at.w).rgb); o=a*am.x; emi=a*am.y; }
  return o;
}

void main(){
  vec3 ww=normalize(uTa-uRo), uu=normalize(cross(ww,vec3(0.,1.,0.))), vv=cross(uu,ww);
  vec2 sp=(2.*(gl_FragCoord.xy+uJit)-iResolution)/iResolution.y-uOff;
  float dz=fract(hash2(gl_FragCoord.xy)+uFr*.618034);        // สุ่มต่างกันทุกเฟรม → TAA เฉลี่ยเป็นเงานุ่ม ไม่เป็นริ้ว
  vec3 ro=uRo, rd=normalize(sp.x*uu+sp.y*vv+uFl*ww);

  // ช่วงรังสีที่มีของจริง → ไม่ต้องเดินผ่านอากาศเปล่า
  float t=1e5, tF=0.;
#if ISLE<WORLD
  { float R=uI.w; vec3 a=(uI.xyz+vec3(-R-.75,-1.05*R-.7,-R-.75)-ro)/rd, b=(uI.xyz+vec3(R+.75,8.,R+.75)-ro)/rd, lo=min(a,b), hi=max(a,b);
    t=max(max(lo.x,lo.y),max(lo.z,.3)); tF=min(hi.x,min(hi.y,hi.z)); }
  if(t>=tF) discard;
#else
#if ISLE==WORLD
  const int NS=1;
#elif ISLE==ACT
  const int NS=3;
#else
  const int NS=8;
#endif
  for(int i=0;i<NS;i++){
#if ISLE==WORLD
    vec4 s=vec4(uKr.xyz+vec3(0.,.98*uKr.w,0.),1.75*uKr.w);
#elif ISLE==ACT
    vec4 s=vec4(uI.xyz+uV[i].xyz+vec3(0.,.9,0.),1.25);
#else
    vec4 s=i<4?vec4(uCl[min(i,3)].xyz,uCl[min(i,3)].w*2.5):i<7?vec4(uIt[clamp(i-4,0,2)].xyz,uIt[clamp(i-4,0,2)].w*3.3):vec4(uDr.xyz,uDr.w*3.4);
#endif
#if ISLE==ACT
    if(uV[i].x>50.) continue;
#endif
    if(s.w<.1) continue;
    vec3 oc=ro-s.xyz; float b=dot(oc,rd), h=b*b-dot(oc,oc)+s.w*s.w;
    if(h>0.&&-b+sqrt(h)>0.){ h=sqrt(h); t=min(t,max(.3,-b-h)); tF=max(tF,-b+h); }
  }
#if ISLE>WORLD
  if(t>=tF) discard;
#endif
#endif
  vec3 bg=sky(ro,rd);

  // ── trace: march → normal(4) → AO(4) → เงา ในลูปเดียว (map เรียกจุดเดียว) ──
  float id=-1., occ=0., sca=1., sh=1., ts=.03+.09*dz, dif=0.;
  int st=0, j=0, steps=0;
  vec3 q=ro+rd*t, p=q, n=vec3(0.);
  int total=t<tF ? uSteps+8+(uShadow==1?32:0) : 0;
  for(int i=0;i<total;i++){
#if ISLE<WORLD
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
#if ISLE<WORLD
        if(id<1.5&&p.y>uI.y+.03) n=normalize(n*.22+vec3(0.,1.,0.));       // หญ้ารับแสงแบบพื้น ไม่ดำเป็นเส้นๆ
#endif
        st=2; j=0; q=p+n*.05; dif=clamp((dot(n,SUN)+.12)/1.12,0.,1.); }
      else q=p+(j==1?vec3(-1.,-1.,1.):j==2?vec3(-1.,1.,-1.):vec3(1.))*.004;
    } else if(st==2){
      float hh=.05+.17*float(j); occ+=max(hh-h.x,0.)*sca; sca*=.72; j++;
      if(j==4){ if(uShadow==0||dif<.01||ISLE==AIR) break; st=3; q=p+n*.04+SUN*ts; }
      else q=p+n*(.05+.17*float(j));
    } else {
      sh=min(sh,.02+9.*h.x/ts); ts+=clamp(h.x*(.65+.5*dz),.035+.05*dz,.9);
      if(sh<.01||ts>9.) break; q=p+n*.04+SUN*ts;
    }
  }
#if ISLE!=WORLD
  if(id<0.) discard;
#endif
  gl_FragDepth = id>=0. ? min(t/300.,.9999) : 1.;

  vec3 col=bg;
  float ppu=.5*iResolution.y*uFl/t;
  if(id>=0.){
    vec3 emi; float gl; vec3 alb=material(id,p,n,ppu,bg,emi,gl);
#if ISLE<WORLD
    { float hi=max(alb.r,max(alb.g,alb.b)), lo=min(alb.r,min(alb.g,alb.b)), sat=(hi-lo)/max(hi,.001);      // ★ รอบ 10 "เข้มขึ้น": ยิ่งมีสียิ่งลึก · ขาว/ครีมเกือบเท่าเดิม
      alb=max(mix(vec3(dot(alb,vec3(.2126,.7152,.0722))),alb,1.+.22*sat),0.)*mix(1.,mix(.66,.92,smoothstep(.35,.75,(min(alb.r,alb.g)-alb.b)/max(hi,.001))),smoothstep(.05,.55,sat)); }
#endif
    float ao=clamp(1.-1.25*occ,0.,1.), m=id;
    sh=clamp(sh,0.,1.); sh=sh*sh*(3.-2.*sh);
#if ISLE<WORLD
    { vec3 s=vec3(1.,.62,1.), v=(uKr.xyz+vec3(0.,.92*uKr.w,0.)-p)*s, d=normalize(SUN*s); float b=dot(v,d);      // เงากระติ๊บ
      if(b>0.&&uShadow==1) sh*=smoothstep(.66,.90+.05*b,length(v-d*b)/uKr.w);
      vec2 f=p.xz-uKr.xz; ao*=1.-.5*exp(-dot(f,f)*2.6)*smoothstep(1.2,0.,abs(uKr.y-p.y));
      for(int i=0;i<3;i++){ vec3 A=uI.xyz+uV[i].xyz; float hh=i!=1?.85:.32, rr=i!=1?.42:.44; vec3 e=vec3(1.,i!=1?.5:1.,1.), z=(A+vec3(0.,hh,0.)-p)*e, c=normalize(SUN*e); float g=dot(z,c);   // เงาชาวบ้าน/สไลม์
        if(g>0.&&uShadow==1) sh*=smoothstep(.85,1.1+.08*g,length(z-c*g)/rr);
        z=p-A; ao*=1.-.45*exp(-dot(z.xz,z.xz)*7.)*smoothstep(.6,0.,abs(z.y)); } }
#endif
    float lt=dif*sh; lt=mix(lt,.94*smoothstep(.16,.40,lt)+.06*lt,.62);          // แสงสองชั้นขอบนุ่ม
#if ISLE==AIR
    if(m>24.5&&m<25.5) lt=smoothstep(-.35,.95,dot(n,SUN))*.9;                   // เมฆ: ไล่แสงนุ่ม ไม่มีขอบเงาแข็ง
#endif
    vec3 amb=mix(lin(vec3(1.,.83,.76)), lin(vec3(.70,.85,1.)), n.y*.5+.5);
    float fre=pow(1.-clamp(dot(n,-rd),0.,1.),3.);
    vec3 shc=mix(lin(vec3(.62,.68,.97)),vec3(1.),lt);          // เงาอมม่วงฟ้า ไม่เทา
    col=alb*(amb*ao*.60*shc+vec3(1.,.895,.70)*.92*lt);
    col+=lin(vec3(1.,.84,.70))*fre*clamp(dot(n,RIM)*.6+.4,0.,1.)*.38*ao;
    col+=gl*pow(clamp(dot(reflect(rd,n),SUN),0.,1.),28.)*sh;
    col+=emi;
#if ISLE<WORLD
    if(m<1.5&&n.y>.6&&uPuff.z<1.){ float w=length(p.xz-uPuff.xy); col=mix(col,vec3(1.),.75*(1.-uPuff.z)*smoothstep(.22,.0,abs(w-.6-2.*sqrt(uPuff.z)))); }
    if(uHi.w>0.){ float g=1.-smoothstep(uHi.w*.80,uHi.w,length((p-uHi.xyz)*vec3(1.,.8,1.))), pu=.5+.5*sin(iTime*4.);   // ตัวที่ชี้: สว่าง+ขอบเรืองสี · รอบข้างหรี่ลง
      col=mix(col*mix(vec3(1.),vec3(.66,.68,.84),uHiA), col*(1.+.20*uHiA)+uHiCol*(.05+(1.25+.35*pu)*fre*(.2+.8*uHiA)), g);
      float rr=length(p.xz-uHi.xz)/uHi.w, on=step(.8,n.y)*step(m,1.5);
      col+=(uHiCol*.8+vec3(1.,.85,.45)*.35)*uHiA*on*(smoothstep(.07,.0,abs(rr-.80-.03*pu))+.35*smoothstep(.04,.0,abs(rr-.93))*step(.5,fract(atan(p.z-uHi.z,p.x-uHi.x)*2.546+iTime*.35))); }
#endif
#if ISLE==ACT
    col*=mix(vec3(1.),vec3(.80,.82,.92),uHiA);
#endif
    { float hz=1.-exp(-.010*max(t-uDist-3.,0.)); hz=1.-(1.-hz)*(1.-.62*smoothstep(-6.5,-17.,p.y)); col=mix(col,air(rd),min(hz,.86)); }   // หมอกอากาศ: ไกล/ต่ำ = ละลายเข้าฟ้า
  }

#if ISLE==WORLD
  // ละอองแสง
  vec2 g=gl_FragCoord.xy/iResolution.y*16.+vec2(0.,-iTime*.22), gi=floor(g), gf=fract(g)-.5; float r=hash2(gi);
  if(r>.985){ vec2 o=vec2(hash2(gi+3.1),hash2(gi+7.7))-.5; col+=lin(vec3(1.,.96,.76))*smoothstep(.07,0.,length(gf-o*.7))*(.5+.5*sin(iTime*1.8+r*400.))*.7; }
#endif

  // tone: เส้นตรงจนถึง .75 แล้วค่อยโค้ง — ACES ทำให้พาสเทลซีดเทา (เจอในต้นแบบ)
  vec3 ov=max(col-.82,0.); col=min(col,.82)+.18*(1.-exp(-ov/.18));
  col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.17);
  col=max(col,0.); col=mix(col*12.92, 1.055*pow(col,vec3(1./2.4))-.055, step(.0031308,col));
  col+=(hash2(gl_FragCoord.xy)-.5)/255.;
  float ink=id<0.?0.:1.;                                   // alpha = วาดเส้นขอบไหม (หญ้า ดอกไม้ น้ำ เมฆ ไม่มีเส้น)
#if ISLE<WORLD
  if(id<1.5&&p.y>uI.y+.03||id>15.5&&id<16.5) ink=0.;
#elif ISLE==AIR
  if(id>24.5&&id<25.5) ink=0.;
#endif
#if ISLE==ACT
  ink*=.75;                                                                    // ตัวละครขยับเอง: บอก TAA ให้เชื่อเฟรมใหม่มากกว่า ไม่งั้นหน้าเบลอ
#elif ISLE==WORLD
  if(id>-.5&&id<1000.) ink*=.75;
#endif
  fragColor=vec4(col, ink);
}`;

export const WORLD = 20, AIR = 21, ACT = 22;   // ACT = ชาวบ้าน+สไลม์ วาดซ้ำทีละเกาะด้วยโปรแกรมเดียว
export const fragFor = (k) => `#version 300 es\n#define ISLE ${k}\n${BODY}`;

// ── ขั้นหลังวาดฉาก: INK (เส้นขอบ) → TAA (รวมหลายเฟรม+ขยายเต็มจอ) → GLOW/RAYS (แสงฟุ้ง ลำแสง) → POST (คมชัด+เกรดสี) ──
// เส้นขอบเฉพาะเงาร่าง: ความลึกต้องกระโดดจริง (ไม่ใช่รอยพับในตัว) · ย้อมด้วยสีของของชิ้นนั้นเอง · alpha จากฉาก = วาดเส้นไหม
export const INK = `#version 300 es
precision highp float;
uniform sampler2D uTex, uDepth; out vec4 o;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(uTex,0)-1; vec4 c=texelFetch(uTex,p,0); float d0=texelFetch(uDepth,p,0).r, e=0.;
  if(d0<.99&&c.a>.5) for(int i=0;i<4;i++){ ivec2 a=i==0?ivec2(1,0):i==1?ivec2(0,1):i==2?ivec2(1,1):ivec2(1,-1);
    float l=texelFetch(uDepth,clamp(p+a,ivec2(0),m),0).r+texelFetch(uDepth,clamp(p-a,ivec2(0),m),0).r-2.*d0; e=max(e,smoothstep(.045,.11,l/max(d0,.001))); }
  o=vec4(mix(c.rgb,c.rgb*c.rgb*vec3(.72,.66,.86),e*.55*smoothstep(.34,.12,d0)*(1.-smoothstep(.70,.88,min(c.r,min(c.g,c.b))))),c.a);
}`;

// TAA + ขยายภาพ: ทุกเฟรมเลื่อนจุดเก็บตัวอย่างนิดเดียว แล้วสะสมลงภาพเต็มความละเอียดจอ (หมุนกล้องก็ตามตำแหน่งเดิมในโลกได้จากความลึก)
export const TAA = `#version 300 es
precision highp float;
uniform sampler2D uTex, uDepth, uHist; uniform vec2 uOut, uJit, uOff, pOff; uniform float uN, uFl;
uniform vec3 uRo, uUu, uVv, uWw, pRo, pUu, pVv, pWw; out vec4 o;
vec3 Y(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
vec3 I(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
vec3 hist(vec2 uv){                                                   // Catmull-Rom 5 จุด: เลื่อนภาพแล้วไม่เบลอสะสม
  vec2 p=uv*uOut, t1=floor(p-.5)+.5, f=p-t1, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, a=(t1-1.)/uOut, b=(t1+w2/w)/uOut, c=(t1+2.)/uOut;
  vec4 s=vec4(textureLod(uHist,b,0.).rgb,1.)*w.x*w.y; s+=vec4(textureLod(uHist,vec2(b.x,a.y),0.).rgb,1.)*w.x*w0.y; s+=vec4(textureLod(uHist,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w.y;
  s+=vec4(textureLod(uHist,vec2(c.x,b.y),0.).rgb,1.)*w3.x*w.y; s+=vec4(textureLod(uHist,vec2(b.x,c.y),0.).rgb,1.)*w.x*w3.y; return max(s.rgb/s.a,0.); }
void main(){
  vec2 sz=vec2(textureSize(uTex,0)), uv=gl_FragCoord.xy/uOut, q=uv*sz-uJit-.5; ivec2 b=ivec2(floor(q+.5)), mx=ivec2(sz)-1;
  float up=clamp(uOut.x/sz.x,1.,2.), W=0., wm=0., dm=1., act=0.; vec3 A=vec3(0.), m1=A, m2=A;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 t=clamp(b+ivec2(x,y),ivec2(0),mx); vec4 C=texelFetch(uTex,t,0); vec3 c=Y(C.rgb); act=max(act,step(.6,C.a)*step(C.a,.9)); vec2 d=vec2(b+ivec2(x,y))-q; float r=dot(d,d), w=exp(-2.1*r*mix(1.,up,.6));
    A+=c*w; W+=w; wm=max(wm,exp(-1.6*r*up*up)); m1+=c; m2+=c*c; dm=min(dm,texelFetch(uDepth,t,0).r); }
  vec3 cur=A/W; float asp=sz.x/sz.y; vec2 sp=(2.*uv-1.)*vec2(asp,1.)-uOff;
  vec3 P=uRo+normalize(sp.x*uUu+sp.y*uVv+uFl*uWw)*dm*300.-pRo; float z=dot(P,pWw); vec2 pv=(vec2(dot(P,pUu),dot(P,pVv))/z*uFl+pOff)/vec2(asp,1.)*.5+.5;
  float mv=length((pv-uv)*uOut); bool lost=uN<.5||z<=0.||any(lessThan(pv,vec2(0.)))||any(greaterThan(pv,vec2(1.)));
  if(!lost){ m1/=9.; vec3 sd=sqrt(max(m2/9.-m1*m1,0.)), h=Y(hist(pv)), g=sd*mix(1.35,1.0,clamp(mv*.25,0.,1.))+.004, k=(h-m1)/g; float u=max(abs(k.x),max(abs(k.y),abs(k.z))); if(u>1.) h=m1+(h-m1)/u;
    float a=max(max(1./(uN+1.),mix(.085,.13,clamp(mv*.2,0.,1.)))*mix(.25,1.,wm),act*.42); cur=mix(h,cur,min(1.,uN<1.5?.6:a)); }
  o=vec4(clamp(I(cur),0.,1.),1.);
}`;

// ลำแสงเช้าลอดเกาะ: ลากจากดวงอาทิตย์ผ่านช่องฟ้า (ความลึก = ฟ้า) ที่ความละเอียดต่ำ
export const RAYS = `#version 300 es
precision highp float;
uniform sampler2D uDepth; uniform vec2 uOut, uSun; uniform float uFr; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uOut, d=(uSun-uv)/28.; float s=0., w=0., j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))+uFr*.618);
  for(int i=0;i<28;i++){ vec2 p=uv+d*(float(i)+j); float k=.35+float(i)/28.; bool out_=any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))); s+=k*(out_?.8:step(.985,texelFetch(uDepth,ivec2(p*vec2(textureSize(uDepth,0))),0).r)); w+=k; }
  float r=length((uv-uSun)*vec2(uOut.x/uOut.y,1.)); o=vec4(vec3(pow(s/w,1.6)*exp(-r*1.55)),1.); }`;

export const POST = `#version 300 es
precision highp float;
uniform sampler2D uTex, uGlow, uRay; uniform vec2 uOut; uniform float uDim, uRays;
out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/uOut; ivec2 p=ivec2(gl_FragCoord.xy), mx=textureSize(uTex,0)-1;
  #define T(x,y) texelFetch(uTex,clamp(p+ivec2(x,y),ivec2(0),mx),0).rgb
  vec3 c=T(0,0), a=T(1,0), b=T(-1,0), d=T(0,1), e=T(0,-1), lo=min(c,min(min(a,b),min(d,e))), hi=max(c,max(max(a,b),max(d,e)));
  c=clamp(c+(c-.25*(a+b+d+e))*.55,lo,hi);                                       // ลับคมแบบไม่มีขอบขาว
  vec3 gw=texture(uGlow,uv).rgb; c=1.-(1.-c)*(1.-gw*.55);                       // แสงฟุ้ง
  c=1.-(1.-c)*(1.-vec3(1.,.80,.52)*texture(uRay,uv).r*uRays);                   // ลำแสงเช้า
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
