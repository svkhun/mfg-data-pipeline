# แผนเตรียม MfgPulse สำหรับ Render

แผนสำหรับการนำต้นแบบขึ้นระบบสาธารณะ ปัจจุบันคู่มือหลักครอบคลุมการใช้งานในเครื่องเท่านั้น

## โครงสร้างที่เหมาะกับระยะถัดไป

| ส่วน | รูปแบบบริการที่วางแผนไว้ | หน้าที่ |
| --- | --- | --- |
| React frontend | Static Site | แสดงเว็บจาก `frontend/dist` |
| FastAPI | Web Service | REST API และ WebSocket |
| PostgreSQL | Render Postgres | เก็บ telemetry, scores, OEE และ logs |
| Simulation / detection | Background Worker | รันงานต่อเนื่องหรือรับงานสาธิตที่สั่งจากเว็บ |

Render รองรับ WebSocket ใน Web Service และใช้ Background Worker สำหรับงานเบื้องหลัง อ้างอิง [Web Services](https://render.com/docs/web-services), [WebSockets](https://render.com/docs/websocket), [Background Workers](https://render.com/docs/background-workers), [Static Sites](https://render.com/docs/static-sites)

## สิ่งที่ยังต้องแก้ก่อน deploy

1. **URL ของ API และ WebSocket:** frontend ตอนนี้เรียก `/api` ที่ origin ของหน้าเว็บ และ Vite proxy ใช้เฉพาะ development ส่วน `frontend/nginx.conf` อ้าง hostname `backend` ของ Docker Compose หากแยกเป็น Render Static Site กับ API ต้องเพิ่ม API base URL และ WebSocket URL เช่น build-time config พร้อม CORS ที่อนุญาต origin จริง การทำ SPA rewrite ไป `index.html` อย่างเดียวไม่ใช่ API proxy
2. **พอร์ต API:** ให้ Uvicorn bind `0.0.0.0` และใช้ environment variable `PORT` ของ Render เช่นคำสั่งอนาคต `uvicorn backend.main:app --host 0.0.0.0 --port $PORT` เมื่อ start จาก root ดู [port binding](https://render.com/docs/web-services#port-binding)
3. **การเชื่อมต่อ** — ตั้ง DB_URI ใน API, monitor และงาน batch ผ่าน secret ของบริการ ส่วน simulator ส่งผ่าน API_URL ห้ามวางรหัสฐานข้อมูลใน frontend
4. **Schema initialization:** เตรียม `init_db.sql`, `migrations/002_add_sensor_telemetry.sql`, `create_datamart.sql`, `create_logs_table.sql` บนฐานใหม่ตามลำดับ การ mount `/docker-entrypoint-initdb.d` แบบ Compose ไม่ใช่ขั้นตอน initialize Managed Postgres
5. **ไฟล์ ML** — สร้าง image ด้วย backend/Dockerfile จาก root ของ repository ซึ่งรวมแพ็กเกจ ml แล้ว หากอนุญาตให้ฝึกใหม่ ให้จัดพื้นที่เก็บโมเดลที่ API และ monitor ใช้ร่วมกัน และโหลดรุ่นเดียวกันหลังฝึก
6. **Runtime health** — /api/health ตรวจการเชื่อมต่อและตารางแล้ว ยังต้องเพิ่ม heartbeat ของ simulator และ monitor เพื่อให้ทราบว่า worker กำลังทำงาน
7. **Write endpoints ก่อนเปิดสาธารณะ:** ตอนนี้มี seed, reset, DELETE และ retrain API ที่ไม่มี authentication ควรกำหนดสิทธิ์และจำกัดปริมาณงานก่อนเปิดให้ผู้ชมใช้ร่วมกัน

## แนวทางสำหรับปุ่ม “เริ่มสาธิต” บนเว็บ

เสนอให้ทำเป็นรอบสาธิตที่มีเวลาและจำนวนข้อมูลจำกัด เช่น Start demo → ดูสถานะ starting/running/stopping/failed → Stop/หมดเวลา ไม่ให้คำขอ HTTP เปิด process ค้างแบบไม่จำกัด

API สร้าง job/session ให้ worker ประมวลผล เก็บ job ID, เจ้าของ session, เวลาเริ่ม/จบ และจำนวน events แยกข้อมูลแต่ละรอบหรือระบุว่าเป็น demo ร่วมกัน ป้องกันการกดซ้ำและงานซ้อน ส่งสถานะผ่าน WebSocket พร้อมแสดงเวลาได้รับข้อมูลล่าสุดและข้อผิดพลาดให้ผู้ใช้เข้าใจได้

การสร้างประวัติ 8 ชม. และการเรียก ETL บนเว็บมีอยู่แล้ว แต่ยังไม่ใช่การควบคุม simulator หรือ monitor ต้องเชื่อม job lifecycle ในระยะถัดไป

## ค่าตั้งต้นของการ build ในอนาคต

| ส่วน | ค่าเริ่มต้นสำหรับออกแบบ deploy |
| --- | --- |
| Frontend root | `frontend` |
| Frontend build | `npm ci && npm run build` |
| Publish directory | `dist` เมื่อ root เป็น `frontend` |
| SPA route | Rewrite เส้นทางหน้าเว็บไป `/index.html` ตามแนวทาง Static Sites |
| API root | root ของ repository เพื่อ import `backend` และ `ml` ได้ |
| API dependencies | รวม `backend/requirements.txt` และ dependencies ML ที่ใช้งานจริง |
| API start | `uvicorn backend.main:app --host 0.0.0.0 --port $PORT` หลังปรับ deployment ครบ |
| Worker entry point | ออกแบบ runner/job lifecycle ก่อน ยังไม่ใช้สคริปต์ปัจจุบันขึ้นตรง ๆ |

ตารางนี้เป็นแผนตั้งต้น ไม่ใช่ config ที่ทดสอบ deploy แล้ว ไม่ควรเลือก auto-detect Dockerfile ที่ root โดยไม่ตรวจ เพราะไฟล์นั้นเปิด **Streamlit รุ่นเก่า** แทน React/FastAPI

รอบถัดไปควรทดสอบตั้งแต่ฐานใหม่ → schema → seed → monitor → telemetry → OEE → reconnect และการหยุดงาน ก่อนเปิด demo สาธารณะ
