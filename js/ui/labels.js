// ============================================
// labels.js — ป้ายชื่อเกาะ/วัตถุ = ปุ่ม HTML จริง ลอยตามตำแหน่งในฉาก (คม · แปลได้ · กด Tab ได้)
// ============================================
import { ISLANDS, LANDS, OBJECTS } from '../data/islands.js';
import { i18n } from '../i18n.js';

const LEAD = 16;   // ป้ายลอยเหนือยอดหลังคา ไม่ทับของ

export class Labels {
  constructor({ root, scene, onIsland, onObject }) {
    this.scene = scene; this.root = root;
    this.items = [];
    const make = (target, kind, click) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `lbl ${kind}`;
      b.dataset.id = target.id;
      b.style.setProperty('--c', target.color); b.dataset.isl = target.island;               // ลายทอ + สีย้อมประจำเกาะ
      b.style.setProperty('--dye', ISLANDS.find((i) => i.id === target.island).deep);
      b.append(document.createElement('span'));
      if (kind === 'isle') b.append(document.createElement('small'));
      b.append(document.createElement('em'));                 // จุดขาย เห็นก่อนกด
      b.addEventListener('click', () => click(target.id));
      const over = (on) => scene.setHover(on
        ? { island: target.island, land: kind === 'isle' ? target.id : target.land, object: kind === 'isle' ? null : target.id } : null);
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over(true); });
      b.addEventListener('pointerleave', () => over(false));
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) over(true); });
      b.addEventListener('blur', () => over(false));
      root.appendChild(b);
      this.items.push({ target, kind, el: b, on: false, w: 0, h: 0 });
    };
    for (const l of LANDS) make({ ...l, color: ISLANDS.find((i) => i.id === l.island).color }, 'isle', onIsland);   // ทุกเกาะในฉาก = เข้าได้ มีป้าย (รอบ 10)
    for (const o of OBJECTS) make(o, 'obj', onObject);
    i18n.onChange(() => this.render());
    this.render();
  }

  render() {
    for (const it of this.items) {
      const [name, sub] = it.el.children;
      it.el.lastChild.textContent = i18n.t('ui.perks')[it.target.id];
      if (it.kind === 'isle') {
        name.textContent = i18n.t(`islands.${it.target.id}.name`);
        sub.textContent = i18n.t(`islands.${it.target.id}.sub`);
      } else name.textContent = i18n.t('zones')[it.target.id];
    }
    this.measure();
  }

  // show: 'none' | 'all' (ป้ายเกาะ) | หมวด (ป้ายวัตถุทั้งหมวด) · land = เฉพาะเกาะย่อยนี้
  set(show, land = null) {
    for (const it of this.items) {
      it.on = it.kind === 'isle' ? show === 'all' : it.target.island === show && (!land || it.target.land === land);
      it.el.classList.toggle('on', it.on);
      it.el.tabIndex = it.on ? 0 : -1;
    }
    this.measure();
  }

  setSeen(seen) {
    for (const it of this.items) {
      it.el.classList.toggle('seen', it.kind === 'isle'
        ? OBJECTS.filter((o) => o.land === it.target.id).every((o) => seen.has(o.id)) : seen.has(it.target.id));
    }
    this.measure();
  }

  // เครื่องหมาย ! บนเควสต์ที่แนะนำให้ดูถัดไป (ทั้งตัววัตถุและเกาะของมัน)
  setQuest(o) { for (const it of this.items) it.el.classList.toggle('quest', !!o && (it.target.id === o.id || it.target.id === o.land)); this.measure(); }

  get(id) { return this.items.find((it) => it.target.id === id)?.el; }

  // full = ความกว้างตอนกางบรรทัดรอง (ชี้/โฟกัส) — ใช้กันไม่ให้ล้นขอบจอ
  measure() {
    for (const it of this.items) {
      it.w = it.el.offsetWidth; it.h = it.el.offsetHeight;
      it.full = Math.max(it.w, (it.kind === 'isle' ? it.el.children[1].offsetWidth : 0) + 28);
    }
  }

  place() {
    const W = window.innerWidth, far = this.scene.cam.zoom > 1.3;      // ซูมออกไกล = เหลือแค่ชื่อ ป้ายจะได้ไม่บังเกาะ
    if (far !== this.far) { this.far = far; this.root.classList.toggle('far', far); this.measure(); }
    const bar = document.getElementById('home-btn').getBoundingClientRect().left || W, roof = (x, w) => (x + w / 2 > bar - 14 ? 66 : 8);   // ใต้แถบบนเท่านั้นที่ต้องหลบ ที่อื่นลอยขึ้นได้สุดจอ ไม่บังเกาะ
    const done = [];
    // ใกล้กล้อง (ล่างจอ) วางก่อน · ป้ายที่ทับกันถูกดันขึ้น
    const list = [];
    for (const it of this.items) {
      if (!it.on) continue;
      const s = this.scene.screen(this.scene.labelPoint(it.target));
      const behind = it.kind === 'isle' && !!s && this.scene.occluded(it.target.id);
      if (it.behind !== behind) { it.behind = behind; it.el.classList.toggle('behind', behind); }   // เกาะโดนบัง = ป้ายจางไปด้วย
      if (s && !behind) { const x = Math.max(it.full / 2 + 8, Math.min(W - it.full / 2 - 8, s[0])); list.push({ it, s, x, y: Math.max(it.h + roof(x, it.w) + 6, s[1] - LEAD) }); }
    }
    list.sort((a, b) => b.y - a.y);
    for (const L of list) {
      for (const d of done) {
        if (Math.abs(L.x - d.x) < (L.it.w + d.it.w) / 2 + 4 && L.y > d.y - d.it.h - 6 && L.y - L.it.h < d.y + 4) L.y = d.y - d.it.h - 8;
      }
      L.y = Math.max(L.y, L.it.h + roof(L.x, L.it.w));          // ไม่มุดใต้แถบบน
      for (const d of done) {                    // ติดเพดานแล้วยังทับ = เลื่อนออกข้างแทน
        const need = (L.it.w + d.it.w) / 2 + 6, dx = L.x - d.x;
        if (Math.abs(dx) < need && L.y > d.y - d.it.h - 4 && L.y - L.it.h < d.y + 4) L.x = Math.max(L.it.w / 2 + 8, Math.min(W - L.it.w / 2 - 8, d.x + (dx < 0 ? -need : need)));
      }
      done.push(L);
      // เส้นโยงจากป้ายถึงของจริง: ยาวตามที่ถูกดันขึ้น · เลื่อนข้างตามเมื่อป้ายติดขอบจอ
      const dx = Math.max(12 - L.it.w / 2, Math.min(L.it.w / 2 - 12, L.s[0] - L.x));
      L.it.el.style.setProperty('--lead', `${Math.max(0, Math.min(120, L.s[1] - L.y)).toFixed(0)}px`);
      if (L.it.kind === 'isle') L.it.el.style.setProperty('--drop', `${Math.max(0, L.it.h + roof(L.x, L.it.w) + 24 - L.y).toFixed(0)}px`);   // ติดแถบบน = กางลงล่างแทน
      L.it.el.style.setProperty('--dx', `${dx.toFixed(0)}px`);
      L.it.el.style.transform = `translate(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
}
