"""
Creates the separate MLflow PostgreSQL database before docker-compose up.
Run this once: python scripts/create_mlflow_db.py
"""
import psycopg2
import os

DB_HOST = os.getenv("POSTGRES_HOST", "localhost")
DB_PORT = int(os.getenv("POSTGRES_PORT", 5432))
DB_USER = os.getenv("POSTGRES_USER", "mlplatform")
DB_PASS = os.getenv("POSTGRES_PASSWORD", "mlplatform")
MLFLOW_DB = os.getenv("POSTGRES_DB", "mlplatform") + "_mlflow"

conn = psycopg2.connect(host=DB_HOST, port=DB_PORT, user=DB_USER, password=DB_PASS, dbname="postgres")
conn.autocommit = True
cur = conn.cursor()
cur.execute(f"SELECT 1 FROM pg_database WHERE datname = '{MLFLOW_DB}'")
if not cur.fetchone():
    cur.execute(f"CREATE DATABASE {MLFLOW_DB}")
    print(f"Created database: {MLFLOW_DB}")
else:
    print(f"Database already exists: {MLFLOW_DB}")
cur.close()
conn.close()
