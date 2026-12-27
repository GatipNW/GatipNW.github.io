# look.py — ถ่ายฉากหลายมุมลงแผ่นเดียว (ไม่มี UI) ใช้ตอนแก้ shader
#   python scratchpad/look.py out.jpg arcade:0 arcade:180 all:90 home:0:0.3:0.35   (id ใน LANDS หรือ all:มุมองศา[:ก้ม[:ซูม[:dx,dy,dz จุดมอง]]])
import base64, io, sys, time, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
out, shots = sys.argv[1], sys.argv[2:]
W, H = 960, 600
p = v3.Page()
try:
    p.size(W, H)
    p.go('lang=en&q=high&scale=1.4', live=True)
    print('compile', p.js('__game.scene.stats.compileMs'), 'ms')
    p.js("__game.explore();document.head.insertAdjacentHTML('beforeend','<style>*{transition:none!important}#labels,#dock,#hud,#hero,#hero-card,#hint,#progress,#bubble,#cta{display:none!important}</style>')")
    ims = []
    for s in shots:
        a = (s.split(':') + [''] * 5)[:5]; isl, yaw = a[0], float(a[1] or 0) * 3.14159 / 180
        pitch, zoom = float(a[2] or .42), float(a[3] or 1)
        off = json.dumps([float(x) for x in a[4].split(',')] if a[4] else [0, 0, 0])
        p.js(f"""(()=>{{const s=__game.scene,k='{isl}';s.focusId=k==='all'?null:__game.lands.find(l=>l.id===k).island;s.focusLand=k==='all'?-1:__game.lands.findIndex(l=>l.id===k);if(k!=='all')s.kr.goTo(k,true);
          const L=s.constructor;s.cam.look({{points:s.bounds(k==='all'?__game.lands:__game.lands.filter(i=>i.id===k),.6),rect:{{l:20,t:20,r:{W-20},b:{H-20}}},pitch:{pitch}}},0);
          s.cam.yaw=s.cam.yawT={yaw};s.cam.zoom=s.cam.zoomT={zoom};s.cam.finish();s.sunYaw=s.cam.yaw;s.duck=s.duck.map((_,i)=>s.duckFor(i));const o={off};if(o.some(Boolean)){{const v=s.cam.v;v.ta=v.ta.map((x,i)=>x+o[i]);s.cam.view=null;}}s.kick();}})()""")
        f0 = p.js('__game.scene.stats.frames')      # รอแค่ให้วาดเฟรมใหม่ครบ ไม่หลับเผื่อ
        for _ in range(40):
            p.c.send('Page.bringToFront'); time.sleep(.04)
            if p.js('__game.scene.stats.frames') > f0 + 4: break
        ims.append(Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB'))
    n = len(ims); cols = 1 if n == 1 else 2 if n <= 4 else 3; rows = -(-n // cols)
    sh = Image.new('RGB', (W * cols, H * rows))
    for i, m in enumerate(ims): sh.paste(m, ((i % cols) * W, (i // cols) * H))
    sh.save(out, quality=88); print(p.js('__errs.join("|")'), p.js('JSON.stringify(__game.scene.stats)'))
    print('grass', p.js("(()=>{let n=0;__game.scene.world.scene.traverse(o=>n+=o.userData.grass||0);return [n,__game.scene.world.tris]})()"))
finally: p.close()
