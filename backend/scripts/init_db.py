"""
Creates all tables. Run with: python -m scripts.init_db
(For production, use Alembic migrations instead.)
"""
from app.database import Base, engine
import app.models  # noqa: F401 ensures all models are registered on Base.metadata


def main():
    Base.metadata.create_all(bind=engine)
    print("Tables created.")


if __name__ == "__main__":
    main()
