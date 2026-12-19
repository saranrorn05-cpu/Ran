import base64
import hashlib
import hmac
import os
import unittest
from unittest.mock import MagicMock, patch

from utils.payway import PayWay, PayWayError, usd

TXN = "1234567890abcde12345"
PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n").decode()
ENV = {
    "MYSQL_DATABASE": "kc_payway_sandbox",
    "PAYWAY_SANDBOX_ENABLED": "true",
    "PAYWAY_SANDBOX_MERCHANT_ID": "merchant123",
    "PAYWAY_SANDBOX_API_KEY": "key-for-test-fixtures-only",
}

class TestPayWaySandbox(unittest.TestCase):
    def setUp(self):
        self.client = PayWay(ENV["PAYWAY_SANDBOX_MERCHANT_ID"], ENV["PAYWAY_SANDBOX_API_KEY"])
        self.result = {"status": {"code": "00", "tran_id": TXN}, "data": {
            "payment_status_code": 0, "payment_status": "APPROVED",
            "payment_currency": "USD", "payment_amount": 38.25, "refund_amount": 0,
        }}

    def test_sandbox_is_opt_in_and_uses_separate_database(self):
        with patch.dict(os.environ, ENV, clear=True):
            self.assertIsNotNone(PayWay.from_env())
            for key, changed in (
                ("MYSQL_DATABASE", "kc_store"), ("PAYWAY_SANDBOX_ENABLED", "false"),
                ("PAYWAY_SANDBOX_API_KEY", ""), ("PAYWAY_SANDBOX_MERCHANT_ID", ""),
            ):
                with self.subTest(key=key), patch.dict(os.environ, {key: changed}):
                    self.assertIsNone(PayWay.from_env())

    def test_generation_signs_order_total_and_uses_khqr(self):
        qr = {"status": {"code": "0"}, "currency": "USD", "amount": 38.25, "qrImage": PNG}
        with patch.object(PayWay, "timestamp", return_value="20261218073000"), patch.object(PayWay, "_request", return_value=qr) as request:
            self.assertEqual(self.client.generate_qr(TXN, "38.25"), PNG)
            path, body = request.call_args.args
        self.assertTrue(path.endswith("/generate-qr"))
        joined = "20261218073000" + "merchant123" + TXN + "38.25purchaseabapay_khqrUSD10"
        expected = base64.b64encode(hmac.new(ENV["PAYWAY_SANDBOX_API_KEY"].encode(), joined.encode(), hashlib.sha512).digest()).decode()
        self.assertEqual(body["hash"], expected)
        self.assertEqual(body["amount"], "38.25")
        self.assertNotIn(ENV["PAYWAY_SANDBOX_API_KEY"], str(body))

    def test_qr_amount_mismatch_fails(self):
        reply = {"status": {"code": "0"}, "currency": "USD", "amount": 0.01, "qrImage": PNG}
        with patch.object(PayWay, "_request", return_value=reply):
            with self.assertRaises(PayWayError):
                self.client.generate_qr(TXN, "38.25")

    def test_wrong_image_type_fails(self):
        reply = {"status": {"code": "0"}, "currency": "USD", "amount": 38.25, "qrImage": "data:image/svg+xml;base64,AA=="}
        with patch.object(PayWay, "_request", return_value=reply):
            with self.assertRaises(PayWayError):
                self.client.generate_qr(TXN, "38.25")

    def test_verified_approval(self):
        with patch.object(PayWay, "_request", return_value=self.result):
            self.assertTrue(self.client.confirmed(TXN, "38.25"))

    def test_pending_and_preauth_never_pass(self):
        with patch.object(PayWay, "_request", return_value=self.result):
            for state in ("PENDING", "PRE-AUTH", "REFUNDED"):
                self.result["data"]["payment_status"] = state
                self.assertFalse(self.client.confirmed(TXN, 38.25))

    def test_wrong_amount_or_currency_or_reference_fails(self):
        import copy
        for section, key, value in (
            ("data", "payment_amount", "38.24"),
            ("data", "payment_currency", "KHR"),
            ("status", "tran_id", "0123456789abcdef1234"),
            ("data", "refund_amount", 10),
        ):
            fake = copy.deepcopy(self.result)
            fake[section][key] = value
            with patch.object(PayWay, "_request", return_value=fake), self.assertRaises(PayWayError):
                self.client.confirmed(TXN, "38.25")

    def test_transport_returns_json_from_fixed_sandbox(self):
        opener = MagicMock()
        responder = opener.open.return_value.__enter__.return_value
        responder.status = 200
        responder.read.return_value = b'{"status":{"code":"00"}}'
        with patch("utils.payway.build_opener", return_value=opener):
            self.assertEqual(self.client._request("/t", {"id":"fixture"}), {"status":{"code":"00"}})
        request = opener.open.call_args.args[0]
        self.assertEqual(request.full_url, "https://checkout-sandbox.payway.com.kh/t")
        self.assertEqual(request.get_method(), "POST")

    def test_bad_amounts(self):
        for value in (0, -1, "NaN", "Infinity", "38.251", "100000.00", None):
            with self.subTest(value=value), self.assertRaises(PayWayError):
                usd(value)

if __name__ == "__main__":
    unittest.main()
