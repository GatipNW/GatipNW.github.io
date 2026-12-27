// ============================================
// resume.js — Resume Mode: หน้าอ่านปกติ (HTML scroll) สำหรับผู้รับนามบัตรที่รีบ
// - เปิดได้ตั้งแต่หน้าแรก (ไม่ต้องเล่นเกม) — ผ่านปุ่ม 📄 บนหน้าแรก / HUD / เมนูทางลัด
// - เนื้อหาชุดเดียวกับ panel ในเกม (STRINGS[lang].panels + GAMES) ผ่าน buildChapter(full)
// - โครงหน้า: ชื่อ + สายงาน → เอกสาร → สรุป → ข้อมูลที่ HR ถาม + ติดต่อ → กลุ่มหัวข้อตาม
//   resume.groups (★ ฉบับ ja เรียงตามโครง 職務経歴書 จริง — อยู่ใน content.js ห้ามยุบ) → ท้ายหน้า
// ============================================

import { BRAND } from '../data/content.js';
import { i18n } from '../i18n.js';
import { audio } from '../audio.js';
import { buildChapter, buildLinks, buildDocs, buildStats, buildBullets } from './panels.js';

// ลำดับความสำคัญ: 1 = งานหลัก (การ์ดเด่น + ตัวเลข) · 2 = งานรอง · 3 = เสริม (บรรทัดเดียว)
const RANK = { 'arcade-1': 1, 'arcade-3': 1, other: 3, youtube: 3, network: 3, writing: 3, esport: 3 };
const JOBS = ['arcade-1', 'arcade-3', 'arcade-2', 'arcade-4'];   // sub = "ตำแหน่ง · ช่วงเวลา · รูปแบบ"
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const plain = (s) => s.replace(/^[^\p{L}\p{N}]+/u, '');            // ตัดอีโมจินำหน้า ให้หน้านี้อ่านแบบเอกสาร
const noTab = (s) => s.split(/(?<=[.!?。])\s+|\s+·\s+/).filter((x) => !/แท็บ|\btab\b|タブ/i.test(x)).join(' · ');   // ประโยคที่พูดถึงแท็บในการ์ด ใช้ไม่ได้ที่นี่
// ตัวเลขผลงานเป็นตัวหนา กวาดตาเจอ
const NUM = /((?!18\+)\d[\d,.]*\s?(?:K\+|M\+|\+|%|万?(?:文字|語|タイトル|本)以上))/;
const strong = (li) => { const parts = li.textContent.split(NUM); li.replaceChildren(...parts.map((t, i) => (i % 2 ? el('strong', null, t) : t))); };

export class ResumeMode {
  /** @param onOpenChange  callback(isOpen) — main ใช้หยุด/คืนการเดินของผู้เล่น */
  constructor({ onOpenChange }) {
    this.onOpenChange = onOpenChange;
    this.root = document.getElementById('resume-mode');
    this.box = document.getElementById('resume-box');
    this.closeBtn = document.getElementById('resume-close');
    this._open = false;
    this.expanded = new Set();   // หัวข้อที่กางไว้ (จำข้ามการสลับภาษา)
    this.root.addEventListener('scroll', () => this.markToc(), { passive: true });

    this.closeBtn.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (!this._open) return;
      if (e.code === 'Escape') { e.preventDefault(); this.close(); return; }
      // focus trap: Tab วนอยู่ในหน้าต่าง Resume (พื้นหลัง/HUD ไม่รับโฟกัส)
      if (e.code === 'Tab') {
        // ★ ห้ามใช้ offsetParent — ปุ่มปิดเป็น position:fixed จึงได้ null แล้วหลุดจาก trap (เจอตอนเทส a11y.py)
        const items = [this.closeBtn, ...this.box.querySelectorAll(
          'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])')]
          .filter((it) => it.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const cur = document.activeElement;
        if (!this.root.contains(cur)) { e.preventDefault(); first.focus(); return; }
        if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
      }
    });
    i18n.onChange(() => { if (this._open) this.render(); });
  }

  get isOpen() { return this._open; }

  open() {
    if (this._open) return;
    this._open = true;
    this.openedAt = performance.now();
    this.returnFocus = document.activeElement;
    this.render();
    this.root.classList.remove('hidden');
    this.root.scrollTop = 0;
    this.markToc();
    audio.play('pop');
    this.onOpenChange(true);
    this.closeBtn.focus({ preventScroll: true });
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this.root.classList.add('hidden');
    audio.play('click');
    this.onOpenChange(false);
    const rf = this.returnFocus;
    this.returnFocus = null;
    if (rf && rf.isConnected && rf !== document.body) rf.focus({ preventScroll: true });
  }

  // หัวข้อที่กำลังอ่านในสารบัญ
  markToc() {
    if (!this.toc || !this.root.clientHeight) return;   // ยังซ่อนอยู่ = วัดไม่ได้
    const line = this.toc.getBoundingClientRect().bottom + 40, hs = [...this.box.querySelectorAll('.resume-group')];
    let k = -1;
    hs.forEach((h, i) => { if (h.getBoundingClientRect().top < line) k = i; });
    if (this.root.scrollTop + this.root.clientHeight > this.root.scrollHeight - 4) k = hs.length - 1;
    if (k === this.tocAt) return;
    this.tocAt = k;
    [...this.toc.children].forEach((a, i) => { if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    const a = this.toc.children[k];
    if (a) this.toc.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
  }

  // หัวข้อหนึ่ง = เห็นส่วนสำคัญก่อน (ตำแหน่ง · ช่วงเวลา · ตัวเลข · 1–2 ข้อหลัก) ที่เหลือกดกาง
  //   ฉบับเต็มซ่อนแบบ until-found: Ctrl+F เจอแล้วกางเอง · พิมพ์ = ฉบับเต็มเสมอ (CSS @media print)
  entry(id, data, rank) {
    const card = el('article', `resume-card rank-${rank}`);
    const head = el('header', 'rc-head');
    head.appendChild(el('h3', null, plain(data.title)));
    const bits = (data.sub || '').split(/\s*·\s*/);
    if (JOBS.includes(id)) {
      head.append(el('p', 'rc-role', bits[0]), el('p', 'rc-meta', bits.slice(1).join(' · ')));
    } else if (data.sub) head.appendChild(el('p', 'rc-meta', data.sub));
    card.appendChild(head);
    const st = data.stats || [];
    if (rank === 1 && st.length) card.appendChild(buildStats(st));
    else if (rank === 3 && st.length) {
      const k = el('p', 'rc-key');
      st.slice(0, 2).forEach((x) => { const b = el('span'); b.append(el('b', null, x.v), ` ${x.l}`); k.appendChild(b); });
      card.appendChild(k);
    }
    if (id === 'desk' || id === 'skills' || id === 'language') {           // สั้นอยู่แล้ว / ต้องเห็นครบ
      const f = buildChapter(id, { full: true });
      f.querySelector('.chapter-sub')?.remove();
      f.querySelector('.doc-list')?.remove();                             // เอกสารอยู่บนสุดของหน้าแล้ว
      if (id === 'language') { f.querySelector('.stat-row')?.remove(); f.querySelector('.bullets')?.remove(); }
      card.appendChild(f);
      return card;
    }
    const pts = (data.brief || data.lines).map(noTab).filter(Boolean).slice(0, 2);
    const brief = buildBullets(pts, 'rc-brief');
    for (const li of brief.children) strong(li);
    if (rank < 3) card.appendChild(brief);
    const full = el('div', 'rc-full');
    const f = buildChapter(id, { full: true });
    f.querySelector('.chapter-sub')?.remove();
    if (rank === 1) f.querySelector('.stat-row')?.remove();
    full.appendChild(f);
    full.id = `rf-${id}`;
    const btn = el('button', 'more-btn');
    btn.type = 'button';
    btn.setAttribute('aria-controls', full.id);
    const set = (on) => {
      if (on) full.removeAttribute('hidden'); else full.setAttribute('hidden', 'until-found');
      brief.classList.toggle('off', on);
      btn.textContent = i18n.t(on ? 'ui.less' : 'ui.full');
      btn.setAttribute('aria-expanded', String(on));
      btn.setAttribute('aria-label', `${btn.textContent} — ${plain(data.title)}`);
      if (on) this.expanded.add(id); else this.expanded.delete(id);
    };
    btn.addEventListener('click', () => {
      const on = !this.expanded.has(id);
      audio.play('click');
      set(on);
      if (!on) card.scrollIntoView({ block: 'nearest' });
    });
    full.addEventListener('beforematch', () => set(true));
    set(this.expanded.has(id));
    card.append(full, btn);
    return card;
  }

  render() {
    const box = this.box;
    box.innerHTML = '';
    const mk = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };

    // หัวกระดาษ
    const head = mk('header');
    head.id = 'resume-head';
    const name = mk('h1', null, BRAND.logo);
    name.id = 'resume-name';
    const sub = mk('p', null, i18n.t('resume.subtitle').replace(' — ', '\n'));
    sub.id = 'resume-sub';
    head.append(name);
    if (i18n.lang === 'ja') head.append(mk('p', 'kana', BRAND.kana));
    head.append(sub);
    // ตัวเลขที่ต้องจำได้ 4 ตัว + ช่องทางติดต่อ อยู่ในสายตาแรก
    const n2 = i18n.t('panels.language').stats[0];
    head.append(buildStats([...i18n.t('intro.stats').map(([v, l]) => ({ v, l })), n2]));
    const links = i18n.t('panels.desk')?.links;
    if (links) head.append(buildLinks(links));
    box.appendChild(head);

    // เอกสาร (ไฟล์ที่ยังไม่พร้อมถูกซ่อนอัตโนมัติ) + นามบัตร PDF
    const docs = [
      { label: i18n.t('resume.download').replace(/^📄 /, ''), url: BRAND.resumePdf },
      { label: i18n.t('resume.downloadJa').replace(/^📄 /, ''), url: BRAND.resumePdfJa },
      { label: i18n.t('resume.downloadJaCv').replace(/^📄 /, ''), url: BRAND.resumePdfJaCv },
    ];
    if (i18n.lang === 'ja') docs.push(docs.shift()); // ja: ชุดญี่ปุ่นขึ้นก่อน
    const docSec = buildDocs(docs, i18n.t('resume.docsHead'));
    if (docSec) {
      docSec.classList.add('resume-docs');
      box.appendChild(docSec);
    }

    // สรุป 4 บรรทัด
    const summary = i18n.t('resume.summary');
    if (summary) {
      const sec = mk('section', 'resume-summary');
      const ul = mk('ul', 'bullets');
      for (const line of summary) ul.appendChild(mk('li', null, line));
      sec.append(mk('h2', null, i18n.t('ui.summary')), ul);
      box.appendChild(sec);
    }

    // ข้อมูลที่ HR ถามเสมอ + ปุ่มติดต่อ
    const facts = i18n.t('resume.facts');
    if (facts) {
      const sec = mk('section', 'resume-facts');
      sec.appendChild(mk('h2', null, i18n.t('resume.factsHead')));
      const dl = mk('dl');
      for (const f of facts) dl.append(mk('dt', null, f.k), mk('dd', null, f.v));
      sec.appendChild(dl);
      box.appendChild(sec);
    }

    // สารบัญสั้นๆ (กระโดดได้ — หน้าอ่านยาว)
    const groups = i18n.t('resume.groups');
    const toc = mk('nav', 'resume-toc');
    toc.setAttribute('aria-label', i18n.t('ui.sections'));
    groups.forEach((g, i) => {
      const a = mk('a', null, plain(g.head));
      a.href = `#rs-${i}`;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const reduced = /[?&]fx=0/.test(location.search);
        document.getElementById(`rs-${i}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      });
      toc.appendChild(a);
    });
    head.after(toc);   // อยู่บนสุดและตามลงมาตลอดหน้า (sticky)
    this.toc = toc; this.tocAt = null;

    // เนื้อหา: กลุ่ม → การ์ดละ 1 หัวข้อ (ฉบับเต็ม)
    groups.forEach((g, gi) => {
      const gh = mk('h2', 'resume-group', plain(g.head));
      gh.id = `rs-${gi}`;
      box.appendChild(gh);
      for (const id of g.ids) {
        const data = i18n.t(`panels.${id}`);
        if (!data) continue;
        box.appendChild(this.entry(id, data, RANK[id] || 2));
      }
    });

    // ท้ายหน้า
    const foot = mk('footer', 'resume-foot');
    foot.appendChild(mk('p', 'resume-updated', i18n.t('resume.updated')));
    foot.appendChild(mk('p', 'resume-note', i18n.t('resume.colophon')));
    // รายละเอียดกระบวนการ → "About this site" เปิดอ่านเพิ่มได้ ไม่ขวางเส้นทางหลักของผู้รับสมัคร
    const about = i18n.t('resume.about');
    if (about) {
      const det = mk('details', 'resume-about');
      const sum = mk('summary', null, `${i18n.t('resume.aboutHead')} · ${i18n.t('ui.aboutToggle')}`);
      det.appendChild(sum);
      const ul = mk('ul', 'bullets');
      for (const line of about) ul.appendChild(mk('li', null, line));
      det.appendChild(ul);
      foot.appendChild(det);
    }
    foot.appendChild(mk('p', 'resume-note', i18n.t('resume.credit')));
    box.appendChild(foot);
    this.closeBtn.setAttribute('aria-label', i18n.t('ui.close'));
    this.markToc();
  }
}
