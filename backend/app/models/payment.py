from datetime import datetime
from decimal import Decimal
from sqlalchemy import String, DateTime, func, ForeignKey, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), unique=True, nullable=False, index=True)
    payment_method: Mapped[str] = mapped_column(String(50), nullable=False)  # Cash, Bank Transfer, E-Wallet, Credit/Debit Card
    payment_status: Mapped[str] = mapped_column(String(30), nullable=False, default="Pending", index=True)  # Pending, Paid, Failed, Refunded
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    reference_no: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    order = relationship("Order", back_populates="payment")
