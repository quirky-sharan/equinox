from pathlib import Path

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import NullPool

from .config import settings

_is_sqlite = settings.DATABASE_URL.startswith("sqlite")

# Serverless functions come and go, so the database's own pooler does the pooling (NullPool).
# prepare_threshold=None is required by transaction-mode poolers such as Neon's.
engine = (
    create_engine(settings.DATABASE_URL, connect_args={"check_same_thread": False, "timeout": 15})
    if _is_sqlite
    else create_engine(settings.DATABASE_URL, poolclass=NullPool, connect_args={"prepare_threshold": None})
)

if _is_sqlite:
    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")


class Base(DeclarativeBase):
    pass


SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db():
    with SessionLocal() as db:
        yield db


def migrate() -> None:
    """Bring the database up to date. Cheap when nothing changed; safe when several instances start."""
    from alembic import command
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    config = Config()
    config.set_main_option("script_location", str(Path(__file__).with_name("migrations")))
    head = ScriptDirectory.from_config(config).get_current_head()
    with engine.begin() as connection:
        if not _is_sqlite:
            connection.execute(text("SELECT pg_advisory_xact_lock(727001)"))
        if inspect(connection).has_table("alembic_version"):
            if connection.scalar(text("SELECT version_num FROM alembic_version")) == head:
                return
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
