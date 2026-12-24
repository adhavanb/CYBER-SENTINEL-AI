"""Complete PostgreSQL SQLAlchemy 2.0 relational schema for Cyber Sentinel AI."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin, utcnow


def new_uuid() -> str:
    return str(uuid.uuid4())


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    badge_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    district: Mapped[str] = mapped_column(String(120), default="Chennai", nullable=False)
    role: Mapped[str] = mapped_column(String(32), index=True, default="investigator", nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Campaign(TimestampMixin, Base):
    __tablename__ = "campaigns"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    campaign_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(120), nullable=False)
    primary_district: Mapped[str] = mapped_column(String(120), nullable=False)
    priority: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    tactics_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)

    complaints: Mapped[list[Complaint]] = relationship(back_populates="campaign")
    indicators: Mapped[list[Indicator]] = relationship(back_populates="campaign")


class Complaint(TimestampMixin, Base):
    __tablename__ = "complaints"
    __table_args__ = (
        Index("ix_complaints_district_category", "district", "category"),
        Index("ix_complaints_verification_status", "verification_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    complaint_code: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    fingerprint: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    reported_date: Mapped[str] = mapped_column(String(48), nullable=False)
    district: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(160), index=True, nullable=False)
    loss_numeric: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)
    loss_display: Mapped[str] = mapped_column(String(64), default="₹0", nullable=False)
    status: Mapped[str] = mapped_column(String(48), default="New", nullable=False)
    priority: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    assigned_to: Mapped[str] = mapped_column(String(160), default="SI. Karthik R", nullable=False)
    campaign_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("campaigns.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    narrative: Mapped[str] = mapped_column(Text, nullable=False)
    intake_channel: Mapped[str] = mapped_column(String(160), default="FastAPI Intake", nullable=False)
    source_provenance: Mapped[str] = mapped_column(
        String(120),
        default="MANUAL_INTAKE",
        nullable=False,
    )
    completed_steps_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(64),
        default="Pending Officer Review",
        nullable=False,
    )
    verified_by: Mapped[str | None] = mapped_column(String(160), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    officer_notes_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    created_by_user_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    campaign: Mapped[Campaign | None] = relationship(back_populates="complaints")
    indicator_links: Mapped[list[ComplaintIndicator]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    website_investigations: Mapped[list[WebsiteInvestigation]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    payment_analyses: Mapped[list[PaymentAnalysis]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    risk_assessments: Mapped[list[RiskAssessment]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    evidence_items: Mapped[list[EvidenceItem]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    verifications: Mapped[list[OfficerVerification]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    reports: Mapped[list[InvestigationReport]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
    )


class Indicator(TimestampMixin, Base):
    __tablename__ = "indicators"
    __table_args__ = (
        UniqueConstraint("node_type", "value_normalized", name="uq_indicators_type_value"),
        Index("ix_indicators_value_norm", "value_normalized"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    indicator_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    value: Mapped[str] = mapped_column(String(255), nullable=False)
    value_normalized: Mapped[str] = mapped_column(String(255), nullable=False)
    node_type: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    platform_tag: Mapped[str | None] = mapped_column(String(48), nullable=True)
    campaign_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("campaigns.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    risk: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    confidence: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    status: Mapped[str] = mapped_column(String(64), default="Extracted · Unverified", nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(64),
        default="Simulated — Unverified",
        nullable=False,
    )
    first_observed: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )
    last_observed: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )
    note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_provenance: Mapped[str] = mapped_column(String(120), default="EXTRACTED", nullable=False)

    campaign: Mapped[Campaign | None] = relationship(back_populates="indicators")
    complaint_links: Mapped[list[ComplaintIndicator]] = relationship(
        back_populates="indicator",
        cascade="all, delete-orphan",
    )
    evidence_items: Mapped[list[EvidenceItem]] = relationship(back_populates="indicator")


class ComplaintIndicator(TimestampMixin, Base):
    __tablename__ = "complaint_indicators"
    __table_args__ = (
        UniqueConstraint("complaint_id", "indicator_id", name="uq_complaint_indicator_pair"),
        Index("ix_ci_relation_type", "relation_type"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    indicator_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("indicators.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    relation_type: Mapped[str] = mapped_column(String(48), nullable=False)
    confidence: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    strength: Mapped[str] = mapped_column(String(16), default="weak", nullable=False)
    evidence_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_provenance: Mapped[str] = mapped_column(
        String(120),
        default="AUTOMATED_EXTRACTION",
        nullable=False,
    )

    complaint: Mapped[Complaint] = relationship(back_populates="indicator_links")
    indicator: Mapped[Indicator] = relationship(back_populates="complaint_links")


class CampaignSimilarityEdge(TimestampMixin, Base):
    __tablename__ = "campaign_similarity_edges"
    __table_args__ = (
        UniqueConstraint(
            "source_campaign_id",
            "target_campaign_id",
            name="uq_campaign_similarity_pair",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    edge_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    source_campaign_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("campaigns.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    target_campaign_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("campaigns.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    similarity_score: Mapped[int] = mapped_column(Integer, nullable=False)
    language_similarity: Mapped[int] = mapped_column(Integer, nullable=False)
    urgency_phrases: Mapped[int] = mapped_column(Integer, nullable=False)
    message_structure: Mapped[int] = mapped_column(Integer, nullable=False)
    timing_evidence: Mapped[str] = mapped_column(String(32), default="Unavailable", nullable=False)
    timing_status_note: Mapped[str] = mapped_column(Text, default="NOT AVAILABLE", nullable=False)
    confidence: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    shared_phrases_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    excerpts_json: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)


class WebsiteInvestigation(TimestampMixin, Base):
    __tablename__ = "website_investigations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    domain: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    http_status: Mapped[str] = mapped_column(String(128), nullable=False)
    redirect_chain: Mapped[str] = mapped_column(String(255), default="Direct (0 hops)", nullable=False)
    ssl_status: Mapped[str] = mapped_column(String(255), nullable=False)
    suspicious_forms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ip_address: Mapped[str] = mapped_column(String(64), default="192.0.2.41", nullable=False)
    nameserver: Mapped[str] = mapped_column(String(255), default="ns1.demo-host.invalid", nullable=False)
    registrar: Mapped[str] = mapped_column(String(255), nullable=False)
    urgency_signals_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    finding_origin: Mapped[str] = mapped_column(
        String(64),
        default="Simulated — Unverified",
        nullable=False,
    )
    reviewed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )

    complaint: Mapped[Complaint] = relationship(back_populates="website_investigations")


class PaymentAnalysis(TimestampMixin, Base):
    __tablename__ = "payment_analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    payment_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    indicator_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("indicators.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    reference_type: Mapped[str] = mapped_column(String(48), nullable=False)
    value: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    gateway_name: Mapped[str] = mapped_column(String(160), nullable=False)
    reported_amount: Mapped[str] = mapped_column(String(64), nullable=False)
    repeated_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(64),
        default="Simulated — Unverified",
        nullable=False,
    )

    complaint: Mapped[Complaint] = relationship(back_populates="payment_analyses")


class RiskAssessment(TimestampMixin, Base):
    __tablename__ = "risk_assessments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    composite_score: Mapped[int] = mapped_column(Integer, nullable=False)
    website_risk: Mapped[int] = mapped_column(Integer, nullable=False)
    payment_risk: Mapped[int] = mapped_column(Integer, nullable=False)
    confidence_pct: Mapped[int] = mapped_column(Integer, nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    factors_json: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    origin: Mapped[str] = mapped_column(
        String(64),
        default="Simulated — Unverified",
        nullable=False,
    )
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )

    complaint: Mapped[Complaint] = relationship(back_populates="risk_assessments")


class EvidenceItem(TimestampMixin, Base):
    __tablename__ = "evidence_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    evidence_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    indicator_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("indicators.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    evidence_type: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    sha256: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    custody_status: Mapped[str] = mapped_column(String(48), default="Awaiting review", nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(64),
        default="Simulated — Unverified",
        nullable=False,
    )
    officer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_provenance: Mapped[str] = mapped_column(
        String(120),
        default="OFFICER_UPLOAD",
        nullable=False,
    )
    collected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )

    complaint: Mapped[Complaint] = relationship(back_populates="evidence_items")
    indicator: Mapped[Indicator | None] = relationship(back_populates="evidence_items")


class OfficerVerification(TimestampMixin, Base):
    __tablename__ = "officer_verifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    indicator_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("indicators.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    evidence_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("evidence_items.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    officer_user_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    target_type: Mapped[str] = mapped_column(String(32), default="complaint", nullable=False)
    previous_status: Mapped[str] = mapped_column(String(64), nullable=False)
    new_status: Mapped[str] = mapped_column(String(64), nullable=False)
    officer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    verified_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )

    complaint: Mapped[Complaint] = relationship(back_populates="verifications")


class IntelligenceNode(TimestampMixin, Base):
    __tablename__ = "intelligence_nodes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    node_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    label: Mapped[str] = mapped_column(String(180), nullable=False)
    level: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    region: Mapped[str] = mapped_column(String(120), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    case_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    indicator_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status_note: Mapped[str] = mapped_column(String(255), default="", nullable=False)


class IntelligenceEdge(TimestampMixin, Base):
    __tablename__ = "intelligence_edges"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    edge_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    source_node_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("intelligence_nodes.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    target_node_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("intelligence_nodes.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    indicator_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("indicators.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    edge_type: Mapped[str] = mapped_column(String(48), default="PSI_MATCH", nullable=False)
    confidence: Mapped[str] = mapped_column(String(24), default="Medium", nullable=False)
    highest_level_reached: Mapped[str] = mapped_column(String(32), default="State", nullable=False)
    officer_verified_status: Mapped[str] = mapped_column(
        String(64),
        default="Unverified Lead",
        nullable=False,
    )
    local_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    district_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    state_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    inter_state_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class InvestigationReport(TimestampMixin, Base):
    __tablename__ = "investigation_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    report_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    complaint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    report_type: Mapped[str] = mapped_column(String(120), nullable=False)
    prepared_by: Mapped[str] = mapped_column(String(160), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(64), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    graph_summary_json: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)

    complaint: Mapped[Complaint] = relationship(back_populates="reports")


class AuditLog(TimestampMixin, Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("ix_audit_logs_created_at", "created_at"),
        Index("ix_audit_logs_complaint_id", "complaint_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    actor_user_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    complaint_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("complaints.id", ondelete="SET NULL"),
        nullable=True,
    )
    officer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), default="system", nullable=False)
    action: Mapped[str] = mapped_column(String(255), nullable=False)
    target: Mapped[str] = mapped_column(String(255), nullable=False)
    result: Mapped[str] = mapped_column(String(32), default="Success", nullable=False)
    details_json: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    jti: Mapped[str] = mapped_column(String(64), primary_key=True)
    officer_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    revoked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
