"""add github and linkedin profile enrichment fields to alumni_profiles

Revision ID: d8b2f3e9a104
Revises: c4d9e2b10831
Create Date: 2026-12-11 20:50:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d8b2f3e9a104"
down_revision: Union[str, Sequence[str], None] = "c4d9e2b10831"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_cols = {col["name"] for col in inspector.get_columns("alumni_profiles")}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes("alumni_profiles")}

    columns_to_add = [
        ("github_username", sa.Column("github_username", sa.String(length=100), nullable=True)),
        ("github_avatar_url", sa.Column("github_avatar_url", sa.String(length=500), nullable=True)),
        ("github_bio", sa.Column("github_bio", sa.Text(), nullable=True)),
        ("github_repos_count", sa.Column("github_repos_count", sa.Integer(), nullable=True)),
        ("github_followers", sa.Column("github_followers", sa.Integer(), nullable=True)),
        ("github_top_languages", sa.Column("github_top_languages", sa.JSON(), nullable=True)),
        ("github_last_synced_at", sa.Column("github_last_synced_at", sa.DateTime(timezone=True), nullable=True)),
        ("linkedin_headline", sa.Column("linkedin_headline", sa.String(length=255), nullable=True)),
        ("linkedin_skills", sa.Column("linkedin_skills", sa.JSON(), nullable=True)),
        ("linkedin_experience_summary", sa.Column("linkedin_experience_summary", sa.Text(), nullable=True)),
        ("linkedin_last_synced_at", sa.Column("linkedin_last_synced_at", sa.DateTime(timezone=True), nullable=True)),
    ]

    for col_name, col_def in columns_to_add:
        if col_name not in existing_cols:
            op.add_column("alumni_profiles", col_def)

    if "ix_alumni_profiles_github_username" not in existing_indexes:
        op.create_index("ix_alumni_profiles_github_username", "alumni_profiles", ["github_username"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_cols = {col["name"] for col in inspector.get_columns("alumni_profiles")}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes("alumni_profiles")}

    if "ix_alumni_profiles_github_username" in existing_indexes:
        op.drop_index("ix_alumni_profiles_github_username", table_name="alumni_profiles")

    for col_name in [
        "linkedin_last_synced_at",
        "linkedin_experience_summary",
        "linkedin_skills",
        "linkedin_headline",
        "github_last_synced_at",
        "github_top_languages",
        "github_followers",
        "github_repos_count",
        "github_bio",
        "github_avatar_url",
        "github_username",
    ]:
        if col_name in existing_cols:
            op.drop_column("alumni_profiles", col_name)
