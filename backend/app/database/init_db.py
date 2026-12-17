from datetime import datetime, timedelta, timezone
from decimal import Decimal
import random

from sqlalchemy import text
from app.database.session import engine, Base, SessionLocal
from app.core.security import get_password_hash
from app.models import User, Category, Product, Customer, Order, OrderItem, Payment
from app.services.order_service import generate_order_number

WAREHOUSE_SCHEMA_SQL = """
CREATE SCHEMA IF NOT EXISTS warehouse;

CREATE TABLE IF NOT EXISTS warehouse.dim_date (
    date_key INTEGER PRIMARY KEY,
    full_date DATE NOT NULL UNIQUE,
    day INTEGER NOT NULL,
    month INTEGER NOT NULL,
    month_name VARCHAR(20) NOT NULL,
    quarter INTEGER NOT NULL,
    year INTEGER NOT NULL,
    day_of_week VARCHAR(20) NOT NULL
);

CREATE TABLE IF NOT EXISTS warehouse.dim_product (
    product_key SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL UNIQUE,
    product_name VARCHAR(150) NOT NULL,
    category VARCHAR(100) NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS warehouse.dim_customer (
    customer_key SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL UNIQUE,
    customer_name VARCHAR(150) NOT NULL,
    email VARCHAR(120) NOT NULL,
    location VARCHAR(150)
);

CREATE TABLE IF NOT EXISTS warehouse.dim_payment (
    payment_key SERIAL PRIMARY KEY,
    payment_id INTEGER NOT NULL UNIQUE,
    payment_method VARCHAR(50) NOT NULL,
    payment_status VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS warehouse.fact_sales (
    sales_key SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL,
    date_key INTEGER NOT NULL REFERENCES warehouse.dim_date(date_key),
    product_key INTEGER NOT NULL REFERENCES warehouse.dim_product(product_key),
    customer_key INTEGER NOT NULL REFERENCES warehouse.dim_customer(customer_key),
    payment_key INTEGER NOT NULL REFERENCES warehouse.dim_payment(payment_key),
    quantity INTEGER NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    gross_sales NUMERIC(12,2) NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL,
    net_sales NUMERIC(12,2) NOT NULL,
    cost_amount NUMERIC(12,2) NOT NULL,
    profit_amount NUMERIC(12,2) NOT NULL,
    CONSTRAINT uq_fact_sales_order_product UNIQUE (order_id, product_key)
);

CREATE INDEX IF NOT EXISTS idx_fact_sales_date ON warehouse.fact_sales(date_key);
CREATE INDEX IF NOT EXISTS idx_fact_sales_product ON warehouse.fact_sales(product_key);
CREATE INDEX IF NOT EXISTS idx_fact_sales_customer ON warehouse.fact_sales(customer_key);
CREATE INDEX IF NOT EXISTS idx_fact_sales_payment ON warehouse.fact_sales(payment_key);
"""


def init_db():
    # create operational tables
    Base.metadata.create_all(bind=engine)
    # create warehouse schema/tables
    with engine.begin() as conn:
        conn.execute(text(WAREHOUSE_SCHEMA_SQL))
        # ensure unknown dimension rows exist
        conn.execute(text("""
            INSERT INTO warehouse.dim_date (date_key, full_date, day, month, month_name, quarter, year, day_of_week)
            VALUES (19000101, '1900-01-01', 1, 1, 'January', 1, 1900, 'Monday')
            ON CONFLICT (date_key) DO NOTHING;
        """))
        conn.execute(text("""
            INSERT INTO warehouse.dim_product (product_id, product_name, category, unit_price)
            VALUES (0, 'Unknown Product', 'Unknown', 0)
            ON CONFLICT (product_id) DO NOTHING;
        """))
        conn.execute(text("""
            INSERT INTO warehouse.dim_customer (customer_id, customer_name, email, location)
            VALUES (0, 'Unknown Customer', 'unknown@example.com', 'Unknown')
            ON CONFLICT (customer_id) DO NOTHING;
        """))
        conn.execute(text("""
            INSERT INTO warehouse.dim_payment (payment_id, payment_method, payment_status)
            VALUES (0, 'Unknown', 'Unknown')
            ON CONFLICT (payment_id) DO NOTHING;
        """))

    seed_data()


def seed_data():
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            db.add_all([
                User(full_name="Admin User", email="admin@erp.com", hashed_password=get_password_hash("admin123"), role="ADMIN", is_active=True),
                User(full_name="Staff User", email="staff@erp.com", hashed_password=get_password_hash("staff123"), role="STAFF", is_active=True),
            ])
            db.commit()

        if db.query(Category).count() == 0:
            categories = [
                Category(name="Electronics", description="Electronic devices and accessories"),
                Category(name="Apparel", description="Clothing and fashion items"),
                Category(name="Home & Kitchen", description="Home and kitchen products"),
                Category(name="Beauty", description="Beauty and personal care"),
                Category(name="Sports", description="Sports and outdoor gear"),
            ]
            db.add_all(categories)
            db.commit()

        if db.query(Product).count() == 0:
            cats = {c.name: c.id for c in db.query(Category).all()}
            products = [
                Product(name="Wireless Earbuds", description="Bluetooth earbuds with noise isolation", sku="EL-001", unit_price=Decimal("1499.00"), stock_quantity=120, category_id=cats["Electronics"]),
                Product(name="Smart Watch", description="Fitness tracking smart watch", sku="EL-002", unit_price=Decimal("2999.00"), stock_quantity=80, category_id=cats["Electronics"]),
                Product(name="USB-C Charger 65W", description="Fast charger for laptops and phones", sku="EL-003", unit_price=Decimal("899.00"), stock_quantity=200, category_id=cats["Electronics"]),
                Product(name="Men's Casual Shirt", description="Cotton casual shirt", sku="AP-001", unit_price=Decimal("799.00"), stock_quantity=150, category_id=cats["Apparel"]),
                Product(name="Women's Sneakers", description="Comfortable everyday sneakers", sku="AP-002", unit_price=Decimal("1899.00"), stock_quantity=90, category_id=cats["Apparel"]),
                Product(name="Air Fryer 4L", description="Compact digital air fryer", sku="HK-001", unit_price=Decimal("3499.00"), stock_quantity=60, category_id=cats["Home & Kitchen"]),
                Product(name="Blender Pro", description="High-speed kitchen blender", sku="HK-002", unit_price=Decimal("2199.00"), stock_quantity=70, category_id=cats["Home & Kitchen"]),
                Product(name="Skincare Set", description="Daily skincare essentials set", sku="BT-001", unit_price=Decimal("1299.00"), stock_quantity=110, category_id=cats["Beauty"]),
                Product(name="Yoga Mat", description="Non-slip exercise yoga mat", sku="SP-001", unit_price=Decimal("699.00"), stock_quantity=140, category_id=cats["Sports"]),
                Product(name="Dumbbell Set 10kg", description="Adjustable dumbbell set", sku="SP-002", unit_price=Decimal("2599.00"), stock_quantity=50, category_id=cats["Sports"]),
            ]
            db.add_all(products)
            db.commit()

        if db.query(Customer).count() == 0:
            customers = [
                Customer(full_name="Juan Dela Cruz", email="juan.delacruz@example.com", phone="09170000001", address="123 Rizal St", city="Manila"),
                Customer(full_name="Maria Santos", email="maria.santos@example.com", phone="09170000002", address="45 Mabini Ave", city="Quezon City"),
                Customer(full_name="Carlo Reyes", email="carlo.reyes@example.com", phone="09170000003", address="78 Bonifacio St", city="Cebu"),
                Customer(full_name="Ana Lim", email="ana.lim@example.com", phone="09170000004", address="9 Luna St", city="Davao"),
                Customer(full_name="Paolo Garcia", email="paolo.garcia@example.com", phone="09170000005", address="56 Osmena Blvd", city="Cebu"),
                Customer(full_name="Liza Tan", email="liza.tan@example.com", phone="09170000006", address="12 Taft Ave", city="Manila"),
            ]
            db.add_all(customers)
            db.commit()

        if db.query(Order).count() == 0:
            customers = db.query(Customer).all()
            products = db.query(Product).all()
            random.seed(42)
            statuses = ["Delivered", "Delivered", "Delivered", "Shipped", "Processing", "Pending", "Cancelled"]
            methods = ["Cash", "Bank Transfer", "E-Wallet", "Credit/Debit Card"]
            # create orders across last 120 days
            for i in range(40):
                customer = random.choice(customers)
                created_at = datetime.now(timezone.utc) - timedelta(days=random.randint(0, 120), hours=random.randint(0, 23))
                status = random.choice(statuses)
                num_items = random.randint(1, 3)
                chosen = random.sample(products, num_items)
                subtotal = Decimal("0.00")
                order = Order(
                    order_number=f"ORD-SEED-{1000+i}",
                    customer_id=customer.id,
                    status=status,
                    subtotal=Decimal("0.00"),
                    discount_amount=Decimal("0.00"),
                    total_amount=Decimal("0.00"),
                    notes="Seed order",
                    created_at=created_at,
                    updated_at=created_at,
                )
                db.add(order)
                db.flush()
                for prod in chosen:
                    qty = random.randint(1, 4)
                    line_total = (Decimal(str(prod.unit_price)) * qty).quantize(Decimal("0.01"))
                    subtotal += line_total
                    db.add(OrderItem(order_id=order.id, product_id=prod.id, quantity=qty, unit_price=prod.unit_price, line_total=line_total))
                discount = Decimal("0.00")
                if subtotal > Decimal("5000"):
                    discount = (subtotal * Decimal("0.05")).quantize(Decimal("0.01"))
                total = (subtotal - discount).quantize(Decimal("0.01"))
                order.subtotal = subtotal
                order.discount_amount = discount
                order.total_amount = total

                pay_status = "Paid" if status in ("Delivered", "Shipped", "Processing") else ("Refunded" if status == "Refunded" else ("Failed" if status == "Cancelled" else "Pending"))
                if status == "Refunded":
                    pay_status = "Refunded"
                # some pending orders paid/unpaid mix
                if status == "Pending":
                    pay_status = random.choice(["Pending", "Paid"])
                payment = Payment(
                    order_id=order.id,
                    payment_method=random.choice(methods),
                    payment_status=pay_status,
                    amount=total,
                    reference_no=f"PAY-SEED-{1000+i}",
                    paid_at=created_at if pay_status == "Paid" else None,
                    created_at=created_at,
                )
                db.add(payment)
            db.commit()

        print("Database initialized and seeded.")
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
