"""
Small helper to apply page/page_size to any SQLAlchemy query and return a
PaginatedResponse-shaped dict.
"""
import math
from sqlalchemy.orm import Query


def paginate(query: Query, page: int = 1, page_size: int = 20) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    pages = math.ceil(total / page_size) if total else 0

    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}
