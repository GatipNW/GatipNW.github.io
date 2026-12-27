# fps.py — เฟรมจริงต่อวินาที + เวลาจาวาสคริปต์ต่อเฟรม (จอ 1920×1080)   python scratchpad/fps.py   ★ ต้องไม่มีเกม/โปรแกรมกินการ์ดจอ
import json, os, subprocess, sys, time
clk = lambda: subprocess.run(['nvidia-smi', '--query-gpu=clocks.gr,utilization.gpu', '--format=csv,noheader'], capture_output=True, text=True).stdout.strip()
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3
p = v3.Page()
try:
    p.size(1920, 1080); p.go('lang=en', live=True); p.js('__game.explore()')
    for name, cmd in (('all', '0'), ('arcade', "__game.focusIsland('arcade',{open:false})"), ('card', "__game.open('cab-sticky')")):
        p.js(cmd); p.settle(); [(time.sleep(1), p.c.send("Page.bringToFront")) for _ in range(5)]
        a = p.js('__game.scene.stats.frames'); t = p.js('performance.now()'); time.sleep(3); b = p.js('__game.scene.stats.frames'); u = p.js('performance.now()')
        print(name, 'fps', round((b - a) / (u - t) * 1000, 1), p.js("(s=>JSON.stringify({hz:+s.hz.toFixed(2),gpu:+s.gpuMs.toFixed(2),scale:s.scale,full:s.full}))(__game.scene)"), '| clock', clk())
finally: p.close()
