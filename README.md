# Industrial IoT, OEE & Predictive Data Science Manufacturing Platform

> **เริ่มใช้งานอีกครั้ง (อัปเดต UX 5 พ.ย. 2026):** ดู [คู่มือรัน local ภาษาไทย](docs/RUN_LOCAL_TH.md) สำหรับลำดับสร้างตาราง เปิดเว็บ และรัน simulator/monitor แบบครบถ้วน และ [แผนเตรียม Render](docs/RENDER_PREPARATION_TH.md) สำหรับงานระยะถัดไป เอกสารสองฉบับนี้ใช้แทนคำสั่ง Quick Start รุ่นเก่าด้านล่าง ปัจจุบันเป็นต้นแบบข้อมูลจำลอง การปรับรอบนี้เป็น UX/UI และเอกสาร ยังไม่มีการ deploy หรือเพิ่มปุ่มเริ่ม/หยุด simulator บนเว็บ

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18+-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4+-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-5.0+-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-Anomaly%20Detection-F7931E?style=flat-square&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![LightGBM](https://img.shields.io/badge/LightGBM-Virtual%20Metrology-339933?style=flat-square)](https://lightgbm.readthedocs.io/)
[![SHAP](https://img.shields.io/badge/SHAP-Explainable%20AI-FF6F00?style=flat-square)](https://shap.readthedocs.io/)
[![Architecture](https://img.shields.io/badge/Architecture-Lambda%20%2F%20Hybrid%20%2B%20ML-blue?style=flat-square)](#architecture-overview)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

An enterprise-grade, Lambda/Hybrid manufacturing data engineering and predictive data science platform designed for real-time edge sensor telemetry ingestion, automated batch Overall Equipment Effectiveness (OEE) Data Mart aggregation, unsupervised anomaly detection (Predictive Maintenance), virtual metrology (Predictive Quality), and shopfloor Explainable AI (Root Cause Analysis) tailored for high-precision discrete manufacturing (automotive suspension springs, valve springs, and precision stamping).

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Industrial Data Science Pillars](#industrial-data-science-pillars)
- [System Components & Pipeline Layers](#system-components--pipeline-layers)
- [Repository Structure](#repository-structure)
- [Modern Production Frontend Features](#modern-production-frontend-features)
- [Database Schema & Data Dictionary](#database-schema--data-dictionary)
- [Mathematical & Engineering Foundations](#mathematical--engineering-foundations)
- [Quick Start & Deployment Guide](#quick-start--deployment-guide)
- [Operational Runbook](#operational-runbook)
- [Verification, Observability & SQL Analytics](#verification-observability--sql-analytics)
- [Maintenance & Service Teardown](#maintenance--service-teardown)

---

## Architecture Overview

The platform implements a **Lambda / Hybrid Data Architecture** enhanced with a dual **Offline Batch Training & Online Streaming Inference ML Engine**. It decouples high-velocity physical telemetry ingestion from compute-intensive historical aggregations while delivering sub-5ms anomaly scoring and explainable root-cause attribution.

```
+-----------------------------------------------------------------------------------------------------------------+
|                                              INGESTION & SENSING LAYER                                          |
|  simulator.py (Physics-Informed PLC Edge Simulator: Vib RMS, Kurtosis, Bearing Temp, Press Force, Motor Amps)   |
|  - Synthetic Tool Wear Degradation Drift & Transient Anomaly Injection                                          |
+-------------------------------------------------------+---------------------------------------------------------+
                                                        | (Streaming Telemetry Ingestion)
                                                        v
+-----------------------------------------------------------------------------------------------------------------+
|                                         STORAGE LAYER (PostgreSQL 15)                                           |
|                                                                                                                 |
|   [Raw Telemetry Store]                [ML Predictions Store]                 [Master Reference Table]          |
|   machine_telemetry                    machine_health_scores                  downtime_reasons                  |
|   (B-Tree Indexed by TS & Line)        (Health Index, Anomaly Score, RCA)     (Status Codes & Categories)       |
+-------------------+-----------------------------------+-----------------------------------+---------------------+
                    |                                   |                                   |
     (Offline Batch Training Data)       (Online Streaming Scoring Loop)     (Scheduled Hourly Batch Window)
                    |                                   |                                   |
                    v                                   v                                   v
+---------------------------------------+ +-----------------------------------+ +---------------------------------+
|          ML TRAINING LAYER            | |            SPEED LAYER            | |           BATCH LAYER           |
|  ml/train_models.py                   | |  stream_monitor.py                | |  batch_etl.py (Idempotent)      |
|  - Temporal Cross-Validation          | |  - Physical Data Quality Gates    | |  scheduler.py (Periodic Cron)   |
|  - Feature Engineering (Rolling/Lags) | |  - In-Memory Feature Buffer       | +-----------------+---------------+
|  - Isolation Forest (Health Index)    | |  - Online Model Scoring (<5ms)    |                   |
|  - LightGBM (Virtual Metrology)       | |  - TreeSHAP Root Cause Explainer  |                   v
|  - Serialized Models (.joblib)        | |  - Consecutive Defect Tracker     | +---------------------------------+
+-------------------+-------------------+ +-----------------+-----------------+ |            DATA MART            |
                    |                                       |                   | hourly_production_summary       |
                    +-------------------+-------------------+                   | (A, P, Q, OEE per Line/Machine) |
                                        |                                       +-----------------+---------------+
                                        v                                                         |
+-------------------------------------------------------------------------------------------------+---------------+
|                                                SERVING & VISUALIZATION LAYER                                    |
|  1. Production Web Application: frontend/ (React 18 + TypeScript + Vite + TailwindCSS @ Port 3000)             |
|     - Live Shopfloor Fleet Matrix: Health Index Gauges, Defect Probabilities, Physical Telemetry Readouts       |
|     - Studio View, Balanced Split Rail View (7:5 Grid, Zero Overflow), and Full Explorer Data Table             |
|     - Real-Time Telemetry Feed with Sub-second WebSocket Push, Flashing Visual Beacons & Audio Alarm Sirens     |
|     - Interactive OEE Analytics: Combined Line, Solo Multiples Split Cards, Bar Charts, and Matrix Heatmaps     |
|     - On-Demand Data Mart Management: Clear OEE Data Mart Modal, Clear Raw Feed Modal, and Demo Seeding         |
|     - 100% Bilingual Support: Seamless Thai (TH) and English (EN) Switching with Zero String Leakage            |
|     - Modern Executive Typography: Plus Jakarta Sans + IBM Plex Sans Thai with Clean Technical Mono Numerals     |
|  2. Production API Service: backend/ (FastAPI + Uvicorn + Async WebSocket Broadcaster @ Port 8000)              |
|  3. Legacy BI Dashboard: dashboard.py (Containerized Streamlit UI @ Port 8501)                                 |
+-----------------------------------------------------------------------------------------------------------------+
```

---

## Industrial Data Science Pillars

The platform is designed around three foundational Data Science pillars tailored for precision automotive parts manufacturing (such as NHK Spring / 日本発条 standards):

```
+------------------------------------+------------------------------------+------------------------------------+
|        PILLAR 1: QUALITY ML        |       PILLAR 2: PdM & ANOMALY      |        PILLAR 3: XAI & RCA         |
|  Virtual Metrology / Defect Pred   |   Health Index / Tool Wear Est     |    Root Cause / Explainable AI     |
+------------------------------------+------------------------------------+------------------------------------+
| - LightGBM Classifier              | - Isolation Forest (Unsupervised)  | - TreeSHAP Local Attributions      |
| - Cost-sensitive FN/FP Weights     | - Time-domain Rolling Statistics   | - Normalized Feature Impacts       |
| - Pre-inspection Scrap Probability | - Dynamic Health Score (0 - 100%)  | - Operator Shopfloor Action Guides |
+------------------------------------+------------------------------------+------------------------------------+
```

### Pillar 1: Predictive Quality / Virtual Metrology
* **The Problem:** In automotive spring and stamping production, destructive load testing and CMM dimensional checks occur after parts leave the machine, creating inspection lag and scrap waste.
* **The DS Solution:** A **LightGBM Classifier** evaluates inline parameters (`press_force_kn`, `cycle_time_sec`, `bearing_temp_c`, `vibration_rms`, motor current deltas) to compute defect probability immediately upon cycle completion.
* **Class Imbalance Handling:** Real-world scrap rates are low ($<2\%$). The model applies cost-sensitive weighting (`scale_pos_weight`) to prioritize False Negatives (uncaught defects).

### Pillar 2: Predictive Maintenance (PdM) & Anomaly Detection
* **The Problem:** Rule-based thresholds only alert when machines experience total breakdowns (Unplanned Downtime).
* **The DS Solution:** An **Isolation Forest** model evaluates high-dimensional sensor interactions and assigns an **Anomaly Score**. This score maps inversely to a **Machine Health Index (0 - 100%)**:
  * **$75 - 100\%$:** Normal operating state (Green)
  * **$50 - 74.9\%$:** Early degradation / tool wear detected (Amber)
  * **$< 50\%$:** Severe degradation / critical breakdown risk (Red)

### Pillar 3: Explainable AI (XAI) & Root Cause Analysis (RCA)
* **The Problem:** Machine Learning alerts without explanation are treated as black boxes and ignored by shopfloor operators.
* **The DS Solution:** Integrated **TreeSHAP (SHapley Additive exPlanations)** computes exact mathematical feature contributions for every scored event. When risk elevates, the platform outputs bilingual engineering root causes (e.g., `Bearing Vibration Spike (RMS)` or `Press Force Drift (kN)`) directly on the UI card.

---

## System Components & Pipeline Layers

### 1. Ingestion Layer
* **Module:** [`simulator.py`](./simulator.py)
* **Function:** Emulates multi-machine PLC edge outputs across lines (`LINE_01`, `LINE_02`) and machine types (`CNC_A`, `CNC_B`, `ROBOT_ARM`).
* **Physical Telemetry Channels:**
  * `vibration_rms` (mm/s²): Bearing and spindle vibration energy.
  * `vibration_kurtosis`: Impact spikiness indicating bearing micro-cracks.
  * `bearing_temp_c` (°C): Thermal accumulation in rotating components.
  * `press_force_kn` (kN): Stamping / forming pressure.
  * `motor_current_amp` (A): Electric motor load current.
  * `hydraulic_pressure_bar` (bar): Fluid power pressure.
* **Degradation Simulation:** Simulates tool wear drift over continuous operation, causing progressive force escalation, vibration rise, and scrap probabilities.

### 2. Storage Layer
* **Engine:** PostgreSQL 15 Relational Database running in container `mfg_postgres`.
* **DDL Scripts:** [`init_db.sql`](./init_db.sql), [`migrations/002_add_sensor_telemetry.sql`](./migrations/002_add_sensor_telemetry.sql).
* **Storage Entities:** Raw event storage, ML predictive score storage, master downtime dimension, hourly OEE Data Mart, and execution audit logs.

### 3. Speed & ML Inference Layer
* **Module:** [`stream_monitor.py`](./stream_monitor.py)
* **Function:** Sub-second stream processing with in-memory feature buffering and real-time ML scoring ($< 5\text{ ms}$ per cycle).
* **Features:**
  * **Physical Data Quality Gate (DQG):** Filters negative/corrupted cycle times.
  * **In-Memory Rolling Buffers:** Maintains a sliding window of recent cycles per machine for feature engineering.
  * **Real-Time ML Scoring:** Computes Health Index and Defect Risk per event and saves to `machine_health_scores`.
  * **Automated XAI Dispatcher:** Computes SHAP values whenever risk enters `WARNING` or `CRITICAL` state.

### 4. Batch Layer (Hourly OEE Aggregation)
* **Modules:** [`batch_etl.py`](./batch_etl.py), [`scheduler.py`](./scheduler.py)
* **Function:** Aggregates raw telemetry into hourly Availability, Performance, and Quality metrics.
* **Features:** Idempotent upserts (`ON CONFLICT DO UPDATE`), execution logging to `pipeline_execution_logs`, and automated cron scheduling.

### 5. Serving & Visualization Layer
* **Production React Application:** [`frontend/`](./frontend) (React 18, Vite, TypeScript, TailwindCSS, Recharts).
* **FastAPI Backend:** [`backend/`](./backend) (REST endpoints, WebSocket broadcast, model retraining trigger).
* **Legacy Streamlit Dashboard:** [`dashboard.py`](./dashboard.py) (Plotly Express BI dashboard).

---

## Repository Structure

```
.
|-- backend/                                  # Production FastAPI Backend Service
|   |-- Dockerfile                            # Backend container definition
|   |-- requirements.txt                      # Backend Python dependencies
|   |-- main.py                               # REST API routes & WebSocket broadcaster
|   |-- database.py                           # SQLAlchemy connection pool, queries, & reset handlers
|   `-- schemas.py                            # Pydantic data models (Sensors, ML, OEE, KPI)
|-- frontend/                                 # Production React + TypeScript + Vite Application
|   |-- Dockerfile                            # Multi-stage container build (Node 22 + Nginx Alpine)
|   |-- nginx.conf                            # Nginx reverse proxy configuration
|   |-- package.json                          # Node dependencies
|   |-- tailwind.config.js                    # Tailwind theme with Plus Jakarta Sans & IBM Plex Sans Thai
|   |-- src/
|   |   |-- components/
|   |   |   |-- MachineHealthCards.tsx        # Machine status cards with Health Index, Defect Risk, RCA
|   |   |   |-- OeeTrendChart.tsx             # Interactive OEE charts (Line, Split Cards, Bar, Matrix)
|   |   |   |-- TelemetryTable.tsx            # Live stream table with responsive split rail & clear modal
|   |   |   |-- KpiOverview.tsx               # Plant KPI metric summary cards
|   |   |   `-- Navbar.tsx                    # Header with language toggle (TH/EN) & line filter
|   |   |-- pages/
|   |   |   |-- HomePage.tsx                  # Executive hero section, quick stats, & OEE principles
|   |   |   |-- MonitorPage.tsx               # Live fleet monitoring (Studio, Split Rail 7:5, Table)
|   |   |   |-- AnalyticsPage.tsx             # OEE diagnostics, pillar breakdown, & Clear OEE modal
|   |   |   `-- OperationsPage.tsx            # Batch ETL trigger, history seeding, & audit logs
|   |   |-- i18n/
|   |   |   `-- translations.ts               # Complete bilingual dictionary (Thai & English)
|   |   |-- types.ts                          # TypeScript interface definitions
|   |   `-- index.css                         # Global CSS, dark scrollbars, & font smoothing
|-- ml/                                       # Industrial Data Science & Machine Learning Package
|   |-- __init__.py
|   |-- feature_engineering.py                # Time-series feature extraction (Rolling, Kurtosis, Crest Factor)
|   |-- model_anomaly.py                      # Unsupervised Isolation Forest & Health Index Formulations
|   |-- model_quality.py                      # LightGBM Virtual Metrology Classifier
|   |-- xai_engine.py                         # TreeSHAP Root Cause Attribution Explainer
|   |-- train_models.py                       # Batch training pipeline with Temporal Cross-Validation
|   `-- models/                               # Serialized model artifacts (.joblib) & metadata (.json)
|       |-- anomaly_isolation_forest.joblib
|       |-- quality_lightgbm.joblib
|       `-- model_metadata.json
|-- migrations/                               # Database Schema Migrations
|   `-- 002_add_sensor_telemetry.sql          # Adds physical sensor columns & machine_health_scores
|-- simulator.py                              # Physics-informed sensor telemetry & tool wear generator
|-- stream_monitor.py                         # Real-time stream monitor, ML scoring & XAI dispatcher
|-- batch_etl.py                              # Batch layer hourly OEE calculation & audit logger
|-- scheduler.py                              # Periodic batch ETL automation scheduler
|-- dashboard.py                              # Legacy Streamlit BI dashboard
|-- init_db.sql                               # PostgreSQL base initialization script
|-- docker-compose.yml                        # 4-container orchestration definition
|-- requirements.txt                          # Top-level Python virtualenv dependencies
`-- README.md                                 # Master technical documentation
```

---

## Modern Production Frontend Features

### 1. Complete Bilingual Support (100% Thai / English)
* Instant dynamic toggle between **ภาษาไทย (TH)** and **English (EN)** without page reloads.
* All AI root causes, technical alerts, sequence reset warnings, and mathematical explainers are fully localized with zero hardcoded string leakage.

### 2. High-Readability Executive Typography
* **Sans Typography:** **Plus Jakarta Sans** (clean grotesque English typography) paired with **IBM Plex Sans Thai** (legible Thai typography) for headers, descriptions, badges, and controls.
* **Mono Typography:** Reserved exclusively for digits, timestamps, event IDs, sensor values, and formulas using **JetBrains Mono**.

### 3. Shopfloor Live Monitor Modes
* **Fleet Studio:** 3-column panoramic layout with glowing beacons, cycle speed progress bars, and recent 5-cycle bead sequences.
* **Balanced Split Rail (7:5 Grid):** Ergonomic dual-pane view with machine cards on the left (7 columns) and sub-second stream feed on the right (5 columns). Fully responsive toolbar with zero button clipping.
* **Data Table Explorer:** Searchable, limit-filterable raw event stream with CSV export.

### 4. Interactive OEE Analytics & Data Mart Management
* **4 View Modes:** Combined Line Chart, Split Cards (zero-overlap solo inspection), Multi-Bar Comparison, and Heatmap Matrix.
* **Clear OEE Data Mart Button:** Safe on-demand truncation of `hourly_production_summary` with confirmation modal and immediate WebSocket chart reset.
* **Empty State Guidance:** Informative empty state cards directing operators to seed history or trigger batch ETL.

---

## Database Schema & Data Dictionary

### Entity Relationship Diagram

```
+-----------------------------------+          +-----------------------------------+
|         downtime_reasons          |          |         machine_telemetry         |
+-----------------------------------+          +-----------------------------------+
| PK  status_code      INT          |<----+    | PK  event_id        BIGSERIAL     |
|     status_name      VARCHAR(50)  |     +--- | FK  status_code     INT           |
|     category         VARCHAR(30)  |          |     line_id         VARCHAR(20)   |
+-----------------------------------+          |     machine_id      VARCHAR(20)   |
                                               |     timestamp       TIMESTAMPTZ   |
+-----------------------------------+          |     cycle_time_sec  NUMERIC(6,2)  |
|       machine_health_scores       |          |     good_units      INT           |
+-----------------------------------+          |     defect_units    INT           |
| PK  score_id         BIGSERIAL    |          |     vibration_rms   NUMERIC(8,3)  |
|     timestamp        TIMESTAMPTZ  |          |     vibration_kurt  NUMERIC(8,3)  |
|     line_id          VARCHAR(20)  |          |     bearing_temp_c  NUMERIC(6,2)  |
|     machine_id       VARCHAR(20)  |          |     press_force_kn  NUMERIC(8,2)  |
| FK  event_id         BIGINT       |          |     motor_curr_amp  NUMERIC(6,2)  |
|     health_index     NUMERIC(5,2) |          |     hydr_press_bar  NUMERIC(6,2)  |
|     anomaly_score    NUMERIC(8,4) |          +-----------------------------------+
|     defect_prob      NUMERIC(6,4) |                            |
|     risk_level       VARCHAR(20)  |                            v
|     top_root_cause   VARCHAR(100) |          +-----------------------------------+
|     root_cause_imp   NUMERIC(8,4) |          |     hourly_production_summary     |
+-----------------------------------+          +-----------------------------------+
                                               | PK  summary_id      SERIAL        |
+-----------------------------------+          | UK  hour_bucket     TIMESTAMP     |
|      pipeline_execution_logs      |          | UK  line_id         VARCHAR(50)   |
+-----------------------------------+          | UK  machine_id      VARCHAR(50)   |
| PK  log_id           SERIAL       |          |     total_cycles    INT           |
|     pipeline_name    VARCHAR(100) |          |     total_good_u    INT           |
|     start_time       TIMESTAMP    |          |     total_defect_u  INT           |
|     end_time         TIMESTAMP    |          |     operating_time  NUMERIC(10,2) |
|     status           VARCHAR(20)  |          |     availability_pct NUMERIC(5,2) |
|     rows_processed   INT          |          |     performance_pct  NUMERIC(5,2) |
|     error_message    TEXT         |          |     quality_pct      NUMERIC(5,2) |
|     created_at       TIMESTAMP    |          |     oee_pct          NUMERIC(5,2) |
+-----------------------------------+          +-----------------------------------+
```

---

## Mathematical & Engineering Foundations

### 1. Overall Equipment Effectiveness (OEE)

$$\text{OEE (\%)} = \frac{\text{Availability (\%)} \times \text{Performance (\%)} \times \text{Quality (\%)}}{10000}$$

| Pillar | Engineering Formula | Operational Benchmark Targets |
| :--- | :--- | :--- |
| **Availability (A)** | $\frac{\text{Operating Time}}{\text{Operating Time} + \text{Unplanned Downtime}}$ | Target: $\ge 90.0\%$ |
| **Performance (P)** | $\frac{\text{Ideal Cycle Time} \times \text{Total Produced}}{\text{Operating Time}}$ | CNC_A: $12\text{s}$, CNC_B: $15\text{s}$, Robot: $8\text{s}$ |
| **Quality (Q)** | $\frac{\text{Good Units}}{\text{Total Units Produced}}$ | World-Class: $\ge 99.0\%$ |

### 2. Time-Domain Signal Analysis

* **Root Mean Square (RMS Vibration Energy):**
  $$\text{RMS} = \sqrt{\frac{1}{N} \sum_{i=1}^N x_i^2}$$
* **Kurtosis (Impact Spikiness / Micro-Cracks):**
  $$\text{Kurtosis} = \frac{\frac{1}{N} \sum_{i=1}^N (x_i - \bar{x})^4}{\left(\frac{1}{N} \sum_{i=1}^N (x_i - \bar{x})^2\right)^2}$$
  *(Normal Gaussian noise $\approx 3.0$; Bearing flaking/pitting spikes $\ge 6.0$)*
* **Crest Factor Estimation:**
  $$\text{Crest Factor} = \frac{|x_{\text{peak}}|}{\text{RMS}}$$

### 3. Machine Health Index Formulation

The unsupervised Anomaly Score $s \in [-0.5, 0.5]$ from Isolation Forest is transformed to a standardized operational Health Index $H \in [0, 100\%]$:

$$H = \text{CLIP}\left(100.0 - \left(\frac{s - s_{\text{clean}}}{s_{\text{fault}} - s_{\text{clean}}}\right) \times 100.0, \, 0.0, \, 100.0\right)$$

---

## Quick Start & Deployment Guide

### Prerequisites
* [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Docker Engine 24+ & Docker Compose v2+)
* [Python 3.11+](https://www.python.org/downloads/) (for running local scripts)

---

### Deployment Option 1: Full Docker Compose Stack (Recommended)

Launch all 4 containerized services in detached mode:

```bash
# Build and start all services
docker compose up --build -d

# Verify container running state
docker compose ps
```

#### Service Endpoints:
* **Production Web UI:** [http://localhost:3000](http://localhost:3000)
* **FastAPI Backend & OpenAPI Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
* **Legacy Streamlit Dashboard:** [http://localhost:8501](http://localhost:8501)
* **PostgreSQL Database:** `localhost:5432` (`mfg_user` / `mfg_password` / `manufacturing_db`)

---

### Deployment Option 2: Local Python Virtual Environment

#### Step 1: Create Virtualenv & Install Dependencies
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

#### Step 2: Initialize Database Migrations
```powershell
Get-Content init_db.sql | docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db
Get-Content migrations/002_add_sensor_telemetry.sql | docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db
```

#### Step 3: Train & Serialize ML Models
```powershell
python ml/train_models.py
```

---

## Operational Runbook

To run complete platform operations, open dedicated terminal sessions:

```
+---------------------------------------------------------------------------------------------------+
|                                     OPERATIONAL RUNBOOK COMMANDS                                  |
+---------------------------------------------------------------------------------------------------+
| Terminal 1: Edge Telemetry Simulator       -> python simulator.py                                 |
| Terminal 2: Streaming Monitor & ML Scorer   -> python stream_monitor.py                            |
| Terminal 3: Periodic Batch ETL Scheduler   -> python scheduler.py                                 |
| Web Browser: Modern Web Dashboard          -> http://localhost:3000                               |
+---------------------------------------------------------------------------------------------------+
```

### 1. Run Ingestion Simulator (Terminal 1)
```powershell
python simulator.py
```

### 2. Run Real-Time Stream Monitor & ML Inference (Terminal 2)
```powershell
python stream_monitor.py
```

### 3. Run Automated Batch Scheduler (Terminal 3)
```powershell
python scheduler.py
```

### 4. Quick Seeding & Ad-Hoc Management
```powershell
# Seed 8 hours of historical telemetry and trigger ETL:
Invoke-RestMethod -Uri "http://localhost:8000/api/demo/seed-history?hours=8" -Method Post

# Clear OEE Data Mart via API:
Invoke-RestMethod -Uri "http://localhost:8000/api/oee" -Method Delete

# Retrain ML models via API:
Invoke-RestMethod -Uri "http://localhost:8000/api/ml/retrain" -Method Post
```

---

## Verification, Observability & SQL Analytics

Connect to PostgreSQL inside the container:
```powershell
docker exec -it mfg_postgres psql -U mfg_user -d manufacturing_db
```

### Analytical SQL Queries

#### 1. Inspect Latest Machine Health Scores & Root Causes
```sql
SELECT 
    timestamp,
    line_id,
    machine_id,
    health_index,
    anomaly_score,
    ROUND(defect_probability * 100, 2) AS defect_risk_pct,
    risk_level,
    top_root_cause
FROM machine_health_scores
ORDER BY score_id DESC
LIMIT 10;
```

#### 2. Inspect Calculated OEE Data Mart Records
```sql
SELECT 
    TO_CHAR(hour_bucket, 'YYYY-MM-DD HH24:MI') AS hour_window,
    line_id,
    machine_id,
    total_produced_units AS produced,
    availability_pct AS avail_pct,
    performance_pct AS perf_pct,
    quality_pct AS qual_pct,
    oee_pct
FROM hourly_production_summary
ORDER BY hour_bucket DESC, line_id, machine_id;
```

#### 3. Inspect Physical Sensor Telemetry Readings
```sql
SELECT 
    event_id,
    timestamp,
    line_id,
    machine_id,
    vibration_rms,
    bearing_temp_c,
    press_force_kn,
    motor_current_amp
FROM machine_telemetry
ORDER BY event_id DESC
LIMIT 10;
```

---

## Maintenance & Service Teardown

```powershell
# Stop services while preserving data:
docker compose stop

# Stop and remove containers and networks:
docker compose down

# Complete clean wipe (removes all database volumes):
docker compose down -v
```

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
