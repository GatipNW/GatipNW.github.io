// ============================================
// sky.glsl.js — ฟ้าเช้าสีทอง + ทะเลเมฆ (สูตรเดิมจากฉากรอบก่อน เจ้าของอนุมัติโทนนี้แล้ว)
//   air(rd) = สีฟ้าตามทิศ ใช้เป็นสีหมอกระยะไกลของทุกวัสดุด้วย → ของไกลละลายไปกับฟ้าพอดี
// ============================================
export const NOISE = `
#define PI 3.14159265
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }`;
export const AIR = `
vec3 air(vec3 rd){
  float y=rd.y, g=.5+.5*dot(normalize(rd.xz+1e-5),uSunH); g*=g*g;
  vec3 hor=mix(lin(vec3(.93,.955,.99)),lin(vec3(1.,.885,.690)),g), mid=mix(lin(vec3(.53,.77,.985)),lin(vec3(.96,.82,.865)),g*g*.85);   // ทอง → ชมพูอ่อน → ฟ้า (ผสมทองกับฟ้าตรงๆ ได้เทา)
  if(y>0.) return mix(mix(hor,mid,smoothstep(0.,.20,y)),lin(vec3(.235,.545,.90)),smoothstep(.12,.70,y));
  vec3 c=mix(hor,mix(lin(vec3(.70,.865,.99)),lin(vec3(1.,.880,.835)),g*g),smoothstep(.0,.17,-y));
  return mix(mix(c,lin(vec3(.46,.745,.985)),smoothstep(.10,.34,-y)),lin(vec3(.25,.585,.94)),smoothstep(.32,.80,-y)); }
`;
export const SKY = `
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
  float y=rd.y, az=atan(rd.x,-rd.z), g=.5+.5*dot(normalize(rd.xz+1e-5),uSunH); vec3 base=air(rd), c=base;
  float s=max(dot(rd,normalize(vec3(uSunH.x,.075,uSunH.y))),0.);
  c+=lin(vec3(1.,.80,.52))*(pow(s,7.)*.16+pow(s,60.)*.30);
  float ra=(acos(clamp(dot(rd,normalize(vec3(-uSunH.x,-.16,-uSunH.y))),-1.,1.))-.50)/.045;             // รุ้งจางๆ ฝั่งตรงข้ามแดด
  c+=clamp(.5+.5*cos(6.2832*(.95-ra*.75+vec3(0.,.33,.67))),0.,1.)*smoothstep(0.,.3,ra)*smoothstep(1.,.7,ra)*.13*smoothstep(-.05,.08,y)*smoothstep(.5,.3,y);
  if(y>0.){ vec2 w=rd.xz/(y+.22)*1.15+vec2(iTime*.004,0.); w=mat2(.86,-.51,.51,.86)*w; w.y+=.35*noise2(w*.8); float n=noise2(vec2(w.x*.75,w.y*4.6))*.6+noise2(vec2(w.x*1.9,w.y*13.))*.4;   // เมฆขนนกบนฟ้าสูง
    c=mix(c,mix(lin(vec3(.97,.98,1.)),lin(vec3(1.,.95,.87)),g),smoothstep(.50,.86,n)*smoothstep(0.,.07,y)*.55); }
  for(int k=0;k<3;k++){                                                                               // [มุม, ฐาน] [กว้าง สูง] — 3 ก้อนรอบโลก ที่เหลือปล่อยฟ้าโล่ง
    vec4 m=k==0?vec4(.52,-.10,.40,.30):k==1?vec4(-1.72,-.07,.34,.15):vec4(2.75,-.10,.46,.36);
    float dx=mod(az-m.x-iTime*.0006+PI,2.*PI)-PI; vec4 q=cumulus(vec2(dx,y-m.y),m.zw,float(k)*.37+.21,-1.081-m.x);
    c=mix(c,mix(q.rgb,base,.10+.90*smoothstep(.17,-.05,y-m.y)),q.a); }
  c+=lin(vec3(1.,.93,.78))*(smoothstep(.9988,.9993,s)*.7+pow(s,420.)*.55)*step(-.02,y);               // ดวงอาทิตย์
  if(y<-.012){                                                                                        // ทะเลเมฆบางๆ คอนทราสต์ต่ำ ละลายหายที่ขอบฟ้า
    float t=(-24.-ro.y)/y; vec2 w=(ro+rd*t).xz*.052+vec2(iTime*.012,0.);
    float n=bank(w), far=smoothstep(-.36,-.07,y);
    float l=clamp((n-bank1(w+uSunH*.22))*1.15+.36+(n-1.6)*.30,0.,1.); vec3 cl=mix(lin(vec3(.66,.82,.985)),mix(lin(vec3(.965,.98,1.)),lin(vec3(1.,.955,.90)),g*g),smoothstep(.12,.72,l));
    c=mix(c,mix(cl,base,far*.88+.06),smoothstep(1.60,1.70+.45*far,n)*.92*smoothstep(-.03,-.12,y)); }
  return c;
}
`;
