# ui_shots.py — ถ่ายหน้าจริงพร้อม UI (hero/world/เกาะ/การ์ด) คอม+มือถือ ลงแผ่นเดียว   python scratchpad/ui_shots.py out_prefix [lang] [wide|tall]  (แยกเป็น 2 คำสั่งขนานได้ ตั้ง DRIVE_PORT ต่างกัน)
import base64, io, sys, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
out, lang = sys.argv[1], (sys.argv[2:] or ['en'])[0]
p = v3.Page()
def shot():
    p.settle(); time.sleep(.9); p.c.send('Page.bringToFront')
    return Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB')
try:
    for name, W, H, cols in (('wide', 1440, 810, 2), ('tall', 390, 844, 4)):
        if sys.argv[3:] and name != sys.argv[3]: continue
        p.size(W, H, W < 800); p.go(f'lang={lang}&q=high', live=True); ims = [shot()]
        p.js('__game.explore()'); ims.append(shot())
        p.js("__game.focusIsland('arcade',{open:false})"); ims.append(shot())
        p.js("__game.open(__game.objects[0].id)"); ims.append(shot())
        rows = -(-len(ims) // cols); sh = Image.new('RGB', (W * cols, H * rows))
        for i, m in enumerate(ims): sh.paste(m, (i % cols * W, i // cols * H))
        sh.save(f'{out}-{name}.jpg', quality=90); print(name, p.js("__errs.join('|')"))
finally: p.close()
