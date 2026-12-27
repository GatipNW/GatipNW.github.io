# show.py — ป้ายผ้า/ลูกโป่งต้องเปลี่ยนตามสไลด์-เกม-หน้า + ถ่ายภาพ   python scratchpad/show.py out.jpg [lang]
import base64, io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
p = v3.Page(); ims = []
S = "JSON.stringify([document.querySelector('#show b').textContent,document.querySelector('#show small').textContent,document.getElementById('bubble').textContent,document.getElementById('show').classList.contains('on')])"
def shot():
    p.c.send('Page.bringToFront'); ims.append(Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB').resize((1280, 720)))
try:
    p.size(1280, 720); p.go(f"lang={(sys.argv[2:] or ['th'])[0]}&q=high", live=True); p.js('__game.explore()')
    p.js("__game.open('book-events')"); p.settle(); time.sleep(.6); seen = [json.loads(p.js(S))]; shot()
    for _ in range(3):
        p.js("document.querySelector('.car-btn.next').click()"); time.sleep(1.1); p.c.send('Page.bringToFront'); seen.append(json.loads(p.js(S)))
    shot()
    p.js("__game.open('cab-sticky')"); p.settle(); time.sleep(.5); p.js("document.querySelectorAll('.pg')[2].click()"); time.sleep(.6); seen.append(json.loads(p.js(S))); shot()
    p.js("document.querySelector('.gcar-btn.next').click()"); time.sleep(1); seen.append(json.loads(p.js(S)))
    for x in seen: print(x)
    v3.check(len({x[0] + x[1] for x in seen}) == len(seen) and all(x[3] for x in seen), 'banner follows the card')
    p.js("__game.panels.close();__game.goAll(false)"); p.settle(); time.sleep(.6)
    x, y = json.loads(p.js("JSON.stringify(__game.scene.screen(__game.scene.islandPos(3)))"))[:2]; p.mouse('mouseMoved', x, y - 30); time.sleep(.6); shot()
    v3.check(not p.js("document.getElementById('show').classList.contains('on')"), 'banner hides with the card'); p.errors()
finally: p.close()
sh = Image.new('RGB', (2560, 1440)); [sh.paste(m, (i % 2 * 1280, i // 2 * 720)) for i, m in enumerate(ims)]; sh.save(sys.argv[1], quality=88)
