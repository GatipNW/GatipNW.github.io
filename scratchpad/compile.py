# compile.py — เวลาคอมไพล์ของแต่ละโปรแกรม (ไม่โหลดทั้งเว็บ)   python scratchpad/compile.py [เลขโปรแกรม,..] [path ของไฟล์ shader] [คำที่จะตัดออก=คำแทน]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3, json
ks = sys.argv[1] if len(sys.argv) > 1 else '0,1,2,3,4,5,6,7,20,21,22'
f = sys.argv[2] if len(sys.argv) > 2 else 'js/scene/islands.frag.js'
subs = [a.split('=>', 1) for a in sys.argv[3:]]
p = v3.Page()
try:
    p.go('gl=0')
    for sub in [None] + subs:
        print(sub or 'base', p.js("""(async()=>{const m=await import('/%s'),gl=document.createElement('canvas').getContext('webgl2'),o={},sub=%s;
      for(const k of [%s]){let f=m.fragFor(k);if(sub){if(!f.includes(sub[0]))return 'no match';f=f.replace(sub[0],sub[1])}const t=performance.now(),g=gl.createProgram();for(const [ty,s] of [[gl.VERTEX_SHADER,m.VERT],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(ty);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(g,h)}
        gl.linkProgram(g);const ok=gl.getProgramParameter(g,gl.LINK_STATUS);o[k]=ok?Math.round(performance.now()-t):gl.getProgramInfoLog(g)+gl.getShaderInfoLog(gl.getAttachedShaders(g)[1])}return JSON.stringify(o)})()""" % (f, json.dumps(sub), ks), awaitp=True))
finally: p.close()
