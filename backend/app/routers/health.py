from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.core.database import engine, get_db

router = APIRouter(tags=["health"])


@router.get("/health")
@router.get("/health/db")
def health(db: Session = Depends(get_db)):
    settings = get_settings()
    database_engine = f"{engine.url.get_backend_name()}+{engine.url.get_driver_name()}"
    try:
        db.execute(text("select 1"))
        database_status = "ok"
        status = "ok"
    except SQLAlchemyError as exc:
        database_status = "error"
        status = "degraded"
    return {
        "status": status,
        "database": database_status,
        "database_engine": database_engine,
        "database_type": engine.url.get_backend_name(),
        "app": settings.app_name,
    }
