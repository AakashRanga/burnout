"""Database engine and session management (MySQL 8.0 primary via PyMySQL)."""
from __future__ import annotations

import logging
import pymysql
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


def _ensure_mysql_database(host: str, port: int, user: str, password: str, database: str) -> None:
    """Create the MySQL schema if it does not already exist."""
    connection = pymysql.connect(
        host=host,
        port=port,
        user=user,
        password=password,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{database}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
    finally:
        connection.close()


def build_engine():
    settings = get_settings()
    if settings.use_sqlite_fallback:
        logger.warning("USE_SQLITE_FALLBACK=true -> using local SQLite database for testing.")
        return create_engine(
            "sqlite:///./calmicu_dev.db",
            connect_args={"check_same_thread": False},
            future=True,
        )

    try:
        _ensure_mysql_database(
            host=settings.mysql_host,
            port=settings.mysql_port,
            user=settings.mysql_user,
            password=settings.mysql_password,
            database=settings.mysql_database,
        )
    except Exception as exc:
        logger.warning(
            "Could not auto-create MySQL database '%s' (%s). "
            "Attempting direct connection (run backend/mysql_workbench_schema.sql in MySQL Workbench if needed).",
            settings.mysql_database,
            exc,
        )

    return create_engine(
        settings.mysql_url,
        pool_pre_ping=True,
        pool_recycle=1800,
        future=True,
    )


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_health() -> str:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected"
    except Exception as exc:
        return f"error: {exc}"
