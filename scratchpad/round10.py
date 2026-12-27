# round10.py — รอบ 10: ทุกเกาะเข้าได้จริง · ซูมออกจากเกาะ = เห็นทุกเกาะ · เสียงเปิดตัวไม่มีเสียงอื่นซ้อน   python scratchpad/round10.py OUT.jpg [map|sound]
import base64, io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
from v3 import check
what = sys.argv[2] if len(sys.argv) > 2 else 'map'
p = v3.Page(); ims = []
J = lambda e: json.loads(p.js(f'JSON.stringify({e})'))
def shot(): p.c.send('Page.bringToFront'); time.sleep(.25); ims.append(Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB'))
def wait(s=.5): time.sleep(.1); p.c.send('Page.bringToFront'); p.settle(); time.sleep(s); p.c.send('Page.bringToFront')
MID = "(b=>[b.x+b.width/2,b.y+b.height/2])(document.querySelector('.lbl.isle[data-id=%s]').getBoundingClientRect())"
GROUND = """(()=>{const s=__game.scene,i=__game.lands.findIndex(l=>l.id==='%s'),c=s.islandPos(i),R=__game.lands[i].r;for(const y of [.1,-.4*R])for(let a=0;a<12;a++)for(const k of [.9,.7,.4,0]){const q=s.screen([c[0]+Math.cos(a/2)*R*k,c[1]+y,c[2]+Math.sin(a/2)*R*k]);if(!q)continue;const h=s.pick(q[0],q[1],__game.focus);if(h&&h.land==='%s'&&!h.object&&!s.pickVillager(q[0],q[1],h)&&document.elementFromPoint(q[0],q[1])?.id==='stage')return q}return null})()"""
try:
    if what == 'map':
        p.size(1440, 810); p.go('lang=th&scale=0.7', live=True); p.js("localStorage.setItem('tour','done');__game.explore()"); wait(); shot()
        lands = J('__game.lands.map(l=>l.id)')
        for l in lands:
            for how in ('label', 'ground'):
                p.c.send('Input.dispatchMouseEvent', type='mouseMoved', x=20, y=790); p.js('__game.panels.close();__game.goAll(false)'); wait(.35)   # เมาส์ค้างบนป้าย = ป้ายกางทับเกาะเล็ก
                q = J(MID % l if how == 'label' else GROUND % (l, l))
                if not check(q, f'{l}: no clickable ground on the map'): continue
                p.click(q[0], q[1]); wait(.3)
                c = J(f"(()=>{{const s=__game.scene,i=__game.lands.findIndex(l=>l.id==='{l}'),c=s.islandPos(i),q=s.screen(c);return [q[0],q[1],innerWidth-(__game.panels.isOpen?document.getElementById('panel-box').offsetWidth:0),s.kr.island,__game.panels.openId]}})()")
                check(0 < c[0] < c[2] and c[3] == l, f'{l} by {how}: camera/mascot not there {c}')
                print(' ', l, how, c[3], c[4])
            if l in ('arcade', 'words', 'library'): shot()
        # จากปราสาทข้ามไปเกาะภาษา (บั๊กเดิม: กดแล้วไม่เกิดอะไร)
        p.js("__game.panels.close();__game.goAll(false);__game.focusIsland('library',{open:false})"); wait(.6)
        q = J(GROUND % ('words', 'words')); check(q, 'words ground visible from the academy')
        if q: p.click(*q[:2]); wait(.4); check(p.js('__game.scene.kr.island') == 'words', 'academy → languages by clicking its ground')
        for o in ('book-lang', 'book-other'):
            q = J(f"(b=>[b.x+b.width/2,b.y+b.height/2])(document.querySelector('.lbl.obj[data-id={o}]').getBoundingClientRect())"); p.click(*q); time.sleep(.4); check(p.js('__game.panels.openId') == o, f'label {o} opens'); p.js('__game.panels.close()'); wait(.4)
        # ล้อเมาส์ซูมออก
        for _ in range(14): p.c.send('Page.bringToFront'); p.c.send('Input.dispatchMouseEvent', type='mouseWheel', x=700, y=400, deltaX=0, deltaY=100); time.sleep(.05)
        time.sleep(1.4); p.c.send('Page.bringToFront'); time.sleep(.6); check(p.js('__game.focus') is None, 'zooming out of an island returns to the whole map')
        n = J("[document.querySelectorAll('.lbl.isle.on:not(.behind)').length,__game.scene.cam.zoom]"); print('  labels, zoom', n); check(n[0] == len(lands), f'every island labelled: {n}'); shot()
        check(n[1] < 1.05, f'stops at the full map first {n}'); time.sleep(.8)
        for _ in range(12): p.c.send('Page.bringToFront'); p.c.send('Input.dispatchMouseEvent', type='mouseWheel', x=700, y=400, deltaX=0, deltaY=100); time.sleep(.04)
        time.sleep(1); shot(); check(J('__game.scene.cam.zoom') > 1.9, 'map zooms out further than before (1.6)')
    else:   # บันทึกทุกเสียงที่ "ดังจริง" ในช่วง 6 วิแรก
        SPY = "(()=>{const a=__game.audio;window.__log=[];const at=()=>+(performance.now()-window.__t0).toFixed(0);window.__t0=performance.now();for(const k of ['tone','bubble','noise']){const f=a[k].bind(a);a[k]=(...x)=>{__log.push([at(),k]);return f(...x)}}const o=a.opening.bind(a);a.opening=(...x)=>{__log.push([at(),'OPENING']);return o(...x)}})()"
        for name, x, y in (('tap', 640, 60), ('explore', None, None)):
            p.size(1280, 720); p.js('window.__game=null'); p.c.send('Page.navigate', url=v3.BASE + '?lang=en&scale=0.5')
            for _ in range(100):
                time.sleep(.05); p.c.send('Page.bringToFront')
                try:
                    if p.js('!!window.__game'): break
                except Exception: pass
            p.js(SPY)
            if x is None:   # ปล่อยให้ฉากเปิดเองเงียบๆ แล้วกด Explore เป็นการแตะครั้งแรก
                for _ in range(200):
                    if p.js('__game.scene.live&&!__game.scene.intro'): break
                    time.sleep(.06); p.c.send('Page.bringToFront')
                x, y = J("(r=>[r.x+r.width/2,r.y+r.height/2])(document.getElementById('press-start').getBoundingClientRect())")
            p.js('__t0=performance.now()'); p.click(x, y); v = []
            for _ in range(30): time.sleep(.2); p.c.send('Page.bringToFront'); v.append(J("[Math.round(performance.now()-__t0),__game.audio._bgmEl?+__game.audio._bgmEl.volume.toFixed(4):null]"))
            log = J('__log'); t = [e[0] for e in log if e[1] == 'OPENING']; print(' ', name, log[:12], '| bgm', v[4], v[14], v[-1])
            check(len(t) == 1, f'{name}: opening plays once {t}')
            if t: check(not (z := [e for e in log if e[1] != 'OPENING' and -50 <= e[0] - t[0] < 3500]), f'{name}: other sounds over the opening {z[:6]}'); check(all((b or 0) == 0 for a, b in v if a < t[0] + 3300), f'{name}: music over the opening')
            check((v[-1][1] or 0) > 0, f'{name}: music fades in afterwards {v[-1]}')
    p.errors()
finally:
    p.close()
    if ims:
        W, H = ims[0].size; sh = Image.new('RGB', (W * 2, H * -(-len(ims) // 2)))
        for i, m in enumerate(ims): sh.paste(m, (i % 2 * W, i // 2 * H))
        sh.save(sys.argv[1], quality=86)
    print('❌' if v3.bad else '🎉 passed', len(v3.bad))
