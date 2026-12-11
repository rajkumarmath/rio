"""add dedicated alumni_avatars table and expand avatar_url to Text

Revision ID: e5f1a9c2b307
Revises: d8b2f3e9a104
Create Date: 2026-12-11 23:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e5f1a9c2b307"
down_revision: Union[str, Sequence[str], None] = "d8b2f3e9a104"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "alumni_avatars" not in existing_tables:
        op.create_table(
            "alumni_avatars",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column(
                "alumni_id",
                sa.Integer(),
                sa.ForeignKey("alumni_profiles.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("mime_type", sa.String(length=50), nullable=False),
            sa.Column("base64_data", sa.Text(), nullable=False),
            sa.Column("file_size_bytes", sa.Integer(), nullable=False),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=True,
            ),
        )
        op.create_index("ix_alumni_avatars_id", "alumni_avatars", ["id"], unique=False)
        op.create_index("ix_alumni_avatars_alumni_id", "alumni_avatars", ["alumni_id"], unique=True)
    else:
        existing_indexes = {idx["name"] for idx in inspector.get_indexes("alumni_avatars")}
        if "ix_alumni_avatars_alumni_id" not in existing_indexes:
            op.create_index("ix_alumni_avatars_alumni_id", "alumni_avatars", ["alumni_id"], unique=True)

    # Expand alumni_profiles.avatar_url to Text so full Base64 data URIs fit cleanly
    cols = {col["name"]: col for col in inspector.get_columns("alumni_profiles")}
    if "avatar_url" in cols:
        col_type = cols["avatar_url"]["type"]
        if isinstance(col_type, sa.String) and getattr(col_type, "length", None) is not None:
            with op.batch_alter_table("alumni_profiles") as batch_op:
                batch_op.alter_column(
                    "avatar_url",
                    existing_type=col_type,
                    type_=sa.Text(),
                    existing_nullable=True,
                )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "alumni_avatars" in inspector.get_table_names():
        existing_indexes = {idx["name"] for idx in inspector.get_indexes("alumni_avatars")}
        if "ix_alumni_avatars_alumni_id" in existing_indexes:
            op.drop_index("ix_alumni_avatars_alumni_id", table_name="alumni_avatars")
        if "ix_alumni_avatars_id" in existing_indexes:
            op.drop_index("ix_alumni_avatars_id", table_name="alumni_avatars")
        op.drop_table("alumni_avatars")
