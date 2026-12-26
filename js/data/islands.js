// ============================================
// islands.js — ★ ผังโลก v3 "Sky Islands" (แหล่งเดียวของตำแหน่งเกาะ/วัตถุ — shader รับไปเป็น uniform)
//   pos = [x, y, z] จอแนวนอน · tall = จอแนวตั้ง (มือถือ) เรียงซิกแซก เกาะจึงใหญ่พอให้แตะ
//   ★ ขอบเกาะต้องห่างกัน ≥ 0.52 (เจ้าของสั่งให้โล่ง 2026-12-25 → คุมไว้ ≥ 2.5) (วัดในระนาบ xz) — shader คำนวณละเอียดทีละเกาะเดียว
//     ถ้าขยับแล้วซ้อนกัน เกาะจะโดนตัดขาด · เช็คด้วย node tools/check_islands.mjs
//   รูปทรงของวัตถุอยู่ใน js/scene/islands.frag.js · box/top ที่นี่ใช้กับการคลิกและป้าย
//   เท่านั้น ถ้าย้ายของใน shader ต้องแก้ตรงนี้ให้ตรงกัน
// ============================================

export const ISLANDS = [
  { id: 'arcade',   pos: [-11.8, 0.4, -0.5], tall: [-4.2, 0.2, -1.5],   r: 5.8, top: 7.6, pitch: 0.27, color: '#5BC8F5', deep: '#0B6E99' },
  { id: 'festival', pos: [14.2, 5.4, -7],    tall: [5.3, 2.2, -11.5],   r: 4.6, top: 6.7, pitch: 0.24, color: '#FF7EB6', deep: '#B02567' },
  { id: 'library',  pos: [1, 4.8, -10.8],    tall: [-1.5, 4.6, -23.8],  r: 6.0, top: 8.0, pitch: 0.22, color: '#5DD6A8', deep: '#0F7350' },
  { id: 'studio',   pos: [10.6, -1.8, 6.6],  tall: [4.6, -1.2, 9],      r: 4.8, top: 5.2, pitch: 0.32, color: '#FF9F6B', deep: '#A8480F' },
  { id: 'home',     pos: [-1.4, -3.4, 10.5], tall: [-3.8, -2.8, 18.2],  r: 4.2, top: 4.7, pitch: 0.32, color: '#FFC94D', deep: '#8A5B00' },
];

// วัตถุ 11 ชิ้น — id เดิมทุกตัว (ชื่อ = STRINGS[lang].zones[id]) · chapters = panel id เดิม
// solid = [x, z, ครึ่งกว้าง, ครึ่งลึก] ส่วนที่ชาวบ้านเดินผ่านไม่ได้ (ไม่ใส่ = ใช้ box)
// at = จุดกลางฐานในพิกัดของเกาะ · box = ครึ่งความกว้าง [x, สูงเต็ม, z] สำหรับคลิก · top = ความสูงป้าย
export const OBJECTS = [
  { id: 'cab-sticky',   island: 'arcade',   color: '#4db4ff', chapters: ['arcade-1'], at: [-2.3, -1.15], box: [2.1, 4.4, 1.95], top: 5.0 },   // ตึกกิลด์
  { id: 'cab-dh',       island: 'arcade',   color: '#ff6b9d', chapters: ['arcade-3'], at: [1.35, -1.8], box: [1.3, 6.2, 1.5], top: 7.6 },    // หอตรวจ+แว่นขยาย
  { id: 'cab-free',     island: 'arcade',   color: '#46c795', chapters: ['arcade-2'], at: [4.05, 0.05], box: [1.4, 2.6, 0.6], top: 2.9 },  // บอร์ดเควสต์
  { id: 'cab-next',     island: 'arcade',   color: '#ffd24d', chapters: ['arcade-4'], at: [2.5, 3.0],  box: [1.05, 1.6, 0.8], top: 1.9 },  // หีบสมบัติ
  { id: 'book-events',  island: 'festival', color: '#ff9d4d', chapters: ['event'], at: [0.1, 0.2], box: [3.4, 2.9, 1.2], top: 3.4 },
  { id: 'book-journey', island: 'library',  color: '#7de0c3', chapters: ['bookshelf'], at: [0, -1.65], box: [3.1, 6.6, 1.8], top: 7.9 },
  { id: 'book-lang',    island: 'library',  color: '#9db8ff', chapters: ['language', 'skills'], at: [-3.25, 1.3], box: [1.3, 3.2, 0.9], top: 3.5 },
  { id: 'book-other',   island: 'library',  color: '#d9a066', chapters: ['other'], at: [3.35, 1.25], box: [0.95, 2.7, 0.8], top: 2.95 },
  { id: 'book-content', island: 'studio',   color: '#ff5f6d', chapters: ['youtube', 'network'], at: [-0.55, -1.1], box: [2.6, 4.7, 2.1], top: 5.0, solid: [-0.55, -1.1, 1.5, 1.6] },
  { id: 'book-write',   island: 'studio',   color: '#ffb0d8', chapters: ['writing', 'esport'], at: [2.0, 1.85], box: [1.75, 2.6, 1.15], top: 3.1 },
  { id: 'reception',    island: 'home',     color: '#ffc94d', chapters: ['desk'], at: [-0.6, -0.6], box: [2.6, 3.5, 1.9], top: 4.0, solid: [-0.25, -1.0, 1.65, 1.35] },
];

// ของประดับที่ชาวบ้านต้องเดินอ้อม [x, z, รัศมี] ตามลำดับเกาะ
export const DECOR = [
  [[-1.75, -4.15, 1.3], [3.55, -2.75, 0.4]],
  [[0.45, -1.75, 0.8], [2.35, -2.85, 1.15], [2.2, -0.05, 1.3], [-3.6, 1.3, 0.3], [0, 1.3, 0.3]],
  [[-4.25, -1.9, 0.4], [4.25, -1.9, 0.4]],
  [[-3.45, 0.55, 0.5], [-2.6, 1.3, 0.35], [0.72, 2.75, 0.45]],
  [[-2.7, 1.25, 0.7], [2.45, -1.15, 0.45], [-0.95, -3.1, 0.45], [0, -3.2, 0.45], [0.95, -3.1, 0.45]],
];

// น้ำตกประจำเกาะ [ทิศ x, z, ครึ่งกว้าง, ต้นน้ำ] — ★ ต้องตรงกับ FALL ใน islands.frag.js
export const FALLS = [[-0.6, 0.8, 0.95, 4.0], [-0.8, 0.6, 0.6, 3.2], [0, -1, 0.95, 4.1], [-0.6, -0.8, 0.65, 3.5], [0.5, 0.866, 0.55, 2.9]];

// ของตกแต่ง [x, y, z, ขนาด] — ดวงจันทร์ (ไม่ใช่ปุ่ม) + เมฆก้อน
export const MOON = { wide: [0, -90, 0, 0.01], tall: [0, -90, 0, 0.01] };   // ถอดพระจันทร์ออกจากฉากแล้ว (ฟ้าต้องโล่ง)
export const CLOUDS = {   // 4 ก้อน (uCl[4]) · 2 ก้อนแรกมีหน้า
  wide: [[27, -7, -10, 2.5], [-27, -9, 9, 2.3], [-31, -3, -24, 3.0], [16, -13, 22, 2.8]],
  tall: [[13, -4, -4, 1.8], [-15, -7, 8, 1.8], [-13, 1, -34, 2.4], [12, -11, 24, 2.1]],
};
// เกาะเล็กไกลๆ รอบโลก (uIt[3]) [มุม (รอบ), รัศมี, y, ขนาด] — ดวงที่มาอยู่ฝั่งกล้องหดหายเอง (scene.js)
export const ISLETS = [[0.12, 50, -3, 2.6], [0.45, 56, 1, 3.0], [0.80, 52, -6, 2.4]];
// เส้นทางมังกร: วงรีนอกเกาะทั้งหมด [รัศมี x, รัศมี z, กลาง z]
export const DRAGON = { wide: [27, 27, 0], tall: [16.5, 31, -1] };

export const islandOf = (objId) => {
  const o = OBJECTS.find((x) => x.id === objId);
  return o ? ISLANDS.find((i) => i.id === o.island) : null;
};
