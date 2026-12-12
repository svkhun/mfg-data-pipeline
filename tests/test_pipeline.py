"""Unit checks plus opt-in integration against a unique temporary PostgreSQL schema."""
import json
import logging
import os
import random
import socket
import tempfile
import threading
import time
import unittest
import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pandas as pd
from sqlalchemy import create_engine, make_url, text

from ml.feature_engineering import FEATURE_COLUMNS, extract_batch_features, extract_single_event_features
from simulator import generate_telemetry_record, new_wear_state, send_records


def sample_cycles(n):
    rng = random.Random(42)
    wear = new_wear_state(rng)
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    return [
        generate_telemetry_record(f"LINE_0{i % 2 + 1}", "CNC_A",
                                  start + timedelta(seconds=i // 2), rng, wear)
        for i in range(n)
    ]


class Features(unittest.TestCase):
    def test_machine_windows_and_online_parity(self):
        raw = sample_cycles(20)
        batch = extract_batch_features(pd.DataFrame(raw))
        for i in (0, 1, 7, 18):
            online = extract_single_event_features(raw[i], raw[i % 2:i:2])
            pd.testing.assert_frame_equal(batch.loc[[i], FEATURE_COLUMNS].reset_index(drop=True), online)

    def test_chronological_split_preserves_ties(self):
        from ml.train_models import split_cycles
        raw = pd.DataFrame(sample_cycles(204))
        raw.loc[0, "defect_units"] = 1
        raw.loc[2::4, "machine_id"] = "ROBOT_ARM"
        train, valid = split_cycles(raw.sample(frac=1, random_state=42))
        self.assertLess(train.timestamp.max(), valid.timestamp.min())
        self.assertEqual(len(train) + len(valid), len(raw))
        self.assertIsNone(split_cycles(raw.assign(defect_units=0)))


@unittest.skipUnless(os.getenv("TEST_DB_URI"), "Set TEST_DB_URI to run PostgreSQL integration")
class Pipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import uvicorn
        logging.disable(logging.WARNING)
        cls.addClassCleanup(logging.disable, logging.NOTSET)
        url = make_url(os.environ["TEST_DB_URI"])
        admin = create_engine(url)
        schema = "mfg_test_" + uuid.uuid4().hex
        with admin.begin() as conn:
            conn.execute(text(f"CREATE SCHEMA {schema}"))

        def cleanup():
            with admin.begin() as conn:
                conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
            admin.dispose()

        cls.addClassCleanup(cleanup)
        scoped = url.update_query_dict({"options": f"-csearch_path={schema}"})
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        env = patch.dict(os.environ, {
            "MFG_MODELS_DIR": folder.name,
            "DB_URI": scoped.render_as_string(hide_password=False),
        })
        env.start()
        cls.addClassCleanup(env.stop)
        import db_config
        uri = patch.object(db_config, "DB_URI", scoped)
        uri.start()
        cls.addClassCleanup(uri.stop)
        from backend import database as db
        from backend.main import app
        from ml.scoring import CycleScorer
        cls.engine = db.engine
        cls.scorer = CycleScorer.load()
        with cls.engine.begin() as conn:
            if conn.scalar(text("SELECT current_schema()")) != schema:
                raise RuntimeError("Test schema isolation failed")
            for _ in range(2):
                for name in ("init_db.sql", "migrations/002_add_sensor_telemetry.sql",
                             "create_datamart.sql", "create_logs_table.sql"):
                    conn.execute(text(Path(name).read_text(encoding="utf-8")))
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        cls.base = f"http://127.0.0.1:{sock.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()

        def shutdown():
            server.should_exit = True
            thread.join(5)
            cls.engine.dispose()

        cls.addClassCleanup(shutdown)
        for _ in range(100):
            if server.started:
                return
            time.sleep(0.05)
        raise RuntimeError("FastAPI startup failed")

    def api(self, path, method="GET"):
        with urlopen(Request(self.base + "/api/" + path, method=method), timeout=60) as response:
            return json.load(response)

    def setUp(self):
        self.api("system/reset-all", "POST")

    def test_readiness_validation_and_empty_state(self):
        self.assertEqual(self.api("health")["status"], "ok")
        self.assertEqual(self.api("kpi/summary")["active_machines_count"], 0)
        with self.assertRaises(HTTPError) as error:
            send_records(self.base, [{**sample_cycles(1)[0], "cycle_time_sec": -1}])
        error.exception.close()
        self.assertEqual(error.exception.code, 422)
        self.assertEqual(self.api("telemetry/recent"), [])
        with self.assertRaises(HTTPError) as error:
            self.api("ml/retrain", "POST")
        error.exception.close()
        self.assertEqual(error.exception.code, 400)

    def test_hourly_math_and_retry(self):
        event = sample_cycles(1)[0]
        running = dict(event, cycle_time_sec=30, status_code=1, good_units=1, defect_units=1)
        stopped = dict(event, cycle_time_sec=10, status_code=3, good_units=0, defect_units=0)
        send_records(self.base, [running, stopped, dict(stopped, line_id="LINE_02")])
        for _ in range(2):
            self.assertEqual(self.api("etl/trigger", "POST")["rows_affected"], 2)
        first, second = self.api("oee/hourly")
        self.assertEqual([first[k + "_pct"] for k in ("availability", "performance", "quality", "oee")],
                         [75, 80, 50, 30])
        self.assertEqual(second["performance_pct"], 0)
        self.assertEqual(self.api("kpi/summary?line_id=LINE_01")["plant_oee_pct"], 30)
        self.assertEqual(len(self.api("logs")), 2)

    def test_history_and_scoring(self):
        from stream_monitor import process_pending
        response = self.api("demo/seed-history?hours=8&seed=42", "POST")
        self.assertEqual(response["hours_covered"], 8)
        self.assertEqual(len(self.api("oee/hourly")), 48)
        self.assertTrue(any(0 < r["performance_pct"] < 100 for r in self.api("oee/hourly")))
        recent = self.api("telemetry/recent")
        self.assertTrue(all(datetime.fromisoformat(r["timestamp"]) < datetime.now(timezone.utc) for r in recent))
        self.assertGreater(len({r["bearing_temp_c"] for r in recent}), 1)
        streaks = defaultdict(int)
        counts = [process_pending(self.engine, self.scorer, streaks) for _ in range(3)]
        self.assertEqual(counts, [500, 460, 0])
        self.assertEqual(len(self.api("ml/health-summary")), 6)
        self.assertTrue(any(row["top_feature_value"] is not None for row in self.api("telemetry/recent")))
        self.api("telemetry", "DELETE")
        self.assertEqual(self.api("ml/health-summary"), [])

    def test_websocket_and_delayed_score(self):
        from stream_monitor import process_pending
        from websockets.sync.client import connect
        with connect(self.base.replace("http:", "ws:") + "/api/ws/telemetry") as ws:
            self.assertEqual(json.loads(ws.recv(timeout=5))["type"], "INITIAL_SNAPSHOT")
            event = dict(sample_cycles(1)[0], vibration_rms=12.3, cycle_time_sec=44.0)
            send_records(self.base, [event])

            def wait_for(kind):
                for _ in range(15):
                    message = json.loads(ws.recv(timeout=5))
                    if message["type"] == kind:
                        return message
                self.fail(f"No {kind} received")

            self.assertEqual(wait_for("NEW_TELEMETRY")["events"][0]["vibration_rms"], 12.3)
            self.assertEqual(process_pending(self.engine, self.scorer, defaultdict(int)), 1)
            scored = wait_for("ML_HEALTH_UPDATE")["events"][0]
            self.assertIsNotNone(scored["health_index"])
            self.assertIsNotNone(scored["top_root_cause"])
            send_records(self.base, [dict(event, timestamp=event["timestamp"] + timedelta(seconds=5))])
            machine = self.api("machines/status")[0]
            self.assertIsNone(machine["health_index"])
            self.assertEqual(machine["recent_history"][1]["top_feature_value"], scored["top_feature_value"])
            wait_for("NEW_TELEMETRY")
            self.api("telemetry", "DELETE")
            wait_for("TELEMETRY_CLEARED")
            send_records(self.base, [event, event])
            self.assertEqual([e["event_id"] for e in wait_for("NEW_TELEMETRY")["events"]], [1, 2])

    def test_training_uses_held_out_cycles(self):
        raw = sample_cycles(500)
        for i, record in enumerate(raw):
            record.update(status_code=1, good_units=1, defect_units=int(i % 15 == 0))
        send_records(self.base, raw)
        self.api("ml/retrain", "POST")
        metadata = self.api("ml/metadata")
        self.assertEqual(metadata["training_metrics"]["pos_samples"], 27)
        self.assertEqual(metadata["validation_metrics"]["pos_samples"], 7)
        self.assertEqual(metadata["validation_metrics"]["neg_samples"], 93)
