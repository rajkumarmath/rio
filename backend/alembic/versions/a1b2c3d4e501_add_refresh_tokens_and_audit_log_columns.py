"""add refresh_tokens table and immutable audit_logs columns

Revision ID: a1b2c3d4e501
Revises: f6a8c1d4e912
Create Date: 2027-01-02 01:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1b2c3d4e501"
down_revision: Union[str, Sequence[str], None] = "f6a8c1d4e912"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "refresh_tokens" not in existing_tables:
        op.create_table(
            "refresh_tokens",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("user_id", sa.String(length=64), nullable=False),
            sa.Column("token_hash", sa.String(length=128), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("revoked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        )
        op.create_index("ix_refresh_tokens_id", "refresh_tokens", ["id"], unique=False)
        op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"], unique=False)
        op.create_index("ix_refresh_tokens_token_hash", "refresh_tokens", ["token_hash"], unique=True)
        op.create_index("ix_refresh_tokens_revoked", "refresh_tokens", ["revoked"], unique=False)

    if "audit_logs" in existing_tables:
        existing_cols = {col["name"] for col in inspector.get_columns("audit_logs")}
        existing_indexes = {idx["name"] for idx in inspector.get_indexes("audit_logs")}

        cols_to_add = [
            ("actor_id", sa.Column("actor_id", sa.String(length=64), nullable=True)),
            ("actor_role", sa.Column("actor_role", sa.String(length=30), nullable=True)),
            ("target_entity", sa.Column("target_entity", sa.String(length=60), nullable=True)),
            ("details_json", sa.Column("details_json", sa.JSON(), nullable=True)),
            ("ip_address", sa.Column("ip_address", sa.String(length=64), nullable=True)),
            ("created_at", sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True)),
        ]
        for col_name, col_def in cols_to_add:
            if col_name not in existing_cols:
                op.add_column("audit_logs", col_def)

        for idx_name, col in [
            ("ix_audit_logs_actor_id", "actor_id"),
            ("ix_audit_logs_actor_role", "actor_role"),
            ("ix_audit_logs_target_entity", "target_entity"),
            ("ix_audit_logs_created_at", "created_at"),
        ]:
            if idx_name not in existing_indexes:
                op.create_index(idx_name, "audit_logs", [col], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "refresh_tokens" in inspector.get_table_names():
        for idx_name in (
            "ix_refresh_tokens_revoked",
            "ix_refresh_tokens_token_hash",
            "ix_refresh_tokens_user_id",
            "ix_refresh_tokens_id",
        ):
            existing_indexes = {idx["name"] for idx in inspector.get_indexes("refresh_tokens")}
            if idx_name in existing_indexes:
                op.drop_index(idx_name, table_name="refresh_tokens")
        op.drop_table("refresh_tokens")
