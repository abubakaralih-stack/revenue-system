from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Optional
from datetime import date, datetime, timedelta

from app.database.session import get_db
from app.core.deps import get_current_user
from app.models.user import User

router = APIRouter()


def _date_range(period: str, start_date: Optional[date], end_date: Optional[date]):
    today = date.today()
    if period == "today":
        return today, today
    if period == "week":
        return today - timedelta(days=6), today
    if period == "month":
        return today.replace(day=1), today
    if period == "quarter":
        q_month = ((today.month - 1) // 3) * 3 + 1
        return date(today.year, q_month, 1), today
    if period == "year":
        return date(today.year, 1, 1), today
    if period == "custom" and start_date and end_date:
        return start_date, end_date
    # default month
    return today.replace(day=1), today


def _where(period: str, start_date: Optional[date], end_date: Optional[date]):
    s, e = _date_range(period, start_date, end_date)
    return "WHERE d.full_date BETWEEN :start_date AND :end_date", {"start_date": s, "end_date": e}


@router.get("/overview")
def overview(
    period: str = "month",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _where(period, start_date, end_date)
    # warehouse-based metrics
    row = db.execute(text(f"""
        SELECT
            COALESCE(SUM(f.net_sales),0) AS total_revenue,
            COALESCE(SUM(f.quantity),0) AS total_items_sold,
            COUNT(DISTINCT f.order_id) AS total_orders,
            COUNT(DISTINCT f.customer_key) AS total_customers,
            COALESCE(AVG(order_totals.order_total),0) AS avg_order_value
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        LEFT JOIN (
            SELECT order_id, SUM(net_sales) AS order_total
            FROM warehouse.fact_sales
            GROUP BY order_id
        ) order_totals ON order_totals.order_id = f.order_id
        {where}
    """), params).mappings().first()

    # counts from warehouse dims/products (overall)
    products = db.execute(text("SELECT COUNT(*) AS c FROM warehouse.dim_product WHERE product_id <> 0")).scalar() or 0

    # monthly revenue (last 12 months) for trend
    monthly = db.execute(text("""
        SELECT d.year, d.month, d.month_name, COALESCE(SUM(f.net_sales),0) AS revenue, COUNT(DISTINCT f.order_id) AS orders
        FROM warehouse.dim_date d
        LEFT JOIN warehouse.fact_sales f ON f.date_key = d.date_key
        WHERE d.full_date >= (CURRENT_DATE - INTERVAL '11 months')
        GROUP BY d.year, d.month, d.month_name
        ORDER BY d.year, d.month
    """)).mappings().all()

    # top products
    top_products = db.execute(text(f"""
        SELECT p.product_name, COALESCE(SUM(f.net_sales),0) AS revenue, COALESCE(SUM(f.quantity),0) AS qty
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_product p ON f.product_key = p.product_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY p.product_name
        ORDER BY revenue DESC
        LIMIT 5
    """), params).mappings().all()

    # revenue by category
    by_category = db.execute(text(f"""
        SELECT p.category, COALESCE(SUM(f.net_sales),0) AS revenue
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_product p ON f.product_key = p.product_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY p.category
        ORDER BY revenue DESC
    """), params).mappings().all()

    # payment distribution
    by_payment = db.execute(text(f"""
        SELECT pay.payment_method, COALESCE(SUM(f.net_sales),0) AS revenue, COUNT(DISTINCT f.order_id) AS orders
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_payment pay ON f.payment_key = pay.payment_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY pay.payment_method
        ORDER BY revenue DESC
    """), params).mappings().all()

    # order status distribution (from operational for real-time accuracy) - but also show via warehouse? warehouse doesn't store status.
    status_rows = db.execute(text("""
        SELECT status, COUNT(*) AS count FROM orders GROUP BY status ORDER BY count DESC
    """)).mappings().all()

    # daily sales (last 14 days or period)
    daily = db.execute(text(f"""
        SELECT d.full_date AS day, COALESCE(SUM(f.net_sales),0) AS revenue, COUNT(DISTINCT f.order_id) AS orders
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY d.full_date
        ORDER BY d.full_date
    """), params).mappings().all()

    return {
        "period": period,
        "start_date": str(_date_range(period, start_date, end_date)[0]),
        "end_date": str(_date_range(period, start_date, end_date)[1]),
        "kpis": {
            "total_revenue": float(row["total_revenue"]) if row else 0,
            "total_items_sold": int(row["total_items_sold"]) if row else 0,
            "total_orders": int(row["total_orders"]) if row else 0,
            "total_customers": int(row["total_customers"]) if row else 0,
            "avg_order_value": float(row["avg_order_value"]) if row else 0,
            "total_products": int(products),
        },
        "monthly_revenue": [dict(r) for r in monthly],
        "top_products": [{"product_name": r["product_name"], "revenue": float(r["revenue"]), "quantity": int(r["qty"])} for r in top_products],
        "revenue_by_category": [{"category": r["category"], "revenue": float(r["revenue"])} for r in by_category],
        "payment_distribution": [{"method": r["payment_method"], "revenue": float(r["revenue"]), "orders": int(r["orders"])} for r in by_payment],
        "order_status_distribution": [{"status": r["status"], "count": int(r["count"])} for r in status_rows],
        "daily_sales": [{"date": str(r["day"]), "revenue": float(r["revenue"]), "orders": int(r["orders"])} for r in daily],
    }


@router.get("/revenue")
def revenue(
    period: str = "month",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _where(period, start_date, end_date)
    rows = db.execute(text(f"""
        SELECT d.full_date AS date, COALESCE(SUM(f.gross_sales),0) AS gross_sales,
               COALESCE(SUM(f.discount_amount),0) AS discount_amount,
               COALESCE(SUM(f.net_sales),0) AS net_sales,
               COALESCE(SUM(f.profit_amount),0) AS profit
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY d.full_date
        ORDER BY d.full_date
    """), params).mappings().all()
    return {"items": [{**dict(r), "date": str(r["date"]), "gross_sales": float(r["gross_sales"]), "discount_amount": float(r["discount_amount"]), "net_sales": float(r["net_sales"]), "profit": float(r["profit"])} for r in rows]}


@router.get("/monthly-sales")
def monthly_sales(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.execute(text("""
        SELECT d.year, d.month, d.month_name,
               COALESCE(SUM(f.net_sales),0) AS revenue,
               COUNT(DISTINCT f.order_id) AS orders,
               COALESCE(SUM(f.quantity),0) AS items_sold
        FROM warehouse.dim_date d
        LEFT JOIN warehouse.fact_sales f ON f.date_key = d.date_key
        WHERE d.full_date >= DATE_TRUNC('year', CURRENT_DATE)
        GROUP BY d.year, d.month, d.month_name
        ORDER BY d.year, d.month
    """)).mappings().all()
    return {"items": [dict(r) for r in rows]}


@router.get("/top-products")
def top_products(
    limit: int = 10,
    period: str = "year",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _where(period, start_date, end_date)
    params["limit"] = limit
    rows = db.execute(text(f"""
        SELECT p.product_name, p.category, COALESCE(SUM(f.quantity),0) AS quantity_sold,
               COALESCE(SUM(f.net_sales),0) AS revenue, COALESCE(SUM(f.profit_amount),0) AS profit
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_product p ON f.product_key = p.product_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY p.product_name, p.category
        ORDER BY revenue DESC
        LIMIT :limit
    """), params).mappings().all()
    return {"items": [{"product_name": r["product_name"], "category": r["category"], "quantity_sold": int(r["quantity_sold"]), "revenue": float(r["revenue"]), "profit": float(r["profit"])} for r in rows]}


@router.get("/category-revenue")
def category_revenue(
    period: str = "year",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _where(period, start_date, end_date)
    rows = db.execute(text(f"""
        SELECT p.category, COALESCE(SUM(f.net_sales),0) AS revenue, COALESCE(SUM(f.quantity),0) AS quantity
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_product p ON f.product_key = p.product_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY p.category
        ORDER BY revenue DESC
    """), params).mappings().all()
    return {"items": [{"category": r["category"], "revenue": float(r["revenue"]), "quantity": int(r["quantity"])} for r in rows]}


@router.get("/payment-distribution")
def payment_distribution(
    period: str = "year",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _where(period, start_date, end_date)
    rows = db.execute(text(f"""
        SELECT pay.payment_method, pay.payment_status,
               COALESCE(SUM(f.net_sales),0) AS revenue, COUNT(DISTINCT f.order_id) AS orders
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_payment pay ON f.payment_key = pay.payment_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY pay.payment_method, pay.payment_status
        ORDER BY revenue DESC
    """), params).mappings().all()
    return {"items": [{"payment_method": r["payment_method"], "payment_status": r["payment_status"], "revenue": float(r["revenue"]), "orders": int(r["orders"])} for r in rows]}
