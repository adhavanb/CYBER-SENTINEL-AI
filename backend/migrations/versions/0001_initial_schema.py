"""Initial Cyber Sentinel AI PostgreSQL schema (all 14 investigation tables + users).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-01
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("badge_number", sa.String(length=64), nullable=True),
        sa.Column("district", sa.String(length=120), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("password_hash", sa.String(length=512), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_email", "users", ["email"])
    op.create_index("ix_users_role", "users", ["role"])

    op.create_table(
        "campaigns",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("campaign_code", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("primary_district", sa.String(length=120), nullable=False),
        sa.Column("priority", sa.String(length=24), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("tactics_json", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("campaign_code", name="uq_campaigns_code"),
    )
    op.create_index("ix_campaigns_campaign_code", "campaigns", ["campaign_code"])

    op.create_table(
        "complaints",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("complaint_code", sa.String(length=48), nullable=False),
        sa.Column("fingerprint", sa.String(length=64), nullable=False),
        sa.Column("reported_date", sa.String(length=48), nullable=False),
        sa.Column("district", sa.String(length=120), nullable=False),
        sa.Column("category", sa.String(length=160), nullable=False),
        sa.Column("loss_numeric", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("loss_display", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=48), nullable=False),
        sa.Column("priority", sa.String(length=24), nullable=False),
        sa.Column("assigned_to", sa.String(length=160), nullable=False),
        sa.Column("campaign_id", sa.String(length=36), sa.ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True),
        sa.Column("narrative", sa.Text(), nullable=False),
        sa.Column("intake_channel", sa.String(length=160), nullable=False),
        sa.Column("source_provenance", sa.String(length=120), nullable=False),
        sa.Column("completed_steps_json", sa.JSON(), nullable=False),
        sa.Column("verification_status", sa.String(length=64), nullable=False),
        sa.Column("verified_by", sa.String(length=160), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("officer_notes_json", sa.JSON(), nullable=False),
        sa.Column("created_by_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("complaint_code", name="uq_complaints_code"),
        sa.UniqueConstraint("fingerprint", name="uq_complaints_fingerprint"),
    )
    op.create_index("ix_complaints_complaint_code", "complaints", ["complaint_code"])
    op.create_index("ix_complaints_fingerprint", "complaints", ["fingerprint"])
    op.create_index("ix_complaints_district", "complaints", ["district"])
    op.create_index("ix_complaints_category", "complaints", ["category"])
    op.create_index("ix_complaints_campaign_id", "complaints", ["campaign_id"])
    op.create_index("ix_complaints_district_category", "complaints", ["district", "category"])
    op.create_index("ix_complaints_verification_status", "complaints", ["verification_status"])

    op.create_table(
        "indicators",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("indicator_code", sa.String(length=64), nullable=False),
        sa.Column("value", sa.String(length=255), nullable=False),
        sa.Column("value_normalized", sa.String(length=255), nullable=False),
        sa.Column("node_type", sa.String(length=48), nullable=False),
        sa.Column("platform_tag", sa.String(length=48), nullable=True),
        sa.Column("campaign_id", sa.String(length=36), sa.ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True),
        sa.Column("risk", sa.String(length=24), nullable=False),
        sa.Column("confidence", sa.String(length=24), nullable=False),
        sa.Column("status", sa.String(length=64), nullable=False),
        sa.Column("verification_status", sa.String(length=64), nullable=False),
        sa.Column("first_observed", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_observed", sa.DateTime(timezone=True), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("source_provenance", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("indicator_code", name="uq_indicators_code"),
        sa.UniqueConstraint("node_type", "value_normalized", name="uq_indicators_type_value"),
    )
    op.create_index("ix_indicators_indicator_code", "indicators", ["indicator_code"])
    op.create_index("ix_indicators_node_type", "indicators", ["node_type"])
    op.create_index("ix_indicators_campaign_id", "indicators", ["campaign_id"])
    op.create_index("ix_indicators_value_norm", "indicators", ["value_normalized"])

    op.create_table(
        "complaint_indicators",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("indicator_id", sa.String(length=36), sa.ForeignKey("indicators.id", ondelete="CASCADE"), nullable=False),
        sa.Column("relation_type", sa.String(length=48), nullable=False),
        sa.Column("confidence", sa.String(length=24), nullable=False),
        sa.Column("strength", sa.String(length=16), nullable=False),
        sa.Column("evidence_summary", sa.Text(), nullable=False),
        sa.Column("source_provenance", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("complaint_id", "indicator_id", name="uq_complaint_indicator_pair"),
    )
    op.create_index("ix_complaint_indicators_complaint_id", "complaint_indicators", ["complaint_id"])
    op.create_index("ix_complaint_indicators_indicator_id", "complaint_indicators", ["indicator_id"])
    op.create_index("ix_ci_relation_type", "complaint_indicators", ["relation_type"])

    op.create_table(
        "campaign_similarity_edges",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("edge_code", sa.String(length=64), nullable=False),
        sa.Column("source_campaign_id", sa.String(length=36), sa.ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_campaign_id", sa.String(length=36), sa.ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False),
        sa.Column("similarity_score", sa.Integer(), nullable=False),
        sa.Column("language_similarity", sa.Integer(), nullable=False),
        sa.Column("urgency_phrases", sa.Integer(), nullable=False),
        sa.Column("message_structure", sa.Integer(), nullable=False),
        sa.Column("timing_evidence", sa.String(length=32), nullable=False),
        sa.Column("timing_status_note", sa.Text(), nullable=False),
        sa.Column("confidence", sa.String(length=24), nullable=False),
        sa.Column("shared_phrases_json", sa.JSON(), nullable=False),
        sa.Column("excerpts_json", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("edge_code", name="uq_campaign_similarity_code"),
        sa.UniqueConstraint("source_campaign_id", "target_campaign_id", name="uq_campaign_similarity_pair"),
    )
    op.create_index("ix_campaign_similarity_edges_source", "campaign_similarity_edges", ["source_campaign_id"])
    op.create_index("ix_campaign_similarity_edges_target", "campaign_similarity_edges", ["target_campaign_id"])

    op.create_table(
        "website_investigations",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("url", sa.String(length=512), nullable=False),
        sa.Column("domain", sa.String(length=255), nullable=False),
        sa.Column("http_status", sa.String(length=128), nullable=False),
        sa.Column("redirect_chain", sa.String(length=255), nullable=False),
        sa.Column("ssl_status", sa.String(length=255), nullable=False),
        sa.Column("suspicious_forms", sa.Integer(), nullable=False),
        sa.Column("ip_address", sa.String(length=64), nullable=False),
        sa.Column("nameserver", sa.String(length=255), nullable=False),
        sa.Column("registrar", sa.String(length=255), nullable=False),
        sa.Column("urgency_signals_json", sa.JSON(), nullable=False),
        sa.Column("finding_origin", sa.String(length=64), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_website_investigations_complaint_id", "website_investigations", ["complaint_id"])
    op.create_index("ix_website_investigations_domain", "website_investigations", ["domain"])

    op.create_table(
        "payment_analyses",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("payment_code", sa.String(length=64), nullable=False),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("indicator_id", sa.String(length=36), sa.ForeignKey("indicators.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reference_type", sa.String(length=48), nullable=False),
        sa.Column("value", sa.String(length=255), nullable=False),
        sa.Column("gateway_name", sa.String(length=160), nullable=False),
        sa.Column("reported_amount", sa.String(length=64), nullable=False),
        sa.Column("repeated_count", sa.Integer(), nullable=False),
        sa.Column("verification_status", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("payment_code", name="uq_payment_analyses_code"),
    )
    op.create_index("ix_payment_analyses_complaint_id", "payment_analyses", ["complaint_id"])
    op.create_index("ix_payment_analyses_indicator_id", "payment_analyses", ["indicator_id"])
    op.create_index("ix_payment_analyses_value", "payment_analyses", ["value"])

    op.create_table(
        "risk_assessments",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("composite_score", sa.Integer(), nullable=False),
        sa.Column("website_risk", sa.Integer(), nullable=False),
        sa.Column("payment_risk", sa.Integer(), nullable=False),
        sa.Column("confidence_pct", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("factors_json", sa.JSON(), nullable=False),
        sa.Column("origin", sa.String(length=64), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_risk_assessments_complaint_id", "risk_assessments", ["complaint_id"])

    op.create_table(
        "evidence_items",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("evidence_code", sa.String(length=64), nullable=False),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("indicator_id", sa.String(length=36), sa.ForeignKey("indicators.id", ondelete="SET NULL"), nullable=True),
        sa.Column("evidence_type", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("sha256", sa.String(length=128), nullable=False),
        sa.Column("custody_status", sa.String(length=48), nullable=False),
        sa.Column("verification_status", sa.String(length=64), nullable=False),
        sa.Column("officer_name", sa.String(length=160), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("source_provenance", sa.String(length=120), nullable=False),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("evidence_code", name="uq_evidence_items_code"),
    )
    op.create_index("ix_evidence_items_complaint_id", "evidence_items", ["complaint_id"])
    op.create_index("ix_evidence_items_indicator_id", "evidence_items", ["indicator_id"])
    op.create_index("ix_evidence_items_sha256", "evidence_items", ["sha256"])

    op.create_table(
        "officer_verifications",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("indicator_id", sa.String(length=36), sa.ForeignKey("indicators.id", ondelete="SET NULL"), nullable=True),
        sa.Column("evidence_id", sa.String(length=36), sa.ForeignKey("evidence_items.id", ondelete="SET NULL"), nullable=True),
        sa.Column("officer_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("target_type", sa.String(length=32), nullable=False),
        sa.Column("previous_status", sa.String(length=64), nullable=False),
        sa.Column("new_status", sa.String(length=64), nullable=False),
        sa.Column("officer_name", sa.String(length=160), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_officer_verifications_complaint_id", "officer_verifications", ["complaint_id"])
    op.create_index("ix_officer_verifications_officer_user_id", "officer_verifications", ["officer_user_id"])

    op.create_table(
        "intelligence_nodes",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("node_code", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=180), nullable=False),
        sa.Column("level", sa.String(length=32), nullable=False),
        sa.Column("region", sa.String(length=120), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("case_count", sa.Integer(), nullable=False),
        sa.Column("indicator_count", sa.Integer(), nullable=False),
        sa.Column("status_note", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("node_code", name="uq_intelligence_nodes_code"),
    )
    op.create_index("ix_intelligence_nodes_level", "intelligence_nodes", ["level"])

    op.create_table(
        "intelligence_edges",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("edge_code", sa.String(length=64), nullable=False),
        sa.Column("source_node_id", sa.String(length=36), sa.ForeignKey("intelligence_nodes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_node_id", sa.String(length=36), sa.ForeignKey("intelligence_nodes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("indicator_id", sa.String(length=36), sa.ForeignKey("indicators.id", ondelete="SET NULL"), nullable=True),
        sa.Column("edge_type", sa.String(length=48), nullable=False),
        sa.Column("confidence", sa.String(length=24), nullable=False),
        sa.Column("highest_level_reached", sa.String(length=32), nullable=False),
        sa.Column("officer_verified_status", sa.String(length=64), nullable=False),
        sa.Column("local_count", sa.Integer(), nullable=False),
        sa.Column("district_count", sa.Integer(), nullable=False),
        sa.Column("state_count", sa.Integer(), nullable=False),
        sa.Column("inter_state_count", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("edge_code", name="uq_intelligence_edges_code"),
    )
    op.create_index("ix_intelligence_edges_source", "intelligence_edges", ["source_node_id"])
    op.create_index("ix_intelligence_edges_target", "intelligence_edges", ["target_node_id"])
    op.create_index("ix_intelligence_edges_indicator_id", "intelligence_edges", ["indicator_id"])

    op.create_table(
        "investigation_reports",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("report_code", sa.String(length=64), nullable=False),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False),
        sa.Column("report_type", sa.String(length=120), nullable=False),
        sa.Column("prepared_by", sa.String(length=160), nullable=False),
        sa.Column("verification_status", sa.String(length=64), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("graph_summary_json", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("report_code", name="uq_investigation_reports_code"),
    )
    op.create_index("ix_investigation_reports_complaint_id", "investigation_reports", ["complaint_id"])

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("actor_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("complaint_id", sa.String(length=36), sa.ForeignKey("complaints.id", ondelete="SET NULL"), nullable=True),
        sa.Column("officer_name", sa.String(length=160), nullable=False),
        sa.Column("actor_role", sa.String(length=32), nullable=False),
        sa.Column("action", sa.String(length=255), nullable=False),
        sa.Column("target", sa.String(length=255), nullable=False),
        sa.Column("result", sa.String(length=32), nullable=False),
        sa.Column("details_json", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])
    op.create_index("ix_audit_logs_complaint_id", "audit_logs", ["complaint_id"])


def downgrade() -> None:
    op.drop_table("audit_logs")
    op.drop_table("investigation_reports")
    op.drop_table("intelligence_edges")
    op.drop_table("intelligence_nodes")
    op.drop_table("officer_verifications")
    op.drop_table("evidence_items")
    op.drop_table("risk_assessments")
    op.drop_table("payment_analyses")
    op.drop_table("website_investigations")
    op.drop_table("campaign_similarity_edges")
    op.drop_table("complaint_indicators")
    op.drop_table("indicators")
    op.drop_table("complaints")
    op.drop_table("campaigns")
    op.drop_table("users")
