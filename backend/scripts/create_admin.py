"""
Bootstraps the first Admin account, per spec section 4.2:
"The exact mechanism for creating the initial Admin account is an
implementation/deployment decision." Run with: python -m scripts.create_admin
"""
from app.config import get_settings
from app.core.security import hash_password
from app.database import SessionLocal
from app.models.user import User, UserRole

settings = get_settings()


def main():
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == settings.INITIAL_ADMIN_EMAIL).first()
        if existing:
            print(f"Admin already exists: {existing.email}")
            return

        admin = User(
            first_name="Admin",
            last_name="User",
            email=settings.INITIAL_ADMIN_EMAIL,
            password_hash=hash_password(settings.INITIAL_ADMIN_PASSWORD),
            role=UserRole.ADMIN,
        )
        db.add(admin)
        db.commit()
        print(f"Admin created: {admin.email} / (password from INITIAL_ADMIN_PASSWORD env var)")
    finally:
        db.close()


if __name__ == "__main__":
    main()
