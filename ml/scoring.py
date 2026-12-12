"""Shared batch inference and event-bound persistence for training and monitoring."""
import logging

import joblib
import numpy as np
import pandas as pd
from sqlalchemy import text

from ml.artifacts import active_models_dir
from ml.feature_engineering import FEATURE_COLUMNS
from ml.xai_engine import RootCauseExplainer


class CycleScorer:
    def __init__(self, anomaly, quality):
        self.anomaly = anomaly
        self.quality = quality
        self.explainer = RootCauseExplainer(quality)

    @classmethod
    def load(cls):
        folder = active_models_dir()
        return cls(joblib.load(folder / "anomaly_isolation_forest.joblib"),
                   joblib.load(folder / "quality_lightgbm.joblib"))

    def score(self, cycles):
        features = cycles[FEATURE_COLUMNS].astype(float)
        scores = cycles[["timestamp", "line_id", "machine_id", "event_id"]].copy()
        health, raw, risk = self.anomaly.score_batch(features)
        probability = self.quality.model.predict_proba(features)[:, 1]
        scores["health_index"] = health
        scores["anomaly_score"] = raw
        scores["risk_level"] = risk
        scores["defect_probability"] = probability.round(4)
        scores["top_root_cause"] = None
        scores["root_cause_impact"] = None
        scores["top_feature_value"] = None

        # Explain the quality model only. Preserve the sign in raw log-odds units.
        flagged = features.loc[(risk != "NORMAL") | (probability >= 0.30)]
        if not flagged.empty:
            try:
                values = self.explainer.contributions(flagged)
                columns = np.abs(values).argmax(axis=1)
                rows = np.arange(len(flagged))
                impacts = values[rows, columns].round(4)
                mask = impacts != 0
                idx = flagged.index[mask]
                scores.loc[idx, "top_root_cause"] = flagged.columns.to_numpy()[columns[mask]]
                scores.loc[idx, "root_cause_impact"] = impacts[mask]
                scores.loc[idx, "top_feature_value"] = flagged.to_numpy()[rows, columns][mask]
            except Exception:
                logging.exception("TreeSHAP unavailable. Saving scores without attribution")
        return scores


def save_scores(engine, scores: pd.DataFrame):
    # If telemetry was cleared while scoring, do not attach a result to a reused ID.
    insert = text("""
        INSERT INTO machine_health_scores (
            timestamp, line_id, machine_id, event_id, health_index, anomaly_score,
            defect_probability, risk_level, top_root_cause, root_cause_impact, top_feature_value
        )
        SELECT timestamp, line_id, machine_id, event_id, :health_index, :anomaly_score,
               :defect_probability, :risk_level, :top_root_cause, :root_cause_impact, :top_feature_value
        FROM machine_telemetry
        WHERE event_id = :event_id AND line_id = :line_id AND machine_id = :machine_id
          AND timestamp = :timestamp
    """)
    if not scores.empty:
        with engine.begin() as conn:
            conn.execute(insert, scores.to_dict(orient="records"))
