-- ============================================================================
-- CYBER SENTINEL AI — PostgreSQL 16+ Reference Database Schema
-- ============================================================================
-- Purpose: Authoritative relational DDL for implementation in Google Antigravity IDE.
-- Note: Do NOT execute in Google AI Studio. Apply via Alembic migrations in backend/.
-- Contains 14 required core tables + supporting graph/junction tables.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Reusable enum-style CHECK constants (kept as TEXT + CHECK for easy Alembic evolution)
-- Verification statuses:
--   'Simulated — Unverified'
--   'Pending Officer Review'
--   'Officer Verified (Demo)'
--   'Needs Review'
--   'Rejected'
-- Provenance origins:
--   'SYNTHETIC_DEMO' | 'SERVER_GENERATED'
-- ----------------------------------------------------------------------------

-- 1. OFFICERS
CREATE TABLE officers (
    id              VARCHAR(64) PRIMARY KEY,
    name            VARCHAR(160) NOT NULL,
    badge_number    VARCHAR(64)  NOT NULL UNIQUE,
    designation     VARCHAR(120) NOT NULL,
    role            VARCHAR(64)  NOT NULL CHECK (role IN (
                        'Investigating Officer',
                        'Supervisory Inspector',
                        'Senior Investigator',
                        'Intelligence Officer',
                        'System Administrator'
                    )),
    unit            VARCHAR(160) NOT NULL,
    district        VARCHAR(80)  NOT NULL,
    email           VARCHAR(190) NOT NULL UNIQUE,
    password_hash   TEXT         NOT NULL, -- Argon2id hash; never plaintext
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    record_origin   VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                    CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_officers_district ON officers (district);
CREATE INDEX idx_officers_role     ON officers (role);

-- JWT Revocation table (supports POST /api/v1/auth/logout)
CREATE TABLE revoked_tokens (
    jti             VARCHAR(64) PRIMARY KEY,
    officer_id      VARCHAR(64) NOT NULL REFERENCES officers (id) ON DELETE CASCADE,
    revoked_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_revoked_tokens_expires ON revoked_tokens (expires_at);

-- 2. CAMPAIGNS
CREATE TABLE campaigns (
    id                  VARCHAR(64) PRIMARY KEY, -- e.g. CL-103, CL-117, CL-125, CL-131
    name                VARCHAR(200) NOT NULL,
    category            VARCHAR(120) NOT NULL,
    accent_color        VARCHAR(32),
    primary_channel     VARCHAR(80),
    district_spread     TEXT[]       NOT NULL DEFAULT '{}',
    total_loss_numeric  BIGINT       NOT NULL DEFAULT 0 CHECK (total_loss_numeric >= 0),
    risk_level          VARCHAR(16)  NOT NULL DEFAULT 'Medium' CHECK (risk_level IN ('High', 'Medium', 'Low')),
    script_excerpt      TEXT,
    behavioural_traits  JSONB        NOT NULL DEFAULT '[]'::jsonb,
    summary             TEXT,
    record_origin       VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                        CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campaigns_category ON campaigns (category);

-- 3. COMPLAINTS
CREATE TABLE complaints (
    id                   VARCHAR(64)  PRIMARY KEY, -- e.g. DEMO-CC-0481 or TN-CC-2026-0001
    reported_date        VARCHAR(40)  NOT NULL,
    district             VARCHAR(80)  NOT NULL,
    category             VARCHAR(120) NOT NULL,
    loss_formatted       VARCHAR(40)  NOT NULL,
    loss_numeric         BIGINT       NOT NULL DEFAULT 0 CHECK (loss_numeric >= 0),
    status               VARCHAR(32)  NOT NULL DEFAULT 'New' CHECK (status IN (
                             'New',
                             'Under investigation',
                             'Awaiting evidence',
                             'Resolved'
                         )),
    priority             VARCHAR(16)  NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High', 'Medium', 'Low')),
    assigned_officer_id  VARCHAR(64)  REFERENCES officers (id) ON DELETE SET NULL,
    assigned_to_name     VARCHAR(160) NOT NULL DEFAULT 'SI. Karthik R',
    campaign_id          VARCHAR(64)  REFERENCES campaigns (id) ON DELETE SET NULL,
    narrative            TEXT         NOT NULL,
    intake_channel       VARCHAR(120) NOT NULL DEFAULT 'API Intake',
    source_file_name     VARCHAR(255),
    dedup_fingerprint    VARCHAR(64)  UNIQUE, -- SHA-256(district|category|loss_numeric|normalized_narrative)
    completed_steps      TEXT[]       NOT NULL DEFAULT ARRAY['upload', 'validation'],
    verification_status  VARCHAR(40)  NOT NULL DEFAULT 'Simulated — Unverified' CHECK (verification_status IN (
                             'Simulated — Unverified',
                             'Pending Officer Review',
                             'Officer Verified (Demo)',
                             'Needs Review',
                             'Rejected'
                         )),
    verified_by_id       VARCHAR(64)  REFERENCES officers (id) ON DELETE SET NULL,
    verified_by_name     VARCHAR(160),
    verified_at          TIMESTAMPTZ,
    officer_notes        JSONB        NOT NULL DEFAULT '[]'::jsonb,
    record_origin        VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                         CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complaints_district            ON complaints (district);
CREATE INDEX idx_complaints_status              ON complaints (status);
CREATE INDEX idx_complaints_verification_status ON complaints (verification_status);
CREATE INDEX idx_complaints_campaign_id         ON complaints (campaign_id);
CREATE INDEX idx_complaints_created_at          ON complaints (created_at DESC);

-- 4. INDICATORS
CREATE TABLE indicators (
    id                   VARCHAR(64)  PRIMARY KEY, -- e.g. ind-upi-01
    value                VARCHAR(320) NOT NULL,
    normalized_value     VARCHAR(320) NOT NULL,
    node_type            VARCHAR(40)  NOT NULL CHECK (node_type IN (
                             'UPI ID',
                             'Phone',
                             'Domain/URL',
                             'Email',
                             'Social Handle',
                             'IP Address',
                             'Nameserver',
                             'SSL Certificate',
                             'Payment Gateway'
                         )),
    platform_tag         VARCHAR(32)  CHECK (platform_tag IN ('Instagram', 'Facebook', 'Telegram', 'WhatsApp')),
    campaign_id          VARCHAR(64)  REFERENCES campaigns (id) ON DELETE SET NULL,
    risk                 VARCHAR(16)  NOT NULL DEFAULT 'Medium' CHECK (risk IN ('High', 'Medium', 'Low')),
    confidence           VARCHAR(16)  NOT NULL DEFAULT 'Medium' CHECK (confidence IN ('High', 'Medium', 'Low')),
    status               VARCHAR(80)  NOT NULL DEFAULT 'Extracted · Unverified',
    verification_status  VARCHAR(40)  NOT NULL DEFAULT 'Simulated — Unverified' CHECK (verification_status IN (
                             'Simulated — Unverified',
                             'Pending Officer Review',
                             'Officer Verified (Demo)',
                             'Needs Review',
                             'Rejected'
                         )),
    extraction_method     VARCHAR(32)  NOT NULL DEFAULT 'REGEX_AND_LLM'
                          CHECK (extraction_method IN ('REGEX', 'OLLAMA_QWEN', 'REGEX_AND_LLM', 'OFFICER_MANUAL', 'SEED')),
    original_source_text  TEXT,
    source_position_start INTEGER      CHECK (source_position_start IS NULL OR source_position_start >= 0),
    source_position_end   INTEGER      CHECK (source_position_end IS NULL OR source_position_end >= 0),
    language_detected     VARCHAR(16)  CHECK (language_detected IN ('en', 'ta', 'tanglish', 'mixed')),
    first_observed        VARCHAR(64)  NOT NULL,
    last_observed         VARCHAR(64)  NOT NULL,
    note                  TEXT         NOT NULL DEFAULT '',
    record_origin         VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                          CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_indicators_type_normalized UNIQUE (node_type, normalized_value)
);

CREATE INDEX idx_indicators_node_type   ON indicators (node_type);
CREATE INDEX idx_indicators_campaign_id ON indicators (campaign_id);
CREATE INDEX idx_indicators_value_lower ON indicators (LOWER(value));

-- 5. COMPLAINT_INDICATORS (Many-to-Many Linkage)
CREATE TABLE complaint_indicators (
    id                  BIGSERIAL    PRIMARY KEY,
    complaint_id        VARCHAR(64)  NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
    indicator_id        VARCHAR(64)  NOT NULL REFERENCES indicators (id) ON DELETE CASCADE,
    relation_type       VARCHAR(40)  NOT NULL DEFAULT 'SHARED_INDICATOR' CHECK (relation_type IN (
                            'SHARED_UPI',
                            'SHARED_PHONE',
                            'SHARED_DOMAIN',
                            'SHARED_EMAIL',
                            'SHARED_SOCIAL',
                            'SHARED_IP',
                            'SHARED_HOSTING',
                            'SHARED_GATEWAY',
                            'SAME_SSL_CERT',
                            'SHARED_INDICATOR'
                        )),
    edge_strength       VARCHAR(16)  NOT NULL DEFAULT 'strong' CHECK (edge_strength IN ('strong', 'weak')),
    confidence          VARCHAR(16)  NOT NULL DEFAULT 'Medium' CHECK (confidence IN ('High', 'Medium', 'Low')),
    evidence_summary    TEXT         NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_complaint_indicator UNIQUE (complaint_id, indicator_id)
);

CREATE INDEX idx_complaint_indicators_complaint ON complaint_indicators (complaint_id);
CREATE INDEX idx_complaint_indicators_indicator ON complaint_indicators (indicator_id);

-- 6. EVIDENCE
CREATE TABLE evidence (
    id                   VARCHAR(64)  PRIMARY KEY, -- e.g. EVD-DEMO-140 or EVD-2026-000141
    evidence_type        VARCHAR(120) NOT NULL,
    title                VARCHAR(240) NOT NULL,
    collected_at         VARCHAR(64)  NOT NULL,
    sha256               VARCHAR(128) NOT NULL, -- Server-generated 64-char hex SHA-256 in FASTAPI_BACKEND mode
    storage_uri          TEXT,                  -- Object/file path on server if binary artifact uploaded
    byte_size            BIGINT       CHECK (byte_size IS NULL OR byte_size >= 0),
    mime_type            VARCHAR(120),
    custody_status       VARCHAR(32)  NOT NULL DEFAULT 'Awaiting review' CHECK (custody_status IN (
                             'Integrity verified',
                             'Awaiting review',
                             'Pending hash'
                         )),
    verification_status  VARCHAR(40)  NOT NULL DEFAULT 'Pending Officer Review' CHECK (verification_status IN (
                             'Simulated — Unverified',
                             'Pending Officer Review',
                             'Officer Verified (Demo)',
                             'Needs Review',
                             'Rejected'
                         )),
    officer_id           VARCHAR(64)  REFERENCES officers (id) ON DELETE SET NULL,
    officer_name         VARCHAR(160) NOT NULL,
    summary              TEXT         NOT NULL DEFAULT '',
    record_origin        VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                         CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    hash_origin          VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                         CHECK (hash_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_evidence_sha256              ON evidence (sha256);
CREATE INDEX idx_evidence_verification_status ON evidence (verification_status);
CREATE INDEX idx_evidence_created_at          ON evidence (created_at DESC);

-- Evidence ↔ Complaints & Indicators join tables (preserves many-to-many links)
CREATE TABLE evidence_complaints (
    evidence_id   VARCHAR(64) NOT NULL REFERENCES evidence (id) ON DELETE CASCADE,
    complaint_id  VARCHAR(64) NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
    PRIMARY KEY (evidence_id, complaint_id)
);

CREATE TABLE evidence_indicators (
    evidence_id   VARCHAR(64) NOT NULL REFERENCES evidence (id) ON DELETE CASCADE,
    indicator_id  VARCHAR(64) NOT NULL REFERENCES indicators (id) ON DELETE CASCADE,
    PRIMARY KEY (evidence_id, indicator_id)
);

-- 7. WEBSITE_INVESTIGATIONS
CREATE TABLE website_investigations (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id      VARCHAR(64)  NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
    url                 TEXT         NOT NULL,
    final_url           TEXT,
    domain              VARCHAR(255) NOT NULL,
    http_status         VARCHAR(80)  NOT NULL,
    redirect_chain      TEXT         NOT NULL DEFAULT 'Direct (0 hops)',
    ssl_status          TEXT         NOT NULL,
    suspicious_forms    INTEGER      NOT NULL DEFAULT 0 CHECK (suspicious_forms >= 0),
    ip_address          VARCHAR(64),
    nameserver          VARCHAR(255),
    registrar           VARCHAR(255),
    urgency_signals     JSONB        NOT NULL DEFAULT '[]'::jsonb,
    sandbox_job_id      VARCHAR(120),
    screenshot_evd_id   VARCHAR(64)  REFERENCES evidence (id) ON DELETE SET NULL,
    screenshot_sha256   VARCHAR(64),
    inspection_status   VARCHAR(24)  NOT NULL DEFAULT 'completed'
                        CHECK (inspection_status IN ('completed', 'safety_blocked', 'unavailable', 'timeout')),
    safety_block_reason TEXT,
    reviewed_at         VARCHAR(64)  NOT NULL,
    finding_origin    VARCHAR(40)  NOT NULL DEFAULT 'Simulated — Unverified' CHECK (finding_origin IN (
                          'Simulated — Unverified',
                          'Pending Officer Review',
                          'Officer Verified (Demo)',
                          'Needs Review',
                          'Rejected'
                      )),
    record_origin     VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                      CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_website_inv_complaint ON website_investigations (complaint_id, created_at DESC);
CREATE INDEX idx_website_inv_domain    ON website_investigations (domain);

-- 8. PAYMENT_ANALYSES
CREATE TABLE payment_analyses (
    id                   VARCHAR(80)  PRIMARY KEY, -- e.g. PAY-DEMO-CC-0481-1
    complaint_id         VARCHAR(64)  NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
    indicator_id         VARCHAR(64)  REFERENCES indicators (id) ON DELETE SET NULL,
    reference_type       VARCHAR(32)  NOT NULL CHECK (reference_type IN (
                             'UPI ID',
                             'Payment Gateway',
                             'Payment Link',
                             'Bank Reference'
                         )),
    value                VARCHAR(320) NOT NULL,
    gateway_name         VARCHAR(160) NOT NULL,
    reported_amount      VARCHAR(40)  NOT NULL,
    repeated_count       INTEGER      NOT NULL DEFAULT 1 CHECK (repeated_count >= 1),
    verification_status  VARCHAR(40)  NOT NULL DEFAULT 'Simulated — Unverified' CHECK (verification_status IN (
                             'Simulated — Unverified',
                             'Pending Officer Review',
                             'Officer Verified (Demo)',
                             'Needs Review',
                             'Rejected'
                         )),
    record_origin        VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                         CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_analyses_complaint ON payment_analyses (complaint_id);
CREATE INDEX idx_payment_analyses_value     ON payment_analyses (LOWER(value));

-- 9. RISK_ASSESSMENTS
CREATE TABLE risk_assessments (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id      VARCHAR(64) NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
    composite_score   INTEGER     NOT NULL CHECK (composite_score BETWEEN 0 AND 100),
    website_risk      INTEGER     NOT NULL CHECK (website_risk BETWEEN 0 AND 100),
    payment_risk      INTEGER     NOT NULL CHECK (payment_risk BETWEEN 0 AND 100),
    confidence_pct    INTEGER     NOT NULL CHECK (confidence_pct BETWEEN 0 AND 100),
    category            VARCHAR(16)  NOT NULL CHECK (category IN ('Elevated', 'Moderate', 'Low')),
    factors             JSONB        NOT NULL DEFAULT '[]'::jsonb,
    triggered_rules     JSONB        NOT NULL DEFAULT '[]'::jsonb,
    evidence_references TEXT[]       NOT NULL DEFAULT '{}',
    disclaimer_label    VARCHAR(120) NOT NULL DEFAULT 'Investigative Risk Score, Not Fraud Probability',
    computed_at         VARCHAR(64)  NOT NULL,
    origin            VARCHAR(40) NOT NULL DEFAULT 'Simulated — Unverified' CHECK (origin IN (
                          'Simulated — Unverified',
                          'Pending Officer Review',
                          'Officer Verified (Demo)',
                          'Needs Review',
                          'Rejected'
                      )),
    record_origin     VARCHAR(32) NOT NULL DEFAULT 'SERVER_GENERATED'
                      CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_risk_assessments_complaint ON risk_assessments (complaint_id, created_at DESC);

-- 10. OFFICER_VERIFICATIONS (Immutable History of Officer Decisions)
CREATE TABLE officer_verifications (
    id                   UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type          VARCHAR(32)  NOT NULL CHECK (entity_type IN ('complaint', 'indicator', 'evidence', 'report')),
    entity_id            VARCHAR(64)  NOT NULL,
    previous_status      VARCHAR(40),
    new_status           VARCHAR(40)  NOT NULL CHECK (new_status IN (
                             'Simulated — Unverified',
                             'Pending Officer Review',
                             'Officer Verified (Demo)',
                             'Needs Review',
                             'Rejected'
                         )),
    officer_id           VARCHAR(64)  NOT NULL REFERENCES officers (id) ON DELETE RESTRICT,
    officer_name         VARCHAR(160) NOT NULL,
    rationale_note       TEXT,
    verified_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_officer_verifications_entity  ON officer_verifications (entity_type, entity_id, verified_at DESC);
CREATE INDEX idx_officer_verifications_officer ON officer_verifications (officer_id);

-- 11. INTELLIGENCE_NODES (5-Tier PSI Hierarchy: Local -> District -> State -> Inter-State -> National)
CREATE TABLE intelligence_nodes (
    id                    VARCHAR(64)  PRIMARY KEY, -- e.g. node-erode, node-tn, node-national
    name                  VARCHAR(160) NOT NULL,
    tier                  VARCHAR(24)  NOT NULL CHECK (tier IN ('Local', 'District', 'State', 'Inter-State', 'National')),
    connection_status     VARCHAR(40)  NOT NULL,
    matched_indicators    INTEGER      NOT NULL DEFAULT 0 CHECK (matched_indicators >= 0),
    active_campaigns      INTEGER      NOT NULL DEFAULT 0 CHECK (active_campaigns >= 0),
    last_synchronisation  VARCHAR(64)  NOT NULL,
    disabled              BOOLEAN      NOT NULL DEFAULT FALSE, -- MUST remain TRUE for National L5
    note                  TEXT         NOT NULL DEFAULT '',
    record_origin         VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                          CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 12. INTELLIGENCE_EDGES (Cross-Tier PSI Match Links)
CREATE TABLE intelligence_edges (
    id                VARCHAR(80)  PRIMARY KEY,
    source_node_id    VARCHAR(64)  NOT NULL REFERENCES intelligence_nodes (id) ON DELETE CASCADE,
    target_node_id    VARCHAR(64)  NOT NULL REFERENCES intelligence_nodes (id) ON DELETE CASCADE,
    matched_count     INTEGER      NOT NULL DEFAULT 0 CHECK (matched_count >= 0),
    confidence        VARCHAR(16)  NOT NULL CHECK (confidence IN ('High', 'Medium', 'Low')),
    protocol_label    VARCHAR(80)  NOT NULL DEFAULT 'Hashed PSI',
    disabled          BOOLEAN      NOT NULL DEFAULT FALSE,
    evidence_summary  TEXT         NOT NULL DEFAULT '',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_intel_edge_pair UNIQUE (source_node_id, target_node_id)
);

CREATE INDEX idx_intel_edges_source ON intelligence_edges (source_node_id);
CREATE INDEX idx_intel_edges_target ON intelligence_edges (target_node_id);

-- Supporting Graph Tables (Behavioural Similarity & Cross-Level Flows)
CREATE TABLE campaign_similarity_edges (
    id                  VARCHAR(80) PRIMARY KEY,
    source_campaign_id  VARCHAR(64) NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
    target_campaign_id  VARCHAR(64) NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
    similarity_score    INTEGER     NOT NULL CHECK (similarity_score BETWEEN 0 AND 100),
    confidence          VARCHAR(16) NOT NULL CHECK (confidence IN ('High', 'Medium', 'Low')),
    shared_signals      JSONB       NOT NULL DEFAULT '[]'::jsonb,
    timing_evidence     VARCHAR(32) NOT NULL DEFAULT 'Unavailable',
    explanation         TEXT        NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_campaign_sim_pair UNIQUE (source_campaign_id, target_campaign_id)
);

CREATE TABLE cross_level_indicator_flows (
    id                       VARCHAR(80)  PRIMARY KEY,
    indicator_id             VARCHAR(64)  REFERENCES indicators (id) ON DELETE SET NULL,
    indicator_value          VARCHAR(320) NOT NULL,
    indicator_type           VARCHAR(40)  NOT NULL,
    local_count              INTEGER      NOT NULL DEFAULT 0,
    district_count           INTEGER      NOT NULL DEFAULT 0,
    state_count              INTEGER      NOT NULL DEFAULT 0,
    inter_state_count        INTEGER      NOT NULL DEFAULT 0,
    highest_level_reached    VARCHAR(24)  NOT NULL CHECK (highest_level_reached IN ('Local', 'District', 'State', 'Inter-State')),
    officer_verified_status  VARCHAR(32)  NOT NULL CHECK (officer_verified_status IN ('Officer Verified', 'Pending Review', 'Unverified Lead')),
    campaign_ids             TEXT[]       NOT NULL DEFAULT '{}',
    matched_node_ids         TEXT[]       NOT NULL DEFAULT '{}',
    updated_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 13. INVESTIGATION_REPORTS
CREATE TABLE investigation_reports (
    id                   VARCHAR(80)  PRIMARY KEY, -- e.g. RPT-2026-0481-001
    complaint_id         VARCHAR(64)  NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
    report_type          VARCHAR(80)  NOT NULL CHECK (report_type IN (
                             'Investigation report',
                             'Website analysis report',
                             'Payment analysis report',
                             'Evidence custody summary',
                             'Draft preservation notice',
                             'Section 94 BNSS Notice'
                         )),
    prepared_by_id       VARCHAR(64)  REFERENCES officers (id) ON DELETE SET NULL,
    prepared_by_name     VARCHAR(160) NOT NULL,
    verification_status  VARCHAR(40)  NOT NULL DEFAULT 'Simulated — Unverified' CHECK (verification_status IN (
                             'Simulated — Unverified',
                             'Pending Officer Review',
                             'Officer Verified (Demo)',
                             'Needs Review',
                             'Rejected'
                         )),
    generation_status    VARCHAR(24)  NOT NULL DEFAULT 'Generated' CHECK (generation_status IN (
                             'Generated',
                             'Draft',
                             'Queued',
                             'Failed'
                         )),
    content              TEXT         NOT NULL,
    content_sha256       VARCHAR(64)  NOT NULL,
    evidence_references  TEXT[]       NOT NULL DEFAULT '{}',
    risk_score_snapshot  INTEGER      CHECK (risk_score_snapshot IS NULL OR risk_score_snapshot BETWEEN 0 AND 100),
    legal_review_status  VARCHAR(80)  NOT NULL DEFAULT 'Draft — Requires Authorized Human & Legal Review'
                         CHECK (legal_review_status IN (
                             'Draft — Requires Authorized Human & Legal Review',
                             'Under Legal Review',
                             'Approved for Official Channel'
                         )),
    record_origin        VARCHAR(32)  NOT NULL DEFAULT 'SERVER_GENERATED'
                         CHECK (record_origin IN ('SYNTHETIC_DEMO', 'SERVER_GENERATED')),
    created_at_label     VARCHAR(64)  NOT NULL,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_complaint ON investigation_reports (complaint_id, created_at DESC);
CREATE INDEX idx_reports_type      ON investigation_reports (report_type);

-- 14. AUDIT_LOGS (Append-Only; Application DB Role Should Lack UPDATE/DELETE)
CREATE TABLE audit_logs (
    id            VARCHAR(80)  PRIMARY KEY,
    event_time    VARCHAR(64)  NOT NULL,
    officer_id    VARCHAR(64)  REFERENCES officers (id) ON DELETE SET NULL,
    officer_name  VARCHAR(160) NOT NULL,
    action        TEXT         NOT NULL,
    target        VARCHAR(160) NOT NULL,
    complaint_id  VARCHAR(64)  REFERENCES complaints (id) ON DELETE SET NULL,
    result        VARCHAR(24)  NOT NULL CHECK (result IN ('Success', 'Draft', 'Simulated', 'Error')),
    request_id    VARCHAR(64),
    ip_address    INET,
    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created_at   ON audit_logs (created_at DESC);
CREATE INDEX idx_audit_logs_complaint_id ON audit_logs (complaint_id);
CREATE INDEX idx_audit_logs_officer_id   ON audit_logs (officer_id);
