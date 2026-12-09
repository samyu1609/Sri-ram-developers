from sqlalchemy import Integer, cast, func, literal, select, text, true
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.membership import BuyerProfile
from backend.app.models.system import IdSequence


def _portable_next_id(db: Session, name: str, model, field_name: str) -> str:
    """Atomically allocate a numeric ID on SQLite using an UPSERT ... RETURNING."""
    numeric_id = cast(getattr(model, field_name), Integer)
    # SQLite requires a WHERE clause before ON CONFLICT for INSERT ... SELECT.
    initial_value = select(literal(name), func.coalesce(func.max(numeric_id), 0) + 1).where(true())
    statement = sqlite_insert(IdSequence).from_select(["name", "value"], initial_value)
    statement = statement.on_conflict_do_update(
        index_elements=[IdSequence.name],
        set_={"value": IdSequence.value + 1},
    ).returning(IdSequence.value)
    return str(db.execute(statement).scalar_one())


def _next_id(db: Session, name: str, sequence_name: str, model, field_name: str) -> str:
    dialect = db.get_bind().dialect.name
    if dialect == "postgresql":
        # Sequences are installed and initialized by the additive Alembic migration.
        return str(int(db.execute(text(f"SELECT nextval('{sequence_name}')")).scalar_one()))
    if dialect == "sqlite":
        return _portable_next_id(db, name, model, field_name)
    raise RuntimeError(f"No concurrency-safe ID allocator is configured for database dialect '{dialect}'")


def next_leader_id(db: Session) -> str:
    """Atomically allocate the next numeric RERA partner ID."""
    return _next_id(db, "leader", "leader_id_seq", ChannelPartner, "partner_code")


def next_member_id(db: Session) -> str:
    """Atomically allocate the next numeric buyer/member ID."""
    return _next_id(db, "member", "member_id_seq", BuyerProfile, "buyer_code")
