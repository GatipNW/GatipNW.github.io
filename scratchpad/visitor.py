# ============================================
# visitor.py — ให้ผู้ทดสอบใช้เว็บเหมือนคนจริง: เห็นแค่จอ กดได้แค่เมาส์/นิ้ว/คีย์บอร์ด (เบราว์เซอร์เปิดค้างไว้ระหว่างคำสั่ง)
#   DRIVE_PORT=94xx python scratchpad/visitor.py OUTDIR คำสั่ง… คั่นหลายคำสั่งด้วย " ; "
#   open LANG_OF_BROWSER W H [touch]   เข้าเว็บครั้งแรก (โปรไฟล์ใหม่ ปิดเสียง)      stop  ปิดเบราว์เซอร์
#   shot NAME · click X Y · tap X Y · hover X Y · drag X1 Y1 X2 Y2 [ms] · hold X Y MS · wheel X Y DY [times] · pinch X Y SCALE · key CODE (Escape Enter Tab ArrowLeft KeyM…)
#   wait SEC · ui  (ปุ่ม/ลิงก์ที่กดได้ตอนนี้ + พิกัด) · text (ข้อความทั้งหมดที่เห็น) · status (เพลงเล่นอยู่ไหม แท็บที่เปิด error) · reload · back · resize W H
# ============================================
import base64, json, os, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.stdout.reconfigure(encoding='utf-8')
import drive
out = sys.argv[1]; os.makedirs(out, exist_ok=True); ST = os.path.join(out, f'visitor-{drive.PORT}.json')
cmds = [c.split() for c in ' '.join(sys.argv[2:]).split(';') if c.strip()]
VIS = "const v=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return 0;if(!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return 0;return r};"
UI = "(()=>{" + VIS + "return [...document.querySelectorAll('button,a[href],summary,iframe,[tabindex=\"0\"]')].map(e=>{const r=v(e);if(!r)return 0;const x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return `${Math.round(x)},${Math.round(y)}  ${e.tagName.toLowerCase()} \"${(e.innerText.trim()||e.getAttribute('aria-label')||'').replace(/\\s+/g,' ').slice(0,90)}\"${e.href?' → '+e.href.slice(0,90):''}${t&&(e.contains(t)||t.contains(e))?'':'  (covered/off-screen)'}`}).filter(Boolean).join('\\n')})()"
TX = "(()=>{" + VIS + "const o=[],w=document.createTreeWalker(document.body,4);let n;while(n=w.nextNode()){const e=n.parentElement;if(n.data.trim()&&!/SCRIPT|STYLE/.test(e.tagName)&&v(e))o.push(n.data.trim())}return o.join('\\n')})()"
def connect():
    s = json.load(open(ST)); c = drive.CDP(s['ws'])
    if s['touch']: c.send('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
    c.send('Emulation.setDeviceMetricsOverride', width=s['w'], height=s['h'], deviceScaleFactor=1, mobile=s['touch'])
    c.send('Page.enable'); c.send('Page.bringToFront'); return s, c
def mouse(c, t, x, y, b=0): c.send('Input.dispatchMouseEvent', type=t, x=x, y=y, button='left' if t != 'mouseMoved' or b else 'none', buttons=b, clickCount=0 if t == 'mouseMoved' else 1)
def finger(c, t, pts): c.send('Input.dispatchTouchEvent', type=t, touchPoints=[{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)])
s = c = None
def tick(sec):
    end = time.time() + sec
    while time.time() < end: time.sleep(min(.25, max(0, end - time.time()))); c.send('Page.bringToFront')
for a in cmds:
    k, n = a[0], [float(x) if x.replace('.', '').replace('-', '').isdigit() else x for x in a[1:]]
    if k == 'open':
        proc, ws = drive.launch(gpu=True, url=drive.URL + '/css/style.css')
        json.dump({'ws': ws, 'pid': proc.pid, 'w': int(n[1]), 'h': int(n[2]), 'touch': len(n) > 3}, open(ST, 'w')); s, c = connect()
        c.send('Page.addScriptToEvaluateOnNewDocument', source="window.__e=[];addEventListener('error',e=>__e.push(e.message||'load '+(e.target.src||e.target.href)),true);addEventListener('unhandledrejection',e=>__e.push(String(e.reason)))")
        c.send('Emulation.setLocaleOverride', locale=n[0]); c.send('Network.enable'); c.send('Network.setUserAgentOverride', userAgent=c.js('navigator.userAgent').replace('Headless', ''), acceptLanguage=n[0])
        c.send('Page.navigate', url=drive.URL + '/'); print('site opening'); continue
    if c is None: s, c = connect()
    try:
        if k == 'shot':
            p = os.path.join(out, a[1] + '.jpg'); c.send('Page.bringToFront'); open(p, 'wb').write(base64.b64decode(c.send('Page.captureScreenshot', format='jpeg', quality=85)['data'])); c.send('Page.bringToFront'); print('saved', p)
        elif k in ('click', 'tap'):
            if s['touch']: finger(c, 'touchStart', [n[:2]]); time.sleep(.05); finger(c, 'touchEnd', [])
            else: mouse(c, 'mouseMoved', *n[:2]); time.sleep(.08); mouse(c, 'mousePressed', *n[:2], 1); time.sleep(.04); mouse(c, 'mouseReleased', *n[:2])
            tick(.35)
        elif k == 'hover': mouse(c, 'mouseMoved', *n[:2]); tick(.5)
        elif k == 'hold':
            (finger(c, 'touchStart', [n[:2]]) if s['touch'] else (mouse(c, 'mouseMoved', *n[:2]), mouse(c, 'mousePressed', *n[:2], 1))); time.sleep(n[2] / 1000); (finger(c, 'touchEnd', []) if s['touch'] else mouse(c, 'mouseReleased', *n[:2]))
        elif k == 'drag':
            x1, y1, x2, y2 = n[:4]; ms = n[4] if len(n) > 4 else 500; N = max(6, int(ms / 16)); T = s['touch']
            finger(c, 'touchStart', [(x1, y1)]) if T else (mouse(c, 'mouseMoved', x1, y1), mouse(c, 'mousePressed', x1, y1, 1))
            for i in range(1, N + 1):
                q = (x1 + (x2 - x1) * i / N, y1 + (y2 - y1) * i / N); finger(c, 'touchMove', [q]) if T else mouse(c, 'mouseMoved', *q, 1); time.sleep(.012)
            finger(c, 'touchEnd', []) if T else mouse(c, 'mouseReleased', x2, y2)
        elif k == 'pinch':
            x, y, z = n[:3]; finger(c, 'touchStart', [(x - 50, y), (x + 50, y)])
            for i in range(1, 21): d = 50 * (1 + (z - 1) * i / 20); finger(c, 'touchMove', [(x - d, y), (x + d, y)]); time.sleep(.016)
            finger(c, 'touchEnd', [])
        elif k == 'wheel':
            for _ in range(int(n[3]) if len(n) > 3 else 1): c.send('Input.dispatchMouseEvent', type='mouseWheel', x=n[0], y=n[1], deltaX=0, deltaY=n[2]); time.sleep(.06)
        elif k == 'key':
            code = a[1]; vk = {'Escape': 27, 'Enter': 13, 'Tab': 9, 'ArrowLeft': 37, 'ArrowRight': 39, 'ArrowUp': 38, 'ArrowDown': 40, 'Space': 32}.get(code, ord(code[-1])); key = code[3:].lower() if code.startswith('Key') else ' ' if code == 'Space' else code
            for t in ('keyDown', 'keyUp'): c.send('Input.dispatchKeyEvent', type=t, key=key, code=code, windowsVirtualKeyCode=vk, **({'text': '\r'} if code == 'Enter' and t == 'keyDown' else {}))
            tick(.3)
        elif k == 'wait': tick(n[0])
        elif k == 'ui': print(c.js(UI))
        elif k == 'text': print(c.js(TX))
        elif k == 'status': print(c.js("JSON.stringify({url:location.href,music:(a=>a?(a.paused?'paused':'playing '+a.currentTime.toFixed(1)+'s'):'not started')(window.__game?.audio?._bgmEl),errors:window.__e})"), '| tabs', [t['url'][:90] for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{drive.PORT}/json/list')) if t['type'] == 'page'])
        elif k == 'reload': c.send('Page.navigate', url=c.js('location.href')); tick(1)
        elif k == 'back': c.js('history.back()'); tick(1)
        elif k == 'resize': s['w'], s['h'] = int(n[0]), int(n[1]); json.dump(s, open(ST, 'w')); c.send('Emulation.setDeviceMetricsOverride', width=s['w'], height=s['h'], deviceScaleFactor=1, mobile=s['touch'])
        elif k == 'stop': c.send('Browser.close'); print('closed'); break
        else: print('unknown command', k)
    except Exception as e: print(f'! {" ".join(a)}: {type(e).__name__} {e}')
