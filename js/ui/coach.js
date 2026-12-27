// ============================================
// coach.js — สอนใช้ครั้งแรก: รูปเมาส์/นิ้วขยับให้ดู 3 ท่า (ลาก · ซูม · คลิก) ทำท่าไหนได้ ข้อนั้นติ๊กถูกเอง
//   ไม่บังฉาก ไม่ล็อกปุ่มอื่น · เห็นครั้งเดียว (localStorage.tour) · เปิดซ้ำได้จากเมนู
// ============================================
import { i18n } from '../i18n.js';
import { audio } from '../audio.js';

const STEPS = ['drag', 'zoom', 'click'];
const MOUSE = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <g class="arr"><path d="M26 60H6m0 0 8-8M6 60l8 8"/><path d="M94 60h20m0 0-8-8m8 8-8 8"/></g><g class="arr-v"><path d="M104 44V26m0 0-7 7m7-7 7 7"/><path d="M104 76v18m0 0-7-7m7 7 7-7"/></g>
  <g class="dev"><rect class="body" x="36" y="20" width="48" height="78" rx="24"/><path class="btn" d="M59 21.500C46.500 22 37.500 31.500 37.500 44v8H59Z"/><path class="line" d="M36.500 53h47M60 21v32"/><rect class="whl" x="55.500" y="30" width="9" height="16" rx="4.500"/></g>
  <circle class="tap" cx="50" cy="36" r="10"/></svg>`;
const HAND = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <g class="arr"><path d="M26 40H6m0 0 8-8M6 40l8 8"/><path d="M94 40h20m0 0-8-8m8 8-8 8"/></g><circle class="tap" cx="54" cy="34" r="12"/>
  <g class="dev"><path class="body" d="M47 38a7 7 0 0 1 14 0v24l19 5c6 1.600 9 6 8 12l-3 17c-1 6-5 9-11 9H58c-5 0-8-2-11-6L32 80c-3-4.500 3-10 8-6l7 6Z"/></g>
  <g class="two"><circle cx="40" cy="78" r="8"/><circle cx="80" cy="38" r="8"/><path d="m50 68 20-20"/></g></svg>`;

export class Coach {
  constructor({ onDone }) {
    this.el = document.getElementById('coach');
    this.touch = matchMedia('(pointer: coarse)').matches;
    // เครื่องที่มีทั้งเมาส์และจอสัมผัส: สอนตามสิ่งที่ผู้ใช้แตะจริง
    window.addEventListener('pointerdown', (e) => { const t = e.pointerType === 'touch'; if (t === this.touch) return; this.touch = t; if (this.on) this.render(); }, true);
    this.onDone = onDone;
    this.el.innerHTML = `<div class="art"></div><div class="txt"><small></small><strong></strong><p></p><ol></ol></div><button type="button"></button>`;
    this.el.querySelector('button').addEventListener('click', () => { audio.play('click'); this.stop(); });
    i18n.onChange(() => { if (this.on) this.render(); });
  }
  get seen() { try { return localStorage.getItem('tour') === 'done'; } catch { return false; } }
  start(force) {
    if (this.on || (this.seen && !force)) return false;
    this.on = true; this.done = new Set(); this.sum = {};
    this.el.classList.remove('hidden'); document.documentElement.classList.add('coaching');
    this.render(); return true;
  }
  // ผู้ใช้ทำท่านี้แล้ว · drag/zoom ต้องสะสมระยะพอสมควรก่อนถึงนับ (n)
  did(step, n = 1) {
    if (!this.on || this.done.has(step)) return;
    this.sum[step] = (this.sum[step] || 0) + n;
    if (this.sum[step] < 1) return;
    this.done.add(step); audio.play('found');
    if (this.done.size === STEPS.length) { this.render(); clearTimeout(this.t); this.t = setTimeout(() => this.stop(), 1500); } else this.render();
  }
  render() {
    const T = i18n.t('ui.coach'), all = this.done.size === STEPS.length, s = STEPS.find((x) => !this.done.has(x)) || 'click', d = T[this.touch ? 'touch' : 'mouse'];
    const art = this.el.querySelector('.art'); if (art.dataset.t !== String(this.touch)) { art.dataset.t = this.touch; art.innerHTML = this.touch ? HAND : MOUSE; }
    this.el.dataset.step = all ? 'ok' : s;
    this.el.querySelector('small').textContent = all ? '' : `${T.head} ${this.done.size + 1}/${STEPS.length}`;
    this.el.querySelector('strong').textContent = all ? T.ok : d[s][0];
    this.el.querySelector('p').textContent = all ? T.okSub : d[s][1];
    this.el.querySelector('button').textContent = all ? T.close : T.skip;
    this.el.querySelector('ol').replaceChildren(...STEPS.map((x) => { const li = document.createElement('li'); li.textContent = x === 'click' && this.touch ? T.tap : T.short[x]; li.className = this.done.has(x) ? 'ok' : x === s && !all ? 'now' : ''; return li; }));
  }
  stop() {
    if (!this.on) return;
    this.on = false; clearTimeout(this.t);
    try { localStorage.setItem('tour', 'done'); } catch { /* private mode */ }
    this.el.classList.add('hidden'); document.documentElement.classList.remove('coaching'); this.onDone?.();
  }
}
