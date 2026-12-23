import os
import unittest
from unittest.mock import MagicMock, patch
from utils.payway import PayWay, PayWayError

ENV = {
    "MYSQL_DATABASE": "kc_store",
    "PAYWAY_PRODUCTION_MERCHANT_ID": "live-fixture",
    "PAYWAY_PRODUCTION_API_KEY": "fixture-only",
    "PAYWAY_PRODUCTION_ENABLED": "true",
}

class ProductionPayWayConfigTests(unittest.TestCase):
    def test_production_credentials_do_not_enable_sandbox_checkout(self):
        with patch.dict(os.environ, ENV, clear=True):
            self.assertIsNone(PayWay.from_env())
            self.assertIsNotNone(PayWay.from_production_env())

    def test_production_remains_off_without_explicit_gates(self):
        with patch.dict(os.environ, ENV, clear=True):
            for key, value in (
                ("PAYWAY_PRODUCTION_ENABLED", "false"),
                ("PAYWAY_PRODUCTION_API_KEY", ""),
                ("PAYWAY_PRODUCTION_MERCHANT_ID", ""),
                ("MYSQL_DATABASE", ""),
                ("MYSQL_DATABASE", "kc_sandbox"),
                ("PAYWAY_SANDBOX_MERCHANT_ID", ENV["PAYWAY_PRODUCTION_MERCHANT_ID"]),
                ("PAYWAY_SANDBOX_API_KEY", ENV["PAYWAY_PRODUCTION_API_KEY"]),
            ):
                with self.subTest(key=key), patch.dict(os.environ, {key: value}):
                    self.assertIsNone(PayWay.from_production_env())

    def test_production_url_is_fixed_without_sending_bank_requests(self):
        opener = MagicMock()
        response = opener.open.return_value.__enter__.return_value
        response.status = 200
        response.read.return_value = b'{"status":{"code":"00"}}'
        with patch.dict(os.environ, ENV, clear=True), patch("utils.payway.build_opener", return_value=opener):
            client = PayWay.from_production_env()
            self.assertNotIn(ENV["PAYWAY_PRODUCTION_API_KEY"], repr(client))
            client._request("/example", {"id": "fixture"})
        self.assertEqual(opener.open.call_args.args[0].full_url, "https://checkout.payway.com.kh/example")
        with self.assertRaises(PayWayError):
            PayWay("fixture", "key", "other")
