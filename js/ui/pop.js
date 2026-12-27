// ============================================
// pop.js — ฟองแตกตรงจุดที่กด (DOM + transform/opacity ล้วน การ์ดจอจัดการเอง ไม่กระทบเฟรม)
// ============================================
const N = 8;
const pool = [];
let at = 0;

export function pop(x, y, color = '#ffd65c') {
  if (!pool.length) for (let i = 0; i < 5; i++) {
    const e = document.createElement('div');
    e.className = 'popfx'; e.setAttribute('aria-hidden', 'true');
    for (let k = 0; k <= N; k++) e.appendChild(document.createElement('i'));
    document.body.appendChild(e); pool.push(e);
  }
  const e = pool[at++ % pool.length], o = { duration: 460, easing: 'cubic-bezier(.12,.8,.3,1)', fill: 'forwards' }, r0 = Math.random() * 6.28;
  e.style.cssText = `left:${x}px;top:${y}px;--c:${color}`;
  [...e.children].forEach((d, k) => {
    if (!k) { d.animate([{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1)', opacity: 0.8, offset: 0.55 }, { transform: 'scale(1.18)', opacity: 0 }], o); return; }
    const a = r0 + k / N * 6.283, r = 30 + Math.random() * 20, to = `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)`;
    d.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `${to} scale(1)`, opacity: 1, offset: 0.55 }, { transform: `${to} translateY(9px) scale(0)`, opacity: 0 }], { ...o, duration: 420 + Math.random() * 180 });
  });
}
