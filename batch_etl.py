import logging
from datetime import datetime
from pathlib import Path

from sqlalchemy import create_engine, text

from db_config import DB_URI

# ตั้งค่า Logging บนหน้าจอ Console
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)

engine = create_engine(DB_URI, pool_size=10, max_overflow=20, pool_recycle=1800, pool_pre_ping=True)
ETL_QUERY = text(Path(__file__).with_name("populate_datamart.sql").read_text(encoding="utf-8"))


def run_batch_etl(db_engine=engine):
    pipeline_name = "hourly_oee_batch_aggregation"
    start_time = datetime.now()

    log_query = text("""
    INSERT INTO pipeline_execution_logs (pipeline_name, start_time, end_time, status, rows_processed, error_message)
    VALUES (:p_name, :s_time, :e_time, :status, :rows, :err);
    """)

    try:
        with db_engine.begin() as conn:
            result = conn.execute(ETL_QUERY)
            rows_affected = result.rowcount
            end_time = datetime.now()

            # บันทึกสถานะ SUCCESS ลง Logs
            conn.execute(log_query, {
                "p_name": pipeline_name,
                "s_time": start_time,
                "e_time": end_time,
                "status": "SUCCESS",
                "rows": rows_affected,
                "err": None
            })

        logging.info(f"Pipeline executed successfully. Processed/Upserted {rows_affected} records.")
        logging.info(f"Execution time: {(end_time - start_time).total_seconds():.2f} seconds.")

        return {
            "status": "SUCCESS",
            "message": f"Aggregated {rows_affected} hourly machine summaries",
            "rows_affected": rows_affected,
            "duration_sec": round((end_time - start_time).total_seconds(), 3),
        }

    except Exception as e:
        end_time = datetime.now()
        logging.error(f"Pipeline failed: {str(e)}")

        # บันทึกสถานะ FAILED ลง Logs
        try:
            with db_engine.begin() as conn:
                conn.execute(log_query, {
                    "p_name": pipeline_name,
                    "s_time": start_time,
                    "e_time": end_time,
                    "status": "FAILED",
                    "rows": 0,
                    "err": str(e)
                })
        except Exception as log_err:
            logging.error(f"Failed to write error log: {str(log_err)}")

        raise

if __name__ == "__main__":
    run_batch_etl()
