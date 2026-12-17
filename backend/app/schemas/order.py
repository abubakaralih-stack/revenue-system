from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field
from typing import Optional, List
from app.schemas.customer import CustomerOut
from app.schemas.product import ProductOut


class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    unit_price: Optional[Decimal] = None  # if omitted, use product price


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    line_total: Decimal
    product: Optional[ProductOut] = None

    class Config:
        from_attributes = True


class OrderCreate(BaseModel):
    customer_id: int
    status: str = Field(default="Pending")
    discount_amount: Decimal = Field(default=0, ge=0)
    notes: Optional[str] = None
    items: List[OrderItemCreate] = Field(min_length=1)
    # optional payment info at creation
    payment_method: Optional[str] = None
    payment_status: Optional[str] = "Pending"


class OrderStatusUpdate(BaseModel):
    status: str


class OrderOut(BaseModel):
    id: int
    order_number: str
    customer_id: int
    status: str
    subtotal: Decimal
    discount_amount: Decimal
    total_amount: Decimal
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
    customer: Optional[CustomerOut] = None
    items: List[OrderItemOut] = []
    payment: Optional["PaymentOut"] = None

    class Config:
        from_attributes = True


class PaymentOut(BaseModel):
    id: int
    order_id: int
    payment_method: str
    payment_status: str
    amount: Decimal
    reference_no: Optional[str]
    paid_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True

OrderOut.model_rebuild()
