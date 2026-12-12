"""Fit on past simulated telemetry and report a chronological holdout separately."""
import json
import logging
from datetime import datetime, timezone

import joblib
import pandas as pd
from sqlalchemy import create_engine

import db_config
from ml.artifacts import training_dir
from ml.feature_engineering import FEATURE_COLUMNS, extract_batch_features
from ml.model_anomaly import MachineHealthAnomalyModel
from ml.model_quality import PredictiveQualityModel
from ml.scoring import CycleScorer, save_scores


def split_cycles(raw):
    cycles = extract_batch_features(raw).dropna(subset=FEATURE_COLUMNS).reset_index(drop=True)
    if len(cycles) < 100:
        return None
    # Keep simultaneous readings on the same side of the split.
    cutoff = cycles.iloc[int(len(cycles) * 0.8)]["timestamp"]
    train = cycles.loc[cycles["timestamp"] < cutoff]
    validation = cycles.loc[cycles["timestamp"] >= cutoff]
    if (train["defect_units"] > 0).nunique() < 2 or (train["status_code"] == 1).sum() < 2:
        return None
    return train, validation


def run_training_pipeline():
    engine = create_engine(db_config.DB_URI)
    raw = pd.read_sql("""
        SELECT * FROM machine_telemetry
        WHERE cycle_time_sec > 0 ORDER BY timestamp, event_id
    """, engine)
    split = split_cycles(raw)
    if split is None:
        logging.warning("Need 100+ valid cycles and both classes in the training period")
        return False

    train, validation = split
    anomaly = MachineHealthAnomalyModel(contamination=0.03, random_state=42)
    anomaly.fit(train.loc[train["status_code"] == 1, FEATURE_COLUMNS])
    quality = PredictiveQualityModel(random_state=42)
    train_metrics = quality.fit(train[FEATURE_COLUMNS], (train["defect_units"] > 0).astype(int))
    validation_metrics = quality.evaluate(
        validation[FEATURE_COLUMNS], (validation["defect_units"] > 0).astype(int)
    )
    metadata = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "total_samples": len(train) + len(validation),
        "feature_columns": FEATURE_COLUMNS,
        "evaluation": "Chronological holdout on simulated cycles",
        "validation_start": validation["timestamp"].min().isoformat(),
        "threshold": quality.decision_threshold,
        "training_metrics": train_metrics,
        "validation_metrics": validation_metrics,
        "feature_importance": quality.get_feature_importances(),
    }
    recent = pd.concat([train, validation]).groupby(["line_id", "machine_id"]).tail(20)
    scores = CycleScorer(anomaly, quality).score(recent)
    save_scores(engine, scores)
    folder = training_dir()
    folder.mkdir(parents=True, exist_ok=True)
    joblib.dump(anomaly, folder / "anomaly_isolation_forest.joblib")
    joblib.dump(quality, folder / "quality_lightgbm.joblib")
    (folder / "model_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    logging.info("Held-out metrics: %s", validation_metrics)
    return True


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    raise SystemExit(0 if run_training_pipeline() else 1)
