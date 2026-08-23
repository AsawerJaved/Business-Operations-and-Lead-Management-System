"""
Shared FastAPI dependencies: DB session passthrough, current-user resolution,
and role-based guards.
"""
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.exceptions import unauthorized, forbidden
from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import User, UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    payload = decode_access_token(token)
    if payload is None or "sub" not in payload:
        raise unauthorized()

    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if user is None or not user.is_active:
        raise unauthorized("User not found or inactive")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.ADMIN:
        raise forbidden("Admin privileges required")
    return current_user


def require_staff_or_admin(current_user: User = Depends(get_current_user)) -> User:
    # Every authenticated, active user is either STAFF or ADMIN — kept as an explicit
    # dependency for readability at call sites.
    return current_user
