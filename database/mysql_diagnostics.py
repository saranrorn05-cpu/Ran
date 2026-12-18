"""Classify MySQL setup errors without exposing configuration or raw messages."""
from database.mysql_store import SchemaMismatchError

_ERRORS = {
    1044: "DB_ACCESS_DENIED", 1045: "DB_ACCESS_DENIED", 1698: "DB_ACCESS_DENIED",
    1049: "DB_NOT_FOUND", 1054: "DB_SCHEMA_MISMATCH", 1146: "DB_SCHEMA_MISMATCH",
    2002: "DB_UNREACHABLE", 2003: "DB_UNREACHABLE", 2005: "DB_UNREACHABLE",
    2006: "DB_DISCONNECTED", 2013: "DB_DISCONNECTED",
    2059: "DB_AUTH_PLUGIN", 2061: "DB_AUTH_PLUGIN",
}


def classify_mysql_error(exc: Exception) -> str:
    if isinstance(exc, SchemaMismatchError):
        return "DB_SCHEMA_MISMATCH"
    if isinstance(exc, (ConnectionError, TimeoutError)):
        return "DB_UNREACHABLE"
    number = exc.args[0] if exc.args and isinstance(exc.args[0], int) else None
    return _ERRORS.get(number, "DB_CHECK_FAILED")
