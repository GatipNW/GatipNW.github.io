# ux.py — เดินใช้เว็บแบบคนเข้าครั้งแรก (มีฉากเปิด+สอนใช้) ถ่ายทุกจอ   python scratchpad/ux.py OUT_PREFIX lang W H
import base64, io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
import v3
out, lang, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
M = W < 900; p = v3.Page(); ims = []
J = lambda e: json.loads(p.js(f'JSON.stringify({e})'))
def shot(n):
    p.c.send('Page.bringToFront'); time.sleep(.12)
    m = Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB'); ImageDraw.Draw(m).text((6, H - 14), f'{len(ims)} {n}', fill=(255, 0, 80)); ims.append(m)
def hold(s):
    for _ in range(int(s / .2)): time.sleep(.2); p.c.send('Page.bringToFront')
def tap(sel):
    r = p.js(f"JSON.stringify((e=>{{if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}})(document.querySelector({json.dumps(sel)})))"); r = json.loads(r or 'null')
    if not r: print('MISSING', sel); return
    p.click(*r)
try:
    p.size(W, H, M); p.c.send('Page.navigate', url=v3.BASE + f'?lang={lang}'); time.sleep(.8); hold(.6); shot('loading')
    for _ in range(80):
        if p.js('!!window.__game&&__game.scene.live&&!__game.scene.intro'): break
        time.sleep(.1); p.c.send('Page.bringToFront')
    shot('hero'); tap('#press-start'); hold(2.4); shot('after explore')
    if p.js("!!document.querySelector('#coach button')&&document.querySelector('#coach').getClientRects().length"): tap('#coach button')
    hold(1); shot('map')
    p.js("__game.focusIsland('library',{open:false})"); hold(2.8); shot('group library')
    if not M: tap('.lbl.obj[data-id=book-lang]')
    else: tap('#dock-list [data-id=book-lang]')
    hold(1.3); shot('card lang'); n = p.js('__game.panels.pages.length'); p.js(f'__game.panels.showPage({n - 1})'); hold(.8); shot('lang last page')
    p.js("__game.open('cab-sticky')"); hold(1); p.js('__game.panels.showPage(1)'); hold(.7); shot('sticky details'); p.js('__game.panels.showPage(2)'); hold(.7); shot('sticky games')
    p.js("__game.open('cab-dh')"); hold(1); shot('dh'); p.js("__game.open('cab-free')"); hold(1); shot('freelance')
    p.js("__game.open('market')"); hold(1); p.js('__game.panels.showPage(2)'); hold(.7); shot('reports')
    p.js("__game.open('book-content')"); hold(1); shot('content'); p.js("__game.open('reception')"); hold(1); shot('contact')
    p.js('__game.panels.close()'); hold(1.2); shot('closed home'); tap('#menu-btn'); hold(.6); shot('menu'); p.key('Escape'); hold(.3)
    tap('#resume-btn'); hold(.8); shot('resume top'); h = p.js("document.getElementById('resume-mode').scrollHeight"); print('resume screens', round(h / H, 1))
    for k in (1, 2): p.js(f"document.getElementById('resume-mode').scrollTop={k * H * .9}"); hold(.3); shot(f'resume {k}')
    p.js("document.getElementById('resume-mode').scrollTop=1e6"); hold(.3); shot('resume end'); print('errs', p.js("__errs.join('|')"))
finally:
    p.close(); c = 7 if M else 3
    per = c * (2 if M else 4)
    for k in range(0, len(ims), per):
        g = ims[k:k + per]; sh = Image.new('RGB', (W * c, H * -(-len(g) // c)))
        for i, m in enumerate(g): sh.paste(m, (i % c * W, i // c * H))
        sh.save(f'{out}-{k // per}.jpg', quality=88)
    print(len(ims))
