from datetime import datetime
from database.mysql_store import matches, apply_update, dumps, loads, schema_statements, projection

def test_match_and_updates():
    doc={"_id":"x","stock":3,"status":"Active","payment":{"status":"Pending"}}
    assert matches(doc,{"stock":{"$gte":2},"$or":[{"status":{"$regex":"active","$options":"i"}},{"missing":{"$exists":True}}]})
    changed=apply_update(doc,{"$inc":{"stock":-2},"$set":{"payment.status":"Paid"},"$push":{"logs":{"type":"update"}}})
    assert changed["stock"]==1 and changed["payment"]["status"]=="Paid" and doc["stock"]==3
    assert changed["logs"]==[{"type":"update"}]
    assert matches(changed,{"missing":None,"other":{"$exists":False}})
    assert projection(changed,{"stock":1})=={"_id":"x","stock":1}

def test_dates_and_schema():
    now=datetime.now()
    assert loads(dumps({"time":now,"name":"ម្ហូប"}))=={"time":now,"name":"ម្ហូប"}
    ddl="\n".join(schema_statements())
    assert "ENGINE=InnoDB" in ddl
    assert "DECIMAL(18,2)" in ddl
    assert "FOREIGN KEY" in ddl and "cart_items" in ddl
    assert "PRAGMA" not in ddl and "AUTOINCREMENT" not in ddl

def test_schema_file_matches_runtime():
    from pathlib import Path
    raw=(Path(__file__).resolve().parents[1]/"database/migrations/schema.sql").read_text()
    assert raw.splitlines()[1:]==(";\n\n".join(schema_statements())+";\n").splitlines()


def test_schema_validation_preserves_legacy_data():
    from database.mysql_store import SchemaMismatchError, validate_schema

    class Cursor:
        def __init__(self, rows):
            self.rows = rows
        def __enter__(self):
            return self
        def __exit__(self, *args):
            pass
        def execute(self, sql):
            assert "INFORMATION_SCHEMA.COLUMNS" in sql
        def fetchall(self):
            return self.rows

    class Conn:
        def __init__(self, rows):
            self.rows = rows
        def cursor(self):
            return Cursor(self.rows)

    validate_schema(Conn([]), allow_missing=True)
    try:
        validate_schema(Conn([{"table_name": "users", "column_name": "id", "data_type": "int"}]), allow_missing=True)
    except SchemaMismatchError as exc:
        assert "users: missing" in str(exc)
        assert "Do not drop" in str(exc)
    else:
        raise AssertionError("Legacy integer-ID schema was accepted")
