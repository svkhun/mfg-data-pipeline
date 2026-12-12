# เปิด MfgPulse ในเครื่อง

MfgPulse ใช้ข้อมูลจำลองสองสายการผลิต สายละสามเครื่อง เว็บรองรับภาษาไทยและอังกฤษ ข้อมูลที่สร้างเพิ่มจะอยู่ใน PostgreSQL จนกว่าจะสั่งล้างจากหน้าเว็บ

## 1. เริ่มต้นด้วย Docker Compose

เปิด Docker Desktop แล้วใช้ PowerShell จากโฟลเดอร์หลักของโปรเจกต์ ถ้ามีฐานเดิมให้ข้ามไปอ่าน [วิธีเตรียมฐานเดิม](#existing-database) ก่อน

สำหรับฐานใหม่ สร้างรหัสผ่านแบบสุ่มครั้งเดียว คำสั่งนี้จะไม่เขียนทับ `.env` ที่มีอยู่

```powershell
if (-not (Test-Path .env)) {
    "POSTGRES_PASSWORD=$([guid]::NewGuid().ToString('N'))" | Set-Content -Encoding ascii .env
}
docker compose up -d --build --wait
docker compose ps
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

ระบบหลักมี PostgreSQL 15, FastAPI, monitor และเว็บ React ผ่าน Nginx ฐานใหม่สร้างตาราง telemetry, ผลโมเดล, OEE และประวัติ ETL อัตโนมัติ เมื่อ API อ่านโครงสร้างตารางสำเร็จจะได้ `status = ok` การตรวจนี้ไม่ยืนยันว่า monitor ให้คะแนนเสร็จแล้ว

เก็บ `.env` ไว้เฉพาะเครื่อง บริการผูกพอร์ตกับ 127.0.0.1 เส้นทางเพิ่มข้อมูล ล้างข้อมูล และฝึกโมเดลยังไม่มีระบบยืนยันตัวตน จึงควรใช้เฉพาะสภาพแวดล้อมสาธิตในเครื่อง

<a id="existing-database"></a>
## 2. เมื่อมี PostgreSQL volume เดิม

ใส่ค่า `POSTGRES_PASSWORD` ที่ตรงกับฐานเดิมใน `.env` การเปลี่ยนไฟล์นี้ไม่เปลี่ยนรหัสผ่านใน volume หากเคยใช้ชื่อผู้ใช้หรือฐานอื่น ให้กำหนด `POSTGRES_USER` และ `POSTGRES_DB` ให้ตรงด้วย คำสั่งต่อไปนี้ใช้ชื่อเริ่มต้นของโปรเจกต์

```powershell
docker compose up -d --wait postgres
foreach ($file in @("init_db.sql", "migrations/002_add_sensor_telemetry.sql", "create_datamart.sql", "create_logs_table.sql")) {
    Get-Content -Raw -Encoding UTF8 $file | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db
    if ($LASTEXITCODE -ne 0) { throw "Schema setup failed in $file" }
}
docker compose up -d --build --wait
```

สคริปต์เพิ่มตาราง คอลัมน์และดัชนีที่ขาด โดยเก็บแถวเดิมไว้ ผลโมเดลรุ่นเก่าบางรายการบันทึกเวลาประเมินแทนเวลาเหตุการณ์ จึงไม่ถูกนำไปจับคู่กับรอบใหม่ monitor จะประเมินรอบที่ยังไม่มีผลตรงกันอีกครั้ง

ข้อมูลสรุปใหม่ใช้เวลาประเทศไทย หากฐานเดิมใช้ UTC ควรตรวจช่วงเวลาในตารางก่อนเทียบกราฟเก่ากับข้อมูลใหม่ คำสั่ง ETL จะปรับปรุงเฉพาะช่วงเวลาที่มีข้อมูลดิบรองรับ

## 3. ทดลองเป็นผู้ใช้

1. เปิด [ภาพรวมโรงงาน](http://127.0.0.1:3000) แล้วกด **จำลองข้อมูล 8 ชั่วโมง** ระบบสร้าง 960 เหตุการณ์ใน 8 ชั่วโมงเต็มที่ผ่านไปแล้วและเรียก ETL บนฐานว่างจะได้ 48 แถว กดซ้ำจะเพิ่มข้อมูลอีกชุด
2. เปิด [ตารางเหตุการณ์](http://127.0.0.1:3000/monitor#events) คลิกหมายเลขเหตุการณ์ที่มีป้าย **ML** เพื่อดูค่าเซนเซอร์ทั้งหก ตัวแปรที่มีผลมากที่สุด และค่า TreeSHAP ของ LightGBM เครื่องหมายบวกเพิ่มคะแนนของเสีย เครื่องหมายลบลดคะแนน ค่าเหล่านี้ไม่ยืนยันสาเหตุที่เครื่องขัดข้อง
3. เปิด [วิเคราะห์ OEE](http://127.0.0.1:3000/analytics) เลือกสายการผลิตแล้วสลับดูความพร้อม ประสิทธิภาพ และคุณภาพ ค่าด้านบนหน้าแรกเป็นค่าเฉลี่ยของสรุปล่าสุดรายเครื่องในขอบเขตที่เลือก
4. เปิด [จัดการข้อมูล](http://127.0.0.1:3000/operations) เพื่อคำนวณ OEE หลังมีข้อมูลสด และดูบันทึกการทำงาน การคำนวณซ้ำอัปเดตแถวเดิมตามชั่วโมง สายการผลิต และเครื่อง

หากต้องการข้อมูลสด ให้เปิดอีก Terminal แล้วรันคำสั่งนี้ ใช้ Python 3.11 ขึ้นไป ตัวจำลองใช้ไลบรารีมาตรฐานและส่งข้อมูลจากเครื่องที่สุ่มเลือกทุก 2 วินาทีผ่าน FastAPI

```powershell
python simulator.py
```

หยุดด้วย Ctrl+C ตัวจำลองรองรับ `--api-url` หรือ `API_URL` เพื่อเปลี่ยนปลายทาง ค่าเริ่มต้นคือ `http://127.0.0.1:8000` ส่วนปุ่มจำลองบนเว็บสร้างประวัติครั้งเดียว

## 4. ทางเลือกสำหรับพัฒนาในเครื่อง

ถ้าใช้ Python และ Vite โดยตรง ให้เปิดเฉพาะ PostgreSQL และหยุดบริการ Compose ที่ใช้พอร์ตเดียวกันก่อน ใช้ Python 3.13 และ Node.js 22.12 ขึ้นไป

```powershell
docker compose up -d --wait postgres
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

เปิดอีกสอง Terminal จากโฟลเดอร์หลัก แยก monitor และเว็บออกจากกัน รัน monitor เพียงชุดเดียวต่อฐาน

```powershell
.\.venv\Scripts\python.exe stream_monitor.py
```

```powershell
Set-Location frontend
npm ci
npm run dev
```

Python อ่าน `DB_URI` จาก environment หรือไฟล์ `.env` ก่อน หากไม่มีจึงใช้ `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DB_HOST` และ `DB_PORT` ในเครื่อง ส่วน container ใช้ชื่อบริการ `postgres` ในเครือข่าย Compose

| งานเสริม | คำสั่งจากโฟลเดอร์หลักเมื่อเปิด venv แล้ว |
| --- | --- |
| คำนวณ OEE หนึ่งรอบ | `python batch_etl.py` |
| คำนวณเมื่อเริ่มงานและทุกนาที | `python scheduler.py` |
| ดูสรุปใน Terminal | `python run_analysis.py` |
| เปิด Streamlit รุ่นเดิมที่พอร์ต 8501 | `docker compose --profile legacy up -d --build legacy_dashboard` |
| ตรวจโค้ดและทดสอบ | `python -m unittest discover -s tests -v` |
| ตรวจ frontend | `npm --prefix frontend run build` |

หากไม่มี `TEST_DB_URI` จะรันเฉพาะ unit tests การทดสอบ PostgreSQL ใช้ฐานทดสอบที่สร้าง schema ได้และแยกข้อมูลด้วยชื่อ schema แบบสุ่ม ดูตัวอย่างใน [GitHub Actions](../.github/workflows/ci.yml)

## 5. ตรวจการฝึกและประเมินโมเดล

โมเดลที่แนบมาเป็นตัวอย่างเดิม ค่า ROC-AUC 1.0 มาจากชุดฝึกเท่านั้น สำหรับการทดลองใหม่ให้เริ่มจากฐานทดสอบว่างที่เปิด API แล้ว

```powershell
python simulator.py --batch-generate 5000 --seed 42
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/ml/retrain
docker compose restart monitor
Invoke-RestMethod http://127.0.0.1:8000/api/ml/metadata | ConvertTo-Json -Depth 4
```

หากใช้ Python โดยตรงให้เปิด monitor ใหม่แทนคำสั่ง restart การฝึกใช้ข้อมูลที่มีอยู่ในฐานทั้งหมด เรียงตามเวลาและแบ่งประมาณ 80/20 โดยเก็บข้อมูลเวลาเดียวกันไว้ฝั่งเดียวกัน ตรวจผลช่วงหลังจาก `validation_metrics` พร้อมจำนวนตัวอย่างแต่ละคลาส ถ้าช่วงทดสอบมีเพียงคลาสเดียว ROC-AUC และ average precision จะแสดงเป็น null

โมเดลใหม่อยู่ใน `ml/models/trained/` และใช้แทนรุ่นที่ฝึกเองก่อนหน้า โดยเก็บไฟล์ตัวอย่างที่มากับ repo ไว้ ผลตรวจย้อนหลังที่คำนวณใหม่ครอบคลุมสูงสุด 20 รอบล่าสุดต่อเครื่อง การประเมินนี้ใช้ข้อมูลจำลองเท่านั้น

## 6. แก้ปัญหาและหยุดระบบ

| อาการ | วิธีตรวจ |
| --- | --- |
| คำสั่ง Compose แจ้งว่าไม่มีรหัสผ่าน | ตรวจ `.env` ที่โฟลเดอร์หลักและค่าที่ตรงกับ volume เดิม |
| API ตอบ 503 | ตรวจ `docker compose logs --tail 60 backend postgres` และทำขั้นตอนเตรียมฐานเดิม |
| เชื่อมต่อ WebSocket แล้วแต่ข้อมูลไม่เพิ่ม | เปิด simulator หรือกดจำลองประวัติ |
| รอบใหม่ยังไม่มีคะแนน | ดู `docker compose logs --tail 60 monitor` และตรวจว่ามีไฟล์โมเดลครบ |
| กราฟยังว่าง | ตรวจว่ามีข้อมูลดิบแล้วเรียก ETL จากหน้าจัดการข้อมูล |

การล้าง telemetry จากเว็บจะล้างผลโมเดลที่เกี่ยวข้องและเริ่มหมายเลขเหตุการณ์ใหม่ทุกสายการผลิต ส่วนตาราง OEE และประวัติงานมีปุ่มแยก ใช้ `docker compose --profile legacy stop` เพื่อหยุดบริการโดยเก็บข้อมูลไว้
