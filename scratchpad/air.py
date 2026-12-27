# air.py — เรือเหาะ/แผนที่ พร้อม UI: คอม + มือถือ   python scratchpad/air.py OUT.jpg [lang]
import base64, io, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
p = v3.Page(); ims = []; lang = (sys.argv[2:] or ['th'])[0]
def shot(w=1.5):
    p.settle()
    for _ in range(int(w / .2)): time.sleep(.2); p.c.send('Page.bringToFront')
    ims.append(Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB'))
try:
    for W, H in ((1440, 810), (390, 844)):
        p.size(W, H, W < 800); p.go(f'lang={lang}&q=high', live=True); p.js("localStorage.setItem('tour','done');__game.explore()"); shot(2)
        p.js("__game.focusIsland('studio',{open:false})"); shot(3); p.js("__game.open('book-content')"); shot(4.5); p.js("__game.panels.close();__game.focusIsland('market',{open:true})"); shot(2)
    p.errors()
    sh = Image.new('RGB', (1440 * 2 + 390 * 2, 844 * 2)); [sh.paste(m, (i % 2 * 1440, i // 2 * 844) if i < 4 else (2880 + i % 2 * 390, (i - 4) // 2 * 844)) for i, m in enumerate(ims)]; sh.save(sys.argv[1], quality=88)
finally: p.close()
