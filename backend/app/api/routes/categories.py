from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.database.session import get_db
from app.models.category import Category
from app.schemas.product import CategoryCreate, CategoryOut
from app.schemas.common import Message
from app.core.deps import require_roles, get_current_user
from app.models.user import User

router = APIRouter()
admin_only = require_roles("ADMIN")


@router.get("", response_model=list[CategoryOut])
def list_categories(q: Optional[str] = None, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    query = db.query(Category)
    if q:
        query = query.filter(Category.name.ilike(f"%{q}%"))
    return query.order_by(Category.name.asc()).all()


@router.post("", response_model=CategoryOut, status_code=201)
def create_category(payload: CategoryCreate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    if db.query(Category).filter(Category.name == payload.name).first():
        raise HTTPException(status_code=400, detail="Category name already exists")
    cat = Category(name=payload.name, description=payload.description)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.put("/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, payload: CategoryCreate, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    existing = db.query(Category).filter(Category.name == payload.name, Category.id != category_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Category name already exists")
    cat.name = payload.name
    cat.description = payload.description
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/{category_id}", response_model=Message)
def delete_category(category_id: int, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    if cat.products:
        raise HTTPException(status_code=400, detail="Cannot delete category with existing products")
    db.delete(cat)
    db.commit()
    return {"message": "Category deleted"}
