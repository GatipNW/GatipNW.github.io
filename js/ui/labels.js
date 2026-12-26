// ============================================
// labels.js — ป้ายชื่อเกาะ/วัตถุ = ปุ่ม HTML จริง ลอยตามตำแหน่งในฉาก (คม · แปลได้ · กด Tab ได้)
// ============================================
import { ISLANDS, OBJECTS } from '../data/islands.js';
import { i18n } from '../i18n.js';

const LEAD = 16;   // ป้ายลอยเหนือยอดหลังคา ไม่ทับของ

export class Labels {
  constructor({ root, scene, onIsland, onObject }) {
    this.scene = scene;
    this.items = [];
    const make = (target, kind, click) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `lbl ${kind}`;
      b.dataset.id = target.id;
      b.style.setProperty('--c', target.color);
      b.append(document.createElement('span'));
      if (kind === 'isle') b.append(document.createElement('small'));
      b.addEventListener('click', () => click(target.id));
      const over = (on) => scene.setHover(on
        ? { island: target.island || target.id, object: target.island ? target.id : null } : null);
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over(true); });
      b.addEventListener('pointerleave', () => over(false));
      b.addEventListener('focus', () => over(true));
      b.addEventListener('blur', () => over(false));
      root.appendChild(b);
      this.items.push({ target, kind, el: b, on: false, w: 0, h: 0 });
    };
    for (const isl of ISLANDS) make(isl, 'isle', onIsland);
    for (const o of OBJECTS) make(o, 'obj', onObject);
    i18n.onChange(() => this.render());
    this.render();
  }

  render() {
    for (const it of this.items) {
      const [name, sub] = it.el.children;
      if (it.kind === 'isle') {
        name.textContent = i18n.t(`islands.${it.target.id}.name`);
        sub.textContent = i18n.t(`islands.${it.target.id}.sub`);
      } else name.textContent = i18n.t('zones')[it.target.id];
    }
    this.measure();
  }

  // show: 'none' | 'all' (ป้ายเกาะ) | island id (ป้ายวัตถุบนเกาะนั้น)
  set(show) {
    for (const it of this.items) {
      it.on = it.kind === 'isle' ? show === 'all' : it.target.island === show;
      it.el.classList.toggle('on', it.on);
      it.el.tabIndex = it.on ? 0 : -1;
    }
    this.measure();
  }

  setSeen(seen) {
    for (const it of this.items) {
      it.el.classList.toggle('seen', it.kind === 'isle'
        ? OBJECTS.filter((o) => o.island === it.target.id).every((o) => seen.has(o.id)) : seen.has(it.target.id));
    }
    this.measure();
  }

  get(id) { return this.items.find((it) => it.target.id === id)?.el; }

  // full = ความกว้างตอนกางบรรทัดรอง (ชี้/โฟกัส) — ใช้กันไม่ให้ล้นขอบจอ
  measure() {
    for (const it of this.items) {
      it.w = it.el.offsetWidth; it.h = it.el.offsetHeight;
      it.full = Math.max(it.w, (it.el.children[1]?.offsetWidth || 0) + 28);
    }
  }

  place() {
    const W = window.innerWidth;
    const done = [];
    // ใกล้กล้อง (ล่างจอ) วางก่อน · ป้ายที่ทับกันถูกดันขึ้น
    const list = [];
    for (const it of this.items) {
      if (!it.on) continue;
      const s = this.scene.screen(this.scene.labelPoint(it.target));
      if (s) list.push({ it, s, x: Math.max(it.full / 2 + 8, Math.min(W - it.full / 2 - 8, s[0])), y: Math.max(it.h + 72, s[1] - LEAD) });
    }
    list.sort((a, b) => b.y - a.y);
    for (const L of list) {
      for (const d of done) {
        if (Math.abs(L.x - d.x) < (L.it.w + d.it.w) / 2 + 4 && L.y > d.y - d.it.h - 6 && L.y - L.it.h < d.y + 4) L.y = d.y - d.it.h - 8;
      }
      done.push(L);
      // เส้นโยงจากป้ายถึงของจริง: ยาวตามที่ถูกดันขึ้น · เลื่อนข้างตามเมื่อป้ายติดขอบจอ
      const dx = Math.max(12 - L.it.w / 2, Math.min(L.it.w / 2 - 12, L.s[0] - L.x));
      L.it.el.style.setProperty('--lead', `${Math.max(0, Math.min(120, L.s[1] - L.y)).toFixed(0)}px`);
      if (L.it.kind === 'isle') L.it.el.style.setProperty('--drop', `${Math.max(0, L.it.h + 90 - L.y).toFixed(0)}px`);   // ติดแถบบน = กางลงล่างแทน
      L.it.el.style.setProperty('--dx', `${dx.toFixed(0)}px`);
      L.it.el.style.transform = `translate(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
}
