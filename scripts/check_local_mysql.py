"""Read-only MySQL diagnostic for local developers; no data is changed."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def main():
    try:
        # Use the same project .env and process-environment precedence as FastAPI.
        import config  # noqa: F401
        from database.mysql_store import SchemaMismatchError, connect, validate_schema
    except ModuleNotFoundError:
        print("Missing Python dependency. Run: python -m pip install -r requirements.txt")
        return 1

    try:
        conn = connect()
        try:
            validate_schema(conn, allow_missing=True)
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) AS n FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE()")
                print("MySQL connection OK. Existing tables:", cur.fetchone()["n"])
            print("Existing application tables are compatible. Missing tables will be created at app startup.")
        finally:
            conn.close()
    except ModuleNotFoundError:
        print("Missing Python dependency. Run: python -m pip install -r requirements.txt")
        return 1
    except SchemaMismatchError as exc:
        print(exc)
        return 1
    except Exception as exc:
        code = exc.args[0] if exc.args and isinstance(exc.args[0], int) else None
        hints = {
            1044: "Check database user privileges.",
            1045: "Check MYSQL_USER and MYSQL_PASSWORD in .env.",
            1049: "Create the database specified by MYSQL_DATABASE in phpMyAdmin (do not drop an existing database).",
            2003: "Start MySQL and check MYSQL_HOST and MYSQL_PORT in .env.",
        }
        print("MySQL connection failed.", hints.get(code, "Check local MySQL service and MYSQL_* values in .env."), f"(Error {code or type(exc).__name__})")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
