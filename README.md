# MfgPulse · Industrial IoT Telemetry & OEE Data Platform

[![MfgPulse checks](https://github.com/svkhun/mfg-data-pipeline/actions/workflows/ci.yml/badge.svg)](https://github.com/svkhun/mfg-data-pipeline/actions/workflows/ci.yml) · [คู่มือภาษาไทย](docs/RUN_LOCAL_TH.md)

MfgPulse is a bilingual manufacturing dashboard built with **simulated telemetry**. Follow a cycle from one of six machines to its sensor readings and model estimates, then inspect hourly availability, performance and quality for each production line.

**Python · FastAPI · PostgreSQL 15 · WebSockets · React 18 · TypeScript · LightGBM · TreeSHAP · Isolation Forest**

## Try the dashboard

Use Docker Compose v2 from the repository root. For a **new database**, generate a local password once in PowerShell. If you already have a database volume, follow the [existing database instructions](docs/RUN_LOCAL_TH.md#existing-database) first.

```powershell
if (-not (Test-Path .env)) {
    "POSTGRES_PASSWORD=$([guid]::NewGuid().ToString('N'))" | Set-Content -Encoding ascii .env
}
docker compose up -d --build --wait
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

1. Open [MfgPulse](http://127.0.0.1:3000), switch to **EN** if needed and choose **Simulate 8 hours**. An empty database receives 960 cycles across six machines and 48 hourly summaries. Each click appends data.
2. Open the [event table](http://127.0.0.1:3000/monitor#events). The monitor scores cycles asynchronously. Select an underlined event ID marked **ML** to see its six sensor channels, cycle time, model scores and the strongest signed TreeSHAP contribution to the LightGBM score. An unscored event shows a pending message.
3. Open [OEE analytics](http://127.0.0.1:3000/analytics), select a line and switch between OEE and its three components. The [operations page](http://127.0.0.1:3000/operations) runs aggregation and shows its execution log.

For continuous input, leave Compose running and run `python simulator.py` from the repository root with Python 3.11+. The simulator uses the standard library and sends one reading every two seconds. Press Ctrl+C to stop it. Use `docker compose stop` to stop the services while retaining data.

This demo binds to loopback. Write, reset and retraining routes have no authentication. Keep the stack local. Configuration belongs in the ignored `.env` file.

## How one reading reaches the dashboard

```mermaid
flowchart LR
    Simulator[Python simulator] -->|POST /api/telemetry| API[FastAPI]
    API -->|Validated cycles| DB[(PostgreSQL 15)]
    DB -->|Five-cycle windows| Worker[Scoring monitor]
    Worker -->|Event scores| DB
    DB --> ETL[Hourly OEE aggregation]
    ETL -->|Upsert| DB
    DB -->|Readings, scores and summaries| API
    API -->|WebSocket and REST| UI[React dashboard]
```

| Question | Where to verify it |
| --- | --- |
| What enters the database? | [Simulator](simulator.py) → [validated input](backend/schemas.py) → [API and WebSocket broadcaster](backend/main.py) → [PostgreSQL queries](backend/database.py). The web history button uses the same synthetic generator inside the API. |
| Which cycle was scored? | [Monitor](stream_monitor.py) and [scoring](ml/scoring.py) use the line, machine, event ID and timestamp. The [event dialog](frontend/src/components/EventDetails.tsx) shows values from that cycle. |
| How is OEE calculated? | The API and [batch runner](batch_etl.py) share [one SQL query](populate_datamart.sql). The [scheduler](scheduler.py) optionally refreshes hourly buckets every minute. |
| How can I verify the result? | [API docs](http://127.0.0.1:8000/docs), [integration tests](tests/test_pipeline.py) and [Compose checks](.github/workflows/ci.yml). |

### OEE example

For a CNC_A cycle with two units produced in 30 seconds, one good unit and 10 seconds of unplanned downtime in the same hour, the calculation is as follows.

| Metric | Calculation | Result |
| --- | --- | ---: |
| Availability | 30 / (30 + 10) | 75% |
| Performance | 12 seconds per unit × 2 / 30 | 80% |
| Quality | 1 good / 2 produced | 50% |
| OEE | 0.75 × 0.80 × 0.50 | **30%** |

This is a test fixture. The current simulator produces one unit per running cycle. Ideal times are 12 s for CNC_A, 15 s for CNC_B and 8 s for ROBOT_ARM. Performance is capped at 100%. A metric with a zero denominator returns 0%. The demo uses recorded running and unplanned downtime, excluding planned maintenance and idle time. Buckets use Bangkok time. The headline OEE averages the latest available hourly value for each machine in scope.

### What a model flag means

- **Isolation Forest** compares each cycle with simulated running cycles. Its normalized health index sets the warning level below 75 and the critical level below 50. This index does not estimate time to failure.
- **LightGBM** scores whether a cycle contains a defective unit. Its class-weighted score has no probability calibration. A health warning, critical level or defect score of at least 0.30 triggers a TreeSHAP explanation of **LightGBM only**. A positive contribution raises the raw defect score and a negative one lowers it. Neither establishes a physical cause.
- The [bundled models](ml/models/model_metadata.json) are legacy demo artifacts. Their recorded ROC-AUC of 1.0 is an in-sample result. No held-out result was recorded for those weights. The current [training pipeline](ml/train_models.py) keeps each line and machine separate, sorts by time, keeps timestamp ties together and reports training and later holdout metrics separately. Synthetic data cannot establish factory performance.

## Reproduce and test

To send a repeatable sequence to a fresh running stack, use the commands below. The seed fixes sensor values and event order. Timestamps are relative to the run.

```powershell
python simulator.py --batch-generate 5000 --seed 42
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/etl/trigger
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/ml/retrain
docker compose restart monitor
Invoke-RestMethod http://127.0.0.1:8000/api/ml/metadata | ConvertTo-Json -Depth 4
```

Retraining uses all available cycles, writes to `ml/models/trained/` and refreshes scores for up to 20 recent cycles per machine. The training partition needs both classes. A holdout containing only one class reports null for ROC-AUC and average precision. Stored scores from older cycles may belong to a previous model.

For native development use Python 3.13, `python -m pip install -r requirements.txt` and `python -m unittest discover -s tests -v`. Set `TEST_DB_URI` to a disposable PostgreSQL database with schema creation privileges to enable the integration suite. It uses a unique temporary schema. The frontend uses Node 22.12+ and `npm ci` followed by `npm run build` in [frontend](frontend/). See the [local guide](docs/RUN_LOCAL_TH.md) for detailed setup and troubleshooting.
