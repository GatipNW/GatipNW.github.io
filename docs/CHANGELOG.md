# Changelog

All notable changes to this project. Dates are the day the work landed on `main`.

## [3.0.0] — 2026-12-27

### Sky Islands

- Repository tidied: the previous versions kept in `legacy/` and one-off scripts are gone; they remain in the Git history.
- New interface identity: cloth woven in two languages, tied with red cord. Each island has its own Thai or Japanese
  textile pattern on its labels, navigation tab and card.
- The studio island is now an airship with a big screen that cycles through videos, partner pages and tournaments,
  and follows the slide being read in the card.
- Islanders are animal mascots: fox, bear, penguin, rabbit, cat, hamster captain and shiba.
- Nine giant scenic islands in the distance, revealed by zooming out; thin cloud veils; islands bob and tilt visibly.
- All visual effects now render in three.js instead of a 2D canvas overlay.
- The scene is rebuilt with three.js (bundled, no CDN): real shadows, fields of grass that bend in the wind and
  part around the mascot and the mouse, leafy trees, a turning windmill, cloth, and stone and tile detail.
- Wind lines, dandelion seeds and thin clouds drift through the sky at all times.
- Islands are laid out freely again, with the guild town and the academy as the landmarks, and drift gently.
- Resume page has three levels of emphasis: main roles as highlighted cards with figures, secondary work in short,
  side activities as single lines. Full details open on demand; print and find-in-page still cover everything.
- Far fewer props on the islands.
- The public Japanese resume no longer shows home address, phone number or date of birth.
- Every island on the map now has its own label and can be entered directly; the LQA tower shares the guild island,
  so there are eight islands. Zooming out of an island returns to the whole map, and the map zooms out further.
- Deeper island colours. The opening sting plays alone: other effects wait and the music fades in after it.
- More islands than before (five at first): the guild town and the academy are split into smaller islands, and a new market
  observatory presents my Thai game market research (three reports, two datasets, one chart).
- Each island has its own palette, plants and animals. Waterfalls and under-island crystals are gone.
- Opening fanfare, synthesised in code, on the first tap. Interface reduced to one bar at the top right.
- The site opens in the visitor's browser language when it is Thai, English or Japanese.

- Visitor pass (tested as first-time visitors from Japan, Thailand and the US): first-visit tutorial, browser
  Back steps back one layer, adult titles stay hidden until requested, characters and the mascot talk when
  clicked, clearer wording in all three languages.
- Sharper close-ups with temporal anti-aliasing, livelier ground, character activities, smoother orbit and zoom,
  music that carries on between screens. The full-effects switch is gone; effects are always on.

- RPG pass: planted sword, guild banners, receptionist and knight; navy-and-gold game windows; target
  brackets on hover; recommended quests and headline numbers visible before clicking. The scene follows
  the slide or game shown in the card. Full effects by default; up to 120 fps on fast displays.
- Facts and the three PDFs match the December 2026 resume.
- The walkable moon library is replaced by five floating islands drawn by a single raymarched
  fragment shader (WebGL2, no models, no library). Click an island to fly there, click an object
  to open its card. All 11 objects and their content are unchanged.
- Light theme. Cards open as a side sheet on desktop and a bottom sheet on phones; body text is
  16–17 px on a solid background.
- Opening sequence: rush through a cloud tunnel, the clouds burst open, islands rise, the mascot
  lands. Skippable; off under reduced motion.
- The world can be orbited 360° and zoomed. A bottom bar switches islands from anywhere, even with
  a card open.
- Fantasy anime theme with larger islands, each a place that matches the work: a translators' guild
  town, a sakura village, a magic academy, a mushroom studio and a post cottage with an airship.
- Ten toy-like villagers and ten slimes wander the islands and greet the visitor; a dragon circles
  the world. Cel shading and ink outlines.
- Every island has a waterfall, swaying grass and something to find behind it, plus crystals below.
- Towering clouds, a rainbow, smiling clouds and far-off islets fill the sky in every direction.
- The camera tilts from overhead to underneath; the light follows it and fast spins kick up wind.
- New sounds and particle effects for hops and landings.
- The scene compiles as eight parallel shader programs instead of one, cutting the wait from about
  5.5 s to 2–3 s.
- The mascot is modelled in the shader, always moving, and hops between islands with the visitor.
- Cards look like an object from their island (quest board, stall, spellbook, mushroom house, airmail) and are split into pages.
- Still-image fallback when there is no usable GPU; the scene is static under reduced motion.
- Labels are HTML buttons, so the whole scene works by keyboard. Arrow keys move between islands.
- Logo slides and the share image redrawn to match. Old engine and tools moved to `legacy/`.

## [2.0.0] — 2026-09-13

Rebuilt for the Thailand Game Show business card (the QR points at the root URL).

### Scene: the moon library

- New room (`tools/gen_library.py`, layered: exterior view → floor/walls/window frame →
  objects → labels). Arcade wing (4 cabinets, west), library (6 book sets, east),
  reception desk (south). Porings, fairies, dragon, rune ring and cave foreground removed.
- Objects map to the old content zones via `chapters`; nothing was dropped. Zones with
  several chapters (Content & Community, Languages & Skills, Writing & Esports) get a
  tab strip in the panel.
- Quick menu (☰ / `M`) reaches every section without walking.

### Front page

- Name, role line, primary "Explore" and secondary "Read the resume" buttons, three
  labelled language circles (TH / EN / JP). No forced language prompt or dialogue.
- Language priority: `?lang=` → saved choice → English.

### Content

- Single `GAMES` dataset (16 titles from Steam appdetails, EN + TH names) drives the
  cabinet carousel/grid and the Resume Mode list. 13 titles with Thai on Steam,
  1 translated awaiting release, 2 freelance. Adult titles are text cards until revealed.
- Facts aligned with the 2026-09-13 documents: manager role at Sticky Rice Games,
  15% uplift scoped to localized titles, DIGITAL HEARTS duties as documented, no
  "100% of bugs", network followers described as scale rather than reach.
- Reception panel: copyable contact, PDF documents (open + download), business card
  front/back at trim size with lightbox and PDF download.
- Documents refreshed: English resume, general-purpose 履歴書 and 職務経歴書 (no
  company-specific motivation, no tool brand names).

### Theme

- New stylesheet: purple surfaces, dull-gold accents, off-white text, shared spacing /
  radius / shadow tokens. Showcase slides regenerated to match.

## [1.0.0] — 2026-07-25

First tagged release. The site has been live at
[gatipnw.github.io](https://gatipnw.github.io/) since 2026-07-20.

### The game

- Top-down explorable studio room with **14 interactive zones**, each opening a
  washi-paper panel of work: game localization, LQA, YouTube, events, esports,
  fiction writing, industry network, education, contact, resume downloads.
- Cinematic intro — the mascot ("Kratib") charges through the logo, you pick a
  language, then fly into the moon where the studio lives.
- HD-2D presentation: painted room render, additive bloom, tilt-shift limited to
  the bottom edge, moonbeams from three windows, a dragon passing behind them.
- Living details: five Poring-style creatures that hop without clipping through
  furniture, fairies that flee the player, drifting light motes, a rotating rune ring.

### Languages and accessibility

- **Full TH / EN / JA localization.** Every string is data in `js/data/content.js`;
  switching from the HUD re-renders open panels without a reload and is remembered
  in `localStorage`.
- The Japanese resume follows real 職務経歴書 section order rather than a translation
  of the English CV — section grouping is per-locale data.
- **Resume Mode**: plain scrolling HTML reachable from the title screen, screen
  reader friendly, with a `@media print` block so Ctrl+P yields a clean PDF.
- `prefers-reduced-motion` respected throughout, with an opt-in ✨ FULL FX toggle.

### Controls

- Desktop: WASD / arrows, <kbd>E</kbd> to interact, <kbd>Esc</kbd> to close.
- Click-to-walk with a ripple effect; clicking an object walks there and opens it.
  Right-click stops movement and interacts, without the browser context menu.
- Touch: floating analog stick that follows the touch point, plus a ✦ interact
  button that appears near objects. Tested down to 360 px wide.

### Performance

- Single `requestAnimationFrame` loop with delta time; stops when the tab is hidden.
- `renderer.draw` measured at **1.2 ms median / 2.1 ms p95** per frame.
- No `ctx.shadowBlur` in the draw loop, no per-frame gradients or allocations —
  everything glow-shaped is a pre-rendered sprite.

### Tooling

- Python generators (numpy + pillow, fixed seeds) for the night sky, the room
  render at 3×, the north wall strip at 4×, sprites, the standardised 24-logo set
  and all 38 showcase slides at 2560×1440.
- CDP-driven test scripts covering every panel in all three languages, the mobile
  layouts, control bugs, wall collision, load order and frame timing.

### Sharing

- Real `<title>`, description, Open Graph and Twitter card tags in the served HTML
  so link previews work — crawlers never run the JS that used to set them.
- Generated 1200×630 share image.

[1.0.0]: https://github.com/GatipNW/GatipNW.github.io/releases/tag/v1.0.0
