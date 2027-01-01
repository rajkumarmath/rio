"""add PostgreSQL full-text search_vector columns, GIN indexes, and B-tree performance indexes

Revision ID: b2c3d4e5f602
Revises: a1b2c3d4e501
Create Date: 2027-01-02 01:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2c3d4e5f602"
down_revision: Union[str, Sequence[str], None] = "a1b2c3d4e501"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    if dialect == "postgresql":
        # 1. Add search_vector tsvector columns safely
        op.execute(sa.text("ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS search_vector tsvector"))
        op.execute(sa.text("ALTER TABLE referral_posts ADD COLUMN IF NOT EXISTS search_vector tsvector"))

        # 2. Backfill existing alumni_profiles & referral_posts rows
        op.execute(
            sa.text(
                """
                UPDATE alumni_profiles
                SET search_vector = to_tsvector(
                    'english',
                    coalesce(name, '') || ' ' ||
                    coalesce(first_name, '') || ' ' ||
                    coalesce(last_name, '') || ' ' ||
                    coalesce(srn, '') || ' ' ||
                    coalesce(program, '') || ' ' ||
                    coalesce(CAST(batch_year AS text), '') || ' ' ||
                    coalesce(company, '') || ' ' ||
                    coalesce(job_role, '') || ' ' ||
                    coalesce(city, '') || ' ' ||
                    coalesce(location, '')
                )
                WHERE search_vector IS NULL
                """
            )
        )
        op.execute(
            sa.text(
                """
                UPDATE referral_posts
                SET search_vector = to_tsvector(
                    'english',
                    coalesce(company, '') || ' ' ||
                    coalesce(role_title, '') || ' ' ||
                    coalesce(job_type, '') || ' ' ||
                    coalesce(description, '')
                )
                WHERE search_vector IS NULL
                """
            )
        )

        # 3. Triggers to keep search_vector up-to-date automatically on INSERT/UPDATE
        op.execute(
            sa.text(
                """
                CREATE OR REPLACE FUNCTION alumni_profiles_search_vector_fn() RETURNS trigger AS $$
                BEGIN
                    NEW.search_vector := to_tsvector(
                        'english',
                        coalesce(NEW.name, '') || ' ' ||
                        coalesce(NEW.first_name, '') || ' ' ||
                        coalesce(NEW.last_name, '') || ' ' ||
                        coalesce(NEW.srn, '') || ' ' ||
                        coalesce(NEW.program, '') || ' ' ||
                        coalesce(CAST(NEW.batch_year AS text), '') || ' ' ||
                        coalesce(NEW.company, '') || ' ' ||
                        coalesce(NEW.job_role, '') || ' ' ||
                        coalesce(NEW.city, '') || ' ' ||
                        coalesce(NEW.location, '')
                    );
                    RETURN NEW;
                END
                $$ LANGUAGE plpgsql;
                """
            )
        )
        op.execute(
            sa.text(
                """
                DROP TRIGGER IF EXISTS trg_alumni_profiles_search_vector ON alumni_profiles;
                CREATE TRIGGER trg_alumni_profiles_search_vector
                BEFORE INSERT OR UPDATE ON alumni_profiles
                FOR EACH ROW EXECUTE FUNCTION alumni_profiles_search_vector_fn();
                """
            )
        )

        op.execute(
            sa.text(
                """
                CREATE OR REPLACE FUNCTION referral_posts_search_vector_fn() RETURNS trigger AS $$
                BEGIN
                    NEW.search_vector := to_tsvector(
                        'english',
                        coalesce(NEW.company, '') || ' ' ||
                        coalesce(NEW.role_title, '') || ' ' ||
                        coalesce(NEW.job_type, '') || ' ' ||
                        coalesce(NEW.description, '')
                    );
                    RETURN NEW;
                END
                $$ LANGUAGE plpgsql;
                """
            )
        )
        op.execute(
            sa.text(
                """
                DROP TRIGGER IF EXISTS trg_referral_posts_search_vector ON referral_posts;
                CREATE TRIGGER trg_referral_posts_search_vector
                BEFORE INSERT OR UPDATE ON referral_posts
                FOR EACH ROW EXECUTE FUNCTION referral_posts_search_vector_fn();
                """
            )
        )

        # 4. GIN Full-Text Search Indexes
        op.execute(
            sa.text(
                "CREATE INDEX IF NOT EXISTS ix_alumni_profiles_search_vector_gin ON alumni_profiles USING GIN (search_vector)"
            )
        )
        op.execute(
            sa.text(
                "CREATE INDEX IF NOT EXISTS ix_referral_posts_search_vector_gin ON referral_posts USING GIN (search_vector)"
            )
        )

        # 5. B-Tree Performance Indexes on frequently filtered/joined/sorted columns
        btree_statements = [
            "CREATE INDEX IF NOT EXISTS ix_alumni_profiles_department_id ON alumni_profiles (department_id)",
            "CREATE INDEX IF NOT EXISTS ix_alumni_profiles_batch_id ON alumni_profiles (batch_id)",
            "CREATE INDEX IF NOT EXISTS ix_alumni_profiles_created_at ON alumni_profiles (created_at)",
            "CREATE INDEX IF NOT EXISTS ix_alumni_profiles_is_claimed ON alumni_profiles (is_claimed)",
            "CREATE INDEX IF NOT EXISTS ix_alumni_profiles_package_lpa ON alumni_profiles (package_lpa)",
            "CREATE INDEX IF NOT EXISTS ix_referral_posts_created_at ON referral_posts (created_at)",
            "CREATE INDEX IF NOT EXISTS ix_referral_posts_is_active ON referral_posts (is_active)",
            "CREATE INDEX IF NOT EXISTS ix_announcements_posted_at ON announcements (posted_at)",
            "CREATE INDEX IF NOT EXISTS ix_announcements_is_published ON announcements (is_published)",
            "CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs (action)",
            "CREATE INDEX IF NOT EXISTS ix_audit_logs_timestamp ON audit_logs (timestamp)",
        ]
        for stmt in btree_statements:
            op.execute(sa.text(stmt))


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(sa.text("DROP TRIGGER IF EXISTS trg_alumni_profiles_search_vector ON alumni_profiles"))
        op.execute(sa.text("DROP FUNCTION IF EXISTS alumni_profiles_search_vector_fn()"))
        op.execute(sa.text("DROP TRIGGER IF EXISTS trg_referral_posts_search_vector ON referral_posts"))
        op.execute(sa.text("DROP FUNCTION IF EXISTS referral_posts_search_vector_fn()"))
        op.execute(sa.text("DROP INDEX IF EXISTS ix_alumni_profiles_search_vector_gin"))
        op.execute(sa.text("DROP INDEX IF EXISTS ix_referral_posts_search_vector_gin"))
