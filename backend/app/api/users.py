from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.core.security import hash_password
from app.database import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserRead, UserUpdateAdmin, UserUpdateSelf

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserRead)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserRead)
def update_my_profile(payload: UserUpdateSelf, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = payload.model_dump(exclude_unset=True)
    if "password" in data and data["password"]:
        current_user.password_hash = hash_password(data.pop("password"))
    for field, value in data.items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("", response_model=UserRead, status_code=201)
def create_staff_account(payload: UserCreate, _admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Section 4.2: Staff accounts are created by Admin (no public registration)."""
    user = User(
        first_name=payload.first_name,
        last_name=payload.last_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("", response_model=list[UserRead])
def list_users(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(User).order_by(User.id).all()


@router.get("/admins", response_model=list[UserRead])
def list_admins(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Returns active admin users. Available to all authenticated users (staff need this for chat escalation)."""
    from app.models.user import UserRole
    return db.query(User).filter(User.role == UserRole.ADMIN, User.is_active.is_(True)).order_by(User.id).all()


@router.patch("/{user_id}", response_model=UserRead)
def update_user(user_id: int, payload: UserUpdateAdmin, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    from app.core.exceptions import bad_request, not_found

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise not_found("User")

    data = payload.model_dump(exclude_unset=True)

    # Self-lockout protection: an Admin must not be able to disable their own
    # account or demote themselves away from ADMIN, since that could leave the
    # system with zero active Admins able to log in and undo it.
    if user.id == admin.id:
        if data.get("is_active") is False:
            raise bad_request("You cannot disable your own account.")
        if "role" in data and data["role"] != user.role:
            raise bad_request("You cannot change your own role.")

    if "password" in data and data["password"]:
        user.password_hash = hash_password(data.pop("password"))
    for field, value in data.items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user