// ============================================
// hero.js — การ์ดหน้าแรก: ชื่อ · สายงาน · Explore · Read resume · ปุ่มภาษา 3 ปุ่ม (ฉากเกาะอยู่ด้านหลัง)
// ============================================
import { BRAND } from '../data/content.js';
import { i18n } from '../i18n.js';
import { audio } from '../audio.js';
import { icon, plain } from './icons.js';

const $ = (id) => document.getElementById(id);

export class Hero {
  constructor({ onExplore, onResume, onFullFx, reducedByOS }) {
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
      audio.play('sparkle');
      onExplore();
    });
    this.resume.addEventListener('click', () => { audio.play('click'); onResume(); });

    // เครื่องที่ปิดแอนิเมชันไว้ (reduce motion) — ให้เลือกเปิดเอฟเฟกต์เต็มเองได้
    if (reducedByOS) {
      const fx = document.createElement('button');
      fx.id = 'fx-btn';
      fx.type = 'button';
      fx.textContent = BRAND.fullFx;
      const sync = () => fx.setAttribute('aria-pressed', String(document.documentElement.classList.contains('fx-full')));
      fx.addEventListener('click', () => { onFullFx(); sync(); audio.play('blip'); });
      sync();
      this.pick.after(fx);
    }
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
