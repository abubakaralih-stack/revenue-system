# E-Commerce Revenue System (ERP)

Full-stack ERP for managing e-commerce operations and analyzing revenue using a PostgreSQL operational database + Star Schema data warehouse.

## Stack
- Backend: Python, FastAPI, SQLAlchemy, Pydantic, JWT, PostgreSQL
- Frontend: React (Vite), Tailwind CSS, Recharts, Axios
- Warehouse: Star Schema (`fact_sales` + dimensions) with Python ETL
- Tests: pytest

## Project Structure
See `docs/` and folder layout in repo (`backend/`, `frontend/`, `database/`, `docs/`).

## Quick Start (Local)

### 1) Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL 14+

### 2) PostgreSQL setup
Create a database and user (adjust names/passwords as desired):
```bash
sudo -u postgres psql -c "CREATE USER erp_user WITH PASSWORD 'erp_password';"
sudo -u postgres psql -c "CREATE DATABASE ecommerce_erp OWNER erp_user;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ecommerce_erp TO erp_user;"
```

### 3) Backend setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env if your DB credentials differ
```

Initialize database (creates tables + seeds demo data):
```bash
cd backend
source .venv/bin/activate
python -m app.database.init_db
```

Run the API server:
```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
API docs: http://localhost:8000/docs

### 4) Run ETL (build/load Star Schema warehouse)
```bash
cd backend
source .venv/bin/activate
python -m etl.run_etl
```

### 5) Frontend setup
```bash
cd frontend
npm install
npm run dev
```
Frontend: http://localhost:5173

### 6) Run tests
```bash
cd backend
source .venv/bin/activate
pytest -q
```

## Default Demo Accounts
- Admin: `admin@erp.com` / `admin123`
- Staff: `staff@erp.com` / `staff123`

## Notes
- Analytics endpoints read from the warehouse star schema. Run ETL after adding/updating orders/payments to refresh analytics.
- Payment processing is simulated (no real gateway).
