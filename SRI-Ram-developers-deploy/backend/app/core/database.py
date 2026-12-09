from typing import Generator
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, Session, declarative_base
from sqlalchemy.pool import StaticPool
from backend.app.core.config import settings
from backend.app.core.logging import logger


def build_engine(database_url: str):
    """Create SQLAlchemy engine configured cleanly for PostgreSQL or SQLite."""
    if database_url.startswith("sqlite"):
        kwargs = {
            "connect_args": {"check_same_thread": False, "timeout": 15},
            "echo": False,
        }
        if ":memory:" in database_url:
            kwargs["poolclass"] = StaticPool
        sqlite_engine = create_engine(database_url, **kwargs)

        @event.listens_for(sqlite_engine, "connect")
        def _enable_sqlite_fks(dbapi_conn, _connection_record):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON;")
            cursor.close()

        return sqlite_engine

    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        echo=False,
    )


engine = build_engine(settings.DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency to yield database sessions with auto-close."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> dict:
    """Verify database reachability and return engine metadata."""
    try:
        dialect = engine.dialect.name
        with engine.connect() as conn:
            if dialect == "sqlite":
                row = conn.execute(text("SELECT sqlite_version(), datetime('now');")).fetchone()
                return {
                    "connected": True,
                    "version": f"SQLite {row[0]}" if row else "SQLite",
                    "database": str(engine.url.database or ":memory:"),
                    "timestamp": str(row[1]) if row else None,
                }
            result = conn.execute(text("SELECT version(), current_database(), now();")).fetchone()
            return {
                "connected": True,
                "version": result[0] if result else "Unknown",
                "database": result[1] if result else settings.POSTGRES_DB,
                "timestamp": str(result[2]) if result else None,
            }
    except Exception as exc:
        logger.error(f"Database connection check failed: {exc}")
        return {
            "connected": False,
            "error": str(exc),
            "database": settings.POSTGRES_DB,
        }
