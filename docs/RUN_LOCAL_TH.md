# วิธีรัน MfgPulse บน Windows / PowerShell

อัปเดต 5 พฤศจิกายน 2026 จากโค้ดใน repository นี้

หน้าเว็บหลักคือ React ที่พอร์ต **3000** ใช้ FastAPI พอร์ต **8000** และ PostgreSQL พอร์ต **5432** ส่วน `dashboard.py` ที่พอร์ต 8501 เป็น Streamlit รุ่นเก่า ไม่จำเป็นสำหรับหน้าเว็บที่ปรับ UX รอบนี้

## 1. เตรียมเครื่องและ Python (ครั้งแรก)

ติดตั้ง Docker Desktop และ Python 3.11 แล้วเปิด Docker Desktop ให้ engine พร้อม หากพอร์ต 5432 มี PostgreSQL ตัวอื่นใช้อยู่ ต้องจัดการพอร์ตให้ตรงกับ Compose และสคริปต์ก่อน

เปิด PowerShell ที่โฟลเดอร์โปรเจกต์:

```powershell
Set-Location 'D:\All Project\mfg-data-pipeline'
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt -r backend/requirements.txt
```

ครั้งถัดไปไม่ต้องสร้าง venv หรือติดตั้งซ้ำ ใช้เพียง `Activate.ps1` ในแต่ละ Terminal ถ้าเปิดสคริปต์ activate ไม่ได้ สามารถใช้ `.\.venv\Scripts\python.exe` แทน `python` ในคำสั่งด้านล่างได้

## 2. เปิดฐานข้อมูลและเตรียมตาราง

```powershell
docker compose up -d postgres
docker compose exec postgres pg_isready -U mfg_user -d manufacturing_db
```

รอให้คำสั่งที่สองแสดง `accepting connections` แล้วรัน:

```powershell
Get-Content init_db.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db
Get-Content migrations/002_add_sensor_telemetry.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db
Get-Content create_datamart.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db
Get-Content create_logs_table.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db
```

แต่ละบรรทัดควรสำเร็จก่อนรันบรรทัดถัดไป ไฟล์เหล่านี้ใช้ `IF NOT EXISTS` และ migration เพิ่มคอลัมน์ที่ยังไม่มี จึงใช้เตรียมฐานเดิมได้โดยไม่ลบข้อมูล ไม่ต้องรัน `populate_datamart.sql` เพื่อเริ่มเว็บ

**เหตุผลที่ต้องทำขั้นนี้:** Compose mount เฉพาะ `init_db.sql` สำหรับฐานข้อมูลใหม่ ซึ่งยังไม่มีตาราง `hourly_production_summary` และ `pipeline_execution_logs` และ Docker จะไม่รัน init script ซ้ำบน volume เดิม

## 3. เปิด API และหน้าเว็บ

```powershell
docker compose up -d --build backend frontend
docker compose ps
```

เปิด [หน้าเว็บหลัก](http://localhost:3000) และ [API docs](http://localhost:8000/docs)

ยังไม่ต้องเปิด `legacy_dashboard` หากเจอ API ติดต่อฐานข้อมูลไม่สำเร็จหลังเริ่มระบบ ให้ดู logs และรอฐานข้อมูลพร้อม:

```powershell
docker compose logs --tail 80 backend postgres
```

ตรวจการอ่านฐานข้อมูลจริงด้วย:

```powershell
Invoke-RestMethod http://localhost:8000/api/machines/status
Invoke-RestMethod http://localhost:8000/api/oee/hourly
Invoke-RestMethod http://localhost:8000/api/kpi/summary
```

`/api/health` ยืนยันเพียงว่า API ทำงาน ไม่ได้ตรวจการเชื่อมต่อฐานข้อมูล ถ้ายังไม่มีข้อมูล API อาจคืนรายการว่างได้

## 4. เลือกวิธีทดลอง

### ดูข้อมูลย้อนหลังและกราฟอย่างรวดเร็ว

บนเว็บเข้า **จัดการข้อมูล → จำลองประวัติ 8 ชม.** ปุ่มนี้มีอยู่ในระบบเดิมแล้ว สร้างข้อมูลสังเคราะห์ย้อนหลังและเรียก ETL จากนั้นเข้า **วิเคราะห์ OEE** ได้ทันที การกดซ้ำเพิ่มข้อมูลอีกชุดลงฐานเดิม

วิธีนี้ไม่เปิด simulator ต่อเนื่อง และไม่เริ่ม monitor หรือยืนยันว่ามีผลตรวจจับ ML ใหม่

### ดูข้อมูลไหลเข้าและการตรวจจับ

เปิด Terminal สองหน้าต่างจากโฟลเดอร์โปรเจกต์ และ activate venv ทั้งสองหน้าต่าง

Terminal A เปิด monitor **ก่อน** เพราะโค้ดเริ่มอ่านจาก event ล่าสุด แล้วตรวจเฉพาะข้อมูลใหม่:

```powershell
.\.venv\Scripts\Activate.ps1
python stream_monitor.py
```

Terminal B เปิดตัวสร้างข้อมูล:

```powershell
.\.venv\Scripts\Activate.ps1
python simulator.py
```

เข้า **ติดตามเครื่องจักร** บนเว็บเพื่อดูข้อมูลใหม่และเลือกเครื่องจักรเพื่อกรองตาราง ผลตรวจจับและข้อความแจ้งเตือนของ monitor ดูได้ใน Terminal A

monitor จะพยายามโหลดโมเดลจาก `ml/models/` ตรวจข้อความ `Successfully loaded ML Models` ใน Terminal เพื่อยืนยัน หากไม่พบโมเดลหรือโหลดไม่ได้ ไม่ควรตีความค่าบนการ์ดว่าเป็นผล ML ใหม่ที่ยืนยันแล้ว API เดิมมีค่าเริ่มต้นสุขภาพ 100 และความเสี่ยง 0 เมื่อยังไม่มี score

## 5. คำนวณ OEE หลังมีข้อมูล

เลือกปุ่มคำนวณ Batch ETL ในหน้า **จัดการข้อมูล** หรือรัน:

```powershell
python batch_etl.py
```

ถ้าต้องการคำนวณอัตโนมัติ เปิด Terminal เพิ่มแล้วรัน:

```powershell
python scheduler.py
```

scheduler ปัจจุบันเรียกทันทีหนึ่งรอบและทุก 1 นาที โดยสรุปเป็นข้อมูลรายชั่วโมง ไม่ต้องเปิด scheduler หากใช้ปุ่ม ETL เป็นครั้ง ๆ

## 6. กรณีต้องฝึกโมเดลใหม่ (ทางเลือก)

มีไฟล์โมเดลอยู่ใน `ml/models/` แล้ว ไม่จำเป็นต้องฝึกใหม่เพื่อดู UI หากต้องสร้างชุดข้อมูลและฝึกใหม่ ใช้จากโฟลเดอร์ root:

```powershell
python simulator.py --batch-generate 10000
python -m ml.train_models
```

คำสั่งนี้เพิ่มข้อมูลและเขียนทับไฟล์โมเดลเดิม หลังฝึกเสร็จให้หยุดแล้วเปิด monitor ใหม่เพื่อโหลดโมเดลรอบใหม่ โมเดลและข้อมูลเป็นงานสาธิต ไม่ใช่ผลยืนยันกับเครื่องจักรจริง

## 7. แก้หน้าเว็บแบบ hot reload

ใช้เมื่อพัฒนา UX ต่อ โดยให้ฐานข้อมูลและ backend ใน Docker ทำงานอยู่ แล้วหยุด frontend container เพื่อคืนพอร์ต 3000:

```powershell
docker compose stop frontend
Set-Location frontend
npm ci
npm run dev
```

เปิด URL ที่ Vite แสดง ปกติเป็น [localhost:3000](http://localhost:3000) โดย Vite proxy `/api` และ WebSocket ไป backend ที่พอร์ต 8000

ถ้าต้องการ API แบบ local ด้วย ให้ติดตั้ง dependencies ตามขั้นแรก แล้วรันจาก root ในอีก Terminal ด้วย `python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000` โดยหยุด backend container ก่อนเพื่อไม่ให้ชนพอร์ต

## 8. หยุดระบบและปัญหาที่พบบ่อย

กด `Ctrl+C` ในแต่ละ Terminal ของ monitor, simulator, scheduler หรือ Vite แล้วหยุด containers:

```powershell
docker compose stop
```

ข้อมูลฐานเดิมยังอยู่ใน volume

| อาการ | สิ่งที่ตรวจ |
| --- | --- |
| หา Docker pipe/engine ไม่เจอ | เปิด Docker Desktop แล้วรอ engine พร้อม |
| `relation ... does not exist` | รัน SQL ตามขั้น 2 ให้ครบ โดยเฉพาะ Data Mart และ logs |
| เห็นสตรีมเชื่อมต่อแต่ข้อมูลไม่เพิ่ม | WebSocket ไม่ใช่ simulator; ตรวจ Terminal B และ timestamp ของข้อมูล |
| ข้อมูลเข้าแต่ไม่มีผลตรวจจับใหม่ | เปิด monitor ก่อนส่งข้อมูล ตรวจการโหลดโมเดลและ errors ใน Terminal A |
| OEE ยังไม่มีกราฟ | สร้าง telemetry แล้วเรียก ETL หรือใช้ปุ่มสร้างประวัติจำลอง |
| `ModuleNotFoundError` | ใช้ venv เดียวกับที่ติดตั้ง requirements และรันจาก root |
| พอร์ต 3000 ชน | เลือก frontend Docker หรือ Vite อย่างใดอย่างหนึ่ง |

ขอบเขตการตรวจครั้งนี้: TypeScript และ frontend production build ผ่าน ส่วน Docker engine ไม่พร้อม และเครื่องมือ browser QA ใช้งานไม่ได้ จึงยังไม่ได้ยืนยัน full-stack runtime, ML inference หรือหน้าตาจริงบนจอ desktop/mobile
