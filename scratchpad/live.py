# live.py — ตรวจเว็บจริงหลัง deploy: ฉากขึ้น · ไม่มีไฟล์ 404 · ถ่าย 3 จอ   python scratchpad/live.py W H lang OUT.jpg   (ต้องเปิด tools/serve.py ค้างไว้ ใช้เปิดแท็บแรก)
import sys,time,json,io,base64,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import v3
from PIL import Image
W,H,lang,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],sys.argv[4]
p=v3.Page(); v3.BASE='https://gatipnw.github.io/'; ims=[]
def shot():
    for _ in range(12): time.sleep(.2); p.c.send('Page.bringToFront')
    ims.append(Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot',format='png')['data']))).convert('RGB'))
try:
    p.size(W,H,W<800); p.c.send('Page.navigate',url=v3.BASE+f'?lang={lang}'); t=time.time()
    for _ in range(200):
        time.sleep(.15); p.c.send('Page.bringToFront')
        try:
            if p.js('!!window.__game&&__game.scene.live&&!__game.scene.intro'): break
        except Exception: pass
    print(W,'live',p.js('__game.scene.live'),round(time.time()-t,1),'s'); shot()
    p.js("localStorage.setItem('tour','done');__game.explore()"); shot(); p.js("__game.open('book-content')"); shot()
    print('bad files',p.js("JSON.stringify(performance.getEntriesByType('resource').filter(r=>r.responseStatus>=400).map(r=>r.name))"),'n',p.js("performance.getEntriesByType('resource').length"))
    u=json.loads(p.js("JSON.stringify([...document.querySelectorAll('link[rel=stylesheet]')].map(x=>x.href))")); print(u[-2:])
    sh=Image.new('RGB',(W*3,H)); [sh.paste(m,(i*W,0)) for i,m in enumerate(ims)]; sh.save(out,quality=85)
finally: p.close()
