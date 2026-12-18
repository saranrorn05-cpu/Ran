"""Real MySQL integration tests, opt in only for a dedicated test database."""
import os
import uuid
import pytest
from database.mysql_store import Database, ensure_schema, transaction, connection
from pymongo.errors import DuplicateKeyError

@pytest.fixture
def sql_db():
    if os.getenv("MYSQL_TEST_ENABLE")!="1":
        pytest.skip("Set MYSQL_TEST_ENABLE=1 for a dedicated MySQL server")
    if os.getenv("MYSQL_DATABASE")!="kc_store_test":
        pytest.fail("Integration tests require MYSQL_DATABASE=kc_store_test")
    ensure_schema()
    return Database()

@pytest.mark.integration
def test_transaction_rolls_back_and_unique_email(sql_db):
    key=uuid.uuid4().hex
    email=key+"@example.test"
    def bad():
        sql_db.users.insert_one({"_id":key,"email":email,"name":"Test"})
        raise RuntimeError("simulated failure")
    with pytest.raises(RuntimeError):transaction(bad)
    assert sql_db.users.find_one({"_id":key}) is None
    try:
        sql_db.users.insert_one({"_id":key,"email":email,"name":"Test"})
        with pytest.raises(DuplicateKeyError):
            sql_db.users.insert_one({"email":email})
        assert sql_db.users.find_one({"_id":key})["name"]=="Test"
    finally:sql_db.users.delete_one({"_id":key})

@pytest.mark.integration
def test_relational_order_and_cart(sql_db):
    key=uuid.uuid4().hex
    try:
        sql_db.users.insert_one({"_id":key,"email":key+"@example.test"})
        sql_db.foods.insert_one({"_id":key,"name":"Test meal","price":3.25,"stock":2})
        sql_db.carts.insert_one({"_id":key,"user_id":key,"items":[{"food_id":key,"qty":1,"options":{"size":"S"}}]})
        assert sql_db.carts.find_one({"_id":key})["items"][0]["qty"]==1
        def checkout():
            sql_db.orders.insert_one({"_id":key,"user_id":key,"order_code":key,"total":3.25,"payment_status":"Pending","payment":{"amount":3.25}})
            sql_db.order_items.insert_one({"_id":key,"order_id":key,"food_id":key,"qty":1,"price":3.25,"subtotal":3.25})
            sql_db.foods.update_one({"_id":key},{"$inc":{"stock":-1}})
        transaction(checkout)
        assert sql_db.foods.find_one({"_id":key})["stock"]==1
        assert sql_db.orders.find_one({"_id":key})["payment"]["amount"]==3.25
        with connection() as c:
            with c.cursor() as cur:
                cur.execute("SELECT qty FROM cart_items WHERE cart_id=%s",(key,))
                assert cur.fetchone()["qty"]==1
                cur.execute("SELECT subtotal FROM order_items WHERE _id=%s",(key,))
                assert float(cur.fetchone()["subtotal"])==3.25
    finally:
        sql_db.orders.delete_one({"_id":key})
        sql_db.carts.delete_one({"_id":key})
        sql_db.foods.delete_one({"_id":key})
        sql_db.users.delete_one({"_id":key})
