// เช็คผังเกาะ: ขอบเกาะต้องไม่ชิดเกินไป + วัตถุต้องอยู่บนเกาะ   ใช้: node tools/check_islands.mjs
import { ISLANDS, LANDS, OBJECTS, DECOR } from '../js/data/islands.js';
import { STAND } from '../js/scene/kratib.js';
let bad = 0;
for (const key of ['pos', 'tall']) {
  for (let a = 0; a < LANDS.length; a++) for (let b = a + 1; b < LANDS.length; b++) {
    const A = LANDS[a], B = LANDS[b];
    const gap = Math.hypot(A[key][0] - B[key][0], A[key][2] - B[key][2]) - A.r - B.r;
    if (gap < 2.5) { bad++; console.log(`✗ ${key}: ${A.id}–${B.id} gap ${gap.toFixed(2)}`); }
  }
}
for (const o of OBJECTS) {
  const isl = LANDS.find((i) => i.id === o.land);
  if (!isl || Math.hypot(...o.at) > isl.r) { bad++; console.log(`✗ ${o.id} อยู่นอกเกาะ`); }
}
for (const isl of ISLANDS) if (!LANDS.some((l) => l.id === isl.id && l.island === isl.id)) { bad++; console.log(`✗ หมวด ${isl.id} ไม่มีแผ่นดินหลัก`); }
LANDS.forEach((l, i) => {
  if (!DECOR[i]) { bad++; console.log(`✗ ${l.id} ไม่มี DECOR`); return; }
  for (const [x, z, r] of DECOR[i]) if (Math.hypot(x, z) + r * 0.6 > l.r) { bad++; console.log(`✗ ${l.id} ของประดับล้นขอบ ${x},${z}`); }
  const s = STAND[l.id];
  if (!s) { bad++; console.log(`✗ ${l.id} ไม่มีจุดยืนกระติ๊บ`); return; }
  const hit = DECOR[i].find(([x, z, r]) => Math.hypot(x - s[0], z - s[1]) < r + 0.35) || OBJECTS.find((o) => { const q = o.solid || [...o.at, o.box[0], o.box[2]]; return o.land === l.id && Math.abs(s[0] - q[0]) < q[2] + 0.2 && Math.abs(s[1] - q[1]) < q[3] + 0.2; });
  if (hit) { bad++; console.log(`✗ ${l.id} จุดยืนกระติ๊บทับของ`, hit); }
});
console.log(bad ? `${bad} problem(s)` : `ok — ${ISLANDS.length} groups, ${LANDS.length} islands, ${OBJECTS.length} objects`);
process.exit(bad ? 1 : 0);
