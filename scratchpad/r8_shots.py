# r8_shots.py — ถ่ายตัวสอนใช้ + ชาวบ้านพูด + อัศวินดวลสไลม์ + การ์ด   python scratchpad/r8_shots.py out.jpg lang [mobile]
import base64, io, sys, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
out, lang, mob = sys.argv[1], sys.argv[2], len(sys.argv) > 3
W, H = (390, 844) if mob else (1440, 810)
p = v3.Page(); ims = []
def shot(clip=None):
    p.c.send('Page.bringToFront'); im = Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB')
    if clip: x, y, r = clip; im = im.crop((int(x - r * W / H), int(y - r), int(x + r * W / H), int(y + r))).resize((W, H))
    ims.append(im)
try:
    p.size(W, H, mob); p.go(f'lang={lang}&q=high', live=True); p.js("localStorage.removeItem('tour')")
    if mob: p.c.send('Emulation.setTouchEmulationEnabled', enabled=True)
    p.js("document.getElementById('press-start')?.click()"); time.sleep(3.4); shot()
    p.js("__game.coach.stop();__game.focusIsland('arcade')"); time.sleep(4.3); shot()
    p.js("__game.coach.stop()")
    import json
    for T in (.6, 1.0, 2.3):                      # จังหวะเงื้อ/ฟันโดน/สวนกลับ
        p.c.send('Page.bringToFront'); p.js("(()=>{const g=__game.scene.vil.isl[0];for(const v of g.list)if(v.hat===5||v.sparring){v.state='wait';v.left=9}g.duel=g.duel||{n:2};g.duel.rest=0;g.duel.n=2;g.duel.t=%s})()" % T); time.sleep(.16)
        s = p.js("JSON.stringify(__game.scene.cam.project(__game.scene.npcPoint({i:0,n:__game.scene.vil.isl[0].list.findIndex(v=>v.hat===5)},.7)))"); x, y = json.loads(s)[:2]; shot((x + 30, y, 130))
    p.js('__game.open(__game.objects[0].id)'); time.sleep(2); shot()
    cols = 6 if mob else 2; rows = -(-len(ims) // cols); sh = Image.new('RGB', (W * cols, H * rows))
    for i, m in enumerate(ims): sh.paste(m, (i % cols * W, i // cols * H))
    sh.save(out, quality=88); print(p.js("__errs.join('|')"))
finally: p.close()
