from typing import Optional, List
from pydantic import BaseModel

class MachineHealth(BaseModel):
    event_id: int
    timestamp: str
    line_id: str
    machine_id: str
    status_code: int
    status_name: str
    category: str
    good_units: int
    defect_units: int
    cycle_time_sec: float
    target_cycle_time_sec: float
    recent_history: Optional[List[dict]] = []

class TelemetryEvent(BaseModel):
    event_id: int
    timestamp: str
    line_id: str
    machine_id: str
    status_code: int
    status_name: str
    category: str
    good_units: int
    defect_units: int
    cycle_time_sec: float

class HourlyOEE(BaseModel):
    hour_bucket: str
    line_id: str
    machine_id: str
    total_cycles: int
    total_good_units: int
    total_defect_units: int
    total_produced_units: int
    operating_time_sec: float
    unplanned_downtime_sec: float
    availability_pct: float
    performance_pct: float
    quality_pct: float
    oee_pct: float

class KPISummary(BaseModel):
    scope: str = "ALL LINES"
    plant_oee_pct: float
    total_produced: int
    total_good: int
    total_defects: int
    defect_rate_pct: float
    unplanned_downtime_sec: float
    active_machines_count: int
    breakdown_machines_count: int

class ExecutionLog(BaseModel):
    log_id: int
    pipeline_name: str
    start_time: str
    end_time: Optional[str] = None
    status: str
    rows_processed: int
    error_message: Optional[str] = None

class ETLResponse(BaseModel):
    status: str
    message: str
    rows_affected: int
    duration_sec: float
