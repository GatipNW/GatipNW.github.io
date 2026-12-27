# Rebuilding js/vendor/three.js

The site ships its own tree-shaken copy of three.js (r188), so it needs no CDN and no build step to run.
Only rebuild it when `js/vendor/three.entry.js` needs another export or three.js is upgraded.

1. In an empty folder outside this repo, put `three.module.js`, `three.core.js` (from the npm package's `build/`)
   and `utils/BufferGeometryUtils.js` (from `examples/jsm/utils/`, with its import pointing at `../three.module.js`).
2. Copy `js/vendor/three.entry.js` there as `entry.js`.
3. `npx esbuild entry.js --bundle --format=esm --minify --target=es2022 --outfile=three.js`
4. Copy the result to `js/vendor/three.js`, keeping the banner on its first line. The licence is `js/vendor/three.LICENSE.txt`.
