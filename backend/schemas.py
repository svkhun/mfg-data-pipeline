from typing import Literal, Optional, List
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator


class TelemetryInput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    line_id: Literal["LINE_01", "LINE_02"]
    machine_id: Literal["CNC_A", "CNC_B", "ROBOT_ARM"]
    timestamp: AwareDatetime
    status_code: int = Field(ge=1, le=5, strict=True)
    good_units: int = Field(ge=0, le=10000, strict=True)
    defect_units: int = Field(ge=0, le=10000, strict=True)
    cycle_time_sec: float = Field(ge=0.01, le=9999.99)
    vibration_rms: float = Field(ge=0, le=99999.999)
    vibration_kurtosis: float = Field(ge=0, le=99999.999)
    bearing_temp_c: float = Field(ge=-273.15, le=9999.99)
    press_force_kn: float = Field(ge=0, le=999999.99)
    motor_current_amp: float = Field(ge=0, le=9999.99)
    hydraulic_pressure_bar: float = Field(ge=0, le=9999.99)

    @model_validator(mode="after")
    def validate_output(self):
        if self.status_code != 1 and (self.good_units or self.defect_units):
            raise ValueError("Stopped equipment cannot produce units")
        return self


class EventScore(BaseModel):
    health_index: Optional[float] = None
    defect_probability: Optional[float] = None
    risk_level: Optional[str] = None
    top_root_cause: Optional[str] = None
    root_cause_impact: Optional[float] = None
    top_feature_value: Optional[float] = None


class TelemetryEvent(EventScore):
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
    vibration_rms: Optional[float] = None
    vibration_kurtosis: Optional[float] = None
    bearing_temp_c: Optional[float] = None
    press_force_kn: Optional[float] = None
    motor_current_amp: Optional[float] = None
    hydraulic_pressure_bar: Optional[float] = None

class MachineHealth(TelemetryEvent):
    target_cycle_time_sec: float
    recent_history: List[dict] = Field(default_factory=list)


class MachinePredictiveHealth(BaseModel):
    event_id: int
    line_id: str
    machine_id: str
    health_index: float
    anomaly_score: float
    defect_probability: float
    risk_level: str
    top_root_cause: Optional[str] = "None"
    root_cause_impact: Optional[float] = 0.0
    timestamp: Optional[str] = None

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
