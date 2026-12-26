// ============================================
// clouds.frag.js — ม่านเมฆที่กล้องบินทะลุ (หน้าเปิดเว็บ + ตอนบินข้ามเกาะ)
//   shader เล็ก คอมไพล์เสร็จในพริบตา → เล่นได้ทันทีระหว่างรอฉากหลักคอมไพล์ จึงเป็น "จอโหลด" ไปในตัว
//   uOpen 0 = เมฆเต็มจอ · 1 = แหวกหมด   uZ = ระยะที่บินผ่าน   uA = ความทึบรวม
// ============================================
export const CLOUDS_FRAG = `#version 300 es
precision highp float;
uniform vec2 uOut, uCen; uniform float uZ, uOpen, uA;
out vec4 o;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
void main(){
  vec2 p=(2.*gl_FragCoord.xy-uOut)/uOut.y-uCen; float r=length(p); vec2 dir=p/max(r,.001);
  float k=uOpen, hole=k*k*(3.-2.*k)*3.4;                       // รัศมีรูที่ระเบิดออก
  vec4 acc=vec4(0.);
  const float N=5.; float fz=fract(uZ), id=floor(uZ);
  for(float j=N-1.;j>=0.;j--){                                  // ใกล้ → ไกล · ขยายแบบ 1/ระยะ = รู้สึกพุ่งเข้าหา
    float z=(j+fz)/N, sc=.22+2.9*(1.-z)*(1.-z), sd=(j-id)*7.31;
    vec2 q=p*sc*(1.+.35*k)+vec2(sd,sd*1.7);
    q-=dir*.10*fz*z;                                             // ลากขอบเมฆออกเป็นริ้วตามความเร็ว
    float n=fbm(q*1.3), n2=fbm(q*1.3+vec2(-.16,.24));
    float gap=smoothstep(.95,.05,r-hole*(1.05-.25*z)+(n-.5)*1.1);  // กลางอุโมงค์โล่ง ขอบหนา
    float thr=.26+.26*smoothstep(.75,.0,r)+.8*gap*step(.001,k);
    float a=smoothstep(thr,thr+.15,n)*smoothstep(0.,.25,z)*smoothstep(1.,.70,z);
    float lit=clamp((n-n2)*3.8+.56,0.,1.);
    vec3 c=mix(vec3(.66,.78,.96),vec3(1.,.975,.925),lit);
    c=mix(c,vec3(1.,.85,.74),.40*(1.-lit)*(1.-z));
    c+=vec3(.34,.24,.10)*exp(-r*r*1.1)*(1.-z);                   // แสงปลายอุโมงค์อาบขอบเมฆ
    acc+=vec4(c,1.)*a*(1.-acc.a);
  }
  // ปลายอุโมงค์: ฟ้าสว่าง + แสงอาทิตย์ → จางหายเมื่อรูเปิด
  float b=1.-smoothstep(-.45,.25,hole-r-.25*step(k,.001));
  vec3 sky=mix(vec3(.40,.68,.96),vec3(1.,.94,.82),exp(-r*r*2.6));
  sky=mix(sky,vec3(.74,.86,.98),smoothstep(.5,1.7,r));
  acc+=vec4(sky,1.)*b*(1.-acc.a);
  // รัศมีแสงหมุนช้าๆ (สุ่มบนวงกลม จึงไม่มีรอยต่อ)
  float ray=smoothstep(.46,1.05,ns(dir*4.5+uZ*.12)*.65+ns(dir*11.-uZ*.2)*.45);
  float fl=exp(-pow((k-.10)*7.,2.));                             // แฟลชตอนระเบิด
  acc.rgb+=vec3(1.,.95,.80)*ray*exp(-r*.75)*smoothstep(.02,.5,r)*(.16*(1.-k)+.8*fl);
  // คลื่นกระแทก + วงรุ้งวิ่งออกขอบจอ
  float w=r-hole*1.02; vec3 bow=.5+.5*cos(6.2832*(w*2.6+vec3(0.,.33,.67)));
  float ring=exp(-w*w*46.)*step(.001,k)*(1.-k);
  acc=vec4(mix(acc.rgb,bow+vec3(.35),ring*.75),max(acc.a,ring*.75));
  float f=fl*step(.001,k)*exp(-r*.8); acc=mix(acc,vec4(1.),clamp(f*.95,0.,1.));
  o=vec4(acc.rgb,acc.a)*uA;
}`;
