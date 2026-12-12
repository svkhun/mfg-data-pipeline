import asyncio
import logging
from contextlib import asynccontextmanager
from typing import List, Optional

from fastapi import Body, FastAPI, WebSocket, WebSocketDisconnect, Query, HTTPException

from . import database as db
from .schemas import (
    MachineHealth, TelemetryEvent, TelemetryInput, HourlyOEE, KPISummary,
    ExecutionLog, ETLResponse, MachinePredictiveHealth,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger("mfg_backend")

# ----------------------------------------------------
# WebSocket Connection Manager
# ----------------------------------------------------
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.feed_revision = 0

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WebSocket client connected. Total clients: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            logger.info(f"WebSocket client disconnected. Total clients: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.warning(f"Error sending message to websocket: {e}")
                self.disconnect(connection)

manager = ConnectionManager()

# ----------------------------------------------------
# Background Real-Time Broadcaster Task
# ----------------------------------------------------
async def telemetry_broadcaster():
    logger.info("Starting background telemetry broadcaster...")
    last_event_id = 0
    last_score_id = 0
    revision = manager.feed_revision
    # The initial snapshot already covers rows committed before startup.
    try:
        last_event_id = await asyncio.to_thread(db.get_max_event_id)
        last_score_id = await asyncio.to_thread(db.get_max_score_id)
    except Exception:
        logger.exception("Could not initialize stream cursors")

    while True:
        try:
            current_max = await asyncio.to_thread(db.get_max_event_id)
            if current_max < last_event_id or revision != manager.feed_revision:
                last_event_id = last_score_id = 0
                revision = manager.feed_revision
            events = await asyncio.to_thread(db.get_new_telemetry_events, last_event_id, 500)
            score_id = await asyncio.to_thread(db.get_max_score_id)
            if revision != manager.feed_revision:
                continue
            if events:
                last_event_id = events[-1]["event_id"]
                await manager.broadcast({"type": "NEW_TELEMETRY", "events": events})
            if manager.active_connections and (events or score_id != last_score_id):
                machines = await asyncio.to_thread(db.get_latest_machines)
                await manager.broadcast({"type": "MACHINES_UPDATE", "machines": machines})
                if events:
                    kpi = await asyncio.to_thread(db.get_kpi_summary)
                    await manager.broadcast({"type": "KPI_UPDATE", "kpi": kpi})
                if score_id != last_score_id:
                    # Scores can arrive after the final telemetry packet.
                    health = await asyncio.to_thread(db.get_predictive_health_summary)
                    recent = await asyncio.to_thread(db.get_recent_telemetry, 100)
                    await manager.broadcast({
                        "type": "ML_HEALTH_UPDATE", "health_summary": health, "events": recent,
                    })
            last_score_id = score_id
        except Exception:
            logger.exception("Telemetry broadcast failed")
        await asyncio.sleep(1.0)


# ----------------------------------------------------
# Lifespan Context Manager
# ----------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start background broadcaster task
    broadcast_task = asyncio.create_task(telemetry_broadcaster())
    yield
    # Cancel task on shutdown
    broadcast_task.cancel()
    try:
        await broadcast_task
    except asyncio.CancelledError:
        pass

# ----------------------------------------------------
# FastAPI Application
# ----------------------------------------------------
app = FastAPI(
    title="Industrial IoT & OEE Manufacturing API",
    description="Simulated manufacturing telemetry, event scores and hourly OEE",
    version="1.0.0",
    lifespan=lifespan
)

@app.post("/api/telemetry", status_code=201)
def ingest_telemetry(events: List[TelemetryInput] = Body(min_length=1, max_length=500)):
    return db.insert_telemetry([event.model_dump() for event in events])


# ----------------------------------------------------
# REST API Endpoints
# ----------------------------------------------------
@app.get("/api/health")
def health():
    try:
        db.check_schema()
    except Exception:
        logger.exception("Database is not ready")
        raise HTTPException(status_code=503, detail="Database or schema unavailable")
    return {"status": "ok", "service": "mfg-backend", "version": "1.0.0"}

@app.get("/api/machines/status", response_model=List[MachineHealth])
def get_machines(line_id: Optional[str] = Query(None)):
    try:
        return db.get_latest_machines(line_id=line_id)
    except Exception as e:
        logger.error(f"Database error in get_machines: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.get("/api/telemetry/recent", response_model=List[TelemetryEvent])
def get_recent(
    limit: int = Query(50, ge=1, le=200),
    line_id: Optional[str] = Query(None)
):
    try:
        return db.get_recent_telemetry(limit=limit, line_id=line_id)
    except Exception as e:
        logger.error(f"Database error in get_recent: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.get("/api/oee/hourly", response_model=List[HourlyOEE])
def get_oee():
    try:
        return db.get_hourly_oee()
    except Exception as e:
        logger.error(f"Database error in get_oee: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.get("/api/kpi/summary", response_model=KPISummary)
def get_kpis(line_id: Optional[str] = Query(None)):
    try:
        return db.get_kpi_summary(line_id=line_id)
    except Exception as e:
        logger.error(f"Database error in get_kpis: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.get("/api/logs", response_model=List[ExecutionLog])
def get_execution_logs(limit: int = Query(10, ge=1, le=50)):
    try:
        return db.get_logs(limit=limit)
    except Exception as e:
        logger.error(f"Database error in get_execution_logs: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.delete("/api/logs")
@app.post("/api/logs/reset")
def reset_execution_logs():
    try:
        return db.clear_execution_logs()
    except Exception as e:
        logger.error(f"Database error in reset_execution_logs: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.delete("/api/telemetry")
@app.post("/api/telemetry/reset")
async def reset_telemetry():
    try:
        result = db.clear_telemetry_data()
        manager.feed_revision += 1
        # Broadcast to all connected WebSockets to clear frontend state immediately
        await manager.broadcast({
            "type": "TELEMETRY_CLEARED"
        })
        try:
            machines = db.get_latest_machines()
            kpi = db.get_kpi_summary()
            await manager.broadcast({
                "type": "MACHINES_UPDATE",
                "machines": machines
            })
            await manager.broadcast({
                "type": "KPI_UPDATE",
                "kpi": kpi
            })
        except Exception:
            pass
        return result
    except Exception as e:
        logger.error(f"Database error in reset_telemetry: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.delete("/api/oee")
@app.post("/api/oee/reset")
async def reset_oee_data():
    try:
        result = db.clear_oee_data()
        await manager.broadcast({
            "type": "OEE_CLEARED"
        })
        try:
            kpi = db.get_kpi_summary()
            await manager.broadcast({
                "type": "KPI_UPDATE",
                "kpi": kpi
            })
        except Exception:
            pass
        return result
    except Exception as e:
        logger.error(f"Database error in reset_oee_data: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.post("/api/system/reset-all")
async def reset_all_data():
    try:
        result = db.clear_all_history()
        manager.feed_revision += 1
        await manager.broadcast({"type": "TELEMETRY_CLEARED"})
        await manager.broadcast({"type": "OEE_CLEARED"})
        return result
    except Exception as e:
        logger.error(f"Database error in reset_all_data: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.post("/api/etl/trigger", response_model=ETLResponse)
def trigger_etl():
    try:
        result = db.trigger_batch_etl_job()
        return result
    except Exception as e:
        logger.error(f"Error executing batch ETL: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.post("/api/demo/seed-history")
def seed_demo_history(hours: int = Query(8, ge=2, le=24), seed: Optional[int] = None):
    try:
        return db.seed_historical_telemetry(hours_back=hours, seed=seed)
    except Exception as e:
        logger.error(f"Error seeding demo history: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

# ----------------------------------------------------
# Industrial Data Science & ML Endpoints
# ----------------------------------------------------
@app.get("/api/ml/health-summary", response_model=List[MachinePredictiveHealth])
def get_ml_health_summary(line_id: Optional[str] = Query(None)):
    try:
        return db.get_predictive_health_summary(line_id=line_id)
    except Exception as e:
        logger.error(f"Database error in get_ml_health_summary: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

@app.get("/api/ml/metadata")
def get_ml_metadata():
    import json
    from ml.artifacts import active_models_dir
    path = active_models_dir() / "model_metadata.json"
    if path.is_file():
        return json.loads(path.read_text(encoding="utf-8"))
    return {"status": "no_models", "message": "ML models have not been trained yet."}

@app.post("/api/ml/retrain")
def retrain_ml_models():
    try:
        from ml.train_models import run_training_pipeline
        success = run_training_pipeline()
        if success:
            return {"status": "success", "message": "Models retrained and serialized successfully."}
        raise HTTPException(status_code=400, detail="Training needs at least 100 valid cycles and both quality classes in the training period.")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retraining ML models: {e}")
        raise HTTPException(status_code=500, detail="Operation failed. Check the API logs.")

# ----------------------------------------------------
# WebSocket Endpoint
# ----------------------------------------------------
@app.websocket("/api/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Send initial snapshot immediately upon connection
        try:
            machines = db.get_latest_machines()
            recent_events = db.get_recent_telemetry(limit=20)
            kpi = db.get_kpi_summary()
            ml_health = db.get_predictive_health_summary()
            await websocket.send_json({
                "type": "INITIAL_SNAPSHOT",
                "machines": machines,
                "events": recent_events,
                "kpi": kpi,
                "ml_health": ml_health
            })
        except Exception as e:
            logger.error(f"Error sending snapshot: {e}")

        # Keep listening for incoming client messages (e.g. ping/pong or filter requests)
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"type": "PONG"})
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.warning(f"WebSocket error: {e}")
        manager.disconnect(websocket)
