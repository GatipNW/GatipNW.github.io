<div align="center">

<img src=".github/media/banner.webp" alt="Nipith Wongsirikul — Interactive Game Resume" width="100%">

### ▶ [**gatipnw.github.io**](https://gatipnw.github.io/)

[![Live](https://img.shields.io/badge/live-gatipnw.github.io-c92c44?style=flat-square)](https://gatipnw.github.io/)
![Vanilla JS + three.js](https://img.shields.io/badge/vanilla-JS%20%2B%20three.js-6a48f0?style=flat-square)
![No build step](https://img.shields.io/badge/build%20step-none-241c3a?style=flat-square)
![i18n](https://img.shields.io/badge/i18n-TH%20%C2%B7%20EN%20%C2%B7%20JA-0b6e99?style=flat-square)
![3D models](https://img.shields.io/badge/3D%20models-0-14774f?style=flat-square)

CV —
[English](https://gatipnw.github.io/assets/resume-nipith-wongsirikul.pdf) ·
[履歴書](https://gatipnw.github.io/assets/resume-nipith-wongsirikul-ja.pdf) ·
[職務経歴書](https://gatipnw.github.io/assets/resume-nipith-wongsirikul-ja-cv.pdf)

</div>

---

An interactive resume by **Nipith Wongsirikul (Gatip)** — game localization (JA/EN → TH),
LQA and Thai-market marketing. The camera breaks through the clouds onto eight small islands with twelve things to click:
a translators' guild for game work, a market observatory for Thai game market research, a sakura village for events, a magic academy, a studio airship
whose big screen keeps cycling through the content, and a post cottage
for contact details and documents. Or skip it and read the plain resume from the front page.

<div align="center">
  <img src=".github/media/demo.webp" alt="Flying to an island and opening a work card" width="100%">
</div>

| | |
|:--|:--|
| <img src=".github/media/shot-title.webp" alt="Front page"> | <img src=".github/media/shot-islands.webp" alt="All islands"> |
| <img src=".github/media/shot-panel.webp" alt="Content card"> | <img src=".github/media/shot-resume.webp" alt="Resume mode"> |

## Features

- **Thai / English / Japanese.** Every string lives in [`js/data/content.js`](js/data/content.js);
  `?lang=` in the URL wins, then the saved choice, then English. Switching re-renders
  open cards with no reload.
- **One games dataset** (`GAMES` in `content.js`) feeds both the cards and Resume Mode —
  titles, roles and release status are never typed twice. Adult titles show a text card
  until you ask for the cover.
- **The Japanese resume follows 職務経歴書 section order** — 職務経歴 → 実績 →
  活かせる経験・知識・技術 → 学歴 → コンタクト — not a translation of the English CV.
- **Any section in two clicks** from the bar at the bottom, which stays available while a card
  is open, or in one long page in Resume Mode, which also has a print stylesheet.
- **360° view.** Drag to orbit in any direction, from overhead to underneath, scroll or pinch to zoom, `Q`/`E` to turn. Islands that would
  block the view sink out of the way.
- **Keyboard, touch and reduced motion.** Island and object labels are real HTML buttons;
  layouts are checked from 360 px wide; motion stops when the system asks for it.

## The scene

The islands are drawn with [three.js](https://threejs.org), bundled in the repo, so there is no
CDN and no build step. There are no downloaded models: every building, tree and character is
shaped in code ([`js/scene/three/`](js/scene/three)).

- About 84,000 blades of grass bend in one shared wind that rolls across the whole world. They part
  around the mascot and the mouse, and ripple when the mascot lands.
- One material lights everything: two-step anime shading, real sun shadows, passing cloud shadows
  and a haze matched to the sky. Bloom, light shafts and colour grading follow.
- Characters are distance fields turned into meshes at load time, then posed every frame.
- Windmill, banners, pinwheels and flying books keep moving; faint wind lines, dandelion seeds and
  thin clouds drift through at all times.
- Resolution follows measured GPU time, up to 120 fps on fast displays. Browsers without a usable
  GPU get a still image of the same view, and everything remains clickable.
- A small cloud shader plays while the islands are built, then bursts open.
- Nothing is drawn while the resume is open or the tab is hidden.

```
index.html · css/style.css
js/     main.js · i18n.js · audio.js
        scene/   camera · characters · effects · three/ (islands, materials, renderer)
        vendor/  three.js
        ui/      hero · labels · panels · resume
        data/    content.js · islands.js
assets/ images · audio · PDFs
tools/  asset scripts · dev server
legacy/ earlier versions: the walkable 2D room and the raymarched islands (not loaded)
```

## Run locally

```bash
python tools/serve.py     # → http://localhost:8123
```

## Credits

- Music: **"3:03 PM" by しゃろう (Sharou)**, used under the terms the artist publishes.
- Company logos are trademarks of their respective owners, shown only to identify work I
  was involved in.
- Code is MIT-licensed; writing, artwork and personal content are not — see [LICENSE](LICENSE).
