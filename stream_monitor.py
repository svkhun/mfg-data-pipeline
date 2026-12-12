"""Score unprocessed cycles and recover after restarts, backfills and feed resets."""
import logging
import time
from collections import defaultdict

import pandas as pd
from sqlalchemy import create_engine, text

from db_config import DB_URI
from ml.feature_engineering import extract_batch_features
from ml.scoring import CycleScorer, save_scores


# Fetch the four preceding readings for each pending five-cycle window. Event IDs
# resolve timestamp ties. The same machine name on another line is independent.
PENDING = text("""
    WITH pending AS (
        SELECT t.* FROM machine_telemetry t
        WHERE t.cycle_time_sec > 0 AND NOT EXISTS (
            SELECT 1 FROM machine_health_scores s
            WHERE s.event_id = t.event_id AND s.line_id = t.line_id
              AND s.machine_id = t.machine_id AND s.timestamp = t.timestamp
        )
        ORDER BY t.event_id LIMIT 500
    ), context AS (
        SELECT DISTINCT prior.event_id
        FROM pending p
        CROSS JOIN LATERAL (
            SELECT event_id FROM machine_telemetry t
            WHERE t.line_id = p.line_id AND t.machine_id = p.machine_id
              AND (t.timestamp, t.event_id) < (p.timestamp, p.event_id)
              AND t.cycle_time_sec > 0
            ORDER BY t.timestamp DESC, t.event_id DESC LIMIT 4
        ) prior
    )
    SELECT p.*, TRUE AS pending FROM pending p
    UNION ALL
    SELECT t.*, FALSE AS pending FROM machine_telemetry t JOIN context USING (event_id)
    WHERE NOT EXISTS (SELECT 1 FROM pending p WHERE p.event_id = t.event_id)
""")


def process_pending(engine, scorer, streaks):
    raw = pd.read_sql(PENDING, engine)
    if raw.empty:
        return 0
    features = extract_batch_features(raw)
    pending = features.loc[features["pending"]]
    scores = scorer.score(pending)
    save_scores(engine, scores)
    for row in pending.join(scores[["risk_level", "defect_probability"]]).itertuples():
        key = row.line_id, row.machine_id
        streaks[key] = streaks[key] + 1 if row.defect_units else 0
        if row.status_code in (3, 4):
            logging.warning("Unplanned downtime %s event #%s", key, row.event_id)
        if streaks[key] >= 2:
            logging.warning("%s consecutive defective cycles %s event #%s", streaks[key], key, row.event_id)
        if row.risk_level != "NORMAL" or row.defect_probability >= 0.30:
            logging.info("Event #%s %s health=%s quality score=%.4f",
                         row.event_id, key, row.risk_level, row.defect_probability)
    return len(scores)


def monitor_stream():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    engine = create_engine(DB_URI, pool_pre_ping=True)
    scorer = CycleScorer.load()
    streaks = defaultdict(int)
    logging.info("Loaded Isolation Forest, LightGBM and TreeSHAP. Monitoring simulated cycles.")
    while True:
        try:
            if not process_pending(engine, scorer, streaks):
                time.sleep(1)
        except Exception:
            logging.exception("Scoring failed. Retrying unprocessed events")
            time.sleep(3)


if __name__ == "__main__":
    try:
        monitor_stream()
    except KeyboardInterrupt:
        logging.info("Monitor stopped")
