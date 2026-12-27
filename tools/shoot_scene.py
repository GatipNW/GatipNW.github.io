# shoot_scene.py — ถ่ายภาพนิ่งจาก shader จริง: poster 2 แนว (assets/v3/) + ภาพฉากสำหรับ OG
# ใช้ตอนแก้ฉาก/ผังเกาะ:  python tools/serve.py  (อีกหน้าต่าง)  แล้ว  python tools/shoot_scene.py
import base64, io, os, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scratchpad'))
sys.stdout.reconfigure(encoding='utf-8')
import drive
from PIL import Image

proc, ws = drive.launch(gpu=True, url=drive.URL + '/?q=high&intro=0&lang=en')
c = drive.CDP(ws)
try:
    for _ in range(90):
        time.sleep(0.5)
        if c.js('!!(window.__game && (__game.scene.live || __game.scene.failed))'): break
    assert c.js('__game.scene.live'), c.js('JSON.stringify(__game.scene.stats)')
    for _ in range(20): time.sleep(.2); c.send('Page.bringToFront')   # รอจอเรือเหาะโหลดภาพแรก
    def grab(w, h, view):
        u = c.js(f"__game.scene.capture({w},{h},{view},{{scale:1.0}})", awaitp=True)
        return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((w, h), Image.LANCZOS)
    os.makedirs(os.path.join(ROOT, 'assets', 'v3'), exist_ok=True)
    for key, w, h in (('wide', 1920, 1080), ('tall', 900, 1600)):
        out = os.path.join(ROOT, 'assets', 'v3', f'islands-{key}.webp')
        grab(w, h, f"'{key}'").save(out, quality=80, method=6)
        print(key, os.path.getsize(out) // 1024, 'KB')
    # OG image = หน้าแรกจริง (อังกฤษ) ซ่อนปุ่ม เหลือชื่อ+สายงาน+ผืนผ้าตัวเลข — หน้าตาตรงกับเว็บเสมอ
    c.send('Emulation.setDeviceMetricsOverride', width=1200, height=630, deviceScaleFactor=1, mobile=False)
    c.js("""document.head.insertAdjacentHTML('beforeend','<style>#hud,#intro-actions,#lang-pick{display:none!important}#intro-stats{margin-bottom:0!important}#hero{padding-left:58px!important}#intro-logo{font-size:60px!important}#hero-card{width:560px!important}</style>')""")
    for _ in range(12): time.sleep(.2); c.send('Page.bringToFront')
    out = os.path.join(ROOT, 'assets', 'og-image.jpg')
    Image.open(io.BytesIO(base64.b64decode(c.send('Page.captureScreenshot', format='png')['data']))).convert('RGB').save(out, quality=90)
    print('og', os.path.getsize(out) // 1024, 'KB')
finally:
    drive.stop(proc, c)
