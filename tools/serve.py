# ============================================
# serve.py — dev server สำหรับทดสอบในเครื่อง (ES Modules เปิดผ่าน file:// ไม่ได้)
# ★ ห้ามใช้ `python -m http.server` เปล่าๆ: ไม่ส่ง Cache-Control ทำให้ browser
#   จำโมดูลเก่าหลายชั่วโมง แก้ไฟล์แล้วรีเฟรชไม่เห็นผล (เจอมาแล้ว 2026-07-17)
# วิธีรัน:  python tools/serve.py   → เปิด http://localhost:8123
# ============================================
import http.server
import os
import socket
import threading

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
PORT = int(os.environ.get('SITE_PORT', 8123))   # เทสเปิดตัวแยกได้ ไม่ชนกับตัวที่เปิดค้างไว้


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    # keep-alive เหมือนเซิร์ฟเวอร์จริง (ไม่ต้องเปิดการเชื่อมต่อใหม่ทุกไฟล์)
    protocol_version = 'HTTP/1.1'

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, *args):
        pass  # เงียบไว้ ไม่ spam console


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


class Server6(Server):
    address_family = socket.AF_INET6


# ★ ต้องฟังทั้ง 127.0.0.1 และ ::1 — เบราว์เซอร์แปล localhost เป็น IPv6 ด้วย ถ้าฟังแค่ IPv4
#   บางไฟล์จะโดน ERR_CONNECTION_REFUSED เป็นพักๆ แล้วหน้าเว็บไม่ขึ้น (เจอ 2026-12-25)
try:
    threading.Thread(target=Server6(('::1', PORT), NoCacheHandler).serve_forever, daemon=True).start()
except OSError:
    pass  # เครื่องที่ปิด IPv6
print(f'serving on http://localhost:{PORT}')
Server(('127.0.0.1', PORT), NoCacheHandler).serve_forever()
