from alembic import context

from backend import models  # noqa: F401  (registers the tables)
from backend.db import Base, engine

connection = context.config.attributes.get("connection")


def run(conn):
    context.configure(connection=conn, target_metadata=Base.metadata, render_as_batch=conn.dialect.name == "sqlite")
    with context.begin_transaction():
        context.run_migrations()


if connection is not None:
    run(connection)
else:
    with engine.begin() as conn:
        run(conn)
