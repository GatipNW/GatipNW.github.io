// ============================================
// atlas.js — แผ่นภาพ 2048×1024 (4×2 ช่อง) วาดด้วย Canvas 2D: จอตู้เกม · โนเรน 祭 · จอเล่นคลิป · ฟองคำพูด
//   เป็น "ไอคอน" ไม่ใช่ข้อความ UI จึงไม่ผ่าน i18n · ★ ห้ามใช้ปก/โลโก้เกมจริง (มีเกม 18+ และงาน NDA)
// ============================================
const F = "'M PLUS Rounded 1c','Mitr','Noto Sans JP','Noto Sans Thai',system-ui,sans-serif";

export function drawAtlas() {
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = 1024;
  const g = cv.getContext('2d'); g.scale(2, 2);      // วาดในพิกัด 1024×512 เดิม แต่ละเอียด 2 เท่า (ซูมใกล้แล้วไม่แตก)
  const cell = (i, bg, fn) => {
    g.save();
    g.translate((i % 4) * 256, Math.floor(i / 4) * 256);
    g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    fn();
    g.restore();
  };
  const txt = (s, x, y, size, color) => {
    g.font = `800 ${size}px ${F}`; g.fillStyle = color;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y);
  };
  const bar = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };

  // 0 งานแปล: あ → ก
  cell(0, '#0d3f6e', () => {
    txt('あ', 68, 104, 104, '#ffffff'); txt('ก', 190, 104, 108, '#ffe27a');
    bar(24, 192, 90, 16, '#6fe3ff'); bar(142, 192, 90, 16, '#ffe27a'); bar(24, 220, 60, 14, '#3d86b8'); bar(142, 220, 70, 14, '#b99a3a');
    g.fillStyle = '#6fe3ff'; g.beginPath(); g.moveTo(118, 92); g.lineTo(138, 106); g.lineTo(118, 120); g.fill();
  });
  // 1 LQA: รายการตรวจ
  cell(1, '#5a1450', () => {
    [54, 124, 194].forEach((y, i) => {
      g.strokeStyle = i < 2 ? '#8dffc4' : '#ffd0ef'; g.lineWidth = 13; g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      if (i < 2) { g.moveTo(34, y); g.lineTo(52, y + 18); g.lineTo(84, y - 20); } else g.arc(58, y, 20, 0, 7);
      g.stroke();
      bar(110, y - 11, i === 1 ? 84 : 116, 22, '#ffd0ef');
    });
  });
  // 2 ฟรีแลนซ์: ดาบ/ดาว
  cell(2, '#2c1a6b', () => {
    g.translate(128, 122); g.fillStyle = '#ffe27a'; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 88, a = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#ffe27a'; g.fill(); g.stroke();
    [[-96, -78], [98, -58], [-88, 84], [92, 88]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = '#d6c4ff'; g.fill(); });
  });
  // 3 โปรเจกต์ลับ
  cell(3, '#5b3a00', () => txt('?', 128, 134, 210, '#ffe9a6'));
  // 4 โนเรน
  cell(4, '#e8404c', () => {
    g.fillStyle = '#fff4ea'; g.beginPath(); g.arc(128, 120, 84, 0, 7); g.fill();
    txt('祭', 128, 124, 118, '#e8404c'); g.fillStyle = '#a82833'; g.fillRect(0, 0, 7, 256); g.fillRect(249, 0, 7, 256);
  });
  // 5 จอเล่นคลิป
  cell(5, '#ff4f64', () => {
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(98, 72); g.lineTo(98, 168); g.lineTo(176, 120); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#fff'; g.fill(); g.stroke();
    bar(22, 218, 212, 13, 'rgba(255,255,255,.4)'); bar(22, 218, 92, 13, '#fff');
  });
  // 6–7 ฟองคำพูด
  cell(6, '#fbfbff', () => txt('あ', 128, 132, 150, '#3f63e0'));
  cell(7, '#fbfbff', () => txt('ก', 128, 130, 150, '#e0457f'));
  return cv;
}
