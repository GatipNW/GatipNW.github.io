// เช็คผังเกาะ: ขอบเกาะต้องไม่ชิดเกินไป + วัตถุต้องอยู่บนเกาะ   ใช้: node tools/check_islands.mjs
import { ISLANDS, OBJECTS } from '../js/data/islands.js';
let bad = 0;
for (const key of ['pos', 'tall']) {
  for (let a = 0; a < ISLANDS.length; a++) for (let b = a + 1; b < ISLANDS.length; b++) {
    const A = ISLANDS[a], B = ISLANDS[b];
    const gap = Math.hypot(A[key][0] - B[key][0], A[key][2] - B[key][2]) - A.r - B.r;
    if (gap < 2.5) { bad++; console.log(`✗ ${key}: ${A.id}–${B.id} gap ${gap.toFixed(2)}`); }
  }
}
for (const o of OBJECTS) {
  const isl = ISLANDS.find((i) => i.id === o.island);
  if (!isl || Math.hypot(...o.at) > isl.r) { bad++; console.log(`✗ ${o.id} อยู่นอกเกาะ`); }
}
console.log(bad ? `${bad} problem(s)` : `ok — ${ISLANDS.length} islands, ${OBJECTS.length} objects`);
process.exit(bad ? 1 : 0);
