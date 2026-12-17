from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from datetime import datetime, timezone

from app.database.session import get_db
from app.models.payment import Payment
from app.models.order import Order
from app.models.user import User
from app.schemas.payment import PaymentCreate, PaymentUpdate, PaymentOut
from app.schemas.common import Paginated
from app.core.deps import get_current_user

router = APIRouter()


@router.get("", response_model=Paginated[PaymentOut])
def list_payments(
    status: Optional[str] = None,
    method: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Payment)
    if status:
        query = query.filter(Payment.payment_status == status)
    if method:
        query = query.filter(Payment.payment_method == method)
    total = query.count()
    items = query.order_by(Payment.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post("", response_model=PaymentOut, status_code=201)
def create_payment(payload: PaymentCreate, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if db.query(Payment).filter(Payment.order_id == payload.order_id).first():
        raise HTTPException(status_code=400, detail="Payment already exists for this order")
    amount = payload.amount if payload.amount is not None else order.total_amount
    payment = Payment(
        order_id=payload.order_id,
        payment_method=payload.payment_method,
        payment_status=payload.payment_status,
        amount=amount,
        reference_no=payload.reference_no,
        paid_at=datetime.now(timezone.utc) if payload.payment_status == "Paid" else None,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


@router.get("/{payment_id}", response_model=PaymentOut)
def get_payment(payment_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return payment


@router.put("/{payment_id}", response_model=PaymentOut)
def update_payment(payment_id: int, payload: PaymentUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(payment, k, v)
    if "payment_status" in data:
        payment.paid_at = datetime.now(timezone.utc) if payment.payment_status == "Paid" else (payment.paid_at if payment.payment_status == "Refunded" else None)
    db.commit()
    db.refresh(payment)
    return payment
