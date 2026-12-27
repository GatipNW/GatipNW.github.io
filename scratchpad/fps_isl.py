# fps_isl.py — เฟรม/วินาทีของแต่ละเกาะ นับเฉพาะตอนแท็บอยู่หน้าจอ + ช่องว่างเฟรมที่ยาวสุด   python scratchpad/fps_isl.py
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3
p = v3.Page()
try:
    p.size(1920, 1080); p.go('lang=en', live=True); p.js("localStorage.setItem('tour','done');__game.explore()")
    p.js("""window.__f=null;document.addEventListener('visibilitychange',()=>{if(__f)__f.vis.push([document.hidden,Math.round(performance.now()-__f.t0)])});
      (function r(t){if(__f){if(!document.hidden&&__f.last&&t-__f.last<1000){__f.g.push(t-__f.last)}__f.last=document.hidden?0:t}requestAnimationFrame(r)})(0)""")
    for name, cmd in (('all', '0'), ('group arcade', "__game.focusIsland('arcade',{open:false})"), ('land arcade', "__game.focusIsland('arcade',{open:false,land:'arcade'})"), ('land words', "__game.focusIsland('library',{open:false,land:'words'})"), ('map again', '__game.goAll()')):
        p.js(cmd); p.settle(); time.sleep(3); p.c.send('Page.bringToFront'); time.sleep(.3)
        p.js("__f={t0:performance.now(),g:[],vis:[],last:0,n0:__game.scene.stats.frames}")
        for _ in range(8): time.sleep(.5); p.c.send('Page.bringToFront')
        print(name, p.js("(()=>{const f=__f;__f=null;const s=f.g.reduce((a,b)=>a+b,0),g=[...f.g].sort((a,b)=>b-a);return JSON.stringify({visibleMs:Math.round(s),rafFps:+(f.g.length/s*1000).toFixed(1),drawn:__game.scene.stats.frames-f.n0,worst:g.slice(0,4).map(x=>+x.toFixed(1)),hidden:f.vis,full:__game.scene.full,gpu:+__game.scene.gpuMs.toFixed(2)})})()"))
finally: p.close()
