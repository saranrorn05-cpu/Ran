# Ran — Online Food Ordering & Delivery System

Professional online food ordering, delivery, and restaurant management system built with FastAPI, MySQL, HTML/CSS, and vanilla JavaScript.

This repository includes customer ordering, admin management, restaurant menu/order handling, delivery workflow, reviews, reporting, Telegram notifications, email delivery status, wallet/loyalty points, promo codes, banner management, and Bakong/QR payment flow.

Customer cart and favorites are stored in MySQL for logged-in users, with localStorage kept as a guest fallback and offline browser cache.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML, CSS, JavaScript, Jinja2 |
| Backend | Python, FastAPI, Uvicorn |
| Database | MySQL 8.4, PyMySQL |
| Real-time updates | WebSocket |
| Payments | Bakong KHQR and QR payments |
| Deployment | Docker Compose |
| Testing | pytest |

## Run With Docker

### 1. Clone the repository

```powershell
git clone https://github.com/saranrorn05-cpu/Ran.git
cd Ran
```

### 2. Configure environment variables

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Update `.env` with your local settings and a unique `AUTH_SECRET` before starting.

### 3. Start the application

```powershell
docker compose up -d --build
```

### 4. Open the application

| Portal | Local URL |
| --- | --- |
| Customer site | [Open storefront](http://127.0.0.1:8001/) |
| Admin dashboard | [Open dashboard](http://127.0.0.1:8001/dashboard) |
| Restaurant dashboard | [Open restaurant](http://127.0.0.1:8001/restaurant/dashboard) |
| Delivery dashboard | [Open delivery orders](http://127.0.0.1:8001/delivery/orders) |
| API documentation | [Swagger UI](http://127.0.0.1:8001/docs) |

## Demo Accounts

After seeding a fresh database, use these local demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@example.com` | `admin123` |
| Staff | `staff@example.com` | `staff123` |
| Restaurant | `restaurant@example.com` | `restaurant123` |
| Customer | `customer@example.com` | `customer123` |
| Delivery | `delivery@example.com` | `delivery123` |

> Demo credentials are for local testing only. Do not use them in production.

## Main Features

- Customer storefront with food browsing, search, cart, favorites, checkout, order history, reviews, and account profile.
- Admin dashboard for food, categories, orders, delivery failures, users, staff activity, reviews, reports, promo codes, and homepage banners.
- Restaurant and delivery dashboards with role-based workflow screens.
- Order lifecycle with stock deduction, cancellation policy, delivery failure handling, notifications, and audit history.
- Payments through Bakong KHQR, Pay on Delivery QR, wallet balance, and loyalty points.
- Marketing tools including promo codes/coupons, free delivery pass, and homepage banner/slider management.
- Realtime WebSocket notifications with Khmer audio prompts for customers, restaurants, and delivery staff.

## Project Structure

```text
Ran/
├── api/               # API endpoints
├── controllers/       # Controller logic
├── database/          # Database and seed scripts
├── models/            # Data models
├── routes/            # Web routes
├── static/            # Frontend assets and uploads
├── templates/         # HTML templates
├── tests/             # Automated tests
├── app.py             # FastAPI application
├── docker-compose.yml # Application and MySQL services
└── requirements.txt   # Python dependencies
```

## Seed Data

The seed script is safe by default and skips seeding when the database already has data.

```powershell
docker compose exec -T app python database/seed.py
```

Only reset demo data intentionally:

```powershell
docker compose exec -T app python database/seed.py --reset
```

Do not use `docker compose down -v` unless you want to remove database storage.

## Environment

Copy `.env.example` to `.env` and fill in any integration credentials.

Important settings:

- `CORS_ORIGINS`: allowed frontend origins.
- `REVIEW_SEED_ENABLED=false`: keeps the dangerous review demo seed endpoint disabled.
- `PASSWORD_HASH_ITERATIONS=260000`: PBKDF2 password hash strength.
- `PASSWORD_RESET_EXPIRE_MINUTES=60`: password reset link lifetime.
- `AUTH_SECRET`: HMAC secret for signed Bearer access tokens. Use at least 32 random characters.
- `AUTH_TOKEN_EXPIRE_MINUTES`: access-token lifetime (default 8 hours).
- `BAKONG_WEBHOOK_SECRET`: shared secret used to verify `X-Bakong-Signature`.
- `TELEGRAM_*`: Telegram bot notifications.
- `BAKONG_*`: Bakong/QR payment settings.
- `MAIL_*`: SMTP email delivery status settings.

## Storage

Docker stores data in local folders:

- MySQL: Docker named volume `mysql_data`
- Uploads: `static/uploads`
- Logged-in customer cart/favorites: MySQL tables `carts`, `cart_items`, `favorites` and `favorite_items`

The database volume is managed by Docker; uploads remain outside Git.

## Safety Notes

- Passwords use PBKDF2-SHA256 for new users. Old SHA256 hashes are still accepted and are upgraded automatically on successful login.
- Successful and failed logins are stored in MySQL collection `login_history`; users also receive `last_login_at` and `login_count`.
- Forgot Password creates a one-time reset token in MySQL table `password_resets`. If SMTP is not configured, the API returns the reset link for local testing.
- `/api/reviews/seed` is disabled unless `REVIEW_SEED_ENABLED=true`; when enabled it deletes only mock reviews marked with `seed_source=mock_reviews`.
- API requests now use signed Bearer tokens and backend role/ownership checks. Existing browser sessions must log in again after upgrading.

## Tests

```powershell
py -m pip install -r requirements-dev.txt
py -m pytest
```

### MySQL integration tests

The legacy API unit tests still use a mock repository. The MySQL integration
tests require a reachable **dedicated** database named `kc_store_test`:

```powershell
$env:MYSQL_TEST_ENABLE="1"
$env:MYSQL_DATABASE="kc_store_test"
$env:MYSQL_HOST="127.0.0.1"
$env:MYSQL_PORT="3306"
$env:MYSQL_USER="kc_store_test"
$env:MYSQL_PASSWORD="<your-test-database-password>"
py -m pytest -m integration -q
```

Never run these tests against the production or existing store database.

## MySQL / phpMyAdmin migration

This branch replaces the live MongoDB connection with a MySQL 8.4 data layer.
Existing API routes and UI contracts are preserved through a compatibility
repository. Core user, catalog, order, order item, payment and stock values
are SQL columns; nested cart, favorite and payment records are represented in
related tables. Optional legacy metadata remains JSON to preserve existing
features. This is an incremental migration, not a fully normalized rewrite
of every feature. Complex legacy filters and aggregates may be evaluated in
Python; writes are serialized with a database advisory lock while existing
read/modify/write workflows are migrated. Benchmarking and end-to-end
verification are needed before production cutover.

### Start locally

1. Copy `.env.example` to `.env` if needed. Configure unique database passwords and `AUTH_SECRET`.
2. Run `docker compose up -d --build`. MySQL is created by Compose, and the app creates tables at startup.
3. Seed demo data only for an empty database: `docker compose exec app python database/seed.py`.
4. Check `http://127.0.0.1:8001/api/health` (engine should be MySQL).
5. Optional phpMyAdmin: `docker compose --profile admin up -d`, then visit
   `http://127.0.0.1:8081/`. Sign in using your configured MySQL user and password.

For a separate local MySQL installation, create an empty database
`kc_store` with utf8mb4, grant a dedicated application account access,
and configure `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`,
`MYSQL_USER`, and `MYSQL_PASSWORD` in `.env`. In phpMyAdmin, select that
database and import `database/migrations/schema.sql` if you prefer to
create the tables manually. No SQLite PRAGMA statements are required.

If you already use port 3306 for XAMPP or another MySQL installation, use
that server without starting the Docker mysql service, or change the
Compose host-side mapping to 3307.

### Existing MongoDB data (optional)

No original MongoDB data is deleted or automatically copied. Back up the
source and stop writes during migration. Supply the old connection via
`MONGO_URL` and `MONGO_DB_NAME` and the new empty MySQL connection via
`MYSQL_*`; do **not** seed the MySQL database first.

```powershell
py database/migrate_mongo_to_mysql.py --confirm-empty-target
```

The script reads legacy records, preserves IDs and checks table counts in
a transaction. It refuses a nonempty destination or unknown collections.
Review reconciliation of amounts, users, inventory, and status histories
before switching any live service. The PyMongo dependency remains for BSON
identifier compatibility, existing mock tests, and optional legacy export,
not for normal application database access.

**Deployment:** Render requires an externally provisioned MySQL instance.
Set `MYSQL_*` on the service; do not expose MySQL publicly without appropriate
network restrictions and TLS. For a TLS server set `MYSQL_SSL_CA` to its
trusted CA certificate path. Existing data and the old main branch should
remain available until acceptance testing is complete.


### Windows local startup (XAMPP / standalone MySQL)

Start MySQL, configure the existing `.env` file with the server host, port,
database name and credentials, then run from the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

The launcher creates an isolated Python 3.13 virtual environment, installs the
project requirements, checks the connection and existing schema, then starts
Uvicorn. It never drops tables, resets or seeds any data. If the existing
database contains an older incompatible schema, back it up and use a new empty
database (or perform a properly mapped data migration). A successful connection
alone is not sufficient: `/api/health` also checks the expected tables and columns.
To seed a deliberately empty demo database, use `.venv\Scripts\python.exe database/seed.py`.

## Expanded agricultural catalog (local classroom demo)

List the 14 sample products, units, prices and example stock without touching the database:
`python database/seed_catalog_expansion.py`.

To add the rows only to a **local/demo** MySQL database already up and running:
`docker compose exec app python database/seed_catalog_expansion.py --apply-demo`.
Rebuild the app image after applying this update. Re-running the demo command preserves changes made to existing stock and prices. The sample counts do not represent actual seller inventory. Upload actual seller photos before listing products for sale; catalog demo photos are illustrative and locally bundled. Photo attribution is in `static/images/catalog/CREDITS.md`.
