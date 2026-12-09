"""Phase 17: portal login ID, refresh-token rotation, token revocation, login throttling.

Revision ID: f0a1b2c3d4e5
Revises: e9f0a1b2c3d4

Additive only. No existing column is altered or dropped, no role is renamed, no password
hash is touched. Every new users column is nullable, so all existing accounts stay valid.

Backfill: users.login_id is filled from the business codes that already exist
(leader partner_code, member buyer_code, employee_id_code). A code that would collide with
one already assigned is skipped (that user still signs in with email). Nothing is overwritten.

Downgrade drops the three new tables and the four new users columns. login_id values are
lost on downgrade (they are derived data and can be re-created by upgrading again).
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f0a1b2c3d4e5"
down_revision: Union[str, None] = "e9f0a1b2c3d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TS = lambda: sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False)  # noqa: E731
_TS2 = lambda: sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False)  # noqa: E731


def _has_column(bind, table: str, column: str) -> bool:
    return column in {c["name"] for c in sa.inspect(bind).get_columns(table)}


def _has_table(bind, table: str) -> bool:
    return table in sa.inspect(bind).get_table_names()


def upgrade() -> None:
    bind = op.get_bind()

    # ---- users: new nullable columns (idempotent) -------------------------------------
    with op.batch_alter_table("users") as batch_op:
        if not _has_column(bind, "users", "login_id"):
            batch_op.add_column(sa.Column("login_id", sa.String(60), nullable=True))
        if not _has_column(bind, "users", "last_login_at"):
            batch_op.add_column(sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True))
        if not _has_column(bind, "users", "password_changed_at"):
            batch_op.add_column(sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=True))
        if not _has_column(bind, "users", "tokens_valid_after"):
            batch_op.add_column(sa.Column("tokens_valid_after", sa.DateTime(timezone=True), nullable=True))
    existing_ix = {i["name"] for i in sa.inspect(bind).get_indexes("users")}
    if "ix_users_login_id" not in existing_ix:
        op.create_index("ix_users_login_id", "users", ["login_id"], unique=True)

    # ---- tables ---------------------------------------------------------------------
    if not _has_table(bind, "auth_refresh_tokens"):
        op.create_table(
            "auth_refresh_tokens",
            sa.Column("user_id", sa.Uuid(), nullable=False),
            sa.Column("family_id", sa.Uuid(), nullable=False),
            sa.Column("token_hash", sa.String(64), nullable=False),
            sa.Column("portal", sa.String(10), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("revoked_reason", sa.String(30), nullable=True),
            sa.Column("ip_address", sa.String(50), nullable=True),
            sa.Column("id", sa.Uuid(), nullable=False),
            _TS(), _TS2(),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_auth_refresh_tokens_token_hash", "auth_refresh_tokens", ["token_hash"], unique=True)
        op.create_index("ix_auth_refresh_tokens_user_id", "auth_refresh_tokens", ["user_id"])
        op.create_index("ix_auth_refresh_tokens_family_id", "auth_refresh_tokens", ["family_id"])
        op.create_index("ix_auth_refresh_tokens_expires_at", "auth_refresh_tokens", ["expires_at"])
        op.create_index("ix_auth_refresh_tokens_id", "auth_refresh_tokens", ["id"])

    if not _has_table(bind, "auth_revoked_tokens"):
        op.create_table(
            "auth_revoked_tokens",
            sa.Column("jti", sa.String(64), nullable=False),
            sa.Column("user_id", sa.Uuid(), nullable=True),
            sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("jti"),
        )
        op.create_index("ix_auth_revoked_tokens_user_id", "auth_revoked_tokens", ["user_id"])
        op.create_index("ix_auth_revoked_tokens_expires_at", "auth_revoked_tokens", ["expires_at"])

    if not _has_table(bind, "auth_login_attempts"):
        op.create_table(
            "auth_login_attempts",
            sa.Column("identifier_hash", sa.String(64), nullable=False),
            sa.Column("ip_address", sa.String(50), nullable=True),
            sa.Column("portal", sa.String(10), nullable=True),
            sa.Column("kind", sa.String(20), nullable=False, server_default="LOGIN"),
            sa.Column("success", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("reason", sa.String(40), nullable=True),
            sa.Column("id", sa.Uuid(), nullable=False),
            _TS(), _TS2(),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_auth_login_attempts_identifier_hash", "auth_login_attempts", ["identifier_hash"])
        op.create_index("ix_auth_login_attempts_ip_address", "auth_login_attempts", ["ip_address"])
        op.create_index("ix_auth_login_attempts_id", "auth_login_attempts", ["id"])

    # ---- backfill login_id from existing business codes (never overwrites) -------------
    taken = {r[0] for r in bind.execute(sa.text("SELECT login_id FROM users WHERE login_id IS NOT NULL"))}
    sources = (
        ("channel_partners", "partner_code"),
        ("buyer_profiles", "buyer_code"),
        ("employees", "employee_id_code"),
    )
    for table, column in sources:
        if not _has_table(bind, table) or not _has_column(bind, table, column):
            continue
        rows = bind.execute(sa.text(
            f"SELECT t.user_id, t.{column} FROM {table} t JOIN users u ON u.id = t.user_id "
            f"WHERE t.{column} IS NOT NULL AND u.login_id IS NULL"
        )).fetchall()
        for user_id, code in rows:
            canonical = str(code).strip().upper()
            if not canonical or canonical in taken:
                continue
            bind.execute(sa.text("UPDATE users SET login_id = :c WHERE id = :i AND login_id IS NULL"),
                         {"c": canonical, "i": user_id})
            taken.add(canonical)


def downgrade() -> None:
    bind = op.get_bind()
    for table in ("auth_login_attempts", "auth_revoked_tokens", "auth_refresh_tokens"):
        if _has_table(bind, table):
            op.drop_table(table)
    existing_ix = {i["name"] for i in sa.inspect(bind).get_indexes("users")}
    if "ix_users_login_id" in existing_ix:
        op.drop_index("ix_users_login_id", table_name="users")
    with op.batch_alter_table("users") as batch_op:
        for col in ("tokens_valid_after", "password_changed_at", "last_login_at", "login_id"):
            if _has_column(bind, "users", col):
                batch_op.drop_column(col)
