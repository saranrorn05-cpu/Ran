# Automatic wallet top-up: bank integration readiness

This is an isolated, provider-neutral foundation. It is not an active payment
integration. The direct top-up endpoint remains disabled (HTTP 503). Do not
transfer money for wallet credit until the payment provider is verified.

## Required before activation

1. Resolve the owner's Merchant Portal SMS verification with ABA and confirm
   QR API service activation. Obtain sandbox credentials, then distinct
   production credentials through ABA's secure merchant onboarding. Never
   place secrets in source, browsers, chat, callback data, or logs.
2. Confirm current Generate QR and Check Transaction request/response schemas,
   signing order and merchant identity semantics with ABA. Use only official
   provider endpoints and sandbox first. Sandbox settlements must never
   credit a production wallet. The hosted QR page must be provider-generated.
3. Implement the server-only `VerifiedGateway` adapter and authenticated owner
   endpoints for the engine, with an independently checked merchant-bound
   bank response. A callback or browser success screen is only a signal to
   check the bank, never evidence to grant wallet credit. Do not trust a
   customer-supplied merchant ID, amount, currency, reference, or status.
4. Use the pending intent's server-created transaction ID and locked USD
   cents. A verified settlement must match merchant, transaction, currency,
   amount and unique bank reference. Persist settlement, append-only ledger
   entry and wallet increment in one MySQL transaction. The same bank
   reference may never fund both a PayWay Link order and wallet top-up.
5. In a dedicated test database, verify transaction rollback, concurrent
   checks, duplicate callbacks, wrong amounts/merchant/currency, timeouts,
   retries, expiry/late payment, refunds/reversals, and balance spending.
   Test real provider semantics in sandbox and obtain ABA review before
   enabling live settlement. Never mark pending or unverifiable transactions
   paid, nor generate payment QR from fabricated provider information.

The current test-only gateway validates the workflow; it does not contact ABA.
The existing customer wallet modal is intentionally unavailable while setup
is incomplete. The existing manual PayWay checkout option is unchanged.

Official references:
- https://developer.payway.com.kh/aba-qr-api/overview
- https://developer.payway.com.kh/api-endpoints
- https://www.payway.com.kh/aba-qr-api/
