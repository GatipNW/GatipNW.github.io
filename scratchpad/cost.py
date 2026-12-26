# cost.py — เวลา GPU (ms) + เวลาคอมไพล์ของแต่ละโปรแกรม shader  (~30 วิ)   python scratchpad/cost.py [มุมมอง: all|arcade|...]
#   ★ มีเกมเปิดค้าง = ตัวเลขเพี้ยน ใช้เทียบก่อน/หลังในสภาพเดียวกันเท่านั้น
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3
p = v3.Page()
try:
    p.size(1920, 1080); p.go('lang=en&q=high&scale=0.8', live=True); p.js('__game.explore()')
    for f in sys.argv[1:] or ['all', 'arcade']:
        if f != 'all': p.js(f"__game.focusIsland('{f}',{{open:false}})")
        p.js("__game.scene.kr.jump&&__game.scene.kr.rest()"); p.settle()
        print(f, p.js("""JSON.stringify((s=>{const gl=s.gl,W=s.rw,H=s.rh,px=new Uint8Array(4),out={};cancelAnimationFrame(s.raf);s.raf=1;
          const fin=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
          const run=(n,pr,sc,ex)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,s.fbo);gl.viewport(0,0,W,H);gl.disable(gl.DEPTH_TEST);s.uniforms(pr,W,H);ex&&ex(pr);if(sc){gl.enable(gl.SCISSOR_TEST);gl.scissor(...sc)}
            const N=6,ts=[];fin();for(let r=0;r<4;r++){const t=performance.now();for(let i=0;i<N;i++)gl.drawArrays(gl.TRIANGLES,0,3);fin();ts.push((performance.now()-t)/N)}gl.disable(gl.SCISSOR_TEST);out[n]=+Math.min(...ts).toFixed(2)};
          run('world',s.world);if(s.air)run('air',s.air);
          __game.islands.forEach((x,i)=>{const sc=s.scissor(i,W,H);if(sc)run(x.id,s.isl[i],sc,pr=>{const u=pr.u,v=s.vil.isl[i];gl.uniform4f(u.uI,...s.islandPos(i),x.r);gl.uniform4fv(u.uV,v.V);gl.uniform4fv(u.uVa,v.A);gl.uniform3fv(u.uVh,v.H);gl.uniform3fv(u.uVo,v.O)})});
          out.sum=+Object.values(out).reduce((a,b)=>a+b,0).toFixed(1);s.raf=0;s.kick();return out})(__game.scene))"""))
    # คอมไพล์ทีละตัว (ใส่คอมเมนต์กันแคช)
    print('compile', p.js("""(async()=>{const m=await import('/js/scene/islands.frag.js'),gl=document.createElement('canvas').getContext('webgl2'),o={};
      for(let k=0;k<=(m.AIR||5);k++){const t=performance.now(),g=gl.createProgram();for(const [ty,s] of [[gl.VERTEX_SHADER,m.VERT],[gl.FRAGMENT_SHADER,m.fragFor(k).replace('fragColor=vec4(col,','fragColor=vec4(col*1.0'+k+Date.now()+',')]]){const h=gl.createShader(ty);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(g,h)}
        gl.linkProgram(g);const ok=gl.getProgramParameter(g,gl.LINK_STATUS);o[k]=ok?Math.round(performance.now()-t):gl.getProgramInfoLog(g)}return JSON.stringify(o)})()""", awaitp=True))
finally: p.close()
