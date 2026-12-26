# shoot_scene.py — ถ่ายภาพนิ่งจาก shader จริง: poster 2 แนว (assets/v3/) + ภาพฉากสำหรับ OG
# ใช้ตอนแก้ฉาก/ผังเกาะ:  python tools/serve.py  (อีกหน้าต่าง)  แล้ว  python tools/shoot_scene.py
import base64, io, os, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scratchpad'))
sys.stdout.reconfigure(encoding='utf-8')
import drive
from PIL import Image, ImageDraw, ImageFont

proc, ws = drive.launch(gpu=True, url=drive.URL + '/?q=high&intro=0')
c = drive.CDP(ws)
try:
    for _ in range(90):
        time.sleep(0.5)
        if c.js('!!(window.__game && (__game.scene.live || __game.scene.failed))'): break
    assert c.js('__game.scene.live'), c.js('JSON.stringify(__game.scene.stats)')
    def grab(w, h, view):
        u = c.js(f"__game.scene.capture({w},{h},{view},{{scale:1.6}})", awaitp=True)
        return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((w, h), Image.LANCZOS)
    os.makedirs(os.path.join(ROOT, 'assets', 'v3'), exist_ok=True)
    for key, w, h in (('wide', 1920, 1080), ('tall', 900, 1600)):
        out = os.path.join(ROOT, 'assets', 'v3', f'islands-{key}.webp')
        grab(w, h, f"'{key}'").save(out, quality=80, method=6)
        print(key, os.path.getsize(out) // 1024, 'KB')
    # OG image — ข้อความอังกฤษล้วน (ฟอนต์ระบบของ PIL ไม่มีสระไทย)
    og = grab(1200, 630, "{rect:{l:580,t:30,r:1185,b:600},pitch:0.19}").convert('RGBA')
    ly = Image.new('RGBA', og.size); d = ImageDraw.Draw(ly)
    d.rounded_rectangle((44, 130, 524, 500), 32, fill=(255, 253, 248, 245))
    f = lambda n, s: ImageFont.truetype(rf'C:\Windows\Fonts\{n}', s)
    ink, acc, mut = (36, 28, 58), (106, 72, 240), (81, 71, 106)
    d.text((82, 162), 'NIPITH', font=f('segoeuib.ttf', 54), fill=acc)
    d.text((82, 220), 'WONGSIRIKUL', font=f('segoeuib.ttf', 54), fill=ink)
    d.text((84, 296), 'P O R T F O L I O', font=f('seguisb.ttf', 20), fill=mut)
    d.text((82, 344), 'Game Localization · LQA', font=f('seguisb.ttf', 30), fill=ink)
    d.text((82, 384), 'Thai-market Marketing', font=f('seguisb.ttf', 30), fill=ink)
    d.text((82, 434), 'JA / EN → TH', font=f('segoeuib.ttf', 28), fill=acc)
    out = os.path.join(ROOT, 'assets', 'og-image.jpg')
    Image.alpha_composite(og, ly).convert('RGB').save(out, quality=88)
    print('og', os.path.getsize(out) // 1024, 'KB')
finally:
    drive.stop(proc, c)
