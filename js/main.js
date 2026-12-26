// ============================================
// main.js — บูต + สถานะหน้าจอ (★ v3 Sky Islands)
//   hero → world (ทุกเกาะ) → island (โฟกัส 1 เกาะ) → การ์ดข้อมูล (Panels) / Resume Mode
// ============================================
import { ISLANDS, OBJECTS } from './data/islands.js';
import { BRAND } from './data/content.js';
import { i18n } from './i18n.js';
import { audio } from './audio.js';
import { IslandScene } from './scene/scene.js';
import { Hero } from './ui/hero.js';
import { Labels } from './ui/labels.js';
import { icon, plain } from './ui/icons.js';
import { Panels, buildLinks } from './ui/panels.js';
import { ResumeMode } from './ui/resume.js';

const $ = (id) => document.getElementById(id);
const html = document.documentElement;
const osReduced = matchMedia('(prefers-reduced-motion: reduce)');
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
if (store('fx') === 'full') html.classList.add('fx-full');
const reduced = () => osReduced.matches && !html.classList.contains('fx-full');
const narrow = () => window.innerWidth <= 820;

let mode = 'hero';        // 'hero' | 'world'
let focus = null;         // id เกาะที่โฟกัสอยู่
let menuOpen = false;
let ctaDue = false;
const seen = new Set();

// ---------- ฉาก ----------
let labels;
const scene = new IslandScene({
  canvas: $('scene'), fx: $('fx'), poster: $('poster'), reduced, onFrame: () => { labels?.place(); placeBubble(); },
});

// ลูกโป่งคำพูดของกระติ๊บ — ลอยเหนือหัวตัวจริงในฉาก (จอกว้าง ตอนเปิดการ์ด)
const bubble = $('bubble');
function placeBubble() {
  if (!bubble.classList.contains('on')) return;
  const k = scene.kr.pos, s = scene.live && scene.cam.project([k[0], k[1] + 2.05, k[2]]);
  if (!s) return;
  const w = bubble.offsetWidth / 2 + 12, max = window.innerWidth - $('panel-box').offsetWidth - 40;
  bubble.style.transform = `translate(${Math.max(w, Math.min(max - w, s[0])).toFixed(1)}px,${Math.max(150, s[1]).toFixed(1)}px) translate(-50%,-100%)`;
}
function say(id) {
  const text = id && !narrow() && scene.live ? i18n.t('ui.guide')[id] : '';
  if (text) bubble.textContent = text;
  bubble.classList.toggle('on', !!text);
  placeBubble();
}

// พื้นที่จอที่ไม่โดน UI ทับ → กล้องจัดเฟรมให้พอดีในกรอบนี้
function viewRect() {
  const w = window.innerWidth, h = window.innerHeight, m = narrow();
  if (mode === 'hero') {
    const c = $('hero-card').getBoundingClientRect();
    return m ? { l: 14, t: 26, r: w - 14, b: Math.max(170, h - c.height - 34) }
      : { l: c.width + c.left + 24, t: 70, r: w - 24, b: h - 34 };
  }
  const side = panels.isOpen && !m ? $('panel-box').offsetWidth : 0, b = h - $('dock').offsetHeight - (m ? 16 : 34);
  if (side) return { l: 30, t: 100, r: w - side - 60, b };
  return { l: 22, t: focus && !m ? 124 : m ? 128 : 104, r: w - 22, b };
}
function applyView(ms, keep = false) {
  const obj = panels?.isOpen && !narrow() && OBJECTS.some((o) => o.id === panels.openId);
  scene.setView({ kind: mode === 'hero' ? 'hero' : obj ? 'object' : focus ? 'island' : 'all', id: obj ? panels.openId : focus, rect: viewRect() }, ms, keep);
  scene.spin = mode === 'hero';
  labels?.set(mode === 'hero' ? 'none' : focus && !narrow() ? focus : focus ? 'none' : 'all');
  scene.kick();
}
scene.onResize = () => applyView(0, true);
scene.onLive = () => applyView(0);
scene.onOpen = () => { if (html.classList.contains('intro')) html.classList.add('opening'); };
scene.onReveal = () => { html.classList.remove('intro'); setTimeout(() => html.classList.remove('opening'), 900); };
scene.onLand = (isl) => { if (heard) audio.play(`land-${isl}`); };
scene.onLaunch = (fall) => { if (heard && !fall) audio.play('jump'); };
// เสียงเริ่มได้หลังผู้ใช้แตะ/กดอะไรสักอย่างแล้วเท่านั้น (กติกาเบราว์เซอร์)
let heard = false;
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { heard = true; }, { once: true, capture: true });

// ---------- การ์ดข้อมูล + Resume ----------
function sync() {
  const over = panels.isOpen || resume.isOpen || menuOpen;
  scene.paused = resume.isOpen || menuOpen || (panels.isOpen && narrow());   // จอกว้าง: ฉากเคลื่อนไหวต่อข้างการ์ด
  scene.covered = resume.isOpen;
  html.classList.toggle('overlay-open', over);
  html.classList.toggle('panel-open', panels.isOpen);
  html.classList.toggle('resume-open', resume.isOpen);
  scene.kick();
}
const panels = new Panels({
  onOpenChange: (open) => {
    sync();
    say(open ? panels.openId : null);
    renderDock();
    if (mode === 'world' && !narrow()) applyView(900);
    if (!open && ctaDue) { ctaDue = false; showCta(); }
  },
  onNext: (id) => {
    const o = OBJECTS.find((x) => x.id === id), list = objectsOn(o?.island), nx = list[list.indexOf(o) + 1];
    return nx && { name: i18n.t('zones')[nx.id], go: () => openObject(nx.id) };
  },
  onOpenZone: (id) => {
    if (seen.has(id) || !OBJECTS.some((o) => o.id === id)) return;
    seen.add(id);
    labels.setSeen(seen);
    renderProgress();
    if (seen.size === OBJECTS.length) { audio.play('sparkle'); ctaDue = true; }
  },
});
const resume = new ResumeMode({ onOpenChange: sync });

// ---------- เดินทางระหว่างเกาะ ----------
const objectsOn = (isl) => OBJECTS.filter((o) => o.island === isl);

function goIsland(id, { open = true } = {}) {
  enterWorld();
  hideHint();
  $('cta').classList.add('hidden');
  if (focus !== id) { audio.play('blip'); focus = id; scene.travel(id); } else scene.kr.cheer();
  scene.setHover(null);
  renderDock();
  applyView(1250);
  const objs = objectsOn(id);
  if (objs.length === 1 && open) { panels.open(objs[0].id); return; }   // เกาะที่มีเรื่องเดียว → เปิดการ์ดเลย
  (narrow() ? $('dock-list').querySelector('button') : labels.get(objs[0].id))?.focus({ preventScroll: true });
}
function goAll(refocus = true) {
  const from = focus;
  focus = null;
  scene.setHover(null);
  renderDock();
  applyView(900);
  if (from && refocus) labels.get(from)?.focus({ preventScroll: true });
}
function openObject(id) {
  const o = OBJECTS.find((x) => x.id === id);
  if (!o) return;
  enterWorld();
  hideHint();
  if (focus !== o.island) { focus = o.island; scene.travel(o.island); renderDock(); if (narrow()) applyView(900); } else scene.kr.cheer();
  // การ์ดเด้งออกมาจากตัววัตถุในฉาก
  const at = scene.screen(scene.labelPoint(o));
  if (at) { $('panel-box').style.setProperty('--fx', `${at[0] - window.innerWidth * 0.74}px`); $('panel-box').style.setProperty('--fy', `${at[1] - window.innerHeight * 0.5}px`); }
  panels.open(id);
  // ปิดการ์ดแล้วโฟกัสกลับที่ป้ายของวัตถุนี้ (ปุ่มเดิมในเมนูหายไปแล้ว)
  if (!panels.returnFocus?.isConnected || panels.returnFocus === document.body || !panels.returnFocus.getClientRects().length) {
    panels.returnFocus = narrow() ? $('dock-list').querySelector(`[data-id="${id}"]`) : labels.get(id);
  }
  scene.setHover({ island: o.island, object: id });
}

const hero = new Hero({
  onExplore: () => { scene.travel('home', 0.6); enterWorld(1700); showHint(); },
  onResume: () => resume.open(),
  onFullFx: () => {
    const on = html.classList.toggle('fx-full');
    store('fx', on ? 'full' : '');
    applyView(0);
  },
  reducedByOS: osReduced.matches,
});
function enterWorld(ms = 900) {
  if (mode === 'world') return;
  mode = 'world';
  html.classList.replace('at-hero', 'in-world');
  hero.hide();
  renderDock();
  renderProgress();
  applyView(ms);
}
function goHero() {
  audio.play('click');
  panels.close();
  mode = 'hero';
  focus = null;
  html.classList.replace('in-world', 'at-hero');
  $('cta').classList.add('hidden');
  hideHint();
  hero.show();
  renderDock();
  scene.travel('home');
  applyView(1300);
}

labels = new Labels({
  root: $('labels'), scene, onIsland: (id) => goIsland(id), onObject: (id) => { audio.play('blip'); openObject(id); },
});

// ---------- แถบนำทางถาวร ----------
const tabs = ['all', ...ISLANDS.map((i) => i.id)].map((id) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tab-isl';
  b.dataset.go = id;
  b.innerHTML = `<i aria-hidden="true">${icon(id)}</i><span></span>`;
  b.style.setProperty('--c', ISLANDS.find((i) => i.id === id)?.color || '#8a78f0');
  b.addEventListener('click', () => navTo(id));
  $('dock-tabs').appendChild(b);
  return b;
});
// การ์ดเปิดอยู่ → พาไปเปิดการ์ดแรกของเกาะใหม่เลย (อ่านต่อเนื่อง ไม่ต้องปิดก่อน)
function navTo(id) {
  if (id === 'all') { audio.play('click'); panels.close(); goAll(false); return; }
  if (panels.isOpen) { if (focus !== id) openObject(objectsOn(id)[0].id); } else goIsland(id);
}
function renderDock() {
  const dock = $('dock'), T = i18n.t('ui.tabs');
  dock.classList.toggle('hidden', mode !== 'world');
  tabs.forEach((b) => {
    const id = b.dataset.go, on = id === (focus || 'all'), objs = objectsOn(id);
    b.lastChild.textContent = T[id];
    b.classList.toggle('on', on);
    b.classList.toggle('seen', objs.length > 0 && objs.every((o) => seen.has(o.id)));
    b.setAttribute('aria-current', on ? 'true' : 'false');
  });
  for (const k of ['l', 'r']) { const t = i18n.t(k === 'l' ? 'ui.spinL' : 'ui.spinR'); $(`spin-${k}`).setAttribute('aria-label', t); $(`spin-${k}`).title = t; }
  const list = $('dock-list'), objs = focus ? objectsOn(focus) : [];
  list.classList.toggle('hidden', objs.length < 2 || (!narrow() && !panels.isOpen));   // จอกว้างตอนการ์ดปิด: ป้ายในฉากทำหน้าที่นี้อยู่แล้ว
  list.setAttribute('aria-label', i18n.t('ui.onIsland'));
  list.replaceChildren(...objs.map((o) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = o.id;
    b.className = `${seen.has(o.id) ? 'seen' : ''}${panels.openId === o.id ? ' on' : ''}`;
    b.style.setProperty('--c', o.color);
    b.textContent = i18n.t('zones')[o.id];
    b.addEventListener('click', () => { audio.play('blip'); if (panels.openId !== o.id) openObject(o.id); });
    return b;
  }));
  if (focus) {   // หัวข้อเกาะ (มือถือ): ชื่อ + ข้างในมีอะไร — จอสัมผัสชี้ค้างดูบรรทัดรองบนป้ายไม่ได้
    const cap = document.createElement('p'), sub = document.createElement('small');
    sub.textContent = i18n.t(`islands.${focus}.sub`);
    cap.append(i18n.t(`islands.${focus}.name`), ' ', sub);
    list.prepend(cap);
  }
}
const spin = (d) => { audio.play('whoosh'); scene.orbit(d * Math.PI / 4); };
$('spin-l').innerHTML = icon('left'); $('spin-r').innerHTML = icon('right');
$('spin-l').addEventListener('click', () => spin(-1));
$('spin-r').addEventListener('click', () => spin(1));

// ---------- คลิก / ชี้ / ลากบนฉาก ----------
const stage = $('stage');
let down = null;
const click = (hit) => {
  if (!hit) { if (focus) goAll(false); return; }
  if (hit.object) { audio.play('blip'); openObject(hit.object); } else if (hit.island !== focus) goIsland(hit.island);
  else if (objectsOn(focus).length === 1) openObject(objectsOn(focus)[0].id);
};
let lastWho = -1;
// ชาวบ้านทักทาย (คลิก หรือเอาเมาส์ไปชี้)
const greet = (who) => { const t = i18n.t('ui.hello'); return scene.hello(who, t[(Math.random() * t.length) | 0]); };
// ลาก = หมุนรอบโลก 360° (ขึ้นลง = ก้มเงย) มีแรงเฉื่อย · สองนิ้ว/ล้อเมาส์ = ซูม
const touches = new Map();
let pinch = 0;
const gap = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { pinch = gap(); if (down) down.moved = true; }
  else down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: e.timeStamp, v: 0, moved: false };
  try { stage.setPointerCapture(e.pointerId); } catch { /* ตัวชี้หลุดไปแล้ว */ }
});
for (const el of [stage, $('labels')]) el.addEventListener('wheel', (e) => {   // ป้ายลอยทับฉากอยู่ ต้องซูมได้เหมือนกัน
  if (mode !== 'world') return; e.preventDefault(); scene.zoomBy(Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * 0.0016)); }, { passive: false });
stage.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { const g = gap(); if (pinch) scene.zoomBy(pinch / g); pinch = g; return; }
  if (down) {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) down.moved = true;
    if (down.moved) {
      const k = (narrow() ? 4.6 : 5.2) / Math.min(window.innerWidth, 1400), dx = e.clientX - down.px, dt = Math.max(1, e.timeStamp - down.t);
      scene.orbit(-dx * k, (e.clientY - down.py) * 0.0028);
      down.v = down.v * 0.6 + (-dx * k / dt) * 0.4;
      stage.style.cursor = 'grabbing';
    }
    down.px = e.clientX; down.py = e.clientY; down.t = e.timeStamp;
    return;
  }
  if (e.pointerType !== 'mouse' || mode === 'hero') return;   // (ตามองเมาส์ผูกที่ window ด้านล่าง)
  const hit = scene.pick(e.clientX, e.clientY, focus);
  scene.setHover(hit);
  const who = focus && !hit?.object && scene.pickVillager(e.clientX, e.clientY);
  if (who && who.n !== lastWho) greet(who);   // ชี้ชาวบ้าน = หันมาโบกมือ (ทักครั้งเดียวต่อการชี้หนึ่งครั้ง)
  lastWho = who ? who.n : -1;
  stage.style.cursor = who || (hit && (hit.object || hit.island !== focus)) ? 'pointer' : '';
});
window.addEventListener('pointermove', (e) => { if (scene.live) scene.lookAt(e.clientX, e.clientY); }, { passive: true });
const up = (e) => {
  const d = down;
  touches.delete(e.pointerId);
  if (touches.size) return;
  down = null; pinch = 0;
  stage.style.cursor = '';
  if (d?.moved && e.timeStamp - d.t < 60 && !reduced()) scene.orbit(Math.max(-1, Math.min(1, d.v * 220)));   // ปล่อยมือแล้วไหลต่อ
  if (!d || d.moved || e.type !== 'pointerup') return;
  if (scene.cam.tw && !focus) { scene.finishView(); return; }   // คลิกระหว่างบินชมภาพรวม = ข้ามแอนิเมชัน
  if (mode !== 'world') return;
  const hit = scene.pick(e.clientX, e.clientY, focus), who = focus && !hit?.object && scene.pickVillager(e.clientX, e.clientY);
  if (who) { if (greet(who)) audio.play('boing'); } else click(hit);
};
stage.addEventListener('pointerup', up);
stage.addEventListener('pointercancel', up);
stage.addEventListener('pointerleave', () => { if (!down) scene.setHover(null); });

// ---------- คีย์บอร์ด ----------
// จำไว้ตั้งแต่ capture ว่า Esc ครั้งนี้มีเจ้าของแล้ว (การ์ด/Resume/lightbox ปิดตัวเอง) — กันถอยกล้องซ้อน
let busy = false;
window.addEventListener('keydown', () => {
  const lb = $('lightbox');
  busy = panels.isOpen || resume.isOpen || menuOpen || !!(lb && !lb.classList.contains('hidden'));
}, true);
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (menuOpen) { menuKeys(e); return; }
  if (busy) return;
  if (e.code === 'Escape') {
    if (!$('cta').classList.contains('hidden')) $('cta').classList.add('hidden');
    else if (focus) { audio.play('click'); goAll(); }
    else if (scene.cam.tw) scene.finishView();
  } else if (e.code === 'KeyM' && mode === 'world') openMenu();
  else if ((e.code === 'KeyQ' || e.code === 'KeyE') && mode === 'world') spin(e.code === 'KeyE' ? 1 : -1);
  else if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && mode === 'world') {
    e.preventDefault();
    const i = ISLANDS.findIndex((x) => x.id === focus), n = ISLANDS.length, d = e.code === 'ArrowRight' ? 1 : -1;
    goIsland(ISLANDS[i < 0 ? (d > 0 ? 0 : n - 1) : (i + d + n) % n].id, { open: false });
  }
});

// ---------- เมนู: เปิดหมวดไหนก็ได้ใน 2 คลิก ----------
const menuEl = $('menu'), menuBtn = $('menu-btn'), menuList = $('menu-list');
function renderMenu() {
  $('menu-title').textContent = i18n.t('ui.menuTitle');
  $('menu-hint').textContent = i18n.t('ui.menuHint');
  $('menu-close').setAttribute('aria-label', i18n.t('ui.close'));
  menuList.replaceChildren();
  const item = (cls, text, color, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `menu-item ${cls}`;
    b.textContent = text;
    if (color) b.style.setProperty('--c', color);
    b.addEventListener('click', () => { closeMenu(); fn(); });
    return b;
  };
  for (const isl of ISLANDS) {
    const sec = document.createElement('section');
    const h = document.createElement('h3');
    h.style.setProperty('--c', isl.color);
    h.textContent = `${i18n.t(`islands.${isl.id}.name`)} · ${i18n.t(`islands.${isl.id}.sub`)}`;
    sec.append(h, ...objectsOn(isl.id).map((o) => item(seen.has(o.id) ? 'seen' : '', i18n.t('zones')[o.id], o.color, () => openObject(o.id))));
    menuList.appendChild(sec);
  }
  menuList.appendChild(item('resume', i18n.t('resume.openTitle'), null, () => resume.open()));
}
function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  hideHint();
  renderMenu();
  menuEl.classList.remove('hidden');
  menuBtn.setAttribute('aria-expanded', 'true');
  sync();
  audio.play('pop');
  menuList.querySelector('button').focus({ preventScroll: true });
}
function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  menuEl.classList.add('hidden');
  menuBtn.setAttribute('aria-expanded', 'false');
  sync();
  menuBtn.focus({ preventScroll: true });
}
function menuKeys(e) {
  if (e.code === 'Escape') { e.preventDefault(); closeMenu(); return; }
  if (e.code !== 'Tab') return;
  const items = [...menuEl.querySelectorAll('button')], a = items[0], z = items[items.length - 1];
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
}
menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
$('menu-close').addEventListener('click', () => { audio.play('click'); closeMenu(); });
menuEl.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.target === menuEl) closeMenu(); });

// ---------- แถบบน ----------
$('home-btn').addEventListener('click', goHero);
$('resume-btn').addEventListener('click', () => {
  audio.play('click');
  if (resume.isOpen) resume.close(); else { panels.close(); resume.open(); }
});
$('mute-btn').addEventListener('click', () => { audio.setMuted(!audio.muted); renderBar(); audio.play('click'); });
const langBtns = BRAND.langs.map((l) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = l.id.toUpperCase();
  b.dataset.lang = l.id;
  b.setAttribute('aria-label', l.label);
  b.addEventListener('click', () => { audio.play('blip'); i18n.set(l.id); });
  $('lang-seg').appendChild(b);
  return b;
});
$('brand-name').textContent = BRAND.logo;
$('home-btn').insertAdjacentHTML('afterbegin', icon('house'));
menuBtn.firstElementChild.innerHTML = icon('grid');
$('brand-tag').textContent = BRAND.tagline;

function renderBar() {
  $('home-btn').setAttribute('aria-label', `${BRAND.logo} — ${i18n.t('ui.home')}`);
  $('menu-text').textContent = i18n.t('ui.menu');
  menuBtn.setAttribute('aria-label', i18n.t('ui.menu'));
  $('resume-btn').innerHTML = icon('doc');
  $('resume-btn').append(plain(i18n.t('resume.open')));
  $('lang-seg').setAttribute('aria-label', i18n.t('ui.langBtn'));
  langBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === i18n.lang)));
  const m = $('mute-btn');
  m.innerHTML = icon(audio.muted ? 'muted' : 'sound');
  m.setAttribute('aria-label', i18n.t('ui.mute'));
  m.setAttribute('aria-pressed', String(audio.muted));
  $('cta-close').setAttribute('aria-label', i18n.t('ui.close'));
}

// ---------- ความคืบหน้า · คำใบ้ · การ์ดปิดท้าย ----------
function renderProgress() {
  const el = $('progress'), n = seen.size, all = OBJECTS.length;
  el.textContent = n >= all ? plain(i18n.t('ui.progressDone')) : `${i18n.t('ui.progress')} ${n}/${all}`;
  el.classList.toggle('done', n >= all);
}
let hintTimer = 0;
const hintText = () => plain(i18n.t(matchMedia('(pointer: coarse)').matches ? 'ui.hintTouch' : 'ui.hintKeys'));
function showHint() {
  $('hint').textContent = hintText();
  $('hint').classList.remove('gone');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, 9000);
}
function hideHint() { clearTimeout(hintTimer); $('hint').classList.add('gone'); }
function showCta() {
  $('cta-head').textContent = i18n.t('resume.ctaHead');
  $('cta-body').textContent = i18n.t('resume.ctaBody');
  $('cta-links').replaceChildren(buildLinks(i18n.t('panels.desk').links));
  $('cta').classList.remove('hidden');
}
$('cta-close').addEventListener('click', () => { audio.play('click'); $('cta').classList.add('hidden'); });

i18n.onChange(() => {
  html.lang = i18n.lang;
  renderBar();
  renderProgress();
  renderDock();
  panels.refresh();
  if (panels.isOpen) say(panels.openId);
  if (menuOpen) renderMenu();
  if (!$('hint').classList.contains('gone')) $('hint').textContent = hintText();
  if (!$('cta').classList.contains('hidden')) showCta();
  if (mode === 'hero') applyView(0);   // การ์ดหน้าแรกสูงไม่เท่ากันแต่ละภาษา
  scene.kick();
});
html.lang = i18n.lang;
renderBar();
renderProgress();
if (html.classList.contains('intro')) {
  scene.startIntro();
  // แตะ/กดอะไรก็ข้ามได้ · ฉากยังไม่พร้อมใน 3 วิ = โชว์การ์ดเลย ไม่ให้ใครค้างอยู่ในเมฆ
  const skip = () => { if (scene.live) scene.endIntro(); else html.classList.remove('intro'); };
  window.addEventListener('pointerdown', skip, { once: true, capture: true });
  window.addEventListener('keydown', skip, { once: true, capture: true });
  setTimeout(() => { if (!scene.live) html.classList.remove('intro'); }, 3000);
}
applyView(0);
scene.start();
document.fonts?.ready.then(() => { labels.measure(); if (mode === 'hero') applyView(0); scene.kick(); });

// hook สำหรับเทสอัตโนมัติ (scratchpad/)
window.__game = {
  scene, panels, resume, islands: ISLANDS, objects: OBJECTS, seen,
  open: openObject, focusIsland: goIsland, goAll, goHero, explore: () => enterWorld(0),
  get mode() { return mode; }, get focus() { return focus; }, get inGame() { return mode === 'world'; },
};
