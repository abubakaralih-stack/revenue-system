from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import Optional

from app.database.session import get_db
from app.models.order import Order, OrderItem
from app.models.customer import Customer
from app.models.user import User
from app.schemas.order import OrderCreate, OrderOut, OrderStatusUpdate
from app.schemas.common import Paginated
from app.core.deps import get_current_user
from app.services.order_service import create_order, update_order_status

router = APIRouter()


def order_query(db: Session):
    return db.query(Order).options(
        joinedload(Order.customer),
        joinedload(Order.items).joinedload(OrderItem.product),
        joinedload(Order.payment),
    )


@router.get("", response_model=Paginated[OrderOut])
def list_orders(
    q: Optional[str] = None,
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = order_query(db)
    if q:
        like = f"%{q}%"
        query = query.join(Customer, Order.customer_id == Customer.id).filter(
            (Order.order_number.ilike(like)) | (Customer.full_name.ilike(like))
        )
    if status:
        query = query.filter(Order.status == status)
    total = query.order_by(None).distinct().count()
    items = query.order_by(Order.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    # dedupe due to joined eager loads
    seen = set()
    unique_items = []
    for o in items:
        if o.id not in seen:
            seen.add(o.id)
            unique_items.append(o)
    return {"items": unique_items, "total": total, "page": page, "page_size": page_size}


@router.post("", response_model=OrderOut, status_code=201)
def create_order_endpoint(payload: OrderCreate, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    order = create_order(db, payload)
    return order_query(db).filter(Order.id == order.id).first()


@router.get("/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    order = order_query(db).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.put("/{order_id}", response_model=OrderOut)
def update_order(order_id: int, payload: OrderStatusUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    order = db.query(Order).options(joinedload(Order.items).joinedload(OrderItem.product), joinedload(Order.payment)).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    update_order_status(db, order, payload.status)
    return order_query(db).filter(Order.id == order_id).first()
