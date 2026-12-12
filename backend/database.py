import random
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import List, Dict, Any, Optional
from sqlalchemy import text
from batch_etl import engine, run_batch_etl

from simulator import generate_telemetry_record, new_wear_state, lines, machines

TARGET_CYCLE_TIMES = {
    "CNC_A": 12.0,
    "CNC_B": 15.0,
    "ROBOT_ARM": 8.0
}

INSERT_CYCLE = text("""
    INSERT INTO machine_telemetry (
        line_id, machine_id, timestamp, cycle_time_sec, good_units, defect_units,
        status_code, vibration_rms, vibration_kurtosis, bearing_temp_c,
        press_force_kn, motor_current_amp, hydraulic_pressure_bar
    ) VALUES (
        :line_id, :machine_id, :timestamp, :cycle_time_sec, :good_units, :defect_units,
        :status_code, :vibration_rms, :vibration_kurtosis, :bearing_temp_c,
        :press_force_kn, :motor_current_amp, :hydraulic_pressure_bar
    ) RETURNING event_id
""")


def insert_telemetry(records):
    with engine.begin() as conn:
        # Keep allocation and commit order aligned for the WebSocket cursor.
        conn.execute(text("LOCK TABLE machine_telemetry IN SHARE ROW EXCLUSIVE MODE"))
        ids = [conn.execute(INSERT_CYCLE, record).scalar_one() for record in records]
    return {"inserted": len(ids), "last_event_id": ids[-1]}


# A score belongs to one cycle. A machine can have newer, still unscored readings.
EVENT_SELECT = """
    SELECT t.*, r.status_name, r.category, h.health_index, h.defect_probability,
           h.risk_level, NULLIF(h.top_root_cause, 'None') AS top_root_cause,
           h.root_cause_impact, h.top_feature_value
    FROM machine_telemetry t
    JOIN downtime_reasons r USING (status_code)
    LEFT JOIN LATERAL (
        SELECT * FROM machine_health_scores s
        WHERE s.event_id = t.event_id AND s.line_id = t.line_id
          AND s.machine_id = t.machine_id AND s.timestamp = t.timestamp
        ORDER BY s.score_id DESC LIMIT 1
    ) h ON TRUE
"""


def _events(query, params):
    with engine.connect() as conn:
        rows = conn.execute(text(query), params).mappings()
        return [
            {key: float(value) if isinstance(value, Decimal)
             else value.isoformat() if isinstance(value, datetime) else value
             for key, value in row.items()}
            for row in rows
        ]


def get_latest_machines(line_id: Optional[str] = None) -> List[Dict[str, Any]]:
    condition = "WHERE t.line_id = :line_id" if line_id else ""
    rows = _events(f"""
        WITH recent AS (
            SELECT event_id, ROW_NUMBER() OVER (
                PARTITION BY line_id, machine_id ORDER BY timestamp DESC, event_id DESC
            ) AS rn
            FROM machine_telemetry t {condition}
        )
        {EVENT_SELECT}
        JOIN recent ON t.event_id = recent.event_id AND recent.rn <= 5
        ORDER BY t.line_id, t.machine_id, recent.rn
    """, {"line_id": line_id})
    grouped = {}
    for row in rows:
        key = row["line_id"], row["machine_id"]
        if key not in grouped:
            grouped[key] = {
                **row, "target_cycle_time_sec": TARGET_CYCLE_TIMES.get(row["machine_id"], 10.0),
                "recent_history": [],
            }
        grouped[key]["recent_history"].append({**row, "time": row["timestamp"]})
    return list(grouped.values())


def get_recent_telemetry(limit: int = 50, line_id: Optional[str] = None) -> List[Dict[str, Any]]:
    condition = "WHERE t.line_id = :line_id" if line_id else ""
    return _events(EVENT_SELECT + condition + " ORDER BY t.event_id DESC LIMIT :limit",
                   {"line_id": line_id, "limit": limit})


def get_new_telemetry_events(after_id: int, limit: int = 50) -> List[Dict[str, Any]]:
    return _events(EVENT_SELECT + " WHERE t.event_id > :after_id ORDER BY t.event_id LIMIT :limit",
                   {"after_id": after_id, "limit": limit})


def get_max_score_id():
    with engine.connect() as conn:
        return conn.execute(text("SELECT COALESCE(MAX(score_id), 0) FROM machine_health_scores")).scalar_one()


def get_predictive_health_summary(line_id: Optional[str] = None) -> List[Dict[str, Any]]:
    condition = "WHERE line_id = :line_id" if line_id else ""
    query = text(f"""
        SELECT DISTINCT ON (line_id, machine_id)
            score_id, event_id,
            timestamp,
            line_id,
            machine_id,
            health_index,
            anomaly_score,
            defect_probability,
            risk_level,
            top_root_cause,
            root_cause_impact
        FROM machine_health_scores s
        JOIN machine_telemetry USING (line_id, machine_id, event_id, timestamp)
        {condition}
        ORDER BY line_id, machine_id, timestamp DESC, event_id DESC, score_id DESC;
    """)
    params = {"line_id": line_id} if line_id else {}
    with engine.connect() as conn:
        rows = conn.execute(query, params).mappings().all()
        return [
            {
                "line_id": r["line_id"],
                "machine_id": r["machine_id"],
                "event_id": r["event_id"],
                "health_index": float(r["health_index"]),
                "anomaly_score": float(r["anomaly_score"]),
                "defect_probability": float(r["defect_probability"]),
                "risk_level": str(r["risk_level"]),
                "top_root_cause": str(r["top_root_cause"] or "None"),
                "root_cause_impact": float(r["root_cause_impact"] or 0.0),
                "timestamp": r["timestamp"].isoformat() if hasattr(r["timestamp"], "isoformat") else str(r["timestamp"])
            }
            for r in rows
        ]

def get_max_event_id() -> int:
    query = text("SELECT COALESCE(MAX(event_id), 0) FROM machine_telemetry;")
    with engine.connect() as conn:
        return conn.execute(query).scalar() or 0

def get_hourly_oee() -> List[Dict[str, Any]]:
    query = text("""
        SELECT 
            hour_bucket,
            line_id,
            machine_id,
            total_cycles,
            total_good_units,
            total_defect_units,
            total_produced_units,
            operating_time_sec,
            unplanned_downtime_sec,
            availability_pct,
            performance_pct,
            quality_pct,
            oee_pct
        FROM hourly_production_summary
        ORDER BY hour_bucket ASC, line_id, machine_id;
    """)
    with engine.connect() as conn:
        rows = conn.execute(query).mappings().all()
        return [
            {
                "hour_bucket": r["hour_bucket"].isoformat() if hasattr(r["hour_bucket"], "isoformat") else str(r["hour_bucket"]),
                "line_id": r["line_id"],
                "machine_id": r["machine_id"],
                "total_cycles": r["total_cycles"],
                "total_good_units": r["total_good_units"],
                "total_defect_units": r["total_defect_units"],
                "total_produced_units": r["total_produced_units"],
                "operating_time_sec": float(r["operating_time_sec"]),
                "unplanned_downtime_sec": float(r["unplanned_downtime_sec"]),
                "availability_pct": float(r["availability_pct"]),
                "performance_pct": float(r["performance_pct"]),
                "quality_pct": float(r["quality_pct"]),
                "oee_pct": float(r["oee_pct"])
            }
            for r in rows
        ]

def get_kpi_summary(line_id: Optional[str] = None) -> Dict[str, Any]:
    # Compute summary from telemetry and latest OEE (scoped by line_id if provided)
    with engine.connect() as conn:
        condition_telemetry = "WHERE t.line_id = :line_id" if line_id else ""
        condition_oee = "WHERE line_id = :line_id" if line_id else ""
        params = {"line_id": line_id} if line_id else {}

        # Telemetry aggregate
        telemetry_stats = conn.execute(text(f"""
            SELECT 
                COUNT(DISTINCT (t.line_id, t.machine_id)) as machine_count,
                COALESCE(SUM(good_units), 0) as total_good,
                COALESCE(SUM(defect_units), 0) as total_defect,
                COALESCE(SUM(CASE WHEN r.category = 'Unplanned Downtime' THEN t.cycle_time_sec ELSE 0 END), 0) as lost_time
            FROM machine_telemetry t
            JOIN downtime_reasons r ON t.status_code = r.status_code
            {condition_telemetry};
        """), params).mappings().first()

        # Latest OEE average
        avg_oee = conn.execute(text(f"""
            SELECT COALESCE(ROUND(AVG(oee_pct), 2), 0.0) as avg_oee
            FROM (
                SELECT DISTINCT ON (line_id, machine_id) oee_pct
                FROM hourly_production_summary
                {condition_oee}
                ORDER BY line_id, machine_id, hour_bucket DESC
            ) latest_oee;
        """), params).scalar() or 0.0

        # Breakdown machines right now
        breakdown_count = conn.execute(text(f"""
            SELECT COUNT(*) FROM (
                SELECT DISTINCT ON (t.line_id, t.machine_id) r.category
                FROM machine_telemetry t
                JOIN downtime_reasons r ON t.status_code = r.status_code
                {condition_telemetry}
                ORDER BY t.line_id, t.machine_id, t.timestamp DESC, t.event_id DESC
            ) m WHERE category = 'Unplanned Downtime';
        """), params).scalar() or 0

        active_count = telemetry_stats["machine_count"]

        total_good = int(telemetry_stats["total_good"]) if telemetry_stats else 0
        total_defect = int(telemetry_stats["total_defect"]) if telemetry_stats else 0
        total_produced = total_good + total_defect
        defect_rate = round((total_defect / total_produced * 100.0), 2) if total_produced > 0 else 0.0
        lost_time = float(telemetry_stats["lost_time"]) if telemetry_stats else 0.0

        return {
            "scope": line_id if line_id else "ALL LINES",
            "plant_oee_pct": float(avg_oee),
            "total_produced": total_produced,
            "total_good": total_good,
            "total_defects": total_defect,
            "defect_rate_pct": defect_rate,
            "unplanned_downtime_sec": lost_time,
            "active_machines_count": active_count,
            "breakdown_machines_count": int(breakdown_count)
        }

def get_logs(limit: int = 10) -> List[Dict[str, Any]]:
    query = text("""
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
        LIMIT :limit;
    """)
    with engine.connect() as conn:
        rows = conn.execute(query, {"limit": limit}).mappings().all()
        return [
            {
                "log_id": r["log_id"],
                "pipeline_name": r["pipeline_name"],
                "start_time": r["start_time"].isoformat() if hasattr(r["start_time"], "isoformat") else str(r["start_time"]),
                "end_time": r["end_time"].isoformat() if hasattr(r["end_time"], "isoformat") and r["end_time"] else None,
                "status": r["status"],
                "rows_processed": r["rows_processed"],
                "error_message": r["error_message"]
            }
            for r in rows
        ]

def clear_execution_logs() -> Dict[str, Any]:
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE pipeline_execution_logs RESTART IDENTITY;"))
    return {
        "status": "SUCCESS",
        "message": "Pipeline execution logs cleared and sequence reset to #1"
    }

def clear_telemetry_data() -> Dict[str, Any]:
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE machine_telemetry, machine_health_scores RESTART IDENTITY;"))
    return {
        "status": "SUCCESS",
        "message": "Simulated machine telemetry cleared and event_id sequence reset to #1"
    }

def clear_oee_data() -> Dict[str, Any]:
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE hourly_production_summary RESTART IDENTITY;"))
    return {
        "status": "SUCCESS",
        "message": "Hourly OEE summary data mart cleared and sequence reset to #1"
    }

def clear_all_history() -> Dict[str, Any]:
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE pipeline_execution_logs RESTART IDENTITY;"))
        conn.execute(text("TRUNCATE TABLE machine_telemetry, machine_health_scores RESTART IDENTITY;"))
        conn.execute(text("TRUNCATE TABLE hourly_production_summary RESTART IDENTITY;"))
    return {
        "status": "SUCCESS",
        "message": "All pipeline logs, telemetry events, and OEE summaries have been reset"
    }

def seed_historical_telemetry(hours_back: int = 8, seed: Optional[int] = None) -> Dict[str, Any]:
    # Exactly N completed hours. Never generate future readings or fixed sensor defaults.
    end = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    rng = random.Random(seed)
    wear = new_wear_state(rng)
    records = [
        generate_telemetry_record(line, machine, end - timedelta(hours=offset) + timedelta(minutes=minute), rng, wear)
        for offset in range(hours_back, 0, -1)
        for minute in range(1, 60, 3)
        for line in lines for machine in machines
    ]
    result = insert_telemetry(records)
    return {
        "status": "SUCCESS",
        "events_generated": result["inserted"],
        "hours_covered": hours_back,
        "etl_summary": trigger_batch_etl_job(),
    }


def trigger_batch_etl_job() -> Dict[str, Any]:
    return run_batch_etl(engine)


def check_schema():
    with engine.connect() as conn:
        conn.execute(text("""
            SELECT t.vibration_rms, h.top_feature_value, r.category, o.oee_pct, l.status
            FROM machine_telemetry t, machine_health_scores h, downtime_reasons r,
                 hourly_production_summary o, pipeline_execution_logs l LIMIT 0
        """))
