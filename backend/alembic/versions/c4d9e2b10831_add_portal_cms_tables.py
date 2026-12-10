"""add portal cms tables site_section_contents, alumni_conversations, campus_events

Revision ID: c4d9e2b10831
Revises: a8f4c19d2b10
Create Date: 2026-12-11 00:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c4d9e2b10831'
down_revision: Union[str, Sequence[str], None] = 'a8f4c19d2b10'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "site_section_contents" not in existing_tables:
        op.create_table(
            "site_section_contents",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("section_key", sa.String(length=60), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("content_json", sa.JSON(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_site_section_contents_id", "site_section_contents", ["id"], unique=False)
        op.create_index("ix_site_section_contents_section_key", "site_section_contents", ["section_key"], unique=True)

    if "alumni_conversations" not in existing_tables:
        op.create_table(
            "alumni_conversations",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("author_name", sa.String(length=120), nullable=False),
            sa.Column("batch_and_degree", sa.String(length=150), nullable=False),
            sa.Column("quote", sa.Text(), nullable=False),
            sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("display_order", sa.Integer(), nullable=False, server_default=sa.text("0")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_alumni_conversations_id", "alumni_conversations", ["id"], unique=False)

    if "campus_events" not in existing_tables:
        op.create_table(
            "campus_events",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("event_date", sa.Date(), nullable=False),
            sa.Column("category", sa.String(length=60), nullable=False),
            sa.Column("summary", sa.Text(), nullable=False),
            sa.Column("report_url", sa.String(length=500), nullable=True),
            sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_campus_events_id", "campus_events", ["id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_campus_events_id", table_name="campus_events")
    op.drop_table("campus_events")
    op.drop_index("ix_alumni_conversations_id", table_name="alumni_conversations")
    op.drop_table("alumni_conversations")
    op.drop_index("ix_site_section_contents_section_key", table_name="site_section_contents")
    op.drop_index("ix_site_section_contents_id", table_name="site_section_contents")
    op.drop_table("site_section_contents")
