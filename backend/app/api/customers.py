from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.core.exceptions import forbidden, not_found
from app.database import get_db
from app.models.customer import Customer
from app.models.lead import Lead
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.customer import CustomerCreate, CustomerRead, CustomerUpdate
from app.services.pagination import paginate

router = APIRouter(prefix="/customers", tags=["Customers"])


def _scoped_customer_query(db: Session, current_user: User):
    """Admin sees all active customers; Staff only sees customers tied to leads assigned to them (section 5.3)."""
    query = db.query(Customer).filter(Customer.is_active.is_(True))
    if current_user.role != UserRole.ADMIN:
        query = query.join(Lead, Lead.customer_id == Customer.id).filter(Lead.assigned_to == current_user.id).distinct()
    return query


@router.get("", response_model=PaginatedResponse[CustomerRead])
def list_customers(
    q: str | None = Query(default=None, description="Search by name, phone, or email"),
    page: int = 1,
    page_size: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = _scoped_customer_query(db, current_user)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Customer.first_name.ilike(like), Customer.last_name.ilike(like), Customer.phone.ilike(like), Customer.email.ilike(like)))
    return paginate(query.order_by(Customer.id.desc()), page, page_size)


@router.post("", response_model=CustomerRead, status_code=201)
def create_customer(payload: CustomerCreate, _admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    customer = Customer(**payload.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


def _get_visible_customer_or_404(db: Session, current_user: User, customer_id: int) -> Customer:
    customer = db.query(Customer).filter(Customer.id == customer_id, Customer.is_active.is_(True)).first()
    if not customer:
        raise not_found("Customer")
    if current_user.role != UserRole.ADMIN:
        has_lead = db.query(Lead).filter(Lead.customer_id == customer_id, Lead.assigned_to == current_user.id).first()
        if not has_lead:
            raise forbidden("You do not have access to this customer")
    return customer


@router.get("/{customer_id}", response_model=CustomerRead)
def get_customer(customer_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_visible_customer_or_404(db, current_user, customer_id)


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(customer_id: int, payload: CustomerUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    customer = _get_visible_customer_or_404(db, current_user, customer_id)

    data = payload.model_dump(exclude_unset=True)
    if current_user.role != UserRole.ADMIN:
        # Section 5.3: Staff may only update name, phone, email (which is everything CustomerUpdate exposes anyway,
        # but 'company' is excluded from what Staff can change).
        data.pop("company", None)

    for field, value in data.items():
        setattr(customer, field, value)
    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=204)
def soft_delete_customer(customer_id: int, _admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise not_found("Customer")
    customer.is_active = False
    db.commit()
