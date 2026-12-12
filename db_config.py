"""Shared database configuration for local Python processes and Compose."""
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import URL

load_dotenv(Path(__file__).with_name(".env"))

DB_URI = os.getenv("DB_URI") or URL.create(
    "postgresql+psycopg2",
    username=os.getenv("POSTGRES_USER", "mfg_user"),
    password=os.getenv("POSTGRES_PASSWORD"),
    host=os.getenv("DB_HOST", "127.0.0.1"),
    port=int(os.getenv("DB_PORT", "5432")),
    database=os.getenv("POSTGRES_DB", "manufacturing_db"),
)
