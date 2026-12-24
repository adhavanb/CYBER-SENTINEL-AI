"""Reconcile missing supporting tables from DATABASE_SCHEMA.sql.

Revision ID: 0002_reconcile_missing_tables
Revises: 0001_initial_schema
Create Date: 2026-12-05
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0002_reconcile_missing_tables"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "revoked_tokens",
        sa.Column("jti", sa.String(length=64), primary_key=True),
        sa.Column(
            "officer_id",
            sa.String(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "revoked_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("idx_revoked_tokens_expires", "revoked_tokens", ["expires_at"])

    op.create_table(
        "evidence_complaints",
        sa.Column(
            "evidence_id",
            sa.String(length=36),
            sa.ForeignKey("evidence_items.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "complaint_id",
            sa.String(length=36),
            sa.ForeignKey("complaints.id", ondelete="CASCADE"),
            primary_key=True,
        ),
    )

    op.create_table(
        "evidence_indicators",
        sa.Column(
            "evidence_id",
            sa.String(length=36),
            sa.ForeignKey("evidence_items.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "indicator_id",
            sa.String(length=36),
            sa.ForeignKey("indicators.id", ondelete="CASCADE"),
            primary_key=True,
        ),
    )

    op.create_table(
        "cross_level_indicator_flows",
        sa.Column("id", sa.String(length=80), primary_key=True),
        sa.Column(
            "indicator_id",
            sa.String(length=36),
            sa.ForeignKey("indicators.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("indicator_value", sa.String(length=320), nullable=False),
        sa.Column("indicator_type", sa.String(length=40), nullable=False),
        sa.Column("local_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("district_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("state_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("inter_state_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("highest_level_reached", sa.String(length=24), nullable=False),
        sa.Column("officer_verified_status", sa.String(length=32), nullable=False),
        sa.Column("campaign_ids_json", sa.JSON(), nullable=False),
        sa.Column("matched_node_ids_json", sa.JSON(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
    )


def downgrade() -> None:
    op.drop_table("cross_level_indicator_flows")
    op.drop_table("evidence_indicators")
    op.drop_table("evidence_complaints")
    op.drop_index("idx_revoked_tokens_expires", table_name="revoked_tokens")
    op.drop_table("revoked_tokens")
