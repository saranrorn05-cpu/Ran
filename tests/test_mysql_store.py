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
