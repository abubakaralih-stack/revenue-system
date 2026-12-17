# ETL Documentation

## Purpose
Load analytical data from the OLTP (public) tables into the Star Schema (`warehouse` schema) to power revenue analytics.

## Script
- `backend/etl/run_etl.py`
- Run: `python -m etl.run_etl` (from `backend/` with venv active and `.env` configured)

## Process

### Extract
Reads from operational tables:
- `products` + `categories` -> product attributes
- `customers` -> customer attributes
- `payments` -> payment attributes
- `orders` + `order_items` + `payments` -> sales facts (excludes `Cancelled` orders)

### Transform
- Cleans/validates values (defaults for missing refs).
- Generates `dim_date` rows from order `created_at` (date_key `YYYYMMDD`).
- Maps natural IDs to surrogate keys via dimension lookups.
- Calculates metrics per line item:
  - `gross_sales = line_total`
  - `discount_amount` = order discount allocated proportionally by line share of subtotal
  - `net_sales = gross_sales - discount_amount`
  - `cost_amount = unit_price * 0.70 * quantity` (documented assumption)
  - `profit_amount = net_sales - cost_amount`

### Load
- Upserts dimensions on natural keys (`ON CONFLICT ... DO UPDATE`).
- Upserts facts on `(order_id, product_key)` to prevent duplicates and support repeatable runs.
- Deletes fact rows for orders that became `Cancelled` to keep warehouse consistent.
- Uses transactions; rolls back on fatal error.

## Error Handling & Logging
- Row-level errors are logged and counted as skipped; ETL continues.
- Fatal errors roll back the transaction and exit non-zero.
- Logs start/end and row counts.

## Idempotency / Duplicate Prevention
- Unique constraint on fact `(order_id, product_key)`.
- Dimension upserts on natural IDs.
- Safe to re-run after new orders/payments are added.

## Assumptions
- Profit uses a 70% cost ratio (no cost field in OLTP). Documented for the academic prototype.
- Cancelled orders are excluded from revenue facts; refunds are represented via payment status and can be included depending on reporting needs (current ETL excludes only Cancelled).
