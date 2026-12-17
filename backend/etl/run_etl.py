"""
ETL pipeline: Extract from operational tables, Transform, Load into Star Schema (warehouse schema).
Idempotent: uses upserts for dimensions and ON CONFLICT for fact rows (unique by order_id+product_key).
"""
from datetime import datetime, timezone
from decimal import Decimal
import logging

from sqlalchemy import text
from app.database.session import SessionLocal

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("etl")


def ensure_unknown_dims(db):
    db.execute(text("""
        INSERT INTO warehouse.dim_date (date_key, full_date, day, month, month_name, quarter, year, day_of_week)
        VALUES (19000101, '1900-01-01', 1, 1, 'January', 1, 1900, 'Monday')
        ON CONFLICT (date_key) DO NOTHING;
    """))
    db.execute(text("""
        INSERT INTO warehouse.dim_product (product_id, product_name, category, unit_price)
        VALUES (0, 'Unknown Product', 'Unknown', 0) ON CONFLICT (product_id) DO NOTHING;
    """))
    db.execute(text("""
        INSERT INTO warehouse.dim_customer (customer_id, customer_name, email, location)
        VALUES (0, 'Unknown Customer', 'unknown@example.com', 'Unknown') ON CONFLICT (customer_id) DO NOTHING;
    """))
    db.execute(text("""
        INSERT INTO warehouse.dim_payment (payment_id, payment_method, payment_status)
        VALUES (0, 'Unknown', 'Unknown') ON CONFLICT (payment_id) DO NOTHING;
    """))


def upsert_dim_date(db, dt: datetime):
    d = dt.date()
    date_key = int(d.strftime("%Y%m%d"))
    db.execute(text("""
        INSERT INTO warehouse.dim_date (date_key, full_date, day, month, month_name, quarter, year, day_of_week)
        VALUES (:date_key, :full_date, :day, :month, :month_name, :quarter, :year, :day_of_week)
        ON CONFLICT (date_key) DO NOTHING
    """), {
        "date_key": date_key,
        "full_date": d,
        "day": d.day,
        "month": d.month,
        "month_name": d.strftime("%B"),
        "quarter": ((d.month - 1) // 3) + 1,
        "year": d.year,
        "day_of_week": d.strftime("%A"),
    })
    return date_key


def upsert_dim_product(db, p):
    db.execute(text("""
        INSERT INTO warehouse.dim_product (product_id, product_name, category, unit_price)
        VALUES (:product_id, :product_name, :category, :unit_price)
        ON CONFLICT (product_id) DO UPDATE SET
            product_name = EXCLUDED.product_name,
            category = EXCLUDED.category,
            unit_price = EXCLUDED.unit_price
    """), p)


def upsert_dim_customer(db, c):
    db.execute(text("""
        INSERT INTO warehouse.dim_customer (customer_id, customer_name, email, location)
        VALUES (:customer_id, :customer_name, :email, :location)
        ON CONFLICT (customer_id) DO UPDATE SET
            customer_name = EXCLUDED.customer_name,
            email = EXCLUDED.email,
            location = EXCLUDED.location
    """), c)


def upsert_dim_payment(db, p):
    db.execute(text("""
        INSERT INTO warehouse.dim_payment (payment_id, payment_method, payment_status)
        VALUES (:payment_id, :payment_method, :payment_status)
        ON CONFLICT (payment_id) DO UPDATE SET
            payment_method = EXCLUDED.payment_method,
            payment_status = EXCLUDED.payment_status
    """), p)


def get_key(db, table: str, id_col: str, id_val: int, key_col: str) -> int:
    row = db.execute(text(f"SELECT {key_col} FROM warehouse.{table} WHERE {id_col} = :v"), {"v": id_val}).first()
    if row:
        return int(row[0])
    row = db.execute(text(f"SELECT {key_col} FROM warehouse.{table} WHERE {id_col} = 0")).first()
    return int(row[0])


def run_etl():
    db = SessionLocal()
    started = datetime.now(timezone.utc)
    inserted = 0
    updated = 0
    skipped = 0
    try:
        ensure_unknown_dims(db)
        db.commit()

        # Extract products
        products = db.execute(text("""
            SELECT p.id, p.name, COALESCE(c.name,'Unknown') AS category, p.unit_price
            FROM products p LEFT JOIN categories c ON p.category_id = c.id
        """)).mappings().all()
        for p in products:
            upsert_dim_product(db, {
                "product_id": p["id"], "product_name": p["name"],
                "category": p["category"], "unit_price": p["unit_price"],
            })

        # Extract customers
        customers = db.execute(text("""
            SELECT id, full_name, email, COALESCE(city, address, 'Unknown') AS location FROM customers
        """)).mappings().all()
        for c in customers:
            upsert_dim_customer(db, {
                "customer_id": c["id"], "customer_name": c["full_name"],
                "email": c["email"], "location": c["location"],
            })

        # Extract payments
        payments = db.execute(text("SELECT id, payment_method, payment_status FROM payments")).mappings().all()
        for p in payments:
            upsert_dim_payment(db, {
                "payment_id": p["id"], "payment_method": p["payment_method"], "payment_status": p["payment_status"],
            })

        db.commit()

        # Extract order items joined with orders/payments
        rows = db.execute(text("""
            SELECT
                o.id AS order_id,
                o.customer_id,
                o.created_at,
                o.discount_amount AS order_discount,
                o.subtotal AS order_subtotal,
                o.total_amount AS order_total,
                oi.product_id,
                oi.quantity,
                oi.unit_price,
                oi.line_total,
                pay.id AS payment_id,
                COALESCE(pay.payment_method, 'Unknown') AS payment_method,
                COALESCE(pay.payment_status, 'Unknown') AS payment_status
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            LEFT JOIN payments pay ON pay.order_id = o.id
            WHERE o.status NOT IN ('Cancelled')
        """)).mappings().all()

        for r in rows:
            try:
                # Transform
                created_at = r["created_at"]
                if created_at is None:
                    date_key = 19000101
                else:
                    date_key = upsert_dim_date(db, created_at)

                product_key = get_key(db, "dim_product", "product_id", int(r["product_id"]), "product_key")
                customer_key = get_key(db, "dim_customer", "customer_id", int(r["customer_id"]), "customer_key")
                payment_id = int(r["payment_id"]) if r["payment_id"] is not None else 0
                # ensure payment dim exists for null payments
                if payment_id == 0:
                    payment_key = get_key(db, "dim_payment", "payment_id", 0, "payment_key")
                else:
                    payment_key = get_key(db, "dim_payment", "payment_id", payment_id, "payment_key")

                quantity = int(r["quantity"])
                unit_price = Decimal(str(r["unit_price"]))
                gross_sales = (Decimal(str(r["line_total"]))).quantize(Decimal("0.01"))

                order_subtotal = Decimal(str(r["order_subtotal"] or 0))
                order_discount = Decimal(str(r["order_discount"] or 0))
                # allocate discount proportionally across line items
                if order_subtotal > 0 and order_discount > 0:
                    discount_share = (gross_sales / order_subtotal * order_discount).quantize(Decimal("0.01"))
                else:
                    discount_share = Decimal("0.00")
                net_sales = (gross_sales - discount_share).quantize(Decimal("0.01"))
                # cost assumption: 70% of unit price (documented). profit = net - cost
                cost_amount = (unit_price * Decimal("0.70") * quantity).quantize(Decimal("0.01"))
                profit_amount = (net_sales - cost_amount).quantize(Decimal("0.01"))

                # Load (upsert on order_id+product_key)
                result = db.execute(text("""
                    INSERT INTO warehouse.fact_sales (
                        order_id, date_key, product_key, customer_key, payment_key,
                        quantity, unit_price, gross_sales, discount_amount, net_sales, cost_amount, profit_amount
                    ) VALUES (
                        :order_id, :date_key, :product_key, :customer_key, :payment_key,
                        :quantity, :unit_price, :gross_sales, :discount_amount, :net_sales, :cost_amount, :profit_amount
                    )
                    ON CONFLICT (order_id, product_key) DO UPDATE SET
                        date_key = EXCLUDED.date_key,
                        customer_key = EXCLUDED.customer_key,
                        payment_key = EXCLUDED.payment_key,
                        quantity = EXCLUDED.quantity,
                        unit_price = EXCLUDED.unit_price,
                        gross_sales = EXCLUDED.gross_sales,
                        discount_amount = EXCLUDED.discount_amount,
                        net_sales = EXCLUDED.net_sales,
                        cost_amount = EXCLUDED.cost_amount,
                        profit_amount = EXCLUDED.profit_amount
                """), {
                    "order_id": int(r["order_id"]),
                    "date_key": date_key,
                    "product_key": product_key,
                    "customer_key": customer_key,
                    "payment_key": payment_key,
                    "quantity": quantity,
                    "unit_price": unit_price,
                    "gross_sales": gross_sales,
                    "discount_amount": discount_share,
                    "net_sales": net_sales,
                    "cost_amount": cost_amount,
                    "profit_amount": profit_amount,
                })
                # rowcount is 1 for insert/update in psycopg2; treat as upserted
                inserted += 1
            except Exception as e:
                skipped += 1
                logger.exception("Skipping row for order %s product %s: %s", r.get("order_id"), r.get("product_id"), e)

        # remove fact rows for orders that became cancelled (keep warehouse consistent)
        db.execute(text("""
            DELETE FROM warehouse.fact_sales f
            WHERE EXISTS (SELECT 1 FROM orders o WHERE o.id = f.order_id AND o.status = 'Cancelled')
        """))

        db.commit()
        elapsed = (datetime.now(timezone.utc) - started).total_seconds()
        logger.info("ETL completed in %.2fs. Rows upserted: %d, skipped: %d", elapsed, inserted, skipped)
        print(f"ETL completed. Rows upserted: {inserted}, skipped: {skipped}, seconds: {elapsed:.2f}")
    except Exception:
        db.rollback()
        logger.exception("ETL failed")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run_etl()
