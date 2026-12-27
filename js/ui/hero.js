// ============================================
// hero.js — การ์ดหน้าแรก: ชื่อ · สายงาน · Explore · Read resume · ปุ่มภาษา 3 ปุ่ม (ฉากเกาะอยู่ด้านหลัง)
// ============================================
import { BRAND } from '../data/content.js';
import { i18n } from '../i18n.js';
import { audio } from '../audio.js';
import { icon, plain } from './icons.js';

const $ = (id) => document.getElementById(id);

export class Hero {
  constructor({ onExplore, onResume }) {
    this.root = $('hero');
    this.explore = $('press-start');
    this.resume = $('title-resume');
    this.pick = $('lang-pick');
    this.explore.insertAdjacentHTML('afterbegin', icon('play'));
    this.resume.insertAdjacentHTML('afterbegin', icon('doc'));

    for (const word of BRAND.logo.split(' ')) {
      const row = document.createElement('span');
      row.textContent = word;
      $('intro-logo').append(row, ' ');
    }
    $('intro-tagline').textContent = BRAND.tagline;
    const kana = document.createElement('p'); kana.className = 'kana'; kana.lang = 'ja'; kana.textContent = BRAND.kana; $('intro-logo').after(kana);

    this.langBtns = BRAND.langs.map((l) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lang-pill';
      b.lang = l.id;
      b.textContent = l.label;
      b.addEventListener('click', () => { audio.play('blip'); i18n.set(l.id); });
      this.pick.appendChild(b);
      return b;
    });
    this.explore.addEventListener('click', () => {
      audio.ensure();      // ★ user gesture แรก — ปลุก AudioContext ตรงนี้ (ห้ามตัด)
      audio.startBgm();
      audio.play('click');
      onExplore();
    });
    this.resume.addEventListener('click', () => { audio.play('click'); onResume(); });

    // ม่านแสงบนมือถือสูงตามข้อความจริง (แต่ละภาษาตัดบรรทัดไม่เท่ากัน)
    new ResizeObserver(([e]) => this.root.style.setProperty('--hero-h', `${Math.ceil(e.contentRect.height)}px`)).observe($('hero-card'));
    i18n.onChange(() => this.render());
    this.render();
  }

  render() {
    // ตัดบรรทัดได้เฉพาะระหว่างสายงาน (จอแคบ)
    const parts = i18n.t('intro.role').split(' · ');
    $('intro-role').replaceChildren(...parts.flatMap((t, i) => {
      const s = document.createElement('span');
      s.textContent = i < parts.length - 1 ? `${t} ·` : t;
      return i ? [' ', s] : [s];
    }));
    $('intro-pair').textContent = i18n.t('intro.pair');
    $('intro-stats').replaceChildren(...i18n.t('intro.stats').map(([v, l]) => {   // ตัวเลขเด็ดเห็นตั้งแต่จอแรก
      const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd');
      a.textContent = l; b.textContent = v; d.append(a, b); return d;
    }));
    this.pick.setAttribute('aria-label', i18n.t('intro.langHead'));
    for (const [btn, a, b] of [[this.explore, 'explore', 'exploreSub'], [this.resume, 'resume', 'resumeSub']]) {
      btn.querySelector('.btn-main').textContent = plain(i18n.t(`intro.${a}`));
      btn.querySelector('.btn-sub').textContent = i18n.t(`intro.${b}`);
    }
    BRAND.langs.forEach((l, i) => this.langBtns[i].setAttribute('aria-pressed', String(l.id === i18n.lang)));
  }

  show() { this.root.classList.remove('gone'); this.root.inert = false; this.explore.focus({ preventScroll: true }); }
  hide() { this.root.classList.add('gone'); this.root.inert = true; }
}
