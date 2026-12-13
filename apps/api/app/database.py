from collections.abc import AsyncIterator

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from .config import settings
from .models import Base

engine = create_async_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


def _create_all_and_migrate(connection) -> None:
    Base.metadata.create_all(connection)
    # create_all never alters existing tables, so add run-organisation
    # columns to databases created before pin/archive/folders existed.
    columns = {column["name"] for column in inspect(connection).get_columns("task_runs")}
    additions = {
        "pinned": "ALTER TABLE task_runs ADD COLUMN pinned BOOLEAN NOT NULL DEFAULT FALSE",
        "archived": "ALTER TABLE task_runs ADD COLUMN archived BOOLEAN NOT NULL DEFAULT FALSE",
        "folder": "ALTER TABLE task_runs ADD COLUMN folder VARCHAR(120) NOT NULL DEFAULT ''",
    }
    for name, statement in additions.items():
        if name not in columns:
            connection.execute(text(statement))


async def init_database() -> None:
    async with engine.begin() as connection:
        await connection.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await connection.run_sync(_create_all_and_migrate)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
