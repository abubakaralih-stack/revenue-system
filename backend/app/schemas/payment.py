from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field
from typing import Optional


class PaymentCreate(BaseModel):
    order_id: int
    payment_method: str = Field(pattern="^(Cash|Bank Transfer|E-Wallet|Credit/Debit Card)$")
    payment_status: str = Field(default="Pending", pattern="^(Pending|Paid|Failed|Refunded)$")
    amount: Optional[Decimal] = Field(default=None, gt=0)
    reference_no: Optional[str] = None


class PaymentUpdate(BaseModel):
    payment_method: Optional[str] = Field(default=None, pattern="^(Cash|Bank Transfer|E-Wallet|Credit/Debit Card)$")
    payment_status: Optional[str] = Field(default=None, pattern="^(Pending|Paid|Failed|Refunded)$")
    amount: Optional[Decimal] = Field(default=None, gt=0)
    reference_no: Optional[str] = None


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
