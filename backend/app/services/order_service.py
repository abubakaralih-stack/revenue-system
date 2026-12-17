from decimal import Decimal
from sqlalchemy.orm import Session
from fastapi import HTTPException
from datetime import datetime, timezone
import secrets

from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.customer import Customer
from app.models.payment import Payment


def generate_order_number() -> str:
    ts = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    return f"ORD-{ts}-{secrets.token_hex(2).upper()}"


def calculate_order_totals(db: Session, items_data, discount_amount: Decimal):
    subtotal = Decimal("0.00")
    item_rows = []
    for item in items_data:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        if item.quantity > product.stock_quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for product '{product.name}'")
        unit_price = Decimal(str(item.unit_price)) if item.unit_price is not None else Decimal(str(product.unit_price))
        if unit_price <= 0:
            raise HTTPException(status_code=400, detail="Unit price must be positive")
        line_total = (unit_price * item.quantity).quantize(Decimal("0.01"))
        subtotal += line_total
        item_rows.append({
            "product": product,
            "product_id": product.id,
            "quantity": item.quantity,
            "unit_price": unit_price,
            "line_total": line_total,
        })
    discount = Decimal(str(discount_amount or 0)).quantize(Decimal("0.01"))
    if discount < 0 or discount > subtotal:
        raise HTTPException(status_code=400, detail="Discount must be between 0 and subtotal")
    total = (subtotal - discount).quantize(Decimal("0.01"))
    return subtotal.quantize(Decimal("0.01")), discount, total, item_rows


def create_order(db: Session, payload):
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    subtotal, discount, total, item_rows = calculate_order_totals(db, payload.items, payload.discount_amount)
    order = Order(
        order_number=generate_order_number(),
        customer_id=payload.customer_id,
        status=payload.status or "Pending",
        subtotal=subtotal,
        discount_amount=discount,
        total_amount=total,
        notes=payload.notes,
    )
    db.add(order)
    db.flush()
    for row in item_rows:
        db.add(OrderItem(
            order_id=order.id,
            product_id=row["product_id"],
            quantity=row["quantity"],
            unit_price=row["unit_price"],
            line_total=row["line_total"],
        ))
        # decrement stock for non-cancelled orders
        if order.status not in ("Cancelled", "Refunded"):
            row["product"].stock_quantity -= row["quantity"]

    # optional payment
    if payload.payment_method:
        pay_status = payload.payment_status or "Pending"
        payment = Payment(
            order_id=order.id,
            payment_method=payload.payment_method,
            payment_status=pay_status,
            amount=total,
            reference_no=None,
            paid_at=datetime.now(timezone.utc) if pay_status == "Paid" else None,
        )
        db.add(payment)

    db.commit()
    db.refresh(order)
    return order


def update_order_status(db: Session, order: Order, new_status: str):
    allowed = {"Pending", "Processing", "Shipped", "Delivered", "Cancelled", "Refunded"}
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail="Invalid order status")
    old = order.status
    if old == new_status:
        return order
    # handle stock adjustments for cancellation/refund transitions
    was_active = old not in ("Cancelled", "Refunded")
    will_be_active = new_status not in ("Cancelled", "Refunded")
    if was_active and not will_be_active:
        # restore stock
        for item in order.items:
            if item.product:
                item.product.stock_quantity += item.quantity
    elif (not was_active) and will_be_active:
        # re-deduct stock, ensure available
        for item in order.items:
            if not item.product or item.product.stock_quantity < item.quantity:
                name = item.product.name if item.product else str(item.product_id)
                raise HTTPException(status_code=400, detail=f"Insufficient stock to reactivate order for '{name}'")
        for item in order.items:
            item.product.stock_quantity -= item.quantity

    order.status = new_status
    # sync payment status for refunds/cancellations
    if order.payment:
        if new_status == "Refunded":
            order.payment.payment_status = "Refunded"
        elif new_status == "Cancelled" and order.payment.payment_status == "Pending":
            order.payment.payment_status = "Failed"
    db.commit()
    db.refresh(order)
    return order
