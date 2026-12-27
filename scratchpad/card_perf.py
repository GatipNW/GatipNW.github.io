# card_perf.py — เฟรมจริงทุก 0.5 วิ ตอนการ์ดเปิดค้างไว้ (จับอาการแกว่ง 120↔60)   python scratchpad/card_perf.py
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3
p = v3.Page()
try:
    p.size(1920, 1080); p.go('lang=en', live=True); p.js('__game.explore()'); p.js("__game.open('cab-sticky')"); p.settle()
    p.js("window.V=[];window.T0=performance.now();document.addEventListener('visibilitychange',()=>V.push([Math.round(performance.now()-T0),document.hidden?'hide':'show']));window.G=[];let lt=0;const gap=n=>{if(lt&&n-lt>40)G.push([Math.round(lt-T0),Math.round(n-lt)]);lt=n;requestAnimationFrame(gap)};requestAnimationFrame(gap);0")
    p.js("window.L=[];let r=0;const raf=()=>{r++;requestAnimationFrame(raf)};raf();let f=__game.scene.stats.frames,t=performance.now();setInterval(()=>{const s=__game.scene,n=performance.now(),k=1000/(n-t);L.push([Math.round((s.stats.frames-f)*k),Math.round(r*k),+s.full,s.scale,+s.gpuMs.toFixed(1),+document.hidden].join('/'));f=s.stats.frames;t=n;r=0},500);0")
    for _ in range(26): time.sleep(1); p.c.send('Page.bringToFront')
    print('scene/raf/full/scale/gpu/hidden\n', p.js("L.join('  ')")); print('frame gaps >40ms [at, len]', p.js('JSON.stringify(G)')); print('tab hidden/shown (test browser, not the site)', p.js('JSON.stringify(V)')); p.errors()
finally: p.close()
