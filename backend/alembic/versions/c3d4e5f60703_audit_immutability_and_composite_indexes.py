"""enforce append-only audit_logs trigger and composite index

Revision ID: c3d4e5f60703
Revises: b2c3d4e5f602
Create Date: 2027-01-02 21:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c3d4e5f60703"
down_revision: Union[str, Sequence[str], None] = "b2c3d4e5f602"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    if dialect == "postgresql":
        op.execute(
            sa.text(
                "CREATE INDEX IF NOT EXISTS ix_audit_logs_role_created_at "
                "ON audit_logs (actor_role, created_at)"
            )
        )
        op.execute(
            sa.text(
                """
                CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
                RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'audit_logs is append-only; % is not permitted', TG_OP;
                END
                $$ LANGUAGE plpgsql;

                DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
                CREATE TRIGGER trg_audit_logs_immutable
                    BEFORE UPDATE OR DELETE ON audit_logs
                    FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
                """
            )
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(sa.text("DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs"))
        op.execute(sa.text("DROP FUNCTION IF EXISTS prevent_audit_log_mutation()"))
        op.execute(sa.text("DROP INDEX IF EXISTS ix_audit_logs_role_created_at"))
