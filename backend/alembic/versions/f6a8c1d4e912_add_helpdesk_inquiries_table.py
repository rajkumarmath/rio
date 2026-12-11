"""add helpdesk_inquiries table for contact form tickets and admin inbox

Revision ID: f6a8c1d4e912
Revises: e5f1a9c2b307
Create Date: 2026-12-11 23:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f6a8c1d4e912"
down_revision: Union[str, Sequence[str], None] = "e5f1a9c2b307"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "helpdesk_inquiries" not in existing_tables:
        op.create_table(
            "helpdesk_inquiries",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("full_name", sa.String(length=120), nullable=False),
            sa.Column("email", sa.String(length=150), nullable=False),
            sa.Column("srn", sa.String(length=30), nullable=True),
            sa.Column("topic", sa.String(length=120), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
            sa.Column("admin_notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        )
        op.create_index("ix_helpdesk_inquiries_id", "helpdesk_inquiries", ["id"], unique=False)
        op.create_index("ix_helpdesk_inquiries_srn", "helpdesk_inquiries", ["srn"], unique=False)
        op.create_index("ix_helpdesk_inquiries_status", "helpdesk_inquiries", ["status"], unique=False)
        op.create_index("ix_helpdesk_inquiries_created_at", "helpdesk_inquiries", ["created_at"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "helpdesk_inquiries" in inspector.get_table_names():
        for idx_name in (
            "ix_helpdesk_inquiries_created_at",
            "ix_helpdesk_inquiries_status",
            "ix_helpdesk_inquiries_srn",
            "ix_helpdesk_inquiries_id",
        ):
            existing_indexes = {idx["name"] for idx in inspector.get_indexes("helpdesk_inquiries")}
            if idx_name in existing_indexes:
                op.drop_index(idx_name, table_name="helpdesk_inquiries")
        op.drop_table("helpdesk_inquiries")
