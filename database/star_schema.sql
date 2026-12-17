-- Star Schema (Data Warehouse) for E-Commerce Revenue Analytics
-- Schema: warehouse
-- Grain of fact_sales: one row per product line item per order

CREATE SCHEMA IF NOT EXISTS warehouse;

-- Dimension: Date
CREATE TABLE IF NOT EXISTS warehouse.dim_date (
    date_key INTEGER PRIMARY KEY,          -- YYYYMMDD surrogate/natural key
    full_date DATE NOT NULL UNIQUE,
    day INTEGER NOT NULL,
    month INTEGER NOT NULL,
    month_name VARCHAR(20) NOT NULL,
    quarter INTEGER NOT NULL,
    year INTEGER NOT NULL,
    day_of_week VARCHAR(20) NOT NULL
);

-- Dimension: Product
CREATE TABLE IF NOT EXISTS warehouse.dim_product (
    product_key SERIAL PRIMARY KEY,         -- surrogate key
    product_id INTEGER NOT NULL UNIQUE,     -- natural key from OLTP
    product_name VARCHAR(150) NOT NULL,
    category VARCHAR(100) NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL
);

-- Dimension: Customer
CREATE TABLE IF NOT EXISTS warehouse.dim_customer (
    customer_key SERIAL PRIMARY KEY,        -- surrogate key
    customer_id INTEGER NOT NULL UNIQUE,    -- natural key
    customer_name VARCHAR(150) NOT NULL,
    email VARCHAR(120) NOT NULL,
    location VARCHAR(150)
);

-- Dimension: Payment
CREATE TABLE IF NOT EXISTS warehouse.dim_payment (
    payment_key SERIAL PRIMARY KEY,         -- surrogate key
    payment_id INTEGER NOT NULL UNIQUE,     -- natural key
    payment_method VARCHAR(50) NOT NULL,
    payment_status VARCHAR(30) NOT NULL
);

-- Fact: Sales
CREATE TABLE IF NOT EXISTS warehouse.fact_sales (
    sales_key SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL,              -- degenerate dimension (order reference)
    date_key INTEGER NOT NULL REFERENCES warehouse.dim_date(date_key),
    product_key INTEGER NOT NULL REFERENCES warehouse.dim_product(product_key),
    customer_key INTEGER NOT NULL REFERENCES warehouse.dim_customer(customer_key),
    payment_key INTEGER NOT NULL REFERENCES warehouse.dim_payment(payment_key),
    quantity INTEGER NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    gross_sales NUMERIC(12,2) NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL,  -- allocated discount share
    net_sales NUMERIC(12,2) NOT NULL,
    cost_amount NUMERIC(12,2) NOT NULL,
    profit_amount NUMERIC(12,2) NOT NULL,
    CONSTRAINT uq_fact_sales_order_product UNIQUE (order_id, product_key)
);

CREATE INDEX IF NOT EXISTS idx_fact_sales_date ON warehouse.fact_sales(date_key);
CREATE INDEX IF NOT EXISTS idx_fact_sales_product ON warehouse.fact_sales(product_key);
CREATE INDEX IF NOT EXISTS idx_fact_sales_customer ON warehouse.fact_sales(customer_key);
CREATE INDEX IF NOT EXISTS idx_fact_sales_payment ON warehouse.fact_sales(payment_key);

-- Unknown dimension rows (for ETL referential safety)
INSERT INTO warehouse.dim_date (date_key, full_date, day, month, month_name, quarter, year, day_of_week)
VALUES (19000101, '1900-01-01', 1, 1, 'January', 1, 1900, 'Monday') ON CONFLICT (date_key) DO NOTHING;
INSERT INTO warehouse.dim_product (product_id, product_name, category, unit_price)
VALUES (0, 'Unknown Product', 'Unknown', 0) ON CONFLICT (product_id) DO NOTHING;
INSERT INTO warehouse.dim_customer (customer_id, customer_name, email, location)
VALUES (0, 'Unknown Customer', 'unknown@example.com', 'Unknown') ON CONFLICT (customer_id) DO NOTHING;
INSERT INTO warehouse.dim_payment (payment_id, payment_method, payment_status)
VALUES (0, 'Unknown', 'Unknown') ON CONFLICT (payment_id) DO NOTHING;
