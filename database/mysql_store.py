"""MySQL data store preserving the application's existing repository API.

Core fields are stored in typed SQL columns; JSON is reserved for optional
legacy metadata. The compatibility API is intentionally limited to operators
used by this repository. Unsupported operators fail rather than silently match.
"""
from __future__ import annotations

from contextlib import contextmanager
from contextvars import ContextVar
from copy import deepcopy
from datetime import datetime, date
from decimal import Decimal
from types import SimpleNamespace
from pathlib import Path
import json
import os
import re
import uuid

ID = "VARCHAR(96) COLLATE utf8mb4_bin"
STR = "VARCHAR(255)"
MONEY = "DECIMAL(18,2)"
INT = "BIGINT"
TIME = "VARCHAR(40)"
# All identifiers are declared here, not interpolated from user input.
COLUMNS = {
    "users": {"email": STR, "name": STR, "role_name": STR, "status": STR, "password": "VARCHAR(512)", "wallet_balance": MONEY, "loyalty_points": INT, "created_at": TIME},
    "categories": {"name": STR, "status": STR, "created_at": TIME},
    "restaurants": {"name": STR, "status": STR, "created_at": TIME},
    "drivers": {"name": STR, "email": STR, "status": STR, "created_at": TIME},
    "foods": {"category_id": ID, "restaurant_id": ID, "name": STR, "price": MONEY, "stock": INT, "status": STR, "created_at": TIME},
    "orders": {"user_id": ID, "order_code": STR, "driver_id": ID, "restaurant_id": ID, "status": STR, "payment_status": STR, "payment_method": STR, "order_type": STR, "subtotal": MONEY,"discount": MONEY,"delivery_fee": MONEY,"total": MONEY,"created_at": TIME},
    "order_items": {"order_id": ID, "food_id": ID, "food_name": STR, "qty": INT, "price": MONEY, "subtotal": MONEY},
    "carts": {"user_id": ID, "created_at": TIME, "updated_at": TIME},
    "favorites": {"user_id": ID, "created_at": TIME, "updated_at": TIME},
    "coupons": {"code": STR, "status": STR, "discount_value": MONEY, "created_at": TIME},
    "payment_webhooks": {"transaction_id": STR, "order_id": ID, "order_code": STR, "amount": MONEY, "status": STR, "created_at": TIME},
    "wallet_transactions": {"user_id": ID, "order_id": ID, "type": STR, "amount": MONEY, "points": INT, "created_at": TIME},
    "wallet_topups": {"user_id": ID, "transaction_id": STR, "merchant_id": STR, "amount_cents": INT, "currency": STR, "status": STR, "created_at": TIME},
    "reviews": {"user_id": ID, "food_id": ID, "order_id": ID, "rating": "DECIMAL(5,2)", "created_at": TIME},
    "notifications": {"user_id": ID, "order_id": ID, "is_read": INT, "created_at": TIME},
    "expenses": {"restaurant_id": ID, "amount": MONEY, "expense_date": TIME, "created_at": TIME},
    "auth_otps": {"email": STR, "user_id": ID, "purpose": STR, "created_at": TIME},
    "password_resets": {"user_id": ID, "created_at": TIME},
    "login_history": {"user_id": ID, "email": STR, "created_at": TIME},
    "order_audit_logs": {"order_id": ID, "actor_id": ID, "created_at": TIME},
    "chat_messages": {"order_id": ID, "sender_id": ID, "target_user_id": ID, "created_at": TIME},
    "banners": {"status": STR, "created_at": TIME},
    "contact_messages": {"email": STR, "created_at": TIME},
    "farm_tasks": {"status": STR, "created_at": TIME},
    "guides": {"title": STR, "status": STR, "created_at": TIME},
    "payout_requests": {"user_id": ID, "status": STR, "amount": MONEY, "created_at": TIME},
    "settings": {},
    "telegram_sales_links": {"token_hash": STR, "expires_epoch": INT, "telegram_user_id": ID, "session_version": STR},
    "telegram_inventory_lots": {"food_id": ID, "lot_code": STR, "expiry_date": TIME, "remaining_qty": INT, "disposed_qty": INT, "cost_per_unit": MONEY, "updated_epoch": INT},
    "delivery_live_locations": {"order_id": ID, "session_id": STR, "latitude": "DECIMAL(10,6)", "longitude": "DECIMAL(10,6)", "accuracy": "DECIMAL(10,1)", "updated_epoch": INT, "expires_epoch": INT},
}
UNIQUE = {"wallet_topups":[("transaction_id",)],"users":[("email",)],"coupons":[("code",)],"orders":[("order_code",)],"payment_webhooks":[("transaction_id",)],"carts":[("user_id",)],"favorites":[("user_id",)]}
INDEX = {"wallet_topups":[("user_id","status")],"telegram_sales_links":[("token_hash",),("telegram_user_id",)],"telegram_inventory_lots":[("food_id",),("expiry_date",)],"delivery_live_locations":[("expires_epoch",),("order_id",)],"foods":[("category_id","status"),("restaurant_id",)],"orders":[("user_id","created_at"),("driver_id","created_at"),("status","created_at")],"order_items":[("order_id",),("food_id",)],"reviews":[("food_id",)],"notifications":[("user_id",)],"wallet_transactions":[("user_id","created_at")],"chat_messages":[("order_id","created_at")]}
# Enforce the most stable relationships; historical product/user references may
# be orphaned by pre-existing deletion workflows and are retained for audit.
FKS={"order_items":[("order_id","orders","CASCADE")],"carts":[("user_id","users","CASCADE")],"favorites":[("user_id","users","CASCADE")]}
CHECKS={"foods":["`stock` >= 0","`price` >= 0"],"order_items":["`qty` > 0"]}
MISSING = object()
_session = ContextVar("mysql_connection", default=None)

def qi(s):
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*",s): raise ValueError("Invalid identifier")
    return "`"+s+"`"

def schema_statements():
    for table,fields in COLUMNS.items():
        parts=[f"`_id` {ID} NOT NULL PRIMARY KEY"]
        required={"order_items":{"order_id","qty"},"carts":{"user_id"},"favorites":{"user_id"}}.get(table,set())
        parts += [f"{qi(k)} {v} "+("NOT NULL" if k in required else "NULL") for k,v in fields.items()]
        parts += ["`extra` JSON NOT NULL", "`present` JSON NOT NULL"]
        for i,cols in enumerate(UNIQUE.get(table,[])):
            parts.append(f"UNIQUE KEY {qi('uq_'+table+'_'+str(i))} ({','.join(map(qi,cols))})")
        for i,cols in enumerate(INDEX.get(table,[])):
            parts.append(f"KEY {qi('ix_'+table+'_'+str(i))} ({','.join(map(qi,cols))})")
        for col,parent,on_delete in FKS.get(table,[]):
            parts.append(f"CONSTRAINT {qi('fk_'+table+'_'+col)} FOREIGN KEY ({qi(col)}) REFERENCES {qi(parent)} (`_id`) ON DELETE {on_delete}")
        for i,expr in enumerate(CHECKS.get(table,[])):
            parts.append(f"CONSTRAINT {qi('ck_'+table+'_'+str(i))} CHECK ({expr})")
        yield f"CREATE TABLE IF NOT EXISTS {qi(table)} (\n  "+",\n  ".join(parts)+"\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    yield f"""CREATE TABLE IF NOT EXISTS cart_items (
      cart_id {ID} NOT NULL, `position` INT NOT NULL, food_id {ID} NOT NULL,
      qty INT NOT NULL CHECK (qty > 0), variation VARCHAR(255) NULL, metadata JSON NOT NULL,
      PRIMARY KEY (cart_id, `position`), KEY ix_cart_food (food_id),
      FOREIGN KEY (cart_id) REFERENCES carts (_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"""
    yield f"""CREATE TABLE IF NOT EXISTS favorite_items (
      favorite_id {ID} NOT NULL, `position` INT NOT NULL, food_id {ID} NOT NULL,
      PRIMARY KEY (favorite_id, `position`), UNIQUE KEY uq_favorite_food (favorite_id, food_id),
      FOREIGN KEY (favorite_id) REFERENCES favorites (_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"""
    yield f"""CREATE TABLE IF NOT EXISTS order_payments (
      order_id {ID} NOT NULL PRIMARY KEY, method VARCHAR(255), status VARCHAR(255),
      amount DECIMAL(18,2), metadata JSON NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders (_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"""

def connect():
    import pymysql
    return pymysql.connect(host=os.getenv("MYSQL_HOST","127.0.0.1"),port=int(os.getenv("MYSQL_PORT","3306")),
        user=os.getenv("MYSQL_USER","kc_store"),password=os.getenv("MYSQL_PASSWORD",""),
        database=os.getenv("MYSQL_DATABASE","kc_store"),charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,autocommit=False,connect_timeout=5,
        read_timeout=30,write_timeout=30,
        **({"ssl":{"ca":os.environ["MYSQL_SSL_CA"]},"ssl_verify_cert":True,"ssl_verify_identity":True} if os.getenv("MYSQL_SSL_CA") else {}))

class SchemaMismatchError(RuntimeError):
    """An existing database does not match this application's MySQL schema."""


def validate_schema(conn, allow_missing=False):
    """Check existing tables without altering or deleting any user data."""
    expected = {table: {"_id", "extra", "present", *fields} for table, fields in COLUMNS.items()}
    expected.update({
        "cart_items": {"cart_id", "position", "food_id", "qty", "variation", "metadata"},
        "favorite_items": {"favorite_id", "position", "food_id"},
        "order_payments": {"order_id", "method", "status", "amount", "metadata"},
    })
    with conn.cursor() as cur:
        cur.execute("SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name, DATA_TYPE AS data_type "
                    "FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE()")
        existing = {}
        for row in cur.fetchall():
            existing.setdefault(row["table_name"], {})[row["column_name"]] = row["data_type"]
    problems = []
    for table, columns in expected.items():
        actual = existing.get(table)
        if actual is None:
            if not allow_missing:
                problems.append(f"{table}: missing table")
            continue
        missing = sorted(columns - actual.keys())
        if missing:
            problems.append(f"{table}: missing {', '.join(missing)}")
        if "_id" in actual and actual["_id"] != "varchar":
            problems.append(f"{table}: _id must be VARCHAR")
    if problems:
        raise SchemaMismatchError(
            "MySQL schema does not match this project. Do not drop or overwrite existing data. "
            "Back up the existing database and use a separate empty database, or migrate its data. "
            + "; ".join(problems[:8])
        )


def ensure_schema():
    c=connect()
    try:
        validate_schema(c, allow_missing=True)
        with c.cursor() as cur:
            for sql in schema_statements(): cur.execute(sql)
        validate_schema(c)
        c.commit()
    finally: c.close()

def ping():
    c=connect()
    try:
        validate_schema(c)
    finally: c.close()

@contextmanager
def connection(write=False):
    existing=_session.get()
    if existing is not None:
        yield existing
        return
    c=connect()
    token=None
    lock="kc_store_write_"+os.getenv("MYSQL_DATABASE","kc_store")[:40]
    acquired=False
    try:
        if write:
            # Serialize legacy read/modify/write workflows until every service
            # is converted to native row-level conditional SQL.
            with c.cursor() as cur:
                cur.execute("SELECT GET_LOCK(%s, 15) AS acquired",(lock,))
                acquired=cur.fetchone()["acquired"]==1
            if not acquired: raise TimeoutError("MySQL write lock unavailable")
            token=_session.set(c)
        yield c
        c.commit()
    except BaseException:
        c.rollback()
        raise
    finally:
        if token is not None: _session.reset(token)
        if acquired:
            try:
                with c.cursor() as cur: cur.execute("SELECT RELEASE_LOCK(%s)",(lock,))
            finally: c.close()
        else: c.close()

def transaction(callback):
    with connection(write=True):
        return callback()

def normalize(val):
    if val.__class__.__name__=="ObjectId": return str(val)
    return val

def json_default(val):
    if isinstance(val,(datetime,date)): return {"__kc_datetime__":val.isoformat()}
    if isinstance(val,Decimal): return float(val)
    if val.__class__.__name__=="ObjectId": return str(val)
    raise TypeError(f"Not JSON serializable: {type(val).__name__}")

def decode_hook(d):
    if set(d)=={"__kc_datetime__"}: return datetime.fromisoformat(d["__kc_datetime__"])
    return d

def dumps(v): return json.dumps(v,ensure_ascii=False,default=json_default,allow_nan=False)
def loads(v): return json.loads(v,object_hook=decode_hook) if isinstance(v,(str,bytes)) else v

def get_path(doc,key):
    cur=doc
    for k in key.split("."):
        if not isinstance(cur,dict) or k not in cur: return MISSING
        cur=cur[k]
    return cur
def set_path(doc,key,value):
    fields=key.split("."); cur=doc
    for k in fields[:-1]:
        if not isinstance(cur.get(k),dict): cur[k]={}
        cur=cur[k]
    cur[fields[-1]]=deepcopy(value)
def unset_path(doc,key):
    parent,_,last=key.rpartition(".")
    cur=get_path(doc,parent) if parent else doc
    if isinstance(cur,dict):cur.pop(last,None)
def equal(a,b):
    a,b=normalize(a),normalize(b)
    if a is MISSING: return b is None
    if isinstance(a,list) and not isinstance(b,list):return any(equal(x,b) for x in a)
    return a==b
def compare(a,b,op):
    if a is MISSING or a is None:return False
    try:
        return {"$gt":lambda:a>b,"$gte":lambda:a>=b,"$lt":lambda:a<b,"$lte":lambda:a<=b}[op]()
    except TypeError:return False
def matches(doc,query):
    for k,v in (query or {}).items():
        if k=="$or":
            if not any(matches(doc,x) for x in v):return False
            continue
        if k=="$and":
            if not all(matches(doc,x) for x in v):return False
            continue
        if k.startswith("$"):raise NotImplementedError(k)
        a=get_path(doc,k)
        if isinstance(v,dict) and any(str(o).startswith("$") for o in v):
            for op,b in v.items():
                if op=="$options":continue
                if op=="$exists": ok=(a is not MISSING)==bool(b)
                elif op=="$ne":ok=not equal(a,b)
                elif op=="$in":ok=any(equal(a,x) for x in b)
                elif op=="$nin":ok=not any(equal(a,x) for x in b)
                elif op in ("$gt","$gte","$lt","$lte"):ok=compare(a,b,op)
                elif op=="$regex":
                    flags=re.I if "i" in v.get("$options","") else 0
                    try:ok=a is not MISSING and a is not None and bool(re.search(b,str(a),flags))
                    except re.error:ok=False
                else:raise NotImplementedError(op)
                if not ok:return False
        elif not equal(a,v):return False
    return True
def apply_update(doc,update,inserting=False):
    d=deepcopy(doc)
    for op,mapping in update.items():
        if op=="$setOnInsert" and not inserting:continue
        for k,v in mapping.items():
            if op in ("$set","$setOnInsert"):set_path(d,k,v)
            elif op=="$inc":
                x=get_path(d,k)
                set_path(d,k,(0 if x is MISSING or x is None else x)+v)
            elif op=="$unset":unset_path(d,k)
            elif op=="$push":
                x=get_path(d,k);set_path(d,k,([] if x is MISSING else list(x))+[v])
            else:raise NotImplementedError(op)
    return d
def projection(doc,proj):
    if not proj:return doc
    includes=[k for k,v in proj.items() if v]
    if includes:
        r={"_id":doc["_id"]} if proj.get("_id",1) and "_id" in doc else {}
        for k in includes:
            v=get_path(doc,k)
            if v is not MISSING:set_path(r,k,v)
        return r
    r=dict(doc)
    for k,v in proj.items():
        if not v:unset_path(r,k)
    return r
def sort_key(doc,k):
    v=get_path(doc,k)
    if v is MISSING or v is None:return (0,"")
    if isinstance(v,(int,float,Decimal)):return (1,float(v))
    return (2,str(v))
class Cursor:
    def __init__(self,rows): self.rows=rows
    def __iter__(self):return iter(self.rows)
    def sort(self,key,direction=1):
        pairs=key if isinstance(key,list) else [(key,direction)]
        for k,d in reversed(pairs):self.rows.sort(key=lambda r:sort_key(r,k),reverse=d<0)
        return self
    def limit(self,n):
        if n:self.rows=self.rows[:abs(n)]
        return self
    def skip(self,n):self.rows=self.rows[n:];return self
    def __getitem__(self,i):return self.rows[i]

class Database:
    @property
    def name(self):return os.getenv("MYSQL_DATABASE","kc_store")
    def __getitem__(self,table):
        if table not in COLUMNS:raise KeyError(table)
        return Collection(table)
    def __getattr__(self,table):
        if table in COLUMNS:return self[table]
        raise AttributeError(table)

class Collection:
    def __init__(self,table):self.table=table; self.fields=COLUMNS[table]
    def _decode(self,row,conn):
        d=loads(row["extra"]); present=loads(row["present"])
        d["_id"]=row["_id"]
        for k in present:
            v=row[k];d[k]=float(v) if isinstance(v,Decimal) else v
        with conn.cursor() as cur:
            if self.table=="carts" and d.pop("__has_cart_items",False):
                cur.execute("SELECT food_id,qty,variation,metadata FROM cart_items WHERE cart_id=%s ORDER BY `position`",(d["_id"],))
                d["items"]=[]
                for item in cur.fetchall():
                    meta=loads(item["metadata"]);meta["food_id"]=item["food_id"];meta["qty"]=item["qty"]
                    if item["variation"] is not None:meta["variation"]=item["variation"]
                    d["items"].append(meta)
            elif self.table=="favorites" and d.pop("__has_favorite_items",False):
                cur.execute("SELECT food_id FROM favorite_items WHERE favorite_id=%s ORDER BY `position`",(d["_id"],))
                d["food_ids"]=[r["food_id"] for r in cur.fetchall()]
            elif self.table=="orders" and d.pop("__has_order_payment",False):
                cur.execute("SELECT metadata FROM order_payments WHERE order_id=%s",(d["_id"],))
                payment=cur.fetchone()
                if payment:d["payment"]=loads(payment["metadata"])
        return d
    def _encode(self,doc):
        d=deepcopy(doc);id=str(d.pop("_id")); fields={k:d.pop(k) for k in self.fields if k in d}
        if self.table=="carts" and "items" in d:d.pop("items");d["__has_cart_items"]=True
        if self.table=="favorites" and "food_ids" in d:d.pop("food_ids");d["__has_favorite_items"]=True
        if self.table=="orders" and isinstance(d.get("payment"),dict):d.pop("payment");d["__has_order_payment"]=True
        # Preserve missing-versus-null behavior for existing API predicates.
        values=[None if fields.get(k) is None else normalize(fields[k]) for k in self.fields]
        return [id,*values,dumps(d),dumps(list(fields))]
    def _candidate(self,query):
        # A conservative SQL prefilter for simple primary/business-key values;
        # complex legacy conditions are checked after reconstructing the row.
        cols={"_id",*self.fields}; clauses=[]; args=[]
        for k,v in (query or {}).items():
            if k in cols and isinstance(v,str) and v:
                clauses.append(qi(k)+" = %s");args.append(v)
        return (" WHERE "+" AND ".join(clauses)) if clauses else "",args
    def _read(self,conn,query):
        clause,args=self._candidate(query)
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM "+qi(self.table)+clause,args)
            raw=cur.fetchall()
        rows=[self._decode(r,conn) for r in raw]
        return [r for r in rows if matches(r,query)]
    def find(self,query=None,projection=None,**kw):
        with connection() as conn:rows=self._read(conn,query or {})
        return Cursor([globals()["projection"](r,projection) for r in rows])
    def find_one(self,query=None,projection=None,sort=None,**kw):
        c=self.find(query,projection)
        if sort:c.sort(sort)
        return next(iter(c),None)
    def count_documents(self,query):return len(list(self.find(query)))
    def _write(self,conn,doc,insert):
        import pymysql
        from pymongo.errors import DuplicateKeyError
        cols=["_id",*self.fields,"extra","present"]; vals=self._encode(doc)
        try:
            with conn.cursor() as cur:
                if insert:
                    cur.execute("INSERT INTO "+qi(self.table)+" ("+",".join(map(qi,cols))+") VALUES ("+",".join(["%s"]*len(cols))+")",vals)
                else:
                    cur.execute("UPDATE "+qi(self.table)+" SET "+",".join(qi(k)+"=%s" for k in cols[1:])+" WHERE `_id`=%s",vals[1:]+[vals[0]])
                if self.table=="carts":
                    cur.execute("DELETE FROM cart_items WHERE cart_id=%s",(vals[0],))
                    for i,item in enumerate(doc.get("items",[]) or []):
                        item=dict(item);food_id=str(item.pop("food_id"));qty=int(item.pop("qty"));variation=item.pop("variation",None)
                        cur.execute("INSERT INTO cart_items (cart_id,`position`,food_id,qty,variation,metadata) VALUES (%s,%s,%s,%s,%s,%s)",(vals[0],i,food_id,qty,variation,dumps(item)))
                if self.table=="favorites":
                    cur.execute("DELETE FROM favorite_items WHERE favorite_id=%s",(vals[0],))
                    for i,food_id in enumerate(dict.fromkeys(doc.get("food_ids",[]) or [])):
                        cur.execute("INSERT INTO favorite_items (favorite_id,`position`,food_id) VALUES (%s,%s,%s)",(vals[0],i,str(food_id)))
                if self.table=="orders":
                    cur.execute("DELETE FROM order_payments WHERE order_id=%s",(vals[0],))
                    payment=doc.get("payment")
                    if isinstance(payment,dict):
                        cur.execute("INSERT INTO order_payments (order_id,method,status,amount,metadata) VALUES (%s,%s,%s,%s,%s)",(vals[0],doc.get("payment_method"),doc.get("payment_status"),payment.get("amount"),dumps(payment)))
        except pymysql.err.IntegrityError as exc:
            if exc.args and exc.args[0]==1062:raise DuplicateKeyError(str(exc)) from exc
            raise
    def insert_one(self,doc,**kw):
        doc=deepcopy(doc);doc["_id"]=str(doc.get("_id") or uuid.uuid4().hex)
        with connection(write=True) as c:self._write(c,doc,True)
        return SimpleNamespace(inserted_id=doc["_id"])
    def insert_many(self,docs,**kw):
        ids=[]
        with connection(write=True):
            for doc in docs:ids.append(self.insert_one(doc).inserted_id)
        return SimpleNamespace(inserted_ids=ids)
    def _update(self,query,update,many=False,upsert=False):
        count=changed=0; inserted=None
        with connection(write=True) as c:
            rows=self._read(c,query)
            for doc in rows if many else rows[:1]:
                count+=1;n=apply_update(doc,update)
                if str(n.get("_id"))!=str(doc["_id"]):raise ValueError("Cannot change primary key")
                if n!=doc:self._write(c,n,False);changed+=1
            if not count and upsert:
                seed={k:v for k,v in query.items() if not k.startswith("$") and not isinstance(v,dict)}
                n=apply_update(seed,update,True);n["_id"]=str(n.get("_id") or uuid.uuid4().hex)
                self._write(c,n,True);inserted=n["_id"]
        return SimpleNamespace(matched_count=count,modified_count=changed,upserted_id=inserted)
    def update_one(self,query,update,upsert=False,**kw):return self._update(query,update,upsert=upsert)
    def update_many(self,query,update,upsert=False,**kw):return self._update(query,update,many=True,upsert=upsert)
    def _delete(self,query,many):
        with connection(write=True) as c:
            rows=self._read(c,query);rows=rows if many else rows[:1]
            with c.cursor() as cur:
                for d in rows:cur.execute("DELETE FROM "+qi(self.table)+" WHERE `_id`=%s",(d["_id"],))
        return SimpleNamespace(deleted_count=len(rows))
    def delete_one(self,query,**kw):return self._delete(query,False)
    def delete_many(self,query,**kw):return self._delete(query,True)
    def create_index(self,*args,**kw):
        # Indexes and uniqueness are declared in the versioned DDL above.
        return None
    def aggregate(self,pipeline):
        rows=list(self.find())
        for stage in pipeline:
            op,value=next(iter(stage.items()))
            if op=="$match":rows=[r for r in rows if matches(r,value)]
            elif op=="$sort":rows=Cursor(rows).sort(list(value.items())).rows
            elif op=="$limit":rows=rows[:value]
            elif op=="$lookup":
                foreign=list(Database()[value["from"]].find())
                for r in rows:r[value["as"]]=[deepcopy(x) for x in foreign if equal(get_path(x,value["foreignField"]),get_path(r,value["localField"]))]
            elif op=="$unwind":
                key=value.lstrip("$"); out=[]
                for r in rows:
                    arr=get_path(r,key)
                    if isinstance(arr,list):
                        for item in arr:
                            n=deepcopy(r);set_path(n,key,item);out.append(n)
                rows=out
            elif op=="$group":
                grouped={}
                def expr(row,x):
                    if x=="$$ROOT":return deepcopy(row)
                    if isinstance(x,str) and x.startswith("$"):
                        v=get_path(row,x[1:]);return None if v is MISSING else v
                    return x
                for row in rows:
                    key=expr(row,value["_id"]);out=grouped.setdefault(key,{"_id":key})
                    for k,v in value.items():
                        if k=="_id":continue
                        fn,arg=next(iter(v.items())); x=expr(row,arg)
                        if fn=="$sum":out[k]=out.get(k,0)+(x or 0)
                        elif fn=="$first":out.setdefault(k,x)
                        elif fn=="$last":out[k]=x
                        else:raise NotImplementedError(fn)
                rows=list(grouped.values())
            else:raise NotImplementedError(op)
        return Cursor(rows)
