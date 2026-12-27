// ============================================
// islands.js — ★ ผังโลก v3 "Sky Islands" (แหล่งเดียวของตำแหน่งเกาะ/วัตถุ — shader รับไปเป็น uniform)
//   ISLANDS = หมวด (แถบนำทาง/การ์ด/ป้ายบนแผนที่) · LANDS = แผ่นดินจริงในฉาก — หมวดหนึ่งมีได้หลายเกาะย่อย (รอบ 9)
//   ★ ลำดับ LANDS ต้องตรงกับ BUILD/PAL ใน scene/three/lands.js · แผ่นแรกของหมวดใช้ id เดียวกับหมวด
//   pos = [x, y, z] จอแนวนอน · tall = จอแนวตั้ง (มือถือ) เรียงซิกแซก เกาะจึงใหญ่พอให้แตะ
//   ★ ขอบเกาะห่างกัน ≥ 2.5 ในระนาบ xz (เจ้าของสั่งให้โล่ง) · เช็คด้วย node tools/check_islands.mjs
//   รูปทรงของวัตถุอยู่ใน js/scene/three/lands.js · box/top ที่นี่ใช้กับการคลิกและป้าย — ย้ายของใน shader ต้องแก้ตรงนี้ให้ตรงกัน
// ============================================

export const ISLANDS = [
  { id: 'arcade',   pitch: 0.24, color: '#5BA8FF', deep: '#0B5C99' },
  { id: 'market',   pitch: 0.26, color: '#A79BFF', deep: '#4B3BA8' },
  { id: 'festival', pitch: 0.24, color: '#FF7EB6', deep: '#B02567' },
  { id: 'library',  pitch: 0.22, color: '#5DD6A8', deep: '#0F7350' },
  { id: 'studio',   pitch: 0.30, color: '#FF8A6B', deep: '#A83A1F' },
  { id: 'home',     pitch: 0.30, color: '#FFC94D', deep: '#8A5B00' },
];

export const LANDS = [
  { id: 'arcade',   island: 'arcade',   pos: [-14.2, 0.8, -0.6],  tall: [-5.2, 0.6, 4.7],   r: 6.2, top: 7.6 },   // ★ พระเอก: ตึกกิลด์ + หอ LQA
  { id: 'quest',    island: 'arcade',   pos: [-20.6, -5.4, 11.4], tall: [6.6, 1.0, -3.4],   r: 4.0, top: 3.6 },   // ลานเควสต์
  { id: 'market',   island: 'market',   pos: [25.0, -0.8, 2.4],   tall: [-6.0, 2.6, -11.0], r: 4.2, top: 6.2 },   // หอดูดาวตลาดเกม
  { id: 'festival', island: 'festival', pos: [16.4, 7.0, -13.4],  tall: [6.8, -0.8, 11.5],  r: 5.0, top: 6.7 },
  { id: 'library',  island: 'library',  pos: [0.8, 8.0, -18.6],   tall: [4.2, 4.4, -20.0],  r: 5.6, top: 8.0 },   // ★ ปราสาท สูงเด่นด้านหลัง
  { id: 'words',    island: 'library',  pos: [-14.6, 12.6, -23.4], tall: [-6.8, 5.6, -27.0], r: 3.7, top: 3.9 },   // เกาะภาษา
  { id: 'studio',   island: 'studio',   pos: [10.8, -4.6, 7.4],   tall: [6.2, -3.4, 26.6],  r: 5.8, top: 10.4, ship: true },   // ★ เรือเหาะ (three/airship.js) จอใหญ่เล่นสไลด์จริง
  { id: 'home',     island: 'home',     pos: [-3.8, -7.2, 16.4],  tall: [-6.4, -1.8, 21.0], r: 4.9, top: 5.4 },
];
export const landsOf = (island) => LANDS.map((l, i) => (l.island === island ? i : -1)).filter((i) => i >= 0);
export const landIx = (id) => LANDS.findIndex((l) => l.id === id);

// วัตถุ 12 ชิ้น — id เดิมทุกตัว + market (ชื่อ = STRINGS[lang].zones[id]) · chapters = panel id
// land = แผ่นดินที่ตั้งอยู่ · solid = [x, z, ครึ่งกว้าง, ครึ่งลึก] ส่วนที่ชาวบ้านเดินผ่านไม่ได้ (ไม่ใส่ = ใช้ box)
// at = จุดกลางฐานในพิกัดของแผ่นดิน · box = ครึ่งความกว้าง [x, สูงเต็ม, z] สำหรับคลิก · top = ความสูงป้าย
export const OBJECTS = [
  { id: 'cab-sticky',   land: 'arcade',   color: '#4db4ff', chapters: ['arcade-1'], at: [-1.85, -1.35], box: [2.4, 5.0, 2.0], top: 5.5 },   // ตึกกิลด์
  { id: 'cab-dh',       land: 'arcade',   color: '#8f9bff', chapters: ['arcade-3'], at: [2.55, -1.0], box: [1.4, 6.6, 1.5], top: 7.6 },     // หอตรวจ+แว่นขยาย
  { id: 'cab-free',     land: 'quest',    color: '#ff9b3d', chapters: ['arcade-2'], at: [-1.75, -0.55], box: [1.6, 2.9, 0.7], top: 3.2 },  // บอร์ดเควสต์
  { id: 'cab-next',     land: 'quest',    color: '#ffd24d', chapters: ['arcade-4'], at: [2.35, 1.05], box: [1.1, 1.6, 0.85], top: 1.9 },   // หีบสมบัติ
  { id: 'market',       land: 'market',   color: '#b8a6ff', chapters: ['market'], at: [-0.2, -0.6], box: [2.9, 4.9, 2.1], top: 5.6, solid: [-0.75, -1.05, 2.0, 2.0] },
  { id: 'book-events',  land: 'festival', color: '#ff9d4d', chapters: ['event'], at: [0.35, 0.2], box: [4.0, 2.9, 1.3], top: 3.4 },
  { id: 'book-journey', land: 'library',  color: '#7de0c3', chapters: ['bookshelf'], at: [0, -1.2], box: [3.1, 6.6, 1.8], top: 7.9 },
  { id: 'book-lang',    land: 'words',    color: '#5fb0ff', chapters: ['language', 'skills'], at: [-1.55, -0.75], box: [1.3, 3.2, 0.9], top: 3.5 },
  { id: 'book-other',   land: 'words',    color: '#ffb84d', chapters: ['other'], at: [1.75, -0.75], box: [1.0, 2.7, 0.8], top: 2.95 },
  { id: 'book-content', land: 'studio',   color: '#ff5f6d', chapters: ['youtube', 'network'], at: [-0.2, -1.5], box: [2.95, 4.7, 0.5], top: 4.85, solid: [-0.2, -1.5, 3.6, 0.5] },
  { id: 'book-write',   land: 'studio',   color: '#ffb0d8', chapters: ['writing', 'esport'], at: [3.2, 1.35], box: [1.75, 2.6, 1.0], top: 3.1 },
  { id: 'reception',    land: 'home',     color: '#ffc94d', chapters: ['desk'], at: [-0.6, -0.6], box: [2.6, 3.5, 1.9], top: 4.0, solid: [-0.25, -1.0, 1.65, 1.35] },
].map((o) => ({ ...o, island: LANDS.find((l) => l.id === o.land).island }));

// ของประดับ/สัตว์ที่ชาวบ้านต้องเดินอ้อม [x, z, รัศมี] ตามลำดับ LANDS
export const DECOR = [
  [[0.35, -3.7, 0.9], [-3.15, 2.5, 0.6]],
  [[1.05, -1.75, 1.3], [3.05, -1.35, 0.5]],
  [[2.25, 0.95, 1.3], [0.95, 2.75, 0.5]],
  [[0.45, -1.75, 0.8], [2.7, 0.45, 1.35], [-3.15, 2.45, 0.7]],
  [[-3.55, 0.55, 0.5], [3.55, 0.55, 0.5], [2.75, 2.35, 0.75]],
  [[-1.45, 1.72, 1.2], [0.25, -2.35, 0.4]],
  [[-4.4, 0.7, 0.6], [4.55, 0.25, 0.45]],
  [[-3.0, 1.6, 0.7], [3.0, -1.5, 1.0], [-3.05, -0.75, 0.9]],
];

// ของตกแต่ง [x, y, z, ขนาด] — ดวงจันทร์ (ไม่ใช่ปุ่ม) + เมฆก้อน
export const MOON = { wide: [0, -90, 0, 0.01], tall: [0, -90, 0, 0.01] };   // ถอดพระจันทร์ออกจากฉากแล้ว (ฟ้าต้องโล่ง)
export const CLOUDS = {   // 4 ก้อน (uCl[4]) · 2 ก้อนแรกมีหน้า
  wide: [[31, -8, -11, 2.8], [-31, -10, 10, 2.6], [-36, -3, -28, 3.4], [18, -15, 26, 3.0]],
  tall: [[15, -5, -5, 2.1], [-17, -8, 10, 2.1], [-15, 1, -40, 2.7], [14, -12, 29, 2.4]],
};
// เกาะเล็กไกลๆ รอบโลก (uIt[3]) [มุม (รอบ), รัศมี, y, ขนาด] — ดวงที่มาอยู่ฝั่งกล้องหดหายเอง (scene.js)
export const ISLETS = [[0.12, 58, -3, 3.0], [0.30, 64, 1, 3.4], [0.80, 60, -6, 2.8]];
// เส้นทางมังกร: วงรีนอกเกาะทั้งหมด [รัศมี x, รัศมี z, กลาง z]
export const DRAGON = { wide: [32, 32, 0], tall: [19, 37, -1] };

export const islandOf = (objId) => {
  const o = OBJECTS.find((x) => x.id === objId);
  return o ? ISLANDS.find((i) => i.id === o.island) : null;
};
