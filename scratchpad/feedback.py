# feedback.py — เทสตามฟีดแบ็คผู้ทดสอบ 3 ชาติ (2026-12-27)   python scratchpad/feedback.py OUT.jpg
import base64, io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import v3
from v3 import check
p = v3.Page(); ims = []
def shot(): p.c.send('Page.bringToFront'); ims.append(Image.open(io.BytesIO(base64.b64decode(p.c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB'))
def back(): p.js('history.back()'); time.sleep(.35); p.c.send('Page.bringToFront')
def pt(e): return json.loads(p.js(f'JSON.stringify({e})'))
try:
    p.size(1440, 810); p.go('lang=th&scale=0.6', live=True); p.js("localStorage.setItem('tour','done')")
    p.js("document.getElementById('press-start').click()"); time.sleep(.3); p.settle()
    # คุยกับทุกคน + กระติ๊บ
    for i, (isl, grp) in enumerate(pt('__game.lands.map(l=>[l.id,l.island])')):   # ทุกแผ่นดิน
        p.js(f"__game.focusIsland('{grp}',{{open:false}});__game.scene.kr.goTo?.('{isl}')"); p.settle(); time.sleep(1.4); p.c.send('Page.bringToFront'); p.settle()
        for n in list(range(p.js(f'__game.scene.vil.isl[{i}].list.length'))) + [-1]:
            who = f'{{i:{i},n:{n},kr:{"true" if n < 0 else "false"}}}'
            if n < 0 and isl != grp: continue   # กระติ๊บยืนเกาะหลักของหมวด
            if n < 0:   # รอกระติ๊บลงพื้นก่อน
                for _ in range(40):
                    if not p.js('!!__game.scene.kr.jump'): break
                    p.c.send('Page.bringToFront')
                    time.sleep(.1)
                else: check(False, f'{isl}: mascot never lands')
            up = 1.05 if n < 0 else 1.25 if p.js(f'__game.scene.vil.isl[{i}].list[{n}].slime') else .8   # กลางตัว (สไลม์ npcPoint ลบ .85 ให้เอง)
            x, y, z = pt(f'__game.scene.cam.project(__game.scene.npcPoint({who},{up}))')[:3]
            far = p.js(f'(h=>h&&h.object?h.far:null)(__game.scene.pick({x},{y},__game.focus))')
            if far and z > far + (2.5 if isl == 'festival' else .4): print(' ', isl, n, 'hidden behind an object, skipped'); continue   # ถูกบังอยู่ = เปิดของที่บัง ถูกแล้ว
            p.click(x, y); time.sleep(.12)
            r = pt("[document.querySelector('#talk b').textContent,document.getElementById('talk').classList.contains('on'),__game.panels.openId]")
            print(' ', isl, n, r); check(r[2] is None, f'{isl}: clicking character {n} opened a card {r}'); 
            if r[2]: p.js('__game.panels.close()'); time.sleep(.1)
        if isl == 'festival': shot()
    # ปุ่มย้อนกลับถอยทีละชั้น
    p.js("__game.goAll();__game.open('cab-dh')"); time.sleep(.5); back(); check(p.js("!__game.panels.isOpen&&__game.mode==='world'"), 'Back closes the card')
    back(); check(p.js("__game.focus===null&&__game.mode==='world'"), 'Back returns to the map'); back(); check(p.js("__game.mode==='hero'"), 'Back returns to the front page')
    p.js('__game.resume.open()'); time.sleep(.2); back(); check(p.js('!__game.resume.isOpen'), 'Back closes the resume')
    # ชื่อ 18+ ต้องไม่โผล่จนกว่าจะกด
    for l in ('th', 'en', 'ja'):
        r = pt(f"""await (async()=>{{const {{i18n}}=await import('/js/i18n.js'),{{GAMES}}=await import('/js/data/content.js');i18n.set('{l}');__game.open('cab-sticky');__game.panels.showPage(2);
          const names=GAMES.filter(g=>g.mature).flatMap(g=>[g.en,g.th]).filter(Boolean),b=document.getElementById('panel-body'),a=names.filter(n=>b.innerText.includes(n)).length;
          __game.panels.close();__game.resume.open();const c=names.filter(n=>document.getElementById('resume-box').innerText.includes(n)).length;__game.resume.close();return [a,c]}})()""") if False else json.loads(p.js(f"""(async()=>{{const {{i18n}}=await import('/js/i18n.js'),{{GAMES}}=await import('/js/data/content.js');i18n.set('{l}');__game.open('cab-sticky');__game.panels.showPage(2);
          const names=GAMES.filter(g=>g.mature).flatMap(g=>[g.en,g.th]).filter(Boolean),b=document.getElementById('panel-body'),a=names.filter(n=>b.innerText.includes(n)).length;
          __game.panels.close();__game.resume.open();const c=names.filter(n=>document.getElementById('resume-box').innerText.includes(n)).length;__game.resume.close();return JSON.stringify([a,c])}})()""", awaitp=True))
        check(r == [0, 0], f'{l}: 18+ names visible {r}')
    p.js("__game.open('cab-sticky');__game.panels.showPage(2)"); time.sleep(.7); shot()
    p.js("document.querySelectorAll('.gthumb')[3].click()"); time.sleep(.9); shot(); p.js("document.querySelector('.gcar-slide:nth-child(4) .gcard-reveal').click()"); time.sleep(.5); shot(); p.js('__game.panels.close()')
    p.errors()
    # มือถือ: แตะเหนือการ์ดต้องปิดอย่างเดียว ไม่ไปโดนปุ่มภาษา
    p.size(390, 844, True); p.go('lang=ja&scale=0.6', live=True); p.js("__game.explore();__game.open('cab-sticky')"); time.sleep(.8)
    p.click(167, 20); time.sleep(.4); check(p.js("!__game.panels.isOpen&&document.documentElement.lang==='ja'"), 'tap above the card only closes it')
    p.js("__game.open('book-events')"); time.sleep(.6); p.js('__game.panels.showPage(1)'); time.sleep(.4); shot(); p.js("__game.panels.close();__game.resume.open()"); time.sleep(.3); p.js("document.getElementById('resume-mode').scrollTop=1500"); time.sleep(.3); shot(); p.js("document.querySelector('.glist-fold').scrollIntoView({block:'center'})"); time.sleep(.3); shot()
    p.errors()
finally:
    p.close()
    H = 810; sh = Image.new('RGB', (sum(int(m.width * H / m.height) for m in ims[:4]) // 2 + 0, H * 2)); x = y = 0
    for m in ims[:4]:
        w = int(m.width * H / m.height)
        if x + w > sh.width: x, y = 0, y + H
        sh.paste(m.resize((w, H)), (x, y)); x += w
    sh.save(sys.argv[1], quality=86); sh = Image.new('RGB', (390 * len(ims[4:]) or 1, 844))
    for i, m in enumerate(ims[4:]): sh.paste(m, (i * 390, 0))
    sh.save(sys.argv[1].replace('.jpg', '-m.jpg'), quality=88)
    print('❌' if v3.bad else '🎉 passed', len(v3.bad))
