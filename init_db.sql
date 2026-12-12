-- Master Table: Machine Status
CREATE TABLE IF NOT EXISTS downtime_reasons (
    status_code INT PRIMARY KEY,
    status_name VARCHAR(50) NOT NULL,
    category VARCHAR(30) NOT NULL
);

INSERT INTO downtime_reasons (status_code, status_name, category) VALUES
(1, 'Running Normal', 'Production'),
(2, 'Tool Change', 'Planned Maintenance'),
(3, 'Mechanical Jam', 'Unplanned Downtime'),
(4, 'Sensor Fault', 'Unplanned Downtime'),
(5, 'No Material', 'Idle')
ON CONFLICT (status_code) DO NOTHING;

-- Telemetry Table: Live Line Events
CREATE TABLE IF NOT EXISTS machine_telemetry (
    event_id BIGSERIAL PRIMARY KEY,
    line_id VARCHAR(20) NOT NULL,
    machine_id VARCHAR(20) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cycle_time_sec NUMERIC(6, 2) NOT NULL,
    good_units INT DEFAULT 0,
    defect_units INT DEFAULT 0,
    status_code INT REFERENCES downtime_reasons(status_code),
    vibration_rms NUMERIC(8, 3) DEFAULT 1.25,
    vibration_kurtosis NUMERIC(8, 3) DEFAULT 3.00,
    bearing_temp_c NUMERIC(6, 2) DEFAULT 45.0,
    press_force_kn NUMERIC(8, 2) DEFAULT 120.0,
    motor_current_amp NUMERIC(6, 2) DEFAULT 15.0,
    hydraulic_pressure_bar NUMERIC(6, 2) DEFAULT 150.0
);

CREATE INDEX IF NOT EXISTS idx_telemetry_ts ON machine_telemetry (timestamp);
CREATE INDEX IF NOT EXISTS idx_telemetry_line ON machine_telemetry (line_id, machine_id);

-- Machine Health & Prediction Scores Table
CREATE TABLE IF NOT EXISTS machine_health_scores (
    score_id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    line_id VARCHAR(20) NOT NULL,
    machine_id VARCHAR(20) NOT NULL,
    event_id BIGINT,
    health_index NUMERIC(5, 2) NOT NULL,
    anomaly_score NUMERIC(6, 4) NOT NULL,
    defect_probability NUMERIC(5, 4) NOT NULL,
    risk_level VARCHAR(20) NOT NULL,
    top_root_cause VARCHAR(50),
    root_cause_impact NUMERIC(6, 4)
);

CREATE INDEX IF NOT EXISTS idx_health_scores_machine_ts ON machine_health_scores(line_id, machine_id, timestamp DESC);
ALTER TABLE machine_health_scores ADD COLUMN IF NOT EXISTS top_feature_value DOUBLE PRECISION;
CREATE INDEX IF NOT EXISTS idx_scores_event ON machine_health_scores(event_id, score_id DESC);
CREATE INDEX IF NOT EXISTS idx_cycles_time ON machine_telemetry(line_id, machine_id, timestamp DESC, event_id DESC);
