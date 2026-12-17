# Database Documentation

## 1. Operational Database (OLTP) - `public` schema
Normalized relational schema for transactional operations.

### Tables
- **users**: system accounts (`role` ADMIN/STAFF, bcrypt `hashed_password`, `is_active`).
- **categories**: product categories.
- **products**: product catalog (FK `category_id`, unique `sku`, price/stock).
- **customers**: customer records.
- **orders**: order header (FK `customer_id`, status, subtotal/discount/total, timestamps).
- **order_items**: order lines (FK `order_id`, `product_id`, quantity, unit_price, line_total). Grain: one line per product per order.
- **payments**: one payment per order (FK `order_id` unique, method, status, amount, paid_at).

### Relationships
- categories 1---N products
- customers 1---N orders
- orders 1---N order_items
- products 1---N order_items
- orders 1---1 payments

### Integrity & Constraints
- PKs on all tables; FKs with referential integrity.
- Unique: users.email, categories.name, products.sku, customers.email, orders.order_number, payments.order_id.
- Checks: non-negative stock/amounts, positive quantity/price, valid status/role enums.
- Indexes on FKs and common filters (status, created_at, names).

## 2. Data Warehouse (OLAP) - `warehouse` schema (Star Schema)

### Star Schema Design
Central fact table linked to dimensions. Used for revenue/sales analytics.

**Grain:** one record per product line item in an order.

#### fact_sales
| Column | Type | Description |
|---|---|---|
| sales_key (PK) | SERIAL | Surrogate fact key |
| order_id | INT | Degenerate dimension (order reference) |
| date_key (FK) | INT | -> dim_date |
| product_key (FK) | INT | -> dim_product |
| customer_key (FK) | INT | -> dim_customer |
| payment_key (FK) | INT | -> dim_payment |
| quantity | INT | Units sold |
| unit_price | NUMERIC(12,2) | Unit price at sale |
| gross_sales | NUMERIC(12,2) | quantity * unit_price (line) |
| discount_amount | NUMERIC(12,2) | Allocated order discount share |
| net_sales | NUMERIC(12,2) | gross_sales - discount_amount |
| cost_amount | NUMERIC(12,2) | Estimated cost (70% of price * qty) |
| profit_amount | NUMERIC(12,2) | net_sales - cost_amount |

Unique constraint: `(order_id, product_key)` prevents duplicate loads.

#### dim_date
`date_key (PK, YYYYMMDD), full_date, day, month, month_name, quarter, year, day_of_week`

#### dim_product
`product_key (PK surrogate), product_id (natural, unique), product_name, category, unit_price`

#### dim_customer
`customer_key (PK surrogate), customer_id (natural, unique), customer_name, email, location`

#### dim_payment
`payment_key (PK surrogate), payment_id (natural, unique), payment_method, payment_status`

### Unknown Dimension Rows
Each dimension includes an "Unknown" row (id 0 / key 19000101 for date) to preserve referential integrity when source data is missing.

### Notes
- Operational and warehouse schemas are logically separated (same DB, different schemas).
- Analytics endpoints read from `warehouse.*` tables.
- Cost/profit uses a documented assumption (cost = 70% of unit price) because purchase cost is not tracked in the OLTP model; this keeps the metric consistent and explainable for the academic prototype.
