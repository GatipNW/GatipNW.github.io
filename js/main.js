// ============================================
// main.js — บูต + สถานะหน้าจอ (★ v3 Sky Islands)
//   hero → world (ทุกเกาะ) → island (โฟกัส 1 เกาะ) → การ์ดข้อมูล (Panels) / Resume Mode
// ============================================
import { ISLANDS, LANDS, OBJECTS, landIx } from './data/islands.js';
import { BRAND, SHOWCASE } from './data/content.js';
import { i18n } from './i18n.js';
import { audio } from './audio.js';
import { IslandScene } from './scene/scene.js';
import { Hero } from './ui/hero.js';
import { Labels } from './ui/labels.js';
import { icon, plain } from './ui/icons.js';
import { pop } from './ui/pop.js';
import { Coach } from './ui/coach.js';
import { Panels, buildLinks } from './ui/panels.js';
import { ResumeMode } from './ui/resume.js';

const $ = (id) => document.getElementById(id);
const html = document.documentElement;
// เอฟเฟกต์เต็มเสมอ ไม่มีปุ่มปิด (เจ้าของสั่ง 2026-12-27) · ?fx=0 = ฉากนิ่งไว้เทส
const still = /[?&]fx=0/.test(location.search);
const reduced = () => still;
const narrow = () => window.innerWidth <= 820;

let mode = 'hero';        // 'hero' | 'world'
let focus = null;         // id หมวดที่โฟกัสอยู่
let spot = null;          // เกาะย่อยที่เข้าไป (คลิกจากแผนที่) · null = มองทั้งหมวด (กดจากแถบล่าง)
let menuOpen = false;
let ctaDue = false;
const seen = new Set();

// ---------- ฉาก ----------
let labels;
const scene = new IslandScene({
  canvas: $('scene'), poster: $('poster'), reduced, onFrame: () => { labels?.place(); placeBubble(); placeShow(); placeTalk(); },
});

// ลูกโป่งคำพูดของกระติ๊บ — ลอยเหนือหัวตัวจริงในฉาก (จอกว้าง ตอนเปิดการ์ด)
const bubble = $('bubble');
function placeBubble() {
  if (!bubble.classList.contains('on')) return;
  const k = scene.kr.pos, s = scene.live && scene.cam.project([k[0], k[1] + 2.05, k[2]]);
  if (!s) return;
  const w = bubble.offsetWidth / 2 + 12, max = window.innerWidth - $('panel-box').offsetWidth - 40;
  bubble.style.transform = `translate(${Math.max(w, Math.min(max - w, s[0])).toFixed(1)}px,${Math.max(show.classList.contains('on') ? show.getBoundingClientRect().bottom + bubble.offsetHeight + 16 : 150, s[1]).toFixed(1)}px) translate(-50%,-100%)`;
}
// ป้ายผ้าเหนือวัตถุ: รูป+ชื่อของสไลด์/เกม/หน้าที่กำลังดูในการ์ด
const show = $('show');
let shown = '';
function placeShow() {
  if (!show.classList.contains('on')) return;
  const o = OBJECTS.find((x) => x.id === panels.openId), s = o && scene.live && scene.screen(scene.labelPoint(o));
  if (!s) return;
  const w = show.offsetWidth / 2 + 14, max = window.innerWidth - $('panel-box').offsetWidth - 50;
  show.style.transform = `translate(${Math.max(w, Math.min(max - w, s[0])).toFixed(1)}px,${Math.max(show.offsetHeight + 74, s[1] - 14).toFixed(1)}px) translate(-50%,-100%)`;
}
// จอบนเรือเหาะ: วนคลิป เพจที่ร่วมงาน และการแข่ง · เปิดการ์ดของเรืออยู่ = จอค้างที่สไลด์ที่ผู้ชมกำลังดู
//   ★ ห้ามใส่ชื่อ/ปกเกม 18+ และนิยาย (20+) ในรายการวนนี้ — ขึ้นได้เฉพาะตอนผู้ชมเปิดการ์ดเอง
const NET_SLIDES = { SheapGamer: 'net-sheap', GamerOmTeen: 'net-omteen', Pochi: 'net-pochi', Kagami: 'net-kagami', ConSole: 'net-consolehub' };
function fillReel() {
  const cap = (c) => plain(c?.[i18n.lang] ?? c?.en ?? ''), dir = 'assets/showcase/slides/';
  const clip = (s) => { const [title, ...sub] = cap(s.cap).split(/\s*[—–]\s*/); return { src: s.video ? `${dir}yt${s.video.vertical ? 's' : ''}-${s.video.id}.webp` : s.img, title, sub: sub.join(' ') }; };
  const net = SHOWCASE.network.wall.groups[0].items.map((x) => ({ src: dir + NET_SLIDES[Object.keys(NET_SLIDES).find((k) => x.name.includes(k))] + '.webp', title: x.name, sub: cap(x.stat) })).filter((x) => !x.src.includes('undefined'));
  const a = SHOWCASE.youtube.slides.map(clip), b = SHOWCASE.esport.slides.map(clip), out = [];
  for (let i = 0; i < Math.max(a.length, net.length, b.length); i++) for (const l of [a, net, b]) if (l[i]) out.push(l[i]);
  scene.reel.list = out;
}
function present(id, it) {
  if (OBJECTS.find((x) => x.id === id)?.land === 'studio' && it.title) scene.reel.hold = { src: it.img, title: plain(it.title), sub: it.sub ? plain(it.sub) : '' };
  const o = OBJECTS.find((x) => x.id === id), key = [id, it.title, it.page, it.i].join('|'), first = !shown.startsWith(`${id}|`), same = shown === key;
  shown = key;
  if (!o || narrow() || !scene.live || o.id === 'book-content') {   // เรือเหาะ: จอใหญ่ในฉากโชว์สไลด์เดียวกันอยู่แล้ว ป้ายผ้าจะบังจอ
    if (o && scene.live && !narrow()) { if (!same) scene.present(o, it.i, first); if (!first && !same) say(id, it.sub); }
    show.classList.remove('on'); return; }
  if (!it.img && it.page) {   // หน้าที่ไม่มีรูป = ป้ายซ้ำกับหัวการ์ด → ไม่ขึ้น (ฉากกับกระติ๊บยังเปลี่ยนตาม)
    show.classList.remove('on');
    if (!same) scene.present(o, it.i, first);
    if (!first && !same) say(id, it.sub);
    return;
  }
  const [img, name, sub] = show.firstElementChild.children;
  img.hidden = !it.img; if (it.img) img.src = it.img;
  name.textContent = plain(it.title);
  sub.textContent = it.page || `${it.i + 1} / ${it.n}`;
  show.style.setProperty('--c', o.color);
  show.classList.add('on');
  if (!same) scene.present(o, it.i, first);
  if (!same && !reduced()) show.firstElementChild.animate([{ transform: 'rotate(-7deg) scale(.82)' }, { transform: 'rotate(4deg) scale(1.05)', offset: 0.4 }, { transform: 'rotate(-2deg) scale(.99)', offset: 0.7 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
  if (!first && !same) say(id, it.sub);
  placeShow();
}
function say(id, line) {
  const text = id && !narrow() && scene.live ? line || i18n.t('ui.guide')[id] : '';
  if (text) bubble.textContent = text;
  bubble.classList.toggle('on', !!text);
  clearTimeout(say.t); if (text && id === 'book-content') say.t = setTimeout(() => bubble.classList.remove('on'), 3400);   // หลบให้เห็นจอ
  placeBubble();
}

// ---------- ชาวบ้านพูด: กล่องชื่อ + ประโยค ลอยตามตัว ----------
const talkEl = $('talk');
let talker = null, talkTimer = 0, typeTimer = 0;
const talkN = {};
const hitsLabel = (x, y, w, h) => [...document.querySelectorAll('.lbl.on')].some((e) => { const r = e.getBoundingClientRect(); return r.left < x + w && r.right > x - w && r.top < y + h && r.bottom > y; });
let talkSide = 0;   // 0 ใต้เท้า · ±1 ข้างตัว — เลือกครั้งเดียวตอนเริ่มพูด (ไม่กระโดดไปมา)
function placeTalk(pick) {
  if (!talker) return;
  const s = scene.live && scene.cam.project(scene.npcPoint(talker, talker.kr ? -0.1 : -0.15));
  if (!s) { hush(); return; }
  const w = talkEl.offsetWidth / 2 + 10, h = talkEl.offsetHeight, end = $('dock').getBoundingClientRect().top - 12, at = (k) => Math.max(w, Math.min(window.innerWidth - w, s[0] + k * (w + 50))), top = Math.min(end - h, s[1] + 22);
  if (pick) talkSide = [0, 1, -1].find((k) => !hitsLabel(at(k), k ? top - h : top, w, h)) ?? 0;
  const x = at(talkSide), y = talkSide ? top - h : top;
  talkEl.style.setProperty('--tail', `${Math.max(-w + 34, Math.min(w - 34, s[0] - x)).toFixed(1)}px`);
  talkEl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`;   // ใต้เท้า = ไม่บังตึกกับป้ายที่ต้องกด
}
function talk(who, line) {
  clearTimeout(welcomeTimer);   // คลิกคุยก่อนเจ้าถิ่นทัก = ไม่ให้คำทักมาทับ
  const kind = scene.npcKind(who), T = i18n.t('ui.npc')[kind], n = line ?? (talkN[kind] = ((talkN[kind] ?? -1) + 1) % T.lines.length), text = T.lines[n];
  if (line !== undefined) talkN[kind] = line;
  talker = who; talker.line = n;
  scene.hello(who);
  const [name, body] = talkEl.children;
  name.textContent = T.name;
  // ตัวอักษรที่ยังไม่ "พูด" จองที่ไว้ก่อนแบบโปร่งใส → กล่องไม่กระตุกตอนพิมพ์
  const a = document.createElement('span'), b = document.createElement('span'); b.className = 'ghost'; body.replaceChildren(a, b);
  const chars = [...new Intl.Segmenter(i18n.lang).segment(text)].map((x) => x.segment); let i = 0;
  clearInterval(typeTimer); a.textContent = ''; b.textContent = text;
  typeTimer = setInterval(() => { i += 1; a.textContent = chars.slice(0, i).join(''); b.textContent = chars.slice(i).join(''); if (heard && i % 3 === 1) audio.play('blip2'); if (i >= chars.length) clearInterval(typeTimer); }, 26);
  talkEl.classList.add('on'); placeTalk(true);
  clearTimeout(talkTimer); talkTimer = setTimeout(hush, 2600 + chars.length * (i18n.lang === 'ja' ? 125 : 75));
}
function hush() { talker = null; clearInterval(typeTimer); clearTimeout(talkTimer); clearTimeout(welcomeTimer); talkEl.classList.remove('on'); }
// มาถึงเกาะ → เจ้าถิ่นทักก่อน (ประโยคแรก = บอกว่าควรเริ่มดูตรงไหน)
let welcomeTimer = 0;
function welcome(id) { hush(); const at = spot; welcomeTimer = setTimeout(() => { if (focus === id && spot === at && !panels.isOpen && !menuOpen && !resume.isOpen) talk({ i: landIx(at || id), n: 0 }, 0); }, 1700); }

// พื้นที่จอที่ไม่โดน UI ทับ → กล้องจัดเฟรมให้พอดีในกรอบนี้
function viewRect() {
  const w = window.innerWidth, h = window.innerHeight, m = narrow();
  if (mode === 'hero') {
    const c = $('hero-card').getBoundingClientRect();
    return m ? { l: 14, t: 26, r: w - 14, b: Math.max(170, h - c.height - 34) }
      : { l: c.width + c.left + 10, t: 78, r: w - 10, b: h + h * 0.06 };   // เห็นครบทุกเกาะ ไม่โดนขอบจอตัด
  }
  const side = panels.isOpen && !m ? $('panel-box').offsetWidth : 0, b = h - $('dock').offsetHeight - (m ? 16 : 34);
  if (side) return { l: 30, t: Math.min(270, h * 0.34), r: w - side - 60, b };   // เผื่อที่ด้านบนให้ป้ายผ้า
  return { l: 22, t: focus && !m ? 124 : m ? 128 : 104, r: w - 22, b };
}
function applyView(ms, keep = false) {
  const obj = panels?.isOpen && !narrow() && OBJECTS.some((o) => o.id === panels.openId);
  scene.setView({ kind: mode === 'hero' ? 'hero' : obj ? 'object' : focus ? 'island' : 'all', id: obj ? panels.openId : focus, land: obj ? null : spot, rect: viewRect() }, ms, keep);
  scene.spin = mode === 'hero';
  labels?.set(mode === 'hero' ? 'none' : focus && !narrow() ? focus : focus ? 'none' : 'all', spot);
  scene.kick();
}
scene.onResize = () => applyView(0, true);
scene.onLive = () => applyView(0);
scene.onOpen = () => { html.classList.remove('ask'); if (heard) strike(); if (html.classList.contains('intro')) html.classList.add('opening'); };
scene.onReveal = () => { html.classList.remove('intro'); setTimeout(() => html.classList.remove('opening'), 900); };
scene.onLand = (isl) => { if (heard) audio.play(`land-${isl}`); };
scene.onLaunch = (fall) => { if (heard && !fall) audio.play('jump'); };
// เสียงเริ่มได้หลังผู้ใช้แตะ/กดอะไรสักอย่างแล้วเท่านั้น (กติกาเบราว์เซอร์)
let heard = false, struck = false;
// เสียงเปิดตัว: ดังตอนเมฆแตก ถ้าผู้ชมแตะไว้แล้ว · ไม่งั้นดังตอนแตะครั้งแรกบนหน้าแรก (เบราว์เซอร์ห้ามมีเสียงก่อนแตะ)
function strike() { if (struck) return; struck = true; audio.play('opening'); }
window.addEventListener('pointerdown', (e) => { if (!scene.intro && !struck && mode === 'hero' && !e.target.closest?.('#title-resume, #mute-btn, #lang-pick, #resume-mode')) { strike(); scene.roar(); } }, true);
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { heard = true; }, { once: true, capture: true });
// เพลง: เริ่มจากการแตะครั้งแรก "ที่ไหนก็ได้" (เดิมผูกกับปุ่ม Explore ปุ่มเดียว — รีเฟรช/กลับหน้าแรกแล้วเงียบ) ถูกปฏิเสธก็ลองใหม่ครั้งถัดไป
audio.holdMusic = () => scene.intro?.phase === 'wait';
const music = () => { audio.ensure(); if (!audio.bgmOn) audio.startBgm(); else for (const t of MUSIC) window.removeEventListener(t, music, true); };
const MUSIC = ['pointerup', 'click', 'keydown'];
for (const t of MUSIC) window.addEventListener(t, music, true);
window.addEventListener('pageshow', (e) => { if (e.persisted && audio._bgmEl) audio._bgmEl.play().catch(() => {}); });

// ---------- การ์ดข้อมูล + Resume ----------
function sync() {
  const over = panels.isOpen || resume.isOpen || menuOpen;
  scene.paused = resume.isOpen || menuOpen || (panels.isOpen && narrow());   // จอกว้าง: ฉากเคลื่อนไหวต่อข้างการ์ด
  scene.covered = resume.isOpen;
  html.classList.toggle('overlay-open', over);
  html.classList.toggle('panel-open', panels.isOpen);
  html.classList.toggle('resume-open', resume.isOpen);
  guard();
  scene.kick();
}
const panels = new Panels({
  onOpenChange: (open) => {
    sync();
    say(open ? panels.openId : null);
    if (open) { hush(); coach.did('click'); }
    if (!open) { show.classList.remove('on'); shown = ''; scene.tilt = 0; scene.reel.hold = null; }
    renderQuest();
    renderDock();
    if (mode === 'world' && !narrow()) applyView(900);
    if (!open && ctaDue) { ctaDue = false; showCta(); }
  },
  onShow: present,
  onNext: (id, d = 1) => {          // วัตถุถัดไป → เกาะถัดไป (ย้อนกลับได้เหมือนกัน)
    const list = ISLANDS.flatMap((x) => objectsOn(x.id)), nx = list[list.findIndex((x) => x.id === id) + d];
    return nx && { name: i18n.t('zones')[nx.id], go: () => openObject(nx.id) };
  },
  onOpenZone: (id) => {
    if (seen.has(id) || !OBJECTS.some((o) => o.id === id)) return;
    seen.add(id);
    labels.setSeen(seen);
    renderQuest();
    renderDock();
    audio.play('found');
    if (seen.size === OBJECTS.length) { audio.play('sparkle'); ctaDue = true; }
  },
});
const resume = new ResumeMode({ onOpenChange: sync });

// ---------- เดินทางระหว่างเกาะ ----------
const objectsOn = (isl) => OBJECTS.filter((o) => o.island === isl);
const here = () => OBJECTS.filter((o) => (spot ? o.land === spot : o.island === focus));   // ของบนเกาะที่กำลังดู

function goIsland(id, { open = true, land = null } = {}) {
  enterWorld();
  hideHint();
  coach.did('click');
  $('cta').classList.add('hidden');
  if (focus !== id || spot !== land) { audio.play('blip'); focus = id; spot = land; if (scene.kr.island !== (land || id)) scene.travel(land || id); else scene.kr.cheer(); } else scene.kr.cheer();
  scene.setHover(null);
  renderDock();
  applyView(1250);
  const objs = here();
  if (objs.length === 1 && open) { panels.open(objs[0].id); return; }   // เกาะที่มีเรื่องเดียว → เปิดการ์ดเลย
  welcome(id);
  (narrow() ? $('dock-list').querySelector('button') : labels.get(objs[0].id))?.focus({ preventScroll: true });
}
function goAll(refocus = true, keepYaw = false) {
  const from = spot || focus;
  focus = spot = null;
  hush();
  scene.setHover(null);
  renderDock();
  const yaw = scene.cam.yawT;
  applyView(900);
  if (keepYaw) scene.cam.yawT = yaw;                // ซูมออก = ทิศเดิม ไม่หมุนกลับหน้า
  if (from && refocus) labels.get(from)?.focus({ preventScroll: true });
}
function openObject(id) {
  const o = OBJECTS.find((x) => x.id === id);
  if (!o) return;
  enterWorld();
  hideHint();
  if (focus !== o.island || (spot && spot !== o.land)) { focus = o.island; spot = o.land; scene.travel(o.land); renderDock(); if (narrow()) applyView(900); }
  else scene.travel(o.land, scene.kr.island === o.land ? 0 : 0.35);
  // การ์ดเด้งออกมาจากตัววัตถุในฉาก
  const at = scene.screen(scene.labelPoint(o));
  if (at) { $('panel-box').style.setProperty('--fx', `${at[0] - window.innerWidth * 0.74}px`); $('panel-box').style.setProperty('--fy', `${at[1] - window.innerHeight * 0.5}px`); }
  panels.open(id);
  // ปิดการ์ดแล้วโฟกัสกลับที่ป้ายของวัตถุนี้ (ปุ่มเดิมในเมนูหายไปแล้ว)
  if (!panels.returnFocus?.isConnected || panels.returnFocus === document.body || !panels.returnFocus.getClientRects().length) {
    panels.returnFocus = narrow() ? $('dock-list').querySelector(`[data-id="${id}"]`) : labels.get(id);
  }
  scene.setHover({ island: o.island, land: o.land, object: id });
}

const coach = new Coach({ onDone: () => renderQuest() });
const hero = new Hero({
  onExplore: () => { scene.travel('home', 0.6); enterWorld(1700); setTimeout(() => { if (mode === 'world' && !focus && !coach.start()) showHint(); }, 900); },
  onResume: () => resume.open(),
});
function enterWorld(ms = 900) {
  if (mode === 'world') return;
  mode = 'world';
  html.classList.replace('at-hero', 'in-world');
  hero.hide();
  guard();
  renderQuest();
  renderDock();
  applyView(ms);
}
// ปุ่มย้อนกลับของเบราว์เซอร์/มือถือ = ถอยทีละชั้น (รูปขยาย → Resume → เมนู → การ์ด → เกาะ → แผนที่ → หน้าแรก) แล้วค่อยออกจากเว็บ
const deep = () => resume.isOpen || menuOpen || panels.isOpen || mode === 'world';
function guard() { if (deep() && !history.state?.deep) history.pushState({ deep: 1 }, ''); }
window.addEventListener('popstate', () => {
  const lb = $('lightbox');
  if (lb && !lb.classList.contains('hidden')) lb.querySelector('.lb-close').click();
  else if (resume.isOpen) resume.close();
  else if (menuOpen) closeMenu();
  else if (panels.isOpen) { panels.close(); if (focus && here().length === 1) goAll(false); }
  else if (focus) goAll(false);
  else if (mode === 'world') goHero();
  guard();
});
function goHero() {
  audio.play('click');
  panels.close();
  mode = 'hero';
  focus = spot = null;
  html.classList.replace('in-world', 'at-hero');
  $('cta').classList.add('hidden');
  hideHint();
  hush();
  coach.stop();
  hero.show();
  renderQuest();
  renderDock();
  scene.travel('home');
  applyView(1300);
}

labels = new Labels({
  root: $('labels'), scene, onIsland: (id) => goIsland(LANDS.find((l) => l.id === id).island, { land: id }), onObject: (id) => { audio.play('blip'); openObject(id); },
});

// ---------- แถบนำทางถาวร ----------
const tabs = ['all', ...ISLANDS.map((i) => i.id)].map((id) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tab-isl';
  b.dataset.go = id;
  b.innerHTML = `<i aria-hidden="true">${icon(id)}</i><span></span>`;
  b.style.setProperty('--c', ISLANDS.find((i) => i.id === id)?.color || '#8a78f0');
  b.style.setProperty('--d', ISLANDS.find((i) => i.id === id)?.deep || '#1b2150'); b.dataset.isl = id;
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
    b.style.setProperty('--c', o.color); b.style.setProperty('--dye', ISLANDS.find((i) => i.id === o.island).deep); b.dataset.isl = o.island;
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
const spin = (d) => { audio.play('whoosh'); scene.orbit(d * Math.PI / 4); coach.did('drag', 0.5); };
// ปุ่มหมุน: แตะ = เลี้ยว 45° นุ่มๆ · กดค้าง = หมุนต่อเนื่องจนกว่าจะปล่อย
for (const [id, d] of [['spin-l', -1], ['spin-r', 1]]) {
  const b = $(id); let t = 0, long = false;
  const off = () => { clearTimeout(t); t = 0; if (long) scene.turn(0); };
  b.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; long = false; t = setTimeout(() => { long = true; audio.play('whoosh'); scene.turn(d * 1.25); coach.did('drag'); }, 240); try { b.setPointerCapture(e.pointerId); } catch { /* ตัวชี้หลุดแล้ว */ } });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off);
  b.addEventListener('click', () => { if (!long) spin(d); long = false; });
}
$('spin-l').innerHTML = icon('left'); $('spin-r').innerHTML = icon('right');

// ---------- คลิก / ชี้ / ลากบนฉาก ----------
const stage = $('stage');
let down = null;
const click = (hit, e) => {
  if (!hit) { if (focus) goAll(false); return; }
  pop(e.clientX, e.clientY, (hit.object ? OBJECTS : ISLANDS).find((x) => x.id === (hit.object || hit.island)).color);
  if (hit.object) { audio.play('blip'); openObject(hit.object); } else if (hit.island !== focus || (hit.land !== spot && objectsOn(focus).some((o) => o.land !== hit.land))) goIsland(hit.island, { land: hit.land });   // ★ เกาะย่อยในหมวดเดียวกันก็ต้องเข้าได้
  else if (here().length === 1) openObject(here()[0].id);
};
let lastWho = '';
// ชาวบ้านคุยด้วย: ชี้ = พูดประโยคถัดไป (ถ้ายังไม่ได้พูดอยู่) · คลิก = ข้ามไปประโยคถัดไปทันที
const greet = (who, force) => { if (!force && talker && talker.i === who.i && talker.n === who.n) return false; talk(who); return true; };
// ซูมออกจากเกาะเลยระยะหนึ่ง → ลอยขึ้นไปเห็นทุกเกาะพร้อมป้าย เลือกเกาะใหม่ได้ทันที (การ์ดเปิดอยู่ = แค่ซูม)
let zoomedOut = 0;
function zoom(k) {
  const now = performance.now();
  if (k > 1 && now - zoomedOut < 260) { zoomedOut = now; return; }   // แรงเหวี่ยงล้อที่เหลือ: หยุดที่แผนที่พอดีจอก่อน เลื่อนใหม่อีกครั้งค่อยถอยไกลกว่านั้น
  scene.zoomBy(k);
  if (k > 1 && focus && !panels.isOpen && scene.cam.zoomT > 1.55) { zoomedOut = now + 700; goAll(false, true); }
}
// ลาก = หมุนรอบโลก 360° (ขึ้นลง = ก้มเงย) มีแรงเฉื่อย · สองนิ้ว/ล้อเมาส์ = ซูม
const touches = new Map();
let pinch = 0;
// สองนิ้ว: ยึดนิ้วทั้งคู่ไว้กับฉาก แม้นิ้วแรกจะเริ่มบนป้าย (ไม่งั้นซูมไม่ติด)
const twoFingers = () => { pinch = gap(); if (down) down.moved = true; for (const id of touches.keys()) try { stage.setPointerCapture(id); } catch { /* นิ้วหลุดไปแล้ว */ } };
const gap = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) twoFingers();
  else down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: e.timeStamp, v: 0, moved: false };
  try { stage.setPointerCapture(e.pointerId); } catch { /* ตัวชี้หลุดไปแล้ว */ }
});
for (const el of [stage, $('labels')]) el.addEventListener('wheel', (e) => {   // ป้ายลอยทับฉากอยู่ ต้องซูมได้เหมือนกัน
  if (mode !== 'world') return; e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1), k = e.ctrlKey ? 0.009 : 0.0021;   // ctrlKey = ถ่างนิ้วบนทัชแพด
  zoom(Math.exp(Math.max(-110, Math.min(110, px)) * k)); coach.did('zoom', Math.abs(px) / 200); }, { passive: false });
stage.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) { const g = gap(); if (pinch) { zoom(pinch / g); coach.did('zoom', Math.abs(pinch - g) / 45); } pinch = g; return; }
  if (down) {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) down.moved = true;
    if (down.moved) {
      const k = (narrow() ? 4.6 : 4.4) / Math.min(window.innerWidth, 1400), dx = e.clientX - down.px, dy = e.clientY - down.py;
      scene.orbit(-dx * k, dy * 0.0026, true); coach.did('drag', Math.hypot(dx, dy) / 130);
      stage.style.cursor = 'grabbing';
    }
    down.px = e.clientX; down.py = e.clientY; down.t = e.timeStamp;
    return;
  }
  if (e.pointerType !== 'mouse' || mode === 'hero') return;   // (ตามองเมาส์ผูกที่ window ด้านล่าง)
  const hit = scene.pick(e.clientX, e.clientY, focus);
  if (scene.setHover(hit) && heard && hit && (hit.object || !focus)) audio.play('tick');
  const who = focus && scene.pickVillager(e.clientX, e.clientY, hit);
  const key = who ? `${who.i}/${who.n}` : '';
  if (who && key !== lastWho) greet(who);   // ชี้ชาวบ้าน = หันมาโบกมือ (ทักครั้งเดียวต่อการชี้หนึ่งครั้ง)
  lastWho = key;
  stage.style.cursor = who || (hit && (hit.object || hit.island !== focus || (spot && hit.land !== spot))) ? 'pointer' : '';
});
window.addEventListener('pointermove', (e) => {
  if (!scene.live) return;
  scene.lookAt(e.clientX, e.clientY);
  if (e.pointerType !== 'mouse') return;
  const k = mode === 'hero' ? 1 : 0.22;                 // ฉากเอียงตามเมาส์นิดๆ → เห็นความลึกโดยไม่ต้องลาก
  scene.cam.mxT = (e.clientX / window.innerWidth - 0.5) * -0.085 * k; scene.cam.myT = (e.clientY / window.innerHeight - 0.5) * 0.045 * k;
}, { passive: true });
const up = (e) => {
  const d = down;
  touches.delete(e.pointerId);
  if (touches.size) return;
  down = null; pinch = 0;
  stage.style.cursor = '';
  if (!d || d.moved || e.type !== 'pointerup') return;
  if (scene.cam.tw && !focus) { scene.finishView(); return; }   // คลิกระหว่างบินชมภาพรวม = ข้ามแอนิเมชัน
  if (mode !== 'world') return;
  const hit = scene.pick(e.clientX, e.clientY, focus), who = focus && scene.pickVillager(e.clientX, e.clientY, hit);
  if (who) { greet(who, true); audio.play('boing'); pop(e.clientX, e.clientY); } else click(hit, e);
};
// เริ่มลากจากบนป้าย/แถบล่างก็หมุนได้ (เดิมลากโดนปุ่มแล้วโลกไม่ขยับ = รู้สึกติดขัด) · ขยับไม่ถึง 8px = ยังเป็นการกดปุ่ม
for (const el of [$('labels'), $('dock')]) {
  let s = null;
  el.addEventListener('pointerdown', (e) => { s = e.button === 0 && mode === 'world' && !panels.isOpen && !e.target.closest('.spin') ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; if (s && e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { s = null; twoFingers(); } } });
  el.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id || Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8) return;
    s = null; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: e.timeStamp, moved: true };
    try { stage.setPointerCapture(e.pointerId); } catch { /* ตัวชี้หลุดไปแล้ว */ }
  });
  for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, (e) => { s = null; touches.delete(e.pointerId); });
}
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
  else if ((e.code === 'KeyQ' || e.code === 'KeyE') && mode === 'world') { const d = e.code === 'KeyE' ? 1 : -1; if (e.repeat) scene.turn(d * 1.25); else spin(d); }
  else if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && mode === 'world') {
    e.preventDefault();
    const i = ISLANDS.findIndex((x) => x.id === focus), n = ISLANDS.length, d = e.code === 'ArrowRight' ? 1 : -1;
    goIsland(ISLANDS[i < 0 ? (d > 0 ? 0 : n - 1) : (i + d + n) % n].id, { open: false });
  }
});

window.addEventListener('keyup', (e) => { if (e.code === 'KeyQ' || e.code === 'KeyE') scene.turn(0); });
window.addEventListener('blur', () => scene.turn(0));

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
    b.textContent = plain(text);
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
  menuList.appendChild(item('howto', i18n.t('ui.coach').again, null, () => { panels.close(); enterWorld(); goAll(false); coach.start(true); renderQuest(); }));
  menuList.appendChild(item('resume', i18n.t('resume.openTitle'), null, () => resume.open()));
}
function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  hideHint();
  hush();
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
menuEl.addEventListener('click', (e) => { if (e.target === menuEl) closeMenu(); });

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
  // ดับเบิลคลิกปุ่ม Resume: ปุ่มภาษาเลื่อนมาอยู่ใต้เมาส์พอดี → ไม่นับคลิกที่สอง
  b.addEventListener('click', () => { if (resume.isOpen && performance.now() - resume.openedAt < 500) return; audio.play('blip'); i18n.set(l.id); });
  $('lang-seg').appendChild(b);
  return b;
});
$('home-btn').insertAdjacentHTML('afterbegin', icon('house'));
menuBtn.firstElementChild.innerHTML = icon('grid');

function renderBar() {
  $('home-btn').setAttribute('aria-label', `${BRAND.logo} — ${i18n.t('ui.home')}`);
  menuBtn.setAttribute('aria-label', i18n.t('ui.menu')); menuBtn.title = i18n.t('ui.menu'); $('home-btn').title = i18n.t('ui.home');
  $('tap-start').textContent = i18n.t('intro.tap');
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

// ---------- ฟองแตกทุกปุ่ม + เสียงชี้เบาๆ ----------
window.addEventListener('pointerdown', (e) => { const b = e.button === 0 && !reduced() && e.target.closest?.('button, a, summary'); if (b && !b.disabled) pop(e.clientX, e.clientY, getComputedStyle(b).getPropertyValue('--c') || undefined); }, true);
window.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || !heard) return; const b = e.target.closest?.('button, a'); if (b && !b.contains(e.relatedTarget)) audio.play('tick'); }, { passive: true });

// ---------- เควสต์แนะนำ: เรียงตามสิ่งที่ HR ควรเห็นก่อน ----------
const QUEST = ['cab-sticky', 'cab-dh', 'book-events', 'cab-free', 'reception'];
const renderQuest = () => labels?.setQuest(OBJECTS.find((x) => x.id === QUEST.find((q) => !seen.has(q))));   // เครื่องหมาย ! บนป้ายในฉาก (กล่องเควสต์/ตัวนับถูกถอดรอบ 9 — เจ้าของว่ารก)

// ---------- คำใบ้ · การ์ดปิดท้าย ----------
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
  fillReel();
  html.lang = i18n.lang;
  renderBar();
  renderDock();
  renderQuest();
  panels.refresh();
  if (panels.isOpen) say(panels.openId);
  if (talker) talk({ i: talker.i, n: talker.n }, talker.line);
  if (menuOpen) renderMenu();
  if (!$('hint').classList.contains('gone')) $('hint').textContent = hintText();
  if (!$('cta').classList.contains('hidden')) showCta();
  if (mode === 'hero') applyView(0);   // การ์ดหน้าแรกสูงไม่เท่ากันแต่ละภาษา
  scene.kick();
});
html.lang = i18n.lang;
renderBar();
if (html.classList.contains('intro')) {
  scene.startIntro();
  // เบราว์เซอร์ยอมให้มีเสียงเลย (เคยใช้เว็บนี้บ่อย) = เปิดฉากพร้อมเสียงทันที · ไม่ยอม = ชวนแตะ "เริ่ม" รอไม่เกิน 3 วิ แล้วไปต่อเอง
  audio.ensure();
  setTimeout(() => { if (audio.ctx?.state === 'running') { heard = true; scene.hold = 0; } else if (scene.intro?.phase === 'wait') html.classList.add('ask'); }, 250);
  // แตะครั้งแรก = เริ่ม (เสียง + เมฆแตก) · แตะอีกครั้งตอนเมฆแตกแล้ว = ข้าม
  const tap = () => {
    if (scene.intro?.phase === 'wait') { scene.hold = 0; html.classList.remove('ask'); if (!scene.gl) html.classList.remove('intro'); return; }
    if (scene.intro && !struck) { strike(); return; }
    for (const t of ['pointerdown', 'keydown']) window.removeEventListener(t, tap, true);
    if (scene.live) scene.endIntro(); else html.classList.remove('intro');
  };
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, tap, true);
  setTimeout(() => { if (!scene.live) html.classList.remove('intro', 'ask'); }, 4500);
}
applyView(0);
fillReel();
scene.start();
document.fonts?.ready.then(() => { labels.measure(); if (mode === 'hero') applyView(0); scene.kick(); });

// hook สำหรับเทสอัตโนมัติ (scratchpad/)
window.__game = {
  scene, panels, resume, coach, talk, audio, islands: ISLANDS, lands: LANDS, objects: OBJECTS, seen,
  open: openObject, focusIsland: goIsland, goAll, goHero, explore: () => enterWorld(0),
  get mode() { return mode; }, get focus() { return focus; }, get inGame() { return mode === 'world'; },
};
