from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Optional
from datetime import date

from app.database.session import get_db
from app.core.deps import get_current_user
from app.models.user import User

router = APIRouter()


def _filters(start_date: Optional[date], end_date: Optional[date]):
    clauses = []
    params = {}
    if start_date:
        clauses.append("d.full_date >= :start_date")
        params["start_date"] = start_date
    if end_date:
        clauses.append("d.full_date <= :end_date")
        params["end_date"] = end_date
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    return where, params


@router.get("/sales")
def sales_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    group_by: str = Query("day", pattern="^(day|week|month|quarter|year)$"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _filters(start_date, end_date)
    group_map = {
        "day": "d.full_date",
        "week": "DATE_TRUNC('week', d.full_date)",
        "month": "DATE_TRUNC('month', d.full_date)",
        "quarter": "DATE_TRUNC('quarter', d.full_date)",
        "year": "DATE_TRUNC('year', d.full_date)",
    }
    grp = group_map[group_by]
    rows = db.execute(text(f"""
        SELECT {grp} AS period,
               COUNT(DISTINCT f.order_id) AS orders,
               COALESCE(SUM(f.quantity),0) AS items_sold,
               COALESCE(SUM(f.gross_sales),0) AS gross_sales,
               COALESCE(SUM(f.discount_amount),0) AS discount_amount,
               COALESCE(SUM(f.net_sales),0) AS net_sales,
               COALESCE(SUM(f.profit_amount),0) AS profit
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY period
        ORDER BY period
    """), params).mappings().all()
    items = []
    for r in rows:
        items.append({
            "period": str(r["period"])[:10],
            "orders": int(r["orders"]),
            "items_sold": int(r["items_sold"]),
            "gross_sales": float(r["gross_sales"]),
            "discount_amount": float(r["discount_amount"]),
            "net_sales": float(r["net_sales"]),
            "profit": float(r["profit"]),
        })
    summary = {
        "orders": sum(i["orders"] for i in items),
        "items_sold": sum(i["items_sold"] for i in items),
        "gross_sales": round(sum(i["gross_sales"] for i in items), 2),
        "discount_amount": round(sum(i["discount_amount"] for i in items), 2),
        "net_sales": round(sum(i["net_sales"] for i in items), 2),
        "profit": round(sum(i["profit"] for i in items), 2),
    }
    return {"group_by": group_by, "items": items, "summary": summary}


@router.get("/revenue")
def revenue_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _filters(start_date, end_date)
    rows = db.execute(text(f"""
        SELECT d.full_date AS date, d.month_name, d.quarter, d.year,
               COALESCE(SUM(f.net_sales),0) AS net_sales,
               COALESCE(SUM(f.gross_sales),0) AS gross_sales,
               COALESCE(SUM(f.discount_amount),0) AS discount_amount,
               COALESCE(SUM(f.profit_amount),0) AS profit,
               COUNT(DISTINCT f.order_id) AS orders
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY d.full_date, d.month_name, d.quarter, d.year
        ORDER BY d.full_date DESC
    """), params).mappings().all()
    items = [{
        "date": str(r["date"]), "month_name": r["month_name"], "quarter": int(r["quarter"]), "year": int(r["year"]),
        "gross_sales": float(r["gross_sales"]), "discount_amount": float(r["discount_amount"]),
        "net_sales": float(r["net_sales"]), "profit": float(r["profit"]), "orders": int(r["orders"])
    } for r in rows]
    total = round(sum(i["net_sales"] for i in items), 2)
    return {"items": items, "summary": {"total_revenue": total, "total_orders": sum(i["orders"] for i in items), "total_profit": round(sum(i["profit"] for i in items), 2)}}


@router.get("/products")
def product_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    where, params = _filters(start_date, end_date)
    rows = db.execute(text(f"""
        SELECT p.product_name, p.category,
               COALESCE(SUM(f.quantity),0) AS quantity_sold,
               COALESCE(SUM(f.gross_sales),0) AS gross_sales,
               COALESCE(SUM(f.discount_amount),0) AS discount_amount,
               COALESCE(SUM(f.net_sales),0) AS net_sales,
               COALESCE(SUM(f.profit_amount),0) AS profit
        FROM warehouse.fact_sales f
        JOIN warehouse.dim_product p ON f.product_key = p.product_key
        JOIN warehouse.dim_date d ON f.date_key = d.date_key
        {where}
        GROUP BY p.product_name, p.category
        ORDER BY net_sales DESC
    """), params).mappings().all()
    items = [{"product_name": r["product_name"], "category": r["category"], "quantity_sold": int(r["quantity_sold"]),
              "gross_sales": float(r["gross_sales"]), "discount_amount": float(r["discount_amount"]),
              "net_sales": float(r["net_sales"]), "profit": float(r["profit"])} for r in rows]
    return {"items": items, "summary": {"total_revenue": round(sum(i["net_sales"] for i in items), 2), "total_quantity": sum(i["quantity_sold"] for i in items)}}
