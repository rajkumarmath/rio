"""upgrade alumni schema, privacy toggles, otp claim, and referrals

Revision ID: a8f4c19d2b10
Revises: 23206ba3dcd1
Create Date: 2026-12-10 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a8f4c19d2b10'
down_revision: Union[str, Sequence[str], None] = '23206ba3dcd1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_cols = {col["name"] for col in inspector.get_columns("alumni_profiles")}
    existing_indexes = {idx["name"] for idx in inspector.get_indexes("alumni_profiles")}
    existing_tables = set(inspector.get_table_names())

    columns_to_add = [
        ("srn", sa.Column("srn", sa.String(length=30), nullable=True)),
        ("name", sa.Column("name", sa.String(length=120), nullable=True)),
        ("section", sa.Column("section", sa.String(length=20), nullable=True)),
        ("program", sa.Column("program", sa.String(length=50), nullable=True)),
        ("batch_year", sa.Column("batch_year", sa.Integer(), nullable=True)),
        ("reva_email", sa.Column("reva_email", sa.String(length=120), nullable=True)),
        ("personal_email", sa.Column("personal_email", sa.String(length=120), nullable=True)),
        ("contact_no", sa.Column("contact_no", sa.String(length=30), nullable=True)),
        ("dob", sa.Column("dob", sa.Date(), nullable=True)),
        ("permanent_address", sa.Column("permanent_address", sa.Text(), nullable=True)),
        ("city", sa.Column("city", sa.String(length=100), nullable=True)),
        ("company", sa.Column("company", sa.String(length=150), nullable=True)),
        ("job_role", sa.Column("job_role", sa.String(length=120), nullable=True)),
        ("package_lpa", sa.Column("package_lpa", sa.Float(), nullable=True)),
        ("linkedin_url", sa.Column("linkedin_url", sa.String(length=255), nullable=True)),
        ("github_url", sa.Column("github_url", sa.String(length=255), nullable=True)),
        ("avatar_url", sa.Column("avatar_url", sa.String(length=500), nullable=True)),
        ("password_hash", sa.Column("password_hash", sa.String(length=255), nullable=True)),
        ("is_claimed", sa.Column("is_claimed", sa.Boolean(), nullable=False, server_default=sa.text("false"))),
        ("claim_otp_hash", sa.Column("claim_otp_hash", sa.String(length=255), nullable=True)),
        ("claim_otp_expires_at", sa.Column("claim_otp_expires_at", sa.DateTime(timezone=True), nullable=True)),
        ("is_mentor", sa.Column("is_mentor", sa.Boolean(), nullable=False, server_default=sa.text("false"))),
        ("open_to_mentor", sa.Column("open_to_mentor", sa.Boolean(), nullable=False, server_default=sa.text("false"))),
        ("mentorship_topics", sa.Column("mentorship_topics", sa.JSON(), nullable=True)),
        ("show_package", sa.Column("show_package", sa.Boolean(), nullable=False, server_default=sa.text("false"))),
        ("show_personal_email", sa.Column("show_personal_email", sa.Boolean(), nullable=False, server_default=sa.text("false"))),
        ("show_city", sa.Column("show_city", sa.Boolean(), nullable=False, server_default=sa.text("true"))),
    ]

    for col_name, col_def in columns_to_add:
        if col_name not in existing_cols:
            op.add_column("alumni_profiles", col_def)

    indexes_to_add = [
        ("ix_alumni_profiles_srn", ["srn"], True),
        ("ix_alumni_profiles_program", ["program"], False),
        ("ix_alumni_profiles_batch_year", ["batch_year"], False),
        ("ix_alumni_profiles_reva_email", ["reva_email"], False),
        ("ix_alumni_profiles_personal_email", ["personal_email"], False),
        ("ix_alumni_profiles_company", ["company"], False),
        ("ix_alumni_profiles_open_to_mentor", ["open_to_mentor"], False),
        ("ix_alumni_program_batch_year", ["program", "batch_year"], False),
    ]

    for idx_name, cols, unique in indexes_to_add:
        if idx_name not in existing_indexes:
            op.create_index(idx_name, "alumni_profiles", cols, unique=unique)

    if "referral_posts" not in existing_tables:
        op.create_table(
            "referral_posts",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("alumni_id", sa.Integer(), nullable=False),
            sa.Column("company", sa.String(length=150), nullable=False),
            sa.Column("role_title", sa.String(length=150), nullable=False),
            sa.Column("job_type", sa.String(length=50), nullable=False),
            sa.Column("apply_link_or_email", sa.String(length=255), nullable=False),
            sa.Column("description", sa.Text(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.ForeignKeyConstraint(["alumni_id"], ["alumni_profiles.id"]),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_referral_posts_id", "referral_posts", ["id"], unique=False)
        op.create_index("ix_referral_posts_alumni_id", "referral_posts", ["alumni_id"], unique=False)
        op.create_index("ix_referral_posts_company", "referral_posts", ["company"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_referral_posts_company", table_name="referral_posts")
    op.drop_index("ix_referral_posts_alumni_id", table_name="referral_posts")
    op.drop_index("ix_referral_posts_id", table_name="referral_posts")
    op.drop_table("referral_posts")

    for idx_name in [
        "ix_alumni_program_batch_year",
        "ix_alumni_profiles_open_to_mentor",
        "ix_alumni_profiles_company",
        "ix_alumni_profiles_personal_email",
        "ix_alumni_profiles_reva_email",
        "ix_alumni_profiles_batch_year",
        "ix_alumni_profiles_program",
        "ix_alumni_profiles_srn",
    ]:
        op.drop_index(idx_name, table_name="alumni_profiles")

    for col_name in [
        "show_city",
        "show_personal_email",
        "show_package",
        "mentorship_topics",
        "open_to_mentor",
        "is_mentor",
        "claim_otp_expires_at",
        "claim_otp_hash",
        "is_claimed",
        "password_hash",
        "avatar_url",
        "github_url",
        "linkedin_url",
        "package_lpa",
        "job_role",
        "company",
        "city",
        "permanent_address",
        "dob",
        "contact_no",
        "personal_email",
        "reva_email",
        "batch_year",
        "program",
        "section",
        "name",
        "srn",
    ]:
        op.drop_column("alumni_profiles", col_name)
