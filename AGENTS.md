# AGENTS.md — สำหรับ AI ผู้ช่วยเขียนโค้ด (GPT/Codex และอื่นๆ)

เจ้าของ: Nipith Wongsirikul (Gatip) · สื่อสารกับเจ้าของเป็น **ภาษาไทย** · **ข้อความ commit ภาษาอังกฤษเท่านั้น**

## สถานะ: v3 "Sky Islands" เขียนเสร็จแล้ว (branch `v3-sky-islands`)

อ่านหัวข้อ v3.0 บนสุดของ `CLAUDE.md` ก่อนแก้อะไร · สเปกเดิมอยู่ที่ `docs/redesign/v3-sky-islands.md`

## กติกาที่ห้ามพัง (รายละเอียดอยู่ในสเปกข้อ 5 และ `CLAUDE.md`)

- ไม่มี build step / framework / ไลบรารี 3D · WebGL2 ดิบ + shader · ห้ามโหลดอะไรจาก CDN (ฟอนต์ Google ใช้ได้)
- `map()` ใน shader ต้องถูกเรียกจากจุดเดียว (ไม่งั้นคอมไพล์นานหลายสิบวินาที)
- ข้อความทุกตัวมาจาก `js/i18n.js` + `js/data/content.js` ครบ th/en/ja · ห้าม hardcode
- `GAMES` / `GAME_COUNTS` = แหล่งเดียวของจำนวนเกม · ปกเกม 18+ (`mature:true`) ห้ามโหลดก่อนผู้ใช้กด และห้ามใช้ในฉาก/hero/OG
- ห้ามแก้ข้อเท็จจริงในเนื้อหา (ชื่อบริษัท ตัวเลข สถานะเกม) เอง ถ้าสงสัยให้ถามเจ้าของ
- URL `https://gatipnw.github.io/` ห้ามเปลี่ยน · meta/OG ต้องอยู่ใน `index.html` จริง
- ไฟล์ที่มีภาษาไทย/ญี่ปุ่น: แก้ด้วย editor หรือ Python utf-8 เท่านั้น **ห้ามใช้ PowerShell `Set-Content`** (ไฟล์จะ encode ซ้อน)

## รันและเทส

- รัน: `python tools/serve.py` แล้วเปิด http://localhost:8123 (ห้ามใช้ `python -m http.server` เปล่าๆ)
- เทส: `python scratchpad/v3.py` (Edge headless + CDP · ปิดเสียงเสมอ) อ่านสถานะผ่าน `window.__game`
- `CLAUDE.md` = บันทึกการตัดสินใจทั้งหมดของโปรเจกต์ (ภาษาไทย) ใช้อ้างอิงเวลาไม่แน่ใจว่าอะไรเคยถูกสั่งห้าม
