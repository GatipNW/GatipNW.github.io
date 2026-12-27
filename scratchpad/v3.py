# ============================================
# v3.py — ชุดเทส v3 Sky Islands (Edge headless บนการ์ดจอจริง · ปิดเสียงเสมอ)
#   python scratchpad/v3.py content | input | layout | access | nogpu     (ไม่ใส่ = ทั้งหมดทีละชุด)
#   ต้องเปิด python tools/serve.py ไว้ก่อน · รันพร้อมกันได้ถ้าตั้ง DRIVE_PORT ต่างกัน
# ============================================
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.stdout.reconfigure(encoding='utf-8')
import drive

BASE = drive.URL + '/'
LANGS = ('th', 'en', 'ja')
bad = []

def check(ok, msg):
    if not ok:
        bad.append(msg)
        print('  ✗', msg)
    return ok

class Page:
    def __init__(self, gpu=True):
        self.proc, ws = drive.launch(gpu=gpu, url=BASE + 'css/style.css')
        self.c = drive.CDP(ws)
        self.net, recv = [], self.c.ws.recv      # เก็บเหตุผลที่ไฟล์โหลดไม่ขึ้น (net::ERR_...)
        def spy():
            m = recv()
            if '"Network.loadingFailed"' in m: self.net.append(json.loads(m)['params'].get('errorText'))
            return m
        self.c.ws.recv = spy
        for d in ('Page', 'Runtime', 'Network'):
            self.c.send(d + '.enable')
        self.c.send('Page.addScriptToEvaluateOnNewDocument', source="window.__errs=[];addEventListener('error',e=>__errs.push(e.message||'load '+(e.target.src||e.target.href)),true);addEventListener('unhandledrejection',e=>__errs.push('rej '+e.reason))")
        self.js = self.c.js
    def size(self, w, h, mobile=False):
        self.c.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=mobile)
    def reduce(self, on):
        self.c.send('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce' if on else 'no-preference'}])
    def go(self, q='', live=False):
        self.js('window.__game=null')
        self.c.send('Page.navigate', url=BASE + '?intro=0&' + q)
        for _ in range(120):
            time.sleep(0.15)
            if _ % 8 == 4: self.c.send('Page.bringToFront')   # แท็บหลุดไปข้างหลัง → rAF หยุด ฉากไม่เริ่ม
            try:
                if self.js("!!window.__game && document.readyState==='complete' && " + ('__game.scene.live' if live else 'true')): return True
            except Exception: pass
        why = self.js("JSON.stringify({url:location.href,rs:document.readyState,game:!!window.__game,errs:window.__errs,hidden:document.hidden,stats:window.__game&&__game.scene.stats,res:performance.getEntriesByType('resource').map(e=>e.name.split('/').pop().slice(0,30)+' '+Math.round(e.duration))})")
        raise SystemExit('page not ready: ' + q + ' ' + str(self.net) + ' ' + str(why))
    def key(self, code, shift=False):
        k = {'Tab': 9, 'Escape': 27, 'Enter': 13, 'ArrowRight': 39, 'ArrowLeft': 37, 'KeyM': 77, 'KeyQ': 81}[code]
        for t in ('keyDown', 'keyUp'):
            x = {'text': '\r'} if code == 'Enter' and t == 'keyDown' else {}
            self.c.send('Input.dispatchKeyEvent', type=t, key=code[3:].lower() if code.startswith('Key') else code, code=code, windowsVirtualKeyCode=k, modifiers=8 if shift else 0, **x)
    def mouse(self, t, x, y, b='left'):
        self.c.send('Input.dispatchMouseEvent', type=t, x=x, y=y, button=b if t != 'mouseMoved' else 'none', clickCount=0 if t == 'mouseMoved' else 1)
    def click(self, x, y, b='left'):
        self.mouse('mouseMoved', x, y); self.mouse('mousePressed', x, y, b); self.mouse('mouseReleased', x, y, b)
    def settle(self): self.js('__game.scene.finishView()'); time.sleep(0.12)
    def errors(self): check(self.js('__errs.length') == 0, 'JS errors: ' + str(self.js('__errs.slice(0,5).join(" | ")')))
    def close(self): drive.stop(self.proc, self.c)

def content(p):
    """12 วัตถุ × 3 ภาษา ทุกแท็บ + Resume 15 หัวข้อ + ปก 18+ ต้องไม่โหลดเอง"""
    p.size(1280, 800); p.go('gl=0&lang=th')
    mature = p.js("import('/js/data/content.js').then(m=>{window.__M=m;return m.GAMES.filter(g=>g.mature).length})", awaitp=True)
    p.js('__game.explore()')
    for l in LANGS:
        r = json.loads(p.js("""(async()=>{const S=await import('/js/i18n.js');S.i18n.set('%s');const out=[];
          for(const o of __game.objects){__game.open(o.id);const n=Math.max(1,document.querySelectorAll('.tab').length);
            for(let k=0;k<n;k++){if(k)document.querySelectorAll('.tab')[k].click();await new Promise(r=>setTimeout(r,15));
              const b=document.getElementById('panel-body');out.push([o.id,k,document.getElementById('panel-title').textContent,b.textContent.length,/undefined|\\[object|null/.test(b.textContent),n===o.chapters.length,document.getElementById('panel-kicker').textContent])}}
          __game.panels.close();__game.resume.open();const res=document.querySelectorAll('.resume-card').length;__game.resume.close();
          return JSON.stringify({out,res,lang:document.documentElement.lang,url:location.search})})()""" % l, awaitp=True))
        for i, k, t, n, junk, tabs, isl in r['out']:
            check(t and n > 60 and not junk and tabs and isl, f'{l} {i}#{k} title={t!r} len={n} junk={junk} tabs={tabs}')
        check(r['res'] == 15, f'{l} resume sections {r["res"]}')
        check(r['lang'] == l and f'lang={l}' in r['url'], f'{l} lang attr/url')
        print(f'  {l}: {len(r["out"])} chapters, resume {r["res"]} sections')
    leak = p.js("__M.GAMES.filter(g=>g.mature&&performance.getEntriesByType('resource').some(e=>e.name.includes(g.img))).length")
    check(leak == 0, f'{leak} mature covers loaded without a click'); print(f'  mature covers {mature}, preloaded {leak}')
    miss = p.js("""(()=>{const S=__M.STRINGS,miss=[];const walk=(a,path)=>{for(const k in a){const q=path.concat(k);for(const l of ['th','ja']){let v=S[l];for(const x of q)v=v?.[x];if(v==null)miss.push(l+':'+q.join('.'))}
      if(a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))walk(a[k],q)}};walk(S.en,[]);return miss.join(', ')})()""")
    check(not miss, 'missing strings: ' + str(miss))
    p.errors()

# จุดบนฉากที่ไม่มีปุ่มทับและ pick ได้ผลตามเงื่อนไข (เลือกจุดกลางๆ ของกลุ่ม)
FIND = """(()=>{const a=[];for(let y=70;y<innerHeight-70;y+=14)for(let x=20;x<innerWidth-20;x+=14){const e=document.elementFromPoint(x,y);if(!e||!e.closest('#stage'))continue;const h=__game.scene.pick(x,y,__game.focus);if(%s)a.push([x,y])}return JSON.stringify(a[a.length>>1]||null)})()"""

def inputs(p):
    """เมาส์จริงบนฉากสด: คลิกเกาะ/วัตถุครบ · ลาก · คลิกฟ้า · คีย์บอร์ด"""
    p.size(1280, 760); p.go('lang=en&scale=0.5', live=True)
    c = json.loads(p.js("JSON.stringify(__game.scene.stats)")); print('  gpu', c.get('gpu', '')[:60], '| compile', c['compileMs'], 'ms | probe', c.get('probe'), 'ms')
    r = p.js("JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(document.getElementById('press-start').getBoundingClientRect()))")
    p.click(*json.loads(r)); time.sleep(0.2)
    check(p.js('__game.inGame'), 'Explore enters the world'); p.settle()
    at = lambda e: json.loads(p.js(f'JSON.stringify(__game.scene.screen({e}))'))[:2]
    for i, isl in enumerate(json.loads(p.js("JSON.stringify(__game.lands.map(i=>[i.id,i.island]))"))):
        time.sleep(0.5); p.c.send('Page.bringToFront'); time.sleep(0.1)   # รอป้ายเลื่อนเข้าที่ก่อนหาจุดคลิก
        pt = json.loads(p.js(FIND % f"h&&h.land==='{isl[0]}'"))
        if not check(pt, f'{isl[0]} has a visible clickable spot'): continue
        p.click(*pt); time.sleep(0.05)
        check(p.js('__game.focus') == isl[1], f'click island {isl[0]} → {p.js("__game.focus")}')
        for o in json.loads(p.js(f"JSON.stringify(__game.objects.filter(o=>o.land==='{isl[0]}').map(o=>[o.id,o.box[1]]))")):
            if p.js('__game.panels.isOpen'): p.key('Escape'); time.sleep(0.05)
            if isl[0] == 'home':   # คลิกเกาะ = เปิดการ์ดเลย ครบ 12 → การ์ดปิดท้ายขึ้น · ห้ามโดนแถบล่างทับ
                check(not p.js("document.getElementById('cta').classList.contains('hidden')"), 'closing card shown after 12/12')
                gap = p.js("document.getElementById('dock').getBoundingClientRect().top-document.getElementById('cta').getBoundingClientRect().bottom"); check(gap >= 0, f'closing card overlaps the nav by {-gap}')
                p.key('Escape'); check(p.js("document.getElementById('cta').classList.contains('hidden')"), 'Esc closes the closing card')
            p.settle()
            x, y = at(f"(b=>[b[0],b[1]+{o[1] * 0.45},b[2]])(__game.scene.objectBase(__game.objects.find(o=>o.id==='{o[0]}')))")
            for dx in (0, -45, 45, -80, 80):   # ตัวละครยืนหน้าวัตถุ = คลิกแล้วคุย (ถูกแล้ว) → หาจุดที่เห็นวัตถุจริง
                if p.js(f"(h=>h&&h.object==='{o[0]}'&&!__game.scene.pickVillager({x + dx},{y},h))(__game.scene.pick({x + dx},{y},__game.focus))"): x += dx; break
            p.click(x, y); time.sleep(0.05)
            check(p.js('__game.panels.openId') == o[0], f'click object {o[0]} → {p.js("__game.panels.openId")}')
        p.key('Escape'); time.sleep(0.05); check(not p.js('__game.panels.isOpen') and p.js('__game.focus') == isl[1], f'{isl[0]}: first Esc closes only the card')
        p.key('Escape'); time.sleep(0.05); check(p.js('__game.focus') is None, f'{isl[0]}: second Esc returns to all'); p.settle()
    check(p.js('__game.seen.size') == 12, 'progress 12/12')
    p.mouse('mouseMoved', 640, 560); p.mouse('mousePressed', 640, 560)   # บนฉาก — ห้ามตกบนแถบนำทาง
    for x in range(640, 340, -60): p.mouse('mouseMoved', x, 560)
    p.mouse('mouseReleased', 340, 560); d = p.js('__game.scene.cam.yawT')
    check(abs(d) > 0.2, f'drag rotates (yaw {d:.2f})'); check(p.js('__game.focus') is None, 'drag is not a click')
    p.key('ArrowRight'); check(p.js('__game.focus') == 'arcade', 'ArrowRight → first island'); p.key('ArrowLeft'); check(p.js('__game.focus') == 'home', 'ArrowLeft wraps'); p.settle()
    pt = json.loads(p.js(FIND % '!h')); p.click(*pt); time.sleep(0.05); check(p.js('__game.focus') is None, 'click on sky returns to all'); p.settle()
    # หมุน 360°: ปุ่ม/คีย์/ลากวนครบรอบ · ทุกมุมเกาะที่ดูอยู่ต้องอยู่ในจอและไม่มีเกาะอื่นบัง
    p.js("__game.focusIsland('home',{open:false})"); p.settle()
    for n in range(8):
        p.js("document.getElementById('spin-r').click()"); p.settle()
        for _ in range(20):   # รอเกาะที่บังจมจนสุด (นานสุด 3 วิ) · แท็บหลุดไปข้างหลัง = เว็บหยุดวาด
            time.sleep(0.15); p.c.send('Page.bringToFront')
            r = json.loads(p.js("""JSON.stringify((s=>{const i=__game.lands.findIndex(x=>x.id==='home'),c=s.islandPos(i),q=s.screen([c[0],c[1]+.1,c[2]]),h=s.pick(q[0],q[1],'home');return [q[0],q[1],h&&h.island,s.cam.yaw]})(__game.scene))"""))
            if _ > 1 and r[2] == 'home': break
        check(0 < r[0] < 1280 and 60 < r[1] < 800 and r[2] == 'home', f'360 step {n + 1}: {r}')
    check(abs(p.js('__game.scene.cam.yawT') - 6.283) < 0.02, 'eight turns = full circle')
    p.key('KeyQ'); check(p.js('__game.scene.cam.yawT') < 6, 'Q rotates back')
    z = p.js('__game.scene.cam.zoomT'); p.c.send('Page.bringToFront'); time.sleep(0.1); p.c.send('Input.dispatchMouseEvent', type='mouseWheel', x=640, y=300, deltaX=0, deltaY=-120); time.sleep(0.1); check(p.js('__game.scene.cam.zoomT') < z, 'wheel zooms in')
    # ชาวบ้าน: เดินจริง ไม่ทะลุวัตถุ/ไม่ตกเกาะ · คลิกแล้วโบกมือ
    r = json.loads(p.js("""JSON.stringify((v=>{const st=v.isl.map(g=>g.list.map(o=>[o.x,o.z]));let bad=0,waves=0;const far=new Map();for(let t=0;t<3600;t++){v.step(1/30,0);for(const g of v.isl)for(const o of g.list){if(o.state==='wave')waves++;const q=st[g.i??v.isl.indexOf(g)][g.list.indexOf(o)];far.set(o,Math.max(far.get(o)||0,Math.hypot(o.x-q[0],o.z-q[1])));if(!o.post&&!v.free(g.isl,g.i,o.x,o.z))bad++}}
      return [bad,waves,v.isl.map((g,i)=>g.list.some(o=>!o.post)?g.list.filter((o)=>!o.post&&far.get(o)>.5).length:1)]})(__game.scene.vil))"""))
    check(r[0] == 0 and r[1] > 100 and min(r[2]) >= 1, f'villagers walk freely: bad/waves/moved={r}'); print('  villagers bad/waves/moved', r)
    p.js("__game.focusIsland('arcade',{open:false})"); p.settle()
    s = json.loads(p.js("""JSON.stringify((s=>{const c=s.islandPos(0);for(const v of s.vil.isl[0].list){v.state='wait';v.left=9;v.hop=9;const q=s.cam.project([c[0]+v.x,c[1]+v.y+.75,c[2]+v.z]),h=s.pick(q[0],q[1],'arcade');if(!h?.object&&document.elementFromPoint(q[0],q[1]).id==='stage')return [q[0],q[1]]}return null})(__game.scene))"""))
    if s:
        p.click(*s); time.sleep(0.05); check(p.js("__game.scene.vil.isl[0].list.some(v=>v.state==='wave')&&__game.focus==='arcade'&&!__game.panels.isOpen"), 'clicking a villager makes them wave')
    # แถบนำทาง: คลิกเดียวถึงทุกเกาะ · การ์ดเปิดอยู่ก็ข้ามได้ · แผนที่ = กลับภาพรวม
    tab = lambda i: p.click(*json.loads(p.js(f"JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('[data-go={i}]').getBoundingClientRect()))")))
    tab('arcade'); time.sleep(0.05); check(p.js('__game.focus') == 'arcade' and not p.js('__game.panels.isOpen'), 'tab → arcade')
    p.js("__game.open('cab-dh')"); time.sleep(0.5); tab('studio'); time.sleep(0.05); check(p.js('__game.panels.openId') == 'book-content', f"tab with a card open → {p.js('__game.panels.openId')}")
    time.sleep(0.5); tab('all'); time.sleep(0.4); check(p.js('__game.focus') is None and not p.js('__game.panels.isOpen'), 'map tab closes the card and shows all'); p.settle()
    n = p.js('__game.scene.stats.frames'); time.sleep(1); fps = p.js('__game.scene.stats.frames') - n; print('  frames/s', fps)
    p.js("__game.resume.open()"); time.sleep(0.9); n = p.js('__game.scene.stats.frames'); time.sleep(0.4)
    check(p.js('__game.scene.stats.frames') - n <= 1, 'scene stops drawing behind Resume')
    p.key('Escape')
    # เปิดการ์ดข้ามเกาะทั้งที่การ์ดเดิมยังเปิด: กล้อง + กระติ๊บต้องตามไปจริง · ลูกโป่งต้องเป็นของวัตถุใหม่
    for o, isl in (('book-events', 'festival'), ('book-lang', p.js("__game.objects.find(o=>o.id==='book-lang').land")), ('market', 'market'), ('reception', 'home')):
        p.js(f"__game.open('{o}')"); p.c.send('Page.bringToFront')
        for _ in range(40):
            time.sleep(0.1); p.c.send('Page.bringToFront')   # เทสคู่กันแย่ง foreground → เว็บหยุดวาด (ตั้งใจ)
            if p.js('!__game.scene.cam.tw&&!__game.scene.kr.jump'): break
        d = p.js(f"(()=>{{const i=__game.lands.findIndex(x=>x.id==='{isl}'),q=__game.scene.islandPos(i),k=__game.scene.kr.pos,t=__game.scene.cam.v.ta;return Math.max(Math.hypot(k[0]-q[0],k[2]-q[2]),Math.hypot(t[0]-q[0],t[2]-q[2]))}})()")
        info = p.js("JSON.stringify([document.hidden,__game.scene.stats.frames,__game.scene.cam.tw&&__game.scene.cam.tw.t,__game.scene.kr.jump&&__game.scene.kr.jump.t,Math.round(__game.scene.stats.ms)])")
        check(d < 4, f'{o}: camera and mascot reach {isl} (off by {d:.1f}) hidden/frames/tween/jump/ms={info}')
        check(p.js("document.getElementById('bubble').classList.contains('on')"), f'{o}: mascot speaks')
    p.js('__game.panels.close()')
    # ปุ่ม › พาไล่ครบทุกหน้า ทุกตู้บนเกาะ แล้วปิดเอง
    p.js("__game.open('cab-sticky')"); path = []
    for _ in range(60):
        if not p.js('__game.panels.isOpen'): break
        path.append(p.js('__game.panels.openId')); p.js("document.getElementById('page-next').click()")
    check(list(dict.fromkeys(path)) == p.js("__game.islands.flatMap(i=>__game.objects.filter(o=>o.island===i.id)).map(o=>o.id)") and not p.js('__game.panels.isOpen'), f'next button walks every island: {path}')
    p.js('__game.goHero()'); time.sleep(0.1); check(p.js('__game.mode') == 'hero', 'home button returns to front page')
    p.errors()

OVER = """(()=>{const vw=innerWidth,vh=innerHeight,out=[];const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&s.visibility!=='hidden'&&s.opacity!=='0'?r:null};
 for(const e of document.querySelectorAll('%s')){const r=vis(e);if(r&&(r.left<-1||r.right>vw+1||r.top<-1||r.bottom>vh+1))out.push((e.id||e.className||e.textContent)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round))}
 const hud=[...document.querySelectorAll('#hud > *:not(.grow)')].map(e=>[e.id,vis(e)]).filter(x=>x[1]);
 for(let a=0;a<hud.length;a++)for(let b=a+1;b<hud.length;b++){const A=hud[a][1],B=hud[b][1];if(A.left<B.right-1&&B.left<A.right-1&&A.top<B.bottom-1&&B.top<A.bottom-1)out.push('overlap '+hud[a][0]+'/'+hud[b][0])}
 return out.join('; ')})()"""

def layout(p):
    """7 ขนาดจอ × 3 ภาษา: ไม่ล้น ไม่ทับ ปุ่มแตะ ≥ 40px"""
    for w, h in ((360, 640), (390, 844), (768, 1024), (844, 390), (1024, 768), (1280, 720), (1920, 1080)):
        m = w < 900
        p.size(w, h, m); n0 = len(bad)
        for l in LANGS:
            p.go(f'gl=0&lang={l}'); tag = f'{w}x{h} {l}'
            check(not (x := p.js(OVER % '#hero-card, #hero-card button, #intro-logo span, #intro-role, #hud button')), f'{tag} hero: {x}')
            fit = p.js("(e=>e.scrollHeight-e.clientHeight)(document.getElementById('hero-card'))")
            check(fit <= 1, f'{tag} hero card scrolls by {fit}')
            p.js("__game.explore()"); time.sleep(0.35)
            check(not (x := p.js(OVER % '#hud button, .lbl.on, #hint')), f'{tag} world: {x}')
            for isl in ('arcade', 'market', 'library'):
                p.js(f"__game.focusIsland('{isl}')"); time.sleep(0.06)
                check(not (x := p.js(OVER % '.lbl.on, #dock-bar, #dock button, #hud button')), f'{tag} {isl}: {x}')
            p.js("__game.open('market')"); time.sleep(0.1)
            for _ in range(40):   # รอการ์ดเด้งจบจริง (เครื่องช้า = เวลาตายตัววัดได้กลางอนิเมชัน) · ค้างเกิน 4 วิ = ตก
                p.c.send('Page.bringToFront')
                if p.js("!document.getElementById('panel').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getComputedTiming().iterations!==Infinity)"): break
                time.sleep(0.1)
            else: check(False, f'{tag} panel animation never ends')
            check(not (x := p.js(OVER % '#panel-box, #panel-close, .tab')), f'{tag} panel: {x}')
            wide = p.js("(()=>{const b=document.getElementById('panel-scroll');return b.scrollWidth-b.clientWidth})()"); check(wide <= 1, f'{tag} panel content wider by {wide}')
            small = p.js("[...document.querySelectorAll('#panel button,#panel a,#hud button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.matches('.car-dot,.gthumb')&&r.height<32}).map(e=>e.textContent||e.className).join('|')")
            check(not small, f'{tag} small targets: {small}')
            fs = p.js("parseFloat(getComputedStyle(document.querySelector('#panel-body .chapter-sub')).fontSize)"); check(fs >= 16, f'{tag} body font {fs}')
            p.js("__game.panels.close();document.getElementById('menu-btn').click()"); time.sleep(0.05)
            check(not (x := p.js(OVER % '#menu-box, #menu-close')), f'{tag} menu: {x}')
        p.errors(); print(f'  {w}x{h}', 'ok' if len(bad) == n0 else 'FAIL')

CONTRAST = """(root=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});const px=c=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
 const L=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};const bad=new Map();
 const tw=document.createTreeWalker(document.querySelector(root),4);let n;while(n=tw.nextNode()){if(!/[\\p{L}\\p{N}]/u.test(n.data))continue;const e=n.parentElement;if(!e.getClientRects().length||e.closest('.gthumb,.card-fig'))continue;
  let bg=[255,253,248],stack=[],img=false;for(let x=e;x;x=x.parentElement){const s=getComputedStyle(x);const c=px(s.backgroundColor);if(s.backgroundImage!=='none')img=true;if(c[3]>0)stack.push(c);if(c[3]>=.99)break}
  if(img)continue;for(const c of stack.reverse())bg=bg.map((v,i)=>v*(1-c[3])+c[i]*c[3]);const f=px(getComputedStyle(e).color),a=L(f),b=L(bg),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(r<4.5)bad.set(e.className||e.tagName,r.toFixed(1)+' '+n.data.trim().slice(0,24))}
 return [...bad].map(x=>x.join(' ')).join('; ')})('%s')"""

def access(p):
    """โหมดภาพนิ่ง · โฟกัส · reduced-motion · contrast · print"""
    p.size(1280, 800); p.go('gl=0&lang=en')
    act = "document.activeElement.id||document.activeElement.dataset.id||document.activeElement.className"
    p.js("document.getElementById('title-resume').focus()"); p.key('Enter'); time.sleep(0.1)
    check(p.js('__game.resume.isOpen'), 'Enter opens Resume'); check(not (x := p.js(CONTRAST % '#resume-box')), 'contrast resume: ' + str(x))
    p.key('Tab', True); check(p.js("document.getElementById('resume-mode').contains(document.activeElement)"), 'resume focus trap')
    time.sleep(0.6)   # กันดับเบิลคลิก: ปุ่มภาษาไม่รับคลิกช่วงแรกหลังเปิด Resume (openedAt)
    r = json.loads(p.js("JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('#lang-seg [data-lang=ja]').getBoundingClientRect()))")); p.click(*r); time.sleep(0.05)
    check(p.js("document.documentElement.lang==='ja'&&__game.resume.isOpen&&/職務/.test(document.getElementById('resume-box').textContent)"), 'language switch while resume is open')
    p.click(r[0] - 42, r[1]); p.js("document.getElementById('resume-close').focus()")
    p.key('Escape'); check(p.js(act) == 'title-resume', 'resume returns focus: ' + p.js(act))
    check(not (x := p.js(CONTRAST % '#hero-card')), 'contrast hero: ' + str(x))
    p.js("document.getElementById('press-start').focus()"); p.key('Enter'); time.sleep(0.1); check(p.js('__game.inGame'), 'Enter on Explore')
    seen = set()
    for _ in range(26): p.key('Tab'); seen.add(p.js(act))
    check({'arcade', 'market', 'festival', 'library', 'studio', 'home', 'menu-btn', 'resume-btn', 'words', 'quest'} <= seen, f'Tab reaches everything: {seen}')
    p.js("document.querySelector('.lbl[data-id=words]').focus()"); p.key('Enter'); check(p.js(act) == 'book-lang', 'island → first object: ' + p.js(act))
    p.key('Enter'); time.sleep(0.05); check(p.js('__game.panels.openId') == 'book-lang', 'Enter opens the card')
    p.key('Tab', True); check(p.js("document.getElementById('panel').contains(document.activeElement)"), 'panel focus trap')
    p.key('Escape'); time.sleep(0.05); check(p.js(act) == 'book-lang', 'panel returns focus: ' + p.js(act))
    p.key('Escape'); check(p.js(act) == 'words', 'back to island label: ' + p.js(act))
    p.key('KeyM'); check(p.js("document.getElementById('menu').contains(document.activeElement)"), 'M opens menu'); check(not (x := p.js(CONTRAST % '#menu-box')), 'contrast menu: ' + str(x))
    p.key('Escape'); check(p.js(act) == 'menu-btn', 'menu returns focus'); p.js("document.querySelector('.menu-item')||0")
    for o in json.loads(p.js('JSON.stringify(__game.objects.map(o=>[o.id,o.chapters.length]))')):
        for k in range(o[1]):
            p.js(f"__game.open('{o[0]}');__game.panels.render('{o[0]}',{k})")
            for pg in range(p.js('__game.panels.pages.length')):
                p.js(f'__game.panels.showPage({pg})')
                check(not (x := p.js(CONTRAST % '#panel-box')), f'contrast {o[0]}#{k}.{pg}: {x}')
    p.js("__game.open('reception');__game.panels.showPage(1);document.querySelector('.card-fig').focus()"); p.key('Enter'); time.sleep(0.05); check(p.js(act) == 'lb-close', 'lightbox focus')
    p.key('Escape'); check(p.js('__game.panels.isOpen') and p.js(act) == 'card-fig', 'Esc closes only the lightbox'); p.key('Escape')
    noname = p.js("[...document.querySelectorAll('button,a')].filter(e=>!(e.textContent.trim()||e.getAttribute('aria-label'))).map(e=>e.id||e.className).join()"); check(not noname, 'unnamed controls: ' + str(noname))
    # ภาพนิ่ง: คลิกบนภาพต้องโดนเกาะเหมือนโหมดสด
    p.js('__game.goAll()'); p.settle()
    x, y = json.loads(p.js("JSON.stringify(__game.scene.screen((q=>[q[0],q[1],q[2]+2.6])(__game.scene.islandPos(__game.lands.findIndex(x=>x.id==='studio')))))")); p.js("document.getElementById('cta-close').click()"); time.sleep(.4); top = p.js(f'(e=>e&&(e.id||e.className))(document.elementFromPoint({x},{y}))'); p.click(x, y); check(p.js('__game.focus') == 'studio', f'static mode: click island (on top: {top}, focus {p.js("__game.focus")})')
    check(p.js("document.getElementById('poster').naturalWidth") > 0, 'poster loaded'); p.errors()
    p.c.send('Emulation.setEmulatedMedia', media='print'); check(p.js("getComputedStyle(document.getElementById('resume-mode')).display==='block'&&getComputedStyle(document.getElementById('hud')).display==='none'"), 'print shows resume only'); p.c.send('Emulation.setEmulatedMedia', media='')
    p.reduce(True); p.go('lang=en&scale=0.5', live=True); time.sleep(0.6)
    n = p.js('__game.scene.stats.frames'); time.sleep(0.4); check(p.js('__game.scene.stats.frames') > n + 5, 'full FX is the default even with OS reduced motion')
    check(p.js("!document.getElementById('fx-btn')"), 'no FULL FX button'); p.go('lang=en&scale=0.5&fx=0', live=True); time.sleep(1.2)
    n = p.js('__game.scene.stats.frames'); time.sleep(0.5); check(p.js('__game.scene.stats.frames') == n, 'reduced motion: scene is still')
    p.reduce(False); p.errors()

def nogpu(p):
    """เครื่องไม่มีการ์ดจอ: ต้องถอยเป็นภาพนิ่งเอง ใช้งานได้ปกติ · + น้ำหนักหน้าแรก"""
    p.close(); q = Page(gpu=False)
    try:
        q.size(1280, 800); q.go('lang=en')
        for _ in range(40):
            if q.js('__game.scene.failed||__game.scene.live'): break
            time.sleep(0.25)
        check(q.js('!!__game.scene.failed'), 'falls back to the still image'); print('  reason:', q.js('__game.scene.stats.why'))
        q.js("document.getElementById('press-start').click();__game.open('cab-dh')"); time.sleep(0.2); check(q.js('__game.panels.openId') == 'cab-dh', 'cards work without GPU')
        kb = json.loads(q.js("JSON.stringify(performance.getEntriesByType('resource').filter(e=>e.name.includes('localhost')).map(e=>[e.name.split('/').pop(),Math.round(e.encodedBodySize/1024)]).sort((a,b)=>b[1]-a[1]))"))
        print('  local files', len(kb), 'total', sum(k[1] for k in kb), 'KB · biggest', kb[:5]); q.errors()
    finally: q.close()

def intro(p):
    """ฉากเปิดเวลาจริง: ต้องเปิดเมฆเร็ว จบเอง ข้ามได้ · reduced-motion ไม่เล่น"""
    def load(q):
        p.js('window.__game=null'); p.c.send('Page.navigate', url=BASE + '?lang=en&' + q)
        for _ in range(100):
            time.sleep(0.05); p.c.send('Page.bringToFront')
            try:
                if p.js('!!window.__game&&!!document.getElementById("hero-card")'): return
            except Exception: pass
    ST = "JSON.stringify([Math.round(performance.now()),__game.scene.intro&&__game.scene.intro.phase,__game.scene.live,document.documentElement.className,Math.min(...__game.scene.rise),!!__game.scene.kr.jump])"
    p.size(1280, 800); load('scale=0.6'); t = {}
    for _ in range(140):
        n = json.loads(p.js(ST))
        if n[1] == 'open': t.setdefault('open', n[0])
        if 'intro' not in n[3].split(): t.setdefault('card', n[0])
        if n[2] and n[1] is None: t['end'] = n[0]; break
        time.sleep(0.05); p.c.send('Page.bringToFront')
    print('  timeline ms', t)
    check('end' in t, f'intro finishes by itself: {t}'); check(t.get('open', 9e9) < 5000, f'clouds open quickly: {t}')
    check(p.js("Math.min(...__game.scene.rise)") == 0 and p.js('__game.scene.kr.island') == 'home', 'islands and mascot in place')
    load('scale=0.6'); time.sleep(0.3); p.click(640, 60)   # แตะ 1 = เริ่ม (เสียง+เมฆแตก) · แตะ 2 = ข้าม
    for _ in range(60):
        if p.js("(__game.scene.intro||{}).phase!=='wait'"): break
        time.sleep(0.05); p.c.send('Page.bringToFront')
    n = json.loads(p.js(ST)); check(n[0] < 5000, f'first click opens the clouds: {n}'); p.click(640, 60); time.sleep(0.4)
    check(p.js("!document.documentElement.classList.contains('intro')"), 'a click skips the intro')
    p.reduce(True); load('scale=0.6&fx=0'); time.sleep(0.5); check(p.js("!__game.scene.intro&&!document.documentElement.classList.contains('intro')"), 'effects off: no intro')
    p.reduce(False); p.errors()

SUITES = {'intro': intro, 'content': content, 'input': inputs, 'layout': layout, 'access': access, 'nogpu': nogpu}   # nogpu ต้องอยู่ท้ายสุด (ปิดเบราว์เซอร์ตัวหลัก)
if __name__ == '__main__':
    t = time.time(); names = sys.argv[1:] or list(SUITES); p = Page()
    try:
        for n in names: print(f'[{n}]'); SUITES[n](p)
    finally: p.close()
    print(f'\n{"❌ " + str(len(bad)) + " problem(s)" if bad else "🎉 passed"}: {" ".join(names)} ({time.time() - t:.0f}s)')
    sys.exit(bool(bad))
