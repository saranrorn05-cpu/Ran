"""One-way, read-only legacy MongoDB export into an EMPTY MySQL database.

Run against a backed-up, quiesced source. No source rows are deleted or changed.
Set MONGO_URL/MONGO_DB_NAME and MYSQL_* in the environment. Never print data.
"""
import argparse
import os
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dotenv import load_dotenv
load_dotenv()
from pymongo import MongoClient
from database.mysql_store import COLUMNS, Database, ensure_schema, transaction

def migrate():
    if not os.getenv("MONGO_URL"):
        raise SystemExit("Set the explicit legacy MONGO_URL first.")
    client = MongoClient(os.environ["MONGO_URL"], serverSelectionTimeoutMS=5000)
    source = client[os.getenv("MONGO_DB_NAME", "DeliverySystem")]
    target = Database()
    ensure_schema()
    def work():
        if any(target[t].count_documents({}) for t in COLUMNS):
            raise RuntimeError("Destination is not empty; refusing to overwrite any data.")
        missing = set(source.list_collection_names()) - set(COLUMNS)
        if missing:
            raise RuntimeError("Unmapped collections require review: " + ", ".join(sorted(missing)))
        counts = {}
        for table in COLUMNS:
            n=0
            for doc in source[table].find({}):
                target[table].insert_one(doc)
                n+=1
            if target[table].count_documents({}) != n:
                raise RuntimeError("Count mismatch: "+table)
            counts[table]=n
        return counts
    try:
        counts=transaction(work)
        for table,n in counts.items(): print(f"{table}: {n} imported")
    finally: client.close()

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--confirm-empty-target",action="store_true",required=True)
    parser.parse_args()
    migrate()
