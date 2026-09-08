# Industrial IoT & OEE Manufacturing Data Platform

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18+-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4+-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-5.0+-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Streamlit](https://img.shields.io/badge/Streamlit-Legacy%20Option-FF4B4B?style=flat-square&logo=streamlit&logoColor=white)](https://streamlit.io/)
[![Plotly](https://img.shields.io/badge/Plotly-Analytics-3F4F75?style=flat-square&logo=plotly&logoColor=white)](https://plotly.com/)
[![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0+-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white)](https://www.sqlalchemy.org/)
[![Pandas](https://img.shields.io/badge/Pandas-2.0+-150458?style=flat-square&logo=pandas&logoColor=white)](https://pandas.pydata.org/)
[![Architecture](https://img.shields.io/badge/Architecture-Lambda%20%2F%20Hybrid-blue?style=flat-square)](#architecture-overview)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

An enterprise-grade, Lambda/Hybrid manufacturing data engineering platform designed for real-time edge telemetry ingestion, automated batch Overall Equipment Effectiveness (OEE) Data Mart aggregation, stateful stream anomaly detection, and containerized operational BI monitoring.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [System Components & Pipeline Layers](#system-components--pipeline-layers)
- [Repository Structure](#repository-structure)
- [Technology Stack & Engineering Standards](#technology-stack--engineering-standards)
- [Database Schema & Data Dictionary](#database-schema--data-dictionary)
- [OEE Mathematical Model & Metrics Formulation](#oee-mathematical-model--metrics-formulation)
- [Quick Start & Deployment Guide](#quick-start--deployment-guide)
- [Operational Runbook](#operational-runbook)
- [Verification, Observability & SQL Analytics](#verification-observability--sql-analytics)
- [Maintenance & Service Teardown](#maintenance--service-teardown)

---

## Architecture Overview

The platform implements a **Hybrid / Lambda Architecture** tailored for high-throughput Industrial IoT (IIoT) discrete manufacturing lines. It decouples high-velocity streaming ingestion from compute-intensive historical aggregations while delivering sub-second anomaly detection and near real-time operational visibility.

```
+-------------------------------------------------------------------------------------------------------+
|                                         INGESTION LAYER                                               |
|       simulator.py (Simulates PLC / Edge Telemetry: Status Codes, Cycle Times, Good/Defect Counts)    |
+---------------------------------------------------+---------------------------------------------------+
                                                    | (Streaming Event Ingestion)
                                                    v
+-------------------------------------------------------------------------------------------------------+
|                                     STORAGE LAYER (PostgreSQL 15)                                     |
|                                                                                                       |
|       [Raw Telemetry Table]                                   [Master Reference Table]                |
|       machine_telemetry (Partition/Index by TS & Line)        downtime_reasons (Status Categories)    |
+-------------------+---------------------------------------------------------------+-------------------+
                    |                                                               |
     (Real-Time Polling / Watermark)                                 (Scheduled Hourly Batch Window)
                    |                                                               |
                    v                                                               v
+---------------------------------------+                       +---------------------------------------+
|              SPEED LAYER              |                       |              BATCH LAYER              |
|   stream_monitor.py                   |                       |   batch_etl.py (Idempotent Upsert)    |
|   - Physical Data Quality Gate        |                       |   scheduler.py (Periodic Automation)  |
|   - Critical Breakdown Detection      |                       +-------------------+-------------------+
|   - Stateful Consecutive Defect Spike |                                           | (Hourly Aggregation)
|     Tracking (In-Memory Streak >= 2)  |                                           v
+---------------------------------------+                       +---------------------------------------+
                    |                                           |               DATA MART               |
                    |                                           |   hourly_production_summary           |
                    |                                           |   (A, P, Q, OEE per Line/Machine)     |
                    |                                           +-------------------+-------------------+
                    |                                                               |
                    +-------------------------------+-------------------------------+
                                                    |
                                                    v
+-------------------------------------------------------------------------------------------------------+
|                                     SERVING & VISUALIZATION LAYER                                     |
|   1. Production Web Dashboard: frontend/ (React + Vite + Tailwind + Recharts @ Port 3000)             |
|      - Live Machine Health Cards (Glowing Category Beacons, Target vs Actual Cycle Times)             |
|      - Real-Time Telemetry Feed (Sub-second Event Push via WebSocket, Row Highlights)                 |
|      - Historic OEE Trend & Interactive A/P/Q Breakdown Analysis                                      |
|      - Emergency Shopfloor Alert Siren (Web Audio API) & Manual ETL Trigger Button                    |
|   2. Production API Service: backend/ (FastAPI + Uvicorn + Async WebSockets @ Port 8000)              |
|   3. Legacy BI Dashboard: dashboard.py (Containerized Streamlit UI @ Port 8501)                       |
+-------------------------------------------------------------------------------------------------------+
```

---

## System Components & Pipeline Layers

The platform is structured into five distinct operational layers:

### 1. Ingestion Layer
* **Module:** [`simulator.py`](./simulator.py)
* **Function:** Emulates multi-machine PLC outputs across lines (`LINE_01`, `LINE_02`) and machines (`CNC_A`, `CNC_B`, `ROBOT_ARM`).
* **Behavior:** Produces discrete cycle events at 2-second intervals. Simulates standard operations (80% probability) and realistic fault conditions (20% probability across tool changes, mechanical jams, sensor faults, and starvation).

### 2. Storage Layer
* **Engine:** PostgreSQL 15 Relational Database running in Docker container (`mfg_postgres`).
* **DDL Scripts:** [`init_db.sql`](./init_db.sql), [`create_datamart.sql`](./create_datamart.sql), [`create_logs_table.sql`](./create_logs_table.sql).
* **Storage Roles:**
  * Raw time-series ingestion storage with B-Tree indexes on timestamp and machine identifiers.
  * Master status code lookup dimension.
  * Aggregated dimensional Data Mart table with unique constraint enforcement.
  * Audit logging store for pipeline operational visibility.

### 3. Speed Layer (Real-Time Anomaly Detection)
* **Module:** [`stream_monitor.py`](./stream_monitor.py)
* **Function:** Low-latency event stream processing using incremental watermark polling (`MAX(event_id)`).
* **Features:**
  * **Physical Data Quality Gate (DQG):** Intercepts and flags corrupted signals (cycle time $\le 0$ or `NULL`).
  * **Critical Breakdown Escalation:** Instantly detects unplanned downtime events (Mechanical Jam, Sensor Fault) and triggers high-severity terminal alerts.
  * **Stateful Quality Tracking:** In-memory consecutive defect tracking via `collections.defaultdict(int)`. Detects quality degradation spikes ($\ge 2$ consecutive defect events) with automatic reset upon recovery.

### 4. Batch Layer (Hourly OEE ETL & Scheduling)
* **Modules:** [`batch_etl.py`](./batch_etl.py), [`populate_datamart.sql`](./populate_datamart.sql), [`scheduler.py`](./scheduler.py)
* **Function:** Computes dimensional OEE metrics across Availability, Performance, and Quality per hourly bucket.
* **Features:**
  * **Idempotent Upsert:** Implements `ON CONFLICT (hour_bucket, line_id, machine_id) DO UPDATE` to guarantee deterministic and idempotent pipeline executions.
  * **Execution Auditing:** Automatically logs execution metadata (timestamps, duration, row counts, status, error stack traces) into `pipeline_execution_logs`.
  * **Job Scheduling:** Lightweight automated periodic execution via `schedule` library.

### 5. Serving & Visualization Layer
* **Modules:**
  * **Production Frontend:** [`frontend/`](./frontend) (React 18, Vite, TypeScript, Tailwind CSS, Recharts)
  * **Production Backend API:** [`backend/`](./backend) (FastAPI, Uvicorn, WebSockets, Connection Pool)
  * **Legacy Streamlit Dashboard:** [`dashboard.py`](./dashboard.py)
  * **CLI Analytics Reporter:** [`run_analysis.py`](./run_analysis.py)
* **Function:** Enterprise-grade operational monitoring, real-time edge telemetry streaming, and ad-hoc reporting.
* **Features:**
  * **Sub-Second Event Push:** Real-time event streaming via WebSockets with animated row highlights and live health beacons.
  * **Interactive OEE Analytics:** Multi-line historical trends and modal deep-dive for Availability, Performance, Quality (A/P/Q) pillars.
  * **Active Incident Response:** Web Audio API alarm sirens and immediate batch ETL execution trigger from the UI.

---

## Repository Structure

```
.
|-- backend/                    # Production FastAPI Backend & WebSocket Service
|   |-- Dockerfile              # Container definition for FastAPI backend
|   |-- requirements.txt        # Backend Python dependencies (FastAPI, Uvicorn, etc.)
|   |-- main.py                 # FastAPI app, REST routes & WebSocket broadcaster
|   |-- database.py             # SQLAlchemy connection pool and query helpers
|   `-- schemas.py              # Pydantic data schemas
|-- frontend/                   # Production React + TypeScript + Vite Web Application
|   |-- Dockerfile              # Multi-stage container build (Node + Nginx)
|   |-- nginx.conf              # Reverse proxy configuration for UI, API, & WS
|   |-- package.json            # Node dependencies
|   |-- src/                    # React components, styles, and audio alerts
|   `-- tailwind.config.js      # Industrial dark theme configuration
|-- Dockerfile                  # Container definition for legacy Streamlit dashboard
|-- docker-compose.yml          # Multi-container orchestration (PostgreSQL, Backend, Frontend)
|-- requirements.txt            # Python dependencies
|-- init_db.sql                 # DDL: Master lookup & raw telemetry tables
|-- create_datamart.sql         # DDL: Hourly OEE summary Data Mart table & indexes
|-- create_logs_table.sql       # DDL: Pipeline execution audit logs table
|-- populate_datamart.sql       # SQL: Core OEE CTE transformation & idempotent upsert
|-- analysis_kpi.sql            # SQL: Ad-hoc KPI queries and downtime analytics
|-- simulator.py                # Ingestion: PLC edge telemetry event simulator
|-- stream_monitor.py           # Speed Layer: Stateful real-time stream monitor & DQG
|-- batch_etl.py                # Batch Layer: Hourly OEE aggregation & audit logging
|-- scheduler.py                # Batch Layer: Periodic ETL execution scheduler
|-- dashboard.py                # Serving Layer: Legacy Streamlit BI dashboard
|-- run_analysis.py             # Serving Layer: Terminal-based Pandas KPI reporter
`-- README.md                   # Project documentation
```

---

## Technology Stack & Engineering Standards

### Core Technologies

| Technology | Category | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Python** | Runtime | 3.11+ | Core language for ingestion, streaming, ETL, and serving |
| **PostgreSQL** | Database | 15 (Alpine) | ACID-compliant relational data store and time-series warehouse |
| **Streamlit** | Visualization | 1.30+ | Containerized web dashboard for operational monitoring |
| **Plotly Express** | Visualization | 5.18+ | Interactive trend charts and dimensional analytics |
| **SQLAlchemy** | Database ORM/Core | 2.0+ | Database connectivity, connection pooling, and transactional execution |
| **Psycopg2-binary** | Database Driver | 2.9+ | PostgreSQL adapter for Python |
| **Pandas** | Data Processing | 2.0+ | Analytical aggregation and tabular reporting |
| **Schedule** | Task Scheduling | 1.2+ | In-process periodic task scheduler |
| **Docker & Compose** | Containerization | Latest | Multi-service isolation, networking, and persistent storage |

### Production Engineering Patterns

1. **Idempotent Data Mart Loading:**
   Upsert queries use `ON CONFLICT (hour_bucket, line_id, machine_id) DO UPDATE`. This allows re-running pipelines over existing windows without duplicating rows or creating inconsistent states.

2. **Stateful In-Memory Stream Processing:**
   Consecutive defect tracking utilizes `collections.defaultdict(int)` with compound keys (`{line_id}_{machine_id}`). This delivers sub-millisecond evaluation without incurring write overhead on the relational database.

3. **Physical Data Quality Gates (DQG):**
   Sensor signals undergo physical boundary validation before downstream processing. Non-positive or `NULL` cycle times ($t \le 0$) are rejected and logged.

4. **Structured Audit Trail & Observability:**
   Every batch run records operational metadata in `pipeline_execution_logs`. Tracking start times, end times, execution duration, rows processed, and error messages enables fast incident response.

5. **Graceful Signal Handling:**
   All daemon processes implement signal trapping for `KeyboardInterrupt`, guaranteeing that database connections, active cursors, and transaction pools are released cleanly on termination.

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
|     hourly_production_summary     |          |     good_units      INT           |
+-----------------------------------+          |     defect_units    INT           |
| PK  summary_id       SERIAL       |          +-----------------------------------+
| UK  hour_bucket      TIMESTAMP    |
| UK  line_id          VARCHAR(50)  |          +-----------------------------------+
| UK  machine_id       VARCHAR(50)  |          |      pipeline_execution_logs      |
|     total_cycles     INT          |          +-----------------------------------+
|     total_good_units INT          |          | PK  log_id          SERIAL        |
|     total_defect_u   INT          |          |     pipeline_name   VARCHAR(100)  |
|     operating_time_s NUMERIC(10,2)|          |     start_time      TIMESTAMP     |
|     unplanned_dt_s   NUMERIC(10,2)|          |     end_time        TIMESTAMP     |
|     availability_pct NUMERIC(5,2) |          |     status          VARCHAR(20)   |
|     performance_pct  NUMERIC(5,2) |          |     rows_processed  INT           |
|     quality_pct      NUMERIC(5,2) |          |     error_message   TEXT          |
|     oee_pct          NUMERIC(5,2) |          |     created_at      TIMESTAMP     |
+-----------------------------------+          +-----------------------------------+
```

### Table Specifications

#### 1. `machine_telemetry` (Raw Ingestion Store)
Stores high-frequency sensor readings received from edge PLCs.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `event_id` | `BIGSERIAL` | `PRIMARY KEY` | Monotonically increasing unique event identifier |
| `line_id` | `VARCHAR(20)` | `NOT NULL` | Manufacturing line identifier (e.g. `LINE_01`) |
| `machine_id` | `VARCHAR(20)` | `NOT NULL` | Machine identifier (e.g. `CNC_A`, `ROBOT_ARM`) |
| `timestamp` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Event timestamp with timezone |
| `cycle_time_sec` | `NUMERIC(6,2)` | `NOT NULL` | Duration of machine cycle in seconds |
| `good_units` | `INT` | `DEFAULT 0` | Quantity of conforming units produced |
| `defect_units` | `INT` | `DEFAULT 0` | Quantity of non-conforming units produced |
| `status_code` | `INT` | `REFERENCES downtime_reasons(status_code)` | Machine operational status code |

* **Indexes:**
  * `idx_telemetry_ts` on `(timestamp)` for time-slice scanning.
  * `idx_telemetry_line` on `(line_id, machine_id)` for line-level filtering.

#### 2. `downtime_reasons` (Master Dimension)
Maps numeric status codes to operational status names and high-level downtime classifications.

| Status Code | Status Name | Category | Description |
| :--- | :--- | :--- | :--- |
| `1` | Running Normal | Production | Standard active manufacturing |
| `2` | Tool Change | Planned Maintenance | Scheduled setup or tool replacement |
| `3` | Mechanical Jam | Unplanned Downtime | Mechanical failure or blockage |
| `4` | Sensor Fault | Unplanned Downtime | Sensor calibration failure or disconnection |
| `5` | No Material | Idle | Starvation due to upstream inventory absence |

#### 3. `hourly_production_summary` (Aggregated Data Mart)
Pre-computed analytical metrics aggregated at `(hour_bucket, line_id, machine_id)` resolution.

| Column | Type | Description |
| :--- | :--- | :--- |
| `summary_id` | `SERIAL PRIMARY KEY` | Unique record identifier |
| `hour_bucket` | `TIMESTAMP NOT NULL` | Truncated hourly window timestamp (`DATE_TRUNC('hour', ...)`) |
| `line_id` | `VARCHAR(50) NOT NULL` | Manufacturing line identifier |
| `machine_id` | `VARCHAR(50) NOT NULL` | Machine identifier |
| `total_cycles` | `INT NOT NULL` | Total machine cycle count in the hour window |
| `total_good_units` | `INT NOT NULL` | Sum of good units produced |
| `total_defect_units` | `INT NOT NULL` | Sum of defect units produced |
| `total_produced_units`| `INT NOT NULL` | Total units produced (`good + defect`) |
| `operating_time_sec` | `NUMERIC(10,2)` | Time spent in `Production` status |
| `unplanned_downtime_sec`| `NUMERIC(10,2)` | Time lost to `Unplanned Downtime` |
| `planned_downtime_sec`| `NUMERIC(10,2)` | Time spent in `Planned Maintenance` |
| `idle_time_sec` | `NUMERIC(10,2)` | Time spent in `Idle` status |
| `availability_pct` | `NUMERIC(5,2)` | Calculated Availability percentage |
| `performance_pct` | `NUMERIC(5,2)` | Calculated Performance percentage |
| `quality_pct` | `NUMERIC(5,2)` | Calculated Quality percentage |
| `oee_pct` | `NUMERIC(5,2)` | Composite Overall Equipment Effectiveness |
| `created_at` | `TIMESTAMP` | Record insertion or last upsert timestamp |

* **Constraints & Indexes:**
  * `UNIQUE (hour_bucket, line_id, machine_id)` ensures idempotent upserts.
  * `idx_datamart_hour` on `(hour_bucket)`.
  * `idx_datamart_line_machine` on `(line_id, machine_id)`.

#### 4. `pipeline_execution_logs` (Audit Store)
Tracks batch pipeline execution health, runtime durations, and operational status.

| Column | Type | Description |
| :--- | :--- | :--- |
| `log_id` | `SERIAL PRIMARY KEY` | Log entry identifier |
| `pipeline_name` | `VARCHAR(100) NOT NULL` | Identifier of the executed pipeline job |
| `start_time` | `TIMESTAMP NOT NULL` | Pipeline execution trigger timestamp |
| `end_time` | `TIMESTAMP` | Pipeline completion timestamp |
| `status` | `VARCHAR(20) NOT NULL` | Execution result (`SUCCESS` or `FAILED`) |
| `rows_processed` | `INT DEFAULT 0` | Total affected or upserted rows |
| `error_message` | `TEXT` | Full error stack trace on failure |
| `created_at` | `TIMESTAMP` | Record creation timestamp |

---

## OEE Mathematical Model & Metrics Formulation

Overall Equipment Effectiveness (OEE) is the international standard metric for measuring discrete manufacturing productivity. It combines three core dimensions:

$$OEE = \text{Availability} \times \text{Performance} \times \text{Quality}$$

$$\text{OEE (\%)} = \frac{\text{Availability (\%)} \times \text{Performance (\%)} \times \text{Quality (\%)}}{10000}$$

```
+---------------------------------------------------------------------------------------------------+
|                                 OEE PILLAR FORMULATION TABLE                                      |
+-------------------+----------------------------------------------------+--------------------------+
| Metric            | Mathematical Formula                               | SQL Implementation       |
+-------------------+----------------------------------------------------+--------------------------+
| Availability (A)  | Run Time / Planned Production Time                 | Operating Time /         |
|                   |                                                    | (Operating + Unplanned)  |
+-------------------+----------------------------------------------------+--------------------------+
| Performance (P)   | Ideal Operating Time / Actual Operating Time       | MIN(100, (Ideal Time *   |
|                   |                                                    | Produced) / Operating)   |
+-------------------+----------------------------------------------------+--------------------------+
| Quality (Q)       | Good Units / Total Units Produced                  | Good Units /             |
|                   |                                                    | Total Units Produced     |
+-------------------+----------------------------------------------------+--------------------------+
```

### Ideal Cycle Time Standards by Machine

Target cycle times represent the maximum engineered production rate per machine:

* **`CNC_A`:** $12.0\text{ seconds/unit}$
* **`CNC_B`:** $15.0\text{ seconds/unit}$
* **`ROBOT_ARM`:** $8.0\text{ seconds/unit}$
* **Standard Default:** $10.0\text{ seconds/unit}$

### SQL Formulation Details

1. **Availability:**
   ```sql
   ROUND(
       (operating_time_sec / NULLIF(operating_time_sec + unplanned_downtime_sec, 0)) * 100.0,
       2
   ) AS availability_pct
   ```

2. **Performance:**
   ```sql
   ROUND(
       LEAST(((ideal_cycle_time_sec * total_produced_units) / NULLIF(operating_time_sec, 0)) * 100.0, 100.0),
       2
   ) AS performance_pct
   ```

3. **Quality:**
   ```sql
   ROUND(
       (total_good_units::NUMERIC / NULLIF(total_produced_units, 0)) * 100.0,
       2
   ) AS quality_pct
   ```

4. **Overall OEE:**
   ```sql
   ROUND(
       (COALESCE(availability_pct, 0.00) * COALESCE(performance_pct, 0.00) * COALESCE(quality_pct, 0.00)) / 10000.0,
       2
   ) AS oee_pct
   ```

---

## Quick Start & Deployment Guide

### Prerequisites

* [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Docker Engine 24+ & Docker Compose v2+)
* [Python 3.11+](https://www.python.org/downloads/) (for running local ingestion and monitoring scripts)

---

### Deployment Option 1: Multi-Container Docker Deployment

Start the full stack (PostgreSQL database, FastAPI Backend, React Production Frontend, and legacy Streamlit) using Docker Compose:

```bash
# Build images and launch services in detached mode
docker compose up --build -d

# Verify container running state
docker compose ps
```

* **Production Operational UI (React + Tailwind):** [http://localhost:3000](http://localhost:3000)
* **Production API & OpenAPI Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
* **Legacy Streamlit Dashboard:** [http://localhost:8501](http://localhost:8501)
* **PostgreSQL Database Service:** Accessible at `localhost:5432` (User: `mfg_user`, Password: `mfg_password`, DB: `manufacturing_db`)

---

### Deployment Option 2: Local Python Environment Setup

For running edge simulation, stream monitoring, or scheduled batch jobs on your local machine:

#### Step 1: Create Virtual Environment & Install Dependencies

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**Linux / macOS (Bash):**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

#### Step 2: Initialize Database Schemas

If the database containers are newly initialized, apply the Data Mart and logging schema definitions:

**Windows (PowerShell):**
```powershell
# 1. Base schema is automatically initialized via Docker entrypoint; to run manually:
Get-Content init_db.sql | docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db

# 2. Initialize Data Mart table
Get-Content create_datamart.sql | docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db

# 3. Initialize Pipeline Execution Logs table
Get-Content create_logs_table.sql | docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db
```

**Linux / macOS (Bash):**
```bash
# 1. Base schema (if not initialized by entrypoint)
docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db < init_db.sql

# 2. Data Mart table
docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db < create_datamart.sql

# 3. Execution Logs table
docker exec -i mfg_postgres psql -U mfg_user -d manufacturing_db < create_logs_table.sql
```

---

## Operational Runbook

To run the complete platform workflows, execute the following components across dedicated terminal sessions:

```
+---------------------------------------------------------------------------------------------------+
|                                 OPERATIONAL RUNBOOK WORKFLOW                                      |
+---------------------------------------------------------------------------------------------------+
| Terminal 1: Ingestion Simulator       -> python simulator.py                                      |
| Terminal 2: Real-Time Stream Monitor   -> python stream_monitor.py                                 |
| Terminal 3: Periodic Batch Scheduler   -> python scheduler.py                                      |
| Terminal 4: Ad-Hoc Analytics & CLI     -> python run_analysis.py                                   |
| Web Browser: Operational BI Dashboard  -> http://localhost:8501                                    |
+---------------------------------------------------------------------------------------------------+
```

### 1. Start Telemetry Ingestion Simulator (Terminal 1)
Generates real-time synthetic PLC events every 2 seconds:
```powershell
python simulator.py
```
*(Press `Ctrl+C` to terminate gracefully)*

### 2. Start Real-Time Stream Monitor & Anomaly Detector (Terminal 2)
Watches live event arrivals, enforces quality gates, and displays ANSI color-coded incident notifications:
```powershell
python stream_monitor.py
```

### 3. Start Automated Batch Scheduler (Terminal 3)
Executes recurring OEE aggregations every 1 minute and writes audit logs:
```powershell
python scheduler.py
```

### 4. Ad-Hoc Execution & CLI KPI Reporting (Terminal 4)
Run an on-demand batch ETL cycle or print terminal KPI summaries:
```powershell
# Execute a single manual ETL cycle
python batch_etl.py

# Print multi-level terminal OEE analytics report
python run_analysis.py
```

---

## Verification, Observability & SQL Analytics

Inspect database tables directly inside the container via `psql`:

```powershell
docker exec -it mfg_postgres psql -U mfg_user -d manufacturing_db
```

### Analytical SQL Queries

#### 1. Inspect Calculated OEE Data Mart Records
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

#### 2. Verify Pipeline Execution Audit Trail
```sql
SELECT 
    log_id,
    pipeline_name,
    start_time,
    end_time,
    status,
    rows_processed,
    error_message
FROM pipeline_execution_logs
ORDER BY log_id DESC
LIMIT 10;
```

#### 3. Downtime Loss-Time Ranking Analysis
```sql
SELECT 
    t.line_id,
    t.machine_id,
    r.status_name,
    r.category,
    COUNT(*) AS incident_count,
    ROUND(SUM(t.cycle_time_sec), 2) AS total_lost_time_seconds
FROM machine_telemetry t
JOIN downtime_reasons r ON t.status_code = r.status_code
WHERE t.status_code != 1
GROUP BY t.line_id, t.machine_id, r.status_name, r.category
ORDER BY total_lost_time_seconds DESC;
```

#### 4. Live Telemetry Production Summary by Line
```sql
SELECT 
    line_id,
    COUNT(event_id) AS total_cycles,
    SUM(good_units) AS total_good,
    SUM(defect_units) AS total_defect,
    ROUND((SUM(defect_units)::NUMERIC / NULLIF(SUM(good_units + defect_units), 0)) * 100, 2) AS defect_rate_pct
FROM machine_telemetry
GROUP BY line_id;
```

---

## Maintenance & Service Teardown

```powershell
# Stop services while preserving container and volume states
docker compose stop

# Stop and remove containers and networks (preserves persistent volume data)
docker compose down

# Complete teardown: Remove containers, networks, and persistent database volumes
docker compose down -v
```