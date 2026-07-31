"""
Async SQLAlchemy session factory.
Supports SQLite (dev) and PostgreSQL (prod) via DATABASE_URL.
Auto-migrates missing columns on SQLite tables on startup.
"""
from typing import AsyncGenerator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.logging import get_logger
from app.db.models import Base

logger = get_logger(__name__)

# ---------------------------------------------------------------------------
# Engine
# ---------------------------------------------------------------------------

connect_args = {}
if "sqlite" in settings.database_url:
    connect_args["check_same_thread"] = False
    connect_args["timeout"] = 30

engine = create_async_engine(
    settings.database_url,
    echo=settings.debug,
    connect_args=connect_args,
    pool_pre_ping=True,
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


# ---------------------------------------------------------------------------
# Dependency — use in FastAPI route handlers
# ---------------------------------------------------------------------------

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


# ---------------------------------------------------------------------------
# Init DB & Migration Helper
# ---------------------------------------------------------------------------

async def _migrate_sqlite_columns(conn) -> None:
    """Ensure newly added columns exist in existing SQLite database tables."""
    new_columns = [
        # ats_reports table
        ("ats_reports", "action_verb_suggestions", "JSON"),
        ("ats_reports", "impact_statement_suggestions", "JSON"),
        ("ats_reports", "missing_sections", "JSON"),
        ("ats_reports", "readability_issues", "JSON"),
        ("ats_reports", "before_after_examples", "JSON"),
        # chat_sessions table
        ("chat_sessions", "embedding_model", "VARCHAR(100) DEFAULT ''"),
        ("chat_sessions", "vector_store", "VARCHAR(50) DEFAULT 'chroma'"),
        ("chat_sessions", "message_count", "INTEGER DEFAULT 0"),
        ("chat_sessions", "is_pinned", "BOOLEAN DEFAULT 0"),
        ("chat_sessions", "is_archived", "BOOLEAN DEFAULT 0"),
        ("chat_sessions", "is_favorite", "BOOLEAN DEFAULT 0"),
    ]

    for table_name, column_name, column_type in new_columns:
        try:
            # Check existing columns in table
            res = await conn.execute(text(f"PRAGMA table_info({table_name})"))
            columns = [row[1] for row in res.fetchall()]
            if column_name not in columns:
                logger.info(f"Auto-migrating SQLite: adding {column_name} to {table_name}")
                await conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_type}"))
        except Exception as e:
            logger.warning(f"Migration check skipped for {table_name}.{column_name}: {e}")


async def init_db() -> None:
    """Create all tables and run automatic column migrations."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if "sqlite" in settings.database_url:
            await _migrate_sqlite_columns(conn)
