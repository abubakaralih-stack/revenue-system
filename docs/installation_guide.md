# Installation & Run Guide

## Prerequisites
- Python 3.11+ (tested with 3.12)
- Node.js 18+ and npm
- PostgreSQL 14+ (or Docker)

## 1. Clone / open project
```bash
cd /path/to/ecommerce-revenue-system
```

## 2. Database (PostgreSQL)
### Option A: Local PostgreSQL service
```bash
sudo -u postgres psql -c "CREATE USER erp_user WITH PASSWORD 'erp_password';"
sudo -u postgres psql -c "CREATE DATABASE ecommerce_erp OWNER erp_user;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ecommerce_erp TO erp_user;"
```
Use in `backend/.env`:
`DATABASE_URL=postgresql+psycopg2://erp_user:erp_password@localhost:5432/ecommerce_erp`

### Option B: Docker (used for local verification here)
```bash
docker run -d --name erp-postgres \
  -e POSTGRES_USER=erp_user \
  -e POSTGRES_PASSWORD=erp_password \
  -e POSTGRES_DB=ecommerce_erp \
  -p 5433:5432 postgres:16
```
Use in `backend/.env`:
`DATABASE_URL=postgresql+psycopg2://erp_user:erp_password@localhost:5433/ecommerce_erp`

## 3. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env (DATABASE_URL, SECRET_KEY, CORS_ORIGINS)
```

Initialize DB (creates OLTP tables + warehouse star schema + seeds demo data):
```bash
cd backend
source .venv/bin/activate
python -m app.database.init_db
```

Run API:
```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- API: http://localhost:8000
- Swagger: http://localhost:8000/docs

## 4. ETL (populate Star Schema)
Run after init and again after new orders/payments are added:
```bash
cd backend
source .venv/bin/activate
python -m etl.run_etl
```

## 5. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open: http://localhost:5173

## 6. Tests
```bash
cd backend
source .venv/bin/activate
pytest -q
```

## 7. Demo Credentials
- Admin: `admin@erp.com` / `admin123`
- Staff: `staff@erp.com` / `staff123`

## Troubleshooting
- **Analytics empty**: run the ETL (`python -m etl.run_etl`).
- **DB connection error**: verify `DATABASE_URL` and that Postgres is running on the configured port.
- **CORS error**: ensure `CORS_ORIGINS` includes the frontend URL.
- **401 errors**: login again (token expired/invalid).
