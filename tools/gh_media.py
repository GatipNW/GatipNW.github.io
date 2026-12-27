# gh_media.py — ถ่ายสื่อ README จากเว็บจริง (.github/media/) · ต้องเปิด python tools/serve.py ก่อน
#   python tools/gh_media.py [stills|clip]    (ไม่ใส่ = ทั้งคู่ · ~30 วินาที)
# ★ คลิป = animated WebP ไม่ใช่ GIF (ฉากขยับทั้งจอ GIF บีบไม่ลง) · ปิดเสียงผ่าน drive.launch เสมอ
import base64, io, json, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scratchpad'))
sys.stdout.reconfigure(encoding='utf-8')
from PIL import Image
import v3
OUT = os.path.join(ROOT, '.github', 'media')
what = sys.argv[1:] or ['stills', 'clip']
p = v3.Page(); c = p.c
p.go('lang=en'); p.js("localStorage.setItem('tour','done')")   # ไม่ให้กล่องสอนใช้โผล่ในภาพ

# แท็บหลุดไปข้างหลัง = เว็บหยุดวาดเอง → ดึงกลับมาข้างหน้าตลอดที่รอ (อย่ารันสองตัวพร้อมกัน จะแย่งกัน)
def hold(sec):
    t = time.time()
    while time.time() - t < sec: c.send('Page.bringToFront'); time.sleep(min(.2, sec))

def grab(): return Image.open(io.BytesIO(base64.b64decode(c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB')
def save(im, name, q=84):
    f = os.path.join(OUT, name); im.save(f, quality=q, method=6); print(name, im.size, os.path.getsize(f) // 1024, 'KB')

try:
    if 'stills' in what:
        p.size(1500, 640); p.go('lang=en&q=high', live=True); hold(1.2)
        p.js("document.getElementById('hud').style.visibility='hidden'"); hold(.2); save(grab(), 'banner.webp')
        p.size(1280, 720); p.go('lang=en&q=high', live=True); hold(1.2); save(grab(), 'shot-title.webp')
        p.js("__game.explore()"); hold(2); save(grab(), 'shot-islands.webp')
        p.js("__game.open('cab-sticky')"); hold(2.6); save(grab(), 'shot-panel.webp')
        p.js("__game.panels.close();__game.resume.open()"); hold(.5); save(grab(), 'shot-resume.webp')
        p.size(390, 844, True); p.go('lang=ja&q=high', live=True); p.js("__game.explore();__game.focusIsland('arcade')"); hold(3); save(grab(), 'shot-mobile.webp')
        og = Image.open(os.path.join(ROOT, 'assets', 'og-image.jpg')).resize((1280, 672), Image.LANCZOS).crop((0, 16, 1280, 656))
        og.save(os.path.join(OUT, 'social-preview.png'))
    if 'clip' in what:
        p.size(960, 540); p.go('lang=en&q=high', live=True); hold(1)
        steps = [(0.9, "document.getElementById('press-start').click()"), (3.6, "__game.focusIsland('arcade')"), (5.70, "__game.scene.orbit(1.5708)"), (6.15, "__game.scene.orbit(1.5708)"), (6.60, "__game.scene.orbit(1.5708)"), (7.05, "__game.scene.orbit(1.5708)"), (7.6, "__game.open('cab-sticky')"),
                 (9.6, "document.querySelector('[data-go=library]').click()"), (11.6, "__game.panels.close()")]
        frames, t0, end = [], time.time(), 13.2
        c.send('Page.startScreencast', format='jpeg', quality=92, everyNthFrame=1)
        c.ws.settimeout(1.0); front = 0
        while (t := time.time() - t0) < end:
            if t - front > .4: front = t; c.i += 1; c.ws.send(json.dumps({'id': c.i, 'method': 'Page.bringToFront'}))
            if steps and t >= steps[0][0]:
                c.i += 1; c.ws.send(json.dumps({'id': c.i, 'method': 'Runtime.evaluate', 'params': {'expression': steps.pop(0)[1], 'userGesture': True}}))
            try: m = json.loads(c.ws.recv())
            except Exception: continue
            if m.get('method') == 'Page.screencastFrame':
                frames.append((t, m['params']['data'])); c.i += 1
                c.ws.send(json.dumps({'id': c.i, 'method': 'Page.screencastFrameAck', 'params': {'sessionId': m['params']['sessionId']}}))
        c.ws.settimeout(30); c.send('Page.stopScreencast')
        fps, seq, k = 12, [], 0
        for n in range(int(end * fps)):
            while k + 1 < len(frames) and frames[k + 1][0] <= n / fps: k += 1
            seq.append(Image.open(io.BytesIO(base64.b64decode(frames[k][1]))).convert('RGB').resize((720, 405), Image.LANCZOS))
        f = os.path.join(OUT, 'demo.webp'); seq[0].save(f, save_all=True, append_images=seq[1:], duration=round(1000 / fps), loop=0, quality=52, method=3)
        print('demo.webp', len(frames), 'raw frames →', len(seq), os.path.getsize(f) // 1024, 'KB')
finally: p.close()
