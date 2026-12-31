import argparse
import sqlite3
from datetime import datetime
from pathlib import Path

from sqlalchemy.engine import make_url

from backend.app.config import get_settings


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a consistent SQLite database backup.")
    parser.add_argument("--directory", default="backend/backups", help="Directory for the backup file.")
    args = parser.parse_args()

    url = make_url(get_settings().database_url)
    if url.drivername != "sqlite" or not url.database or url.database == ":memory:":
        raise SystemExit("This backup command requires a file-backed SQLite DATABASE_URL.")
    source = Path(url.database)
    if not source.is_absolute():
        source = (Path.cwd() / source).resolve()
    if not source.is_file():
        raise SystemExit(f"Database file does not exist: {source}")

    target_dir = Path(args.directory).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / f"studio-{datetime.now():%Y%m%d-%H%M%S}.sqlite3"
    with sqlite3.connect(source) as source_db, sqlite3.connect(target) as backup_db:
        source_db.backup(backup_db)
    print(f"Database backup created: {target}")


if __name__ == "__main__":
    main()
