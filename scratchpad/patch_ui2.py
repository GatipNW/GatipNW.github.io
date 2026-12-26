import io
def patch(p, reps):
    s=io.open(p,encoding='utf-8').read()
    for a,b in reps:
        assert a in s, (p, a[:80])
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf-8',newline='\n').write(s)

patch('js/ui/panels.js', [
# ชื่อเกมตามภาษา
("""// ---------- ★ ผลงานเกม: carousel + กริด + การ์ด (dataset = GAMES) ----------
function gameCard(g, T, idx) {
  const card = el('article', 'gcard');
  card.dataset.idx = idx;
  const art = el('div', 'gcard-art' + (g.mature ? ' mature' : ''));
  const img = el('img');
  img.alt = g.en;
  img.width = 460; img.height = 215;
  if (g.mature) {
    // การ์ดตัวอักษรก่อน — โหลดภาพเฉพาะเมื่อกด (ไม่โหลดล่วงหน้า)
    const tcard = el('div', 'gcard-text');
    tcard.append(el('strong', null, g.en), el('span', null, g.th !== g.en ? g.th : ''));
    const tag = el('span', 'gcard-18', '18+');
    const btn = el('button', 'gcard-reveal', T.showCover);
    btn.type = 'button';
    btn.setAttribute('aria-label', `${T.showCover} — ${g.en}`);""",
"""// ---------- ★ ผลงานเกม: carousel + กริด + การ์ด (dataset = GAMES) ----------
// ★ 2026-09-13: ชื่อเกมตามภาษา — TH: ชื่อไทยเป็นหลัก (อังกฤษประกอบ) · EN/JA: ชื่ออังกฤษเป็นหลัก
//   (ไม่มีชื่อญี่ปุ่นทางการ ไม่แต่งเอง) ชื่อไทยโชว์ในรายละเอียดเป็นตัวอย่างงานตั้งชื่อ
export function gameNames(g) {
  const hasTh = g.th && g.th !== g.en;
  if (i18n.lang === 'th') return { primary: hasTh ? g.th : g.en, secondary: hasTh ? g.en : '', thai: '' };
  return { primary: g.en, secondary: '', thai: hasTh ? g.th : '' };
}

function gameCard(g, T, idx) {
  const card = el('article', 'gcard');
  card.dataset.idx = idx;
  const nm = gameNames(g);
  const art = el('div', 'gcard-art' + (g.mature ? ' mature' : ''));
  const img = el('img');
  img.alt = nm.primary;
  img.width = 460; img.height = 215;
  if (g.mature) {
    // การ์ดตัวอักษรก่อน — โหลดภาพเฉพาะเมื่อกด (ไม่โหลดล่วงหน้า)
    const tcard = el('div', 'gcard-text');
    tcard.append(el('strong', null, nm.primary), el('span', null, nm.secondary));
    const tag = el('span', 'gcard-18', '18+');
    const btn = el('button', 'gcard-reveal', T.showCover);
    btn.type = 'button';
    btn.setAttribute('aria-label', `${T.showCover} — ${nm.primary}`);"""),
("""  const body = el('div', 'gcard-body');
  body.appendChild(el('h4', 'gcard-title', g.en));
  if (g.th !== g.en) body.appendChild(el('div', 'gcard-th', g.th));""",
"""  const body = el('div', 'gcard-body');
  body.appendChild(el('h4', 'gcard-title', nm.primary));
  if (nm.secondary) body.appendChild(el('div', 'gcard-th', nm.secondary));"""),
("""  const det = el('div', 'gcard-det hidden');
  const meta = [];""",
"""  const det = el('div', 'gcard-det hidden');
  det.id = `gdet-${g.appid}`;
  if (nm.thai) det.appendChild(el('p', 'gcard-thai', `${T.thaiTitle}: ${nm.thai}`));
  const meta = [];"""),
("""  more.setAttribute('aria-expanded', 'false');
  more.addEventListener('click', () => {""",
"""  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-controls', det.id);
  more.addEventListener('click', () => {"""),
("""    const b = el('button', 'gthumb' + (g.mature ? ' mature' : ''));
    b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `${i + 1}. ${g.en}`);
    b.title = g.en;
    if (g.mature) {
      b.append(el('span', 'gthumb-n', String(i + 1)), el('span', 'gthumb-t', g.th || g.en));""",
"""    const b = el('button', 'gthumb' + (g.mature ? ' mature' : ''));
    const nm = gameNames(g);
    b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `${i + 1}. ${nm.primary}`);
    b.title = nm.primary;
    if (g.mature) {
      b.append(el('span', 'gthumb-n', String(i + 1)), el('span', 'gthumb-t', nm.primary));"""),
# รายการกะทัดรัด (Resume Mode)
("""      const name = el('div', 'glist-name');
      const a = el('a', null, g.en);
      a.href = g.url;
      a.target = '_blank';
      a.rel = 'noopener';
      if (g.mature) a.title = T.matureLink;
      name.appendChild(a);
      if (g.th !== g.en) name.appendChild(el('span', 'glist-th', g.th));""",
"""      const name = el('div', 'glist-name');
      const nm = gameNames(g);
      const a = el('a', null, nm.primary);
      a.href = g.url;
      a.target = '_blank';
      a.rel = 'noopener';
      if (g.mature) a.title = T.matureLink;
      name.appendChild(a);
      if (nm.secondary) name.appendChild(el('span', 'glist-th', nm.secondary));
      if (nm.thai) name.appendChild(el('span', 'glist-th', `${T.thaiTitle}: ${nm.thai}`));"""),
# labels
("  play.setAttribute('aria-label', 'Play video');", "  play.setAttribute('aria-label', i18n.t('ui.playVideo'));"),
("    f.title = 'YouTube video';", "    f.title = i18n.t('ui.playVideo');"),
("      d.setAttribute('aria-label', `slide ${i + 1}`);", "      d.setAttribute('aria-label', `${i18n.t('ui.slide')} ${i + 1}`);"),
# lightbox: คืนโฟกัส + trap
("""function openLightbox(src, alt) {
  let box = document.getElementById('lightbox');
  if (!box) {
    box = el('div');
    box.id = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const img = el('img');
    const close = el('button', 'lb-close', '✕');
    close.type = 'button';
    close.addEventListener('click', () => box.classList.add('hidden'));
    box.addEventListener('click', (e) => { if (e.target === box) box.classList.add('hidden'); });
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape') box.classList.add('hidden'); });
    box.append(img, close);
    document.body.appendChild(box);
  }""",
"""let lbReturn = null;
function openLightbox(src, alt) {
  let box = document.getElementById('lightbox');
  lbReturn = document.activeElement;
  if (!box) {
    box = el('div');
    box.id = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const img = el('img');
    const close = el('button', 'lb-close', '✕');
    close.type = 'button';
    const hide = () => {
      if (box.classList.contains('hidden')) return;
      box.classList.add('hidden');
      lbReturn?.focus?.({ preventScroll: true }); // คืนโฟกัสให้ปุ่มที่เปิด
    };
    close.addEventListener('click', hide);
    box.addEventListener('click', (e) => { if (e.target === box) hide(); });
    window.addEventListener('keydown', (e) => {
      if (box.classList.contains('hidden')) return;
      if (e.code === 'Escape') { e.preventDefault(); hide(); }
      if (e.code === 'Tab') { e.preventDefault(); close.focus(); } // ปุ่มเดียวใน dialog
    });
    box.append(img, close);
    document.body.appendChild(box);
  }"""),
# Panels: คืนโฟกัส
("""  open(id, chapter = 0) {
    if (!this.render(id, chapter)) return;""",
"""  open(id, chapter = 0) {
    if (!this.isOpen) this.returnFocus = document.activeElement; // คืนโฟกัสตอนปิด (a11y)
    if (!this.render(id, chapter)) return;"""),
("""    audio.play('click');
    this.onOpenChange(false);
  }
}""",
"""    audio.play('click');
    this.onOpenChange(false);
    const rf = this.returnFocus;
    this.returnFocus = null;
    if (rf && rf.isConnected && rf !== document.body) rf.focus({ preventScroll: true });
  }
}"""),
])

patch('js/ui/resume.js', [
("""    this.closeBtn.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (this._open && e.code === 'Escape') this.close();
    });""",
"""    this.closeBtn.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (!this._open) return;
      if (e.code === 'Escape') { e.preventDefault(); this.close(); return; }
      // focus trap: Tab วนอยู่ในหน้าต่าง Resume (พื้นหลัง/HUD ไม่รับโฟกัส)
      if (e.code === 'Tab') {
        const items = [this.closeBtn, ...this.box.querySelectorAll(
          'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])')]
          .filter((it) => it.offsetParent !== null);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const cur = document.activeElement;
        if (!this.root.contains(cur)) { e.preventDefault(); first.focus(); return; }
        if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
      }
    });"""),
("""    this._open = true;
    this.render();""",
"""    this._open = true;
    this.returnFocus = document.activeElement;
    this.render();"""),
("""    this.root.classList.add('hidden');
    audio.play('click');
    this.onOpenChange(false);
  }""",
"""    this.root.classList.add('hidden');
    audio.play('click');
    this.onOpenChange(false);
    const rf = this.returnFocus;
    this.returnFocus = null;
    if (rf && rf.isConnected && rf !== document.body) rf.focus({ preventScroll: true });
  }"""),
("    toc.setAttribute('aria-label', 'Sections');", "    toc.setAttribute('aria-label', i18n.t('ui.sections'));"),
("        document.getElementById(`rs-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });",
 "        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches && localStorage.getItem('fx') !== 'full';\n        document.getElementById(`rs-${i}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });"),
# ท้ายหน้า: เครดิตสั้น + About this site (details)
("""    const foot = mk('footer', 'resume-foot');
    for (const key of ['resume.updated', 'resume.colophon', 'resume.credit']) {
      const txt = i18n.t(key);
      if (!txt) continue;
      foot.appendChild(mk('p', key === 'resume.updated' ? 'resume-updated' : 'resume-note', txt));
    }""",
"""    const foot = mk('footer', 'resume-foot');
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
    foot.appendChild(mk('p', 'resume-note', i18n.t('resume.credit')));"""),
])

patch('index.html', [
('<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no, viewport-fit=cover">',
 '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">'),
])

patch('js/main.js', [
("""  renderLangBtn();
  renderResumeBtn();
  renderMuteBtn();""",
"""  renderLangBtn();
  renderResumeBtn();
  renderMuteBtn();
  interactBtn.setAttribute('aria-label', i18n.t('ui.interactBtn'));
  document.getElementById('cta-close').setAttribute('aria-label', i18n.t('ui.close'));"""),
("""document.documentElement.lang = i18n.lang;
renderLangBtn();
renderResumeBtn();
rebuildLabels();""",
"""document.documentElement.lang = i18n.lang;
renderLangBtn();
renderResumeBtn();
renderMuteBtn();
rebuildLabels();
interactBtn.setAttribute('aria-label', i18n.t('ui.interactBtn'));
homeBtn.setAttribute('aria-label', i18n.t('ui.home'));
document.getElementById('cta-close').setAttribute('aria-label', i18n.t('ui.close'));"""),
])
print('ui patched')
