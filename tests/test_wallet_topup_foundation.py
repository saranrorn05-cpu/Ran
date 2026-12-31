from dataclasses import replace
import pytest
from fastapi import HTTPException
from utils.wallet_topup import WalletTopUpEngine, PaymentPresentation, BankSettlement
from utils.payway_manual import bank_reference_key


class MockBank:
    merchant_id = "isolated-test-merchant"
    creates = 0
    def create_payment(self, tid, amount, currency):
        self.creates += 1
        self.result = BankSettlement(tid, self.merchant_id, currency, amount, "TEST-BANK-REF-0001", "PENDING")
        return PaymentPresentation(tid, self.merchant_id, currency, amount, "https://qrapi.payway.com.kh/isolated-test")
    def check_payment(self, tid):
        return self.result


def run_test(mongo_db):
    mongo_db.users.insert_many([{"_id":"u","wallet_balance":0},{"_id":"v","wallet_balance":0}])
    gateway = MockBank()
    now = [100]
    svc = WalletTopUpEngine(lambda:mongo_db, lambda fn:fn(), gateway, clock=lambda:now[0])
    intent = svc.start("u","req-test-unique-001",500)
    return svc, gateway, now, intent


def test_gateway_absent_never_creates(mongo_db):
    svc = WalletTopUpEngine(lambda:mongo_db, lambda fn:fn(), None)
    with pytest.raises(HTTPException) as err:
        svc.start("u","req-test-unique-001",500)
    assert err.value.status_code == 503
    assert mongo_db.wallet_topups.count_documents({}) == 0


def test_pending_duplicate_owner_and_paid_once(mongo_db):
    svc, bank, now, intent = run_test(mongo_db)
    iid = intent["_id"]
    assert intent["status"] == "Pending"
    assert svc.start("u","req-test-unique-001",500)["_id"] == iid
    assert bank.creates == 1
    with pytest.raises(HTTPException):
        svc.start("u","req-test-unique-002",500)
    with pytest.raises(HTTPException):
        svc.check("v",iid)
    assert svc.check("u",iid)["status"] == "Pending"
    assert mongo_db.users.find_one({"_id":"u"})["wallet_balance"] == 0
    bank.result = replace(bank.result,status="PAID")
    now[0] += 15
    assert svc.check("u",iid)["status"] == "Paid"
    assert svc.check("u",iid)["status"] == "Paid"
    assert mongo_db.users.find_one({"_id":"u"})["wallet_balance"] == 5.00
    assert mongo_db.wallet_transactions.count_documents({}) == 1


@pytest.mark.parametrize("mismatch",[{"amount_cents":499},{"merchant_id":"wrong"},{"currency":"KHR"},{"transaction_id":"wrong"},{"bank_reference":""}])
def test_bank_mismatch_fails_closed(mongo_db,mismatch):
    svc, bank, _, intent = run_test(mongo_db)
    bank.result = replace(bank.result,status="PAID",**mismatch)
    with pytest.raises(HTTPException):
        svc.check("u",intent["_id"])
    assert mongo_db.users.find_one({"_id":"u"})["wallet_balance"] == 0
    assert mongo_db.wallet_transactions.count_documents({}) == 0


def test_bank_reference_cannot_be_reused_from_order(mongo_db):
    svc, bank, _, intent = run_test(mongo_db)
    bank.result = replace(bank.result,status="PAID")
    mongo_db.payment_webhooks.insert_one({"_id":bank_reference_key(bank.result.bank_reference),"order_id":"prior-order"})
    with pytest.raises(HTTPException):
        svc.check("u",intent["_id"])
    assert mongo_db.users.find_one({"_id":"u"})["wallet_balance"] == 0


def test_provider_outage_leaves_pending(mongo_db):
    svc, bank, _, intent = run_test(mongo_db)
    def timeout(_): raise TimeoutError()
    bank.check_payment = timeout
    with pytest.raises(HTTPException) as err:
        svc.check("u",intent["_id"])
    assert err.value.status_code == 503
    assert mongo_db.wallet_topups.find_one({"_id":intent["_id"]})["status"] == "Pending"
    assert mongo_db.users.find_one({"_id":"u"})["wallet_balance"] == 0
