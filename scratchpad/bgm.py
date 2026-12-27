# bgm.py — เพลงต้องเล่นต่อเมื่อกลับหน้าแรก (ปิดเสียงลำโพงไว้ ตรวจจากสถานะ <audio>)
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3
p = v3.Page()
S = "(async()=>{const a=(await import('/js/audio.js')).audio,e=a._bgmEl;return JSON.stringify(e?[e.paused,+e.currentTime.toFixed(1),e.volume,a.muted]:null)})()"
try:
    p.size(1280, 720); p.go('lang=th', live=True)
    def st(n): time.sleep(1.2); r = p.js(S, awaitp=True); print(n, r); return json.loads(r or 'null')
    st('hero'); p.js("document.getElementById('press-start').click()"); a = st('explore')
    p.js("__game.open('cab-sticky')"); st('card'); p.js("__game.panels.close();document.getElementById('home-btn').click()"); b = st('home'); c = st('home+1s')
    p.js("document.getElementById('title-resume').click()"); st('resume'); p.js("__game.resume.close()"); st('after resume')
    p.go('lang=th', live=True); p.click(640, 60); d = st('reload + first click')
    v3.check(c and not c[0] and c[1] > b[1], 'music keeps playing at home'); v3.check(d and not d[0], 'music starts on first click after reload')
finally: p.close()
