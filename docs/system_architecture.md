# System Architecture

## Overview
The E-Commerce Revenue System is a full-stack ERP-style application with a clear separation between:
- **Operational (OLTP)** layer: manages transactions (users, products, customers, orders, payments).
- **Analytical (OLAP)** layer: Star Schema data warehouse for revenue analytics and reporting.

## Components
- **Frontend (React + Vite + Tailwind + Recharts)**: SPA dashboard and management screens. Communicates with backend via REST (`/api/*`) using Axios with JWT bearer auth.
- **Backend (FastAPI + SQLAlchemy + Pydantic)**: REST API, business logic, validation, JWT auth/RBAC, analytics/report endpoints.
- **PostgreSQL**: single database instance containing:
  - `public` schema: normalized operational tables.
  - `warehouse` schema: star schema (dimensions + fact table).
- **ETL (Python)**: extracts operational data, transforms/calculates metrics, loads into warehouse dimensions and `fact_sales`.

## Data Flow
1. User authenticates -> receives JWT.
2. Frontend calls protected API endpoints.
3. CRUD operations write to OLTP tables.
4. ETL (`python -m etl.run_etl`) reads OLTP tables, upserts dimensions, loads fact rows (idempotent).
5. Analytics/report endpoints query `warehouse.fact_sales` joined to dimensions; dashboard renders charts.

## Security
- Passwords hashed with bcrypt (passlib).
- JWT access tokens (python-jose), bearer auth.
- Role-based access control: `ADMIN`, `STAFF`.
- Pydantic request validation, SQLAlchemy ORM parameterized queries.
- CORS configured via environment.

## Key Design Decisions
- Order total calculated server-side from order items (never trusted from client).
- Stock decremented on order creation; restored on cancel/refund; revalidated on reactivation.
- Warehouse uses surrogate keys for dimensions and a degenerate `order_id` in fact.
- Fact grain: one row per product line item per order.
- ETL is repeatable (upserts + unique constraint on `(order_id, product_key)`; cancelled orders removed from fact).

## Module Map
- `backend/app/api/routes/*` - REST endpoints
- `backend/app/models/*` - SQLAlchemy ORM models
- `backend/app/schemas/*` - Pydantic schemas
- `backend/app/services/order_service.py` - order business logic
- `backend/etl/run_etl.py` - ETL pipeline
- `frontend/src/pages/*` - UI screens
- `frontend/src/services/api.js` - API client
