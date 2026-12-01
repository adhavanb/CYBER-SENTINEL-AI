/**
 * Cyber Sentinel AI — Separated Investigation API Integration Layer
 *
 * All async workflow service calls live here, decoupled from React UI components.
 * Currently executes deterministic synthetic demonstration logic in-browser with
 * explicit "SYNTHETIC_DEMO" provenance markers.
 *
 * Planned Python FastAPI Integration:
 * Replace each handler body with `fetch(`${API_BASE_URL}/api/v1/...`)` once the
 * FastAPI backend is deployed. Do NOT add fake live NCRP or police DB calls.
 */

import {
  formatRupees,
  SYNTHETIC_DEMO_BANNER,
  type CentralComplaintRecord,
  type CentralEvidenceRecord,
  type CentralIndicatorRecord,
  type GeneratedReportRecord,
  type PaymentFinding,
  type RiskAssessment,
  type VerificationStatus,
  type WebsiteFinding,
} from "@/lib/investigation-model";
import type { FraudGraphNodeType } from "@/lib/graph-intelligence-data";

export function getConfiguredApiBaseUrl(): string {
  const raw = (import.meta as { env?: Record<string, unknown> }).env?.["VITE_API_BASE_URL"];
  return typeof raw === "string" ? raw.trim().replace(/\/+$/, "") : "";
}

export const API_BASE_URL = getConfiguredApiBaseUrl();

export type ApiSourceMode = "SYNTHETIC_DEMO" | "FASTAPI_BACKEND";

export type ApiRuntimeInfo = {
  mode: ApiSourceMode;
  apiBaseUrl: string;
  label: string;
  isLiveBackend: boolean;
};

export function getApiRuntimeInfo(overrideBaseUrl?: string): ApiRuntimeInfo {
  const baseUrl = (overrideBaseUrl ?? getConfiguredApiBaseUrl()).trim().replace(/\/+$/, "");
  if (baseUrl.length > 0) {
    return {
      mode: "FASTAPI_BACKEND",
      apiBaseUrl: baseUrl,
      label: `FastAPI Backend Configured (${baseUrl})`,
      isLiveBackend: true,
    };
  }
  return {
    mode: "SYNTHETIC_DEMO",
    apiBaseUrl: "",
    label: "Synthetic Demo Mode (Local Frontend Simulation · No Live Backend)",
    isLiveBackend: false,
  };
}

export async function requestFastApiEndpoint<T>(
  path: string,
  init: RequestInit,
  overrideBaseUrl?: string,
): Promise<ApiResponse<T>> {
  const runtime = getApiRuntimeInfo(overrideBaseUrl);
  if (!runtime.isLiveBackend) {
    return {
      ok: false,
      error:
        "VITE_API_BASE_URL is not configured; application is operating in Synthetic Demo Mode.",
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: 0,
    };
  }

  const startedAt = Date.now();
  try {
    const response = await fetch(`${runtime.apiBaseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const latencyMs = Date.now() - startedAt;
    if (!response.ok) {
      return {
        ok: false,
        error: `FastAPI endpoint ${path} returned HTTP ${response.status}.`,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs,
      };
    }
    const data = (await response.json()) as T;
    return {
      ok: true,
      data,
      sourceMode: "FASTAPI_BACKEND",
      latencyMs,
    };
  } catch (error) {
    return {
      ok: false,
      error: `Unable to reach configured FastAPI backend (${runtime.apiBaseUrl}${path}): ${error instanceof Error ? error.message : "network error"}.`,
      sourceMode: "FASTAPI_BACKEND",
      latencyMs: Date.now() - startedAt,
    };
  }
}

export type ApiResponse<T> =
  | {
      ok: true;
      data: T;
      sourceMode: ApiSourceMode;
      latencyMs: number;
    }
  | {
      ok: false;
      error: string;
      sourceMode: ApiSourceMode;
      latencyMs: number;
    };

export type GraphRelationshipSummary = {
  fraudNetworkSummary: string;
  behaviouralSimilaritySummary: string;
  intelligenceNetworkSummary: string;
};

export type NewComplaintDraft = {
  district: string;
  category: string;
  lossNumeric: number;
  narrative: string;
  upiId?: string;
  phone?: string;
  domain?: string;
  email?: string;
  sourceFileName?: string;
  simulateError?: boolean;
};

export type ValidationResult = {
  valid: boolean;
  checkedFields: string[];
  warnings: string[];
  extractedPreview: Array<{
    value: string;
    nodeType: Exclude<FraudGraphNodeType, "Complaint">;
  }>;
};

export type CorrelationResult = {
  complaintId: string;
  matchedCampaignId: string;
  matchedCampaignName: string;
  relatedComplaintIds: string[];
  sharedIndicators: string[];
  regionalTierMatched: "Local" | "District" | "State" | "Inter-State";
  summary: string;
};

const DEMO_LATENCY_MS = 120;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

function nowStamp(): string {
  return new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function extractIndicatorsFromText(
  draft: Pick<NewComplaintDraft, "narrative" | "upiId" | "phone" | "domain" | "email">,
): Array<{ value: string; nodeType: Exclude<FraudGraphNodeType, "Complaint"> }> {
  const found: Array<{ value: string; nodeType: Exclude<FraudGraphNodeType, "Complaint"> }> = [];
  const seen = new Set<string>();
  const add = (value: string | undefined, nodeType: Exclude<FraudGraphNodeType, "Complaint">) => {
    const cleaned = value?.trim();
    if (!cleaned) return;
    const key = `${nodeType}:${cleaned.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ value: cleaned, nodeType });
  };

  add(draft.upiId, "UPI ID");
  add(draft.phone, "Phone");
  add(draft.domain, "Domain/URL");
  add(draft.email, "Email");

  const text = draft.narrative;
  for (const match of text.matchAll(/\b[a-z0-9._-]+@upi(?:\.[a-z0-9-]+)?\b/gi)) {
    add(match[0], "UPI ID");
  }
  for (const match of text.matchAll(/\+91\s?\d{5}\s?\d{5}/g)) {
    add(match[0], "Phone");
  }
  for (const match of text.matchAll(
    /\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\.(?:net|org|invalid|com|in)\b/gi,
  )) {
    if (!match[0].includes("@")) {
      add(match[0], "Domain/URL");
    }
  }
  for (const match of text.matchAll(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.(?:invalid|org|com|net)\b/gi)) {
    if (!match[0].toLowerCase().includes("@upi")) {
      add(match[0], "Email");
    }
  }

  return found;
}

export const investigationApi = {
  /** Step 1 & 2: Validate uploaded file or manual synthetic complaint intake */
  async validateComplaintDraft(draft: NewComplaintDraft): Promise<ApiResponse<ValidationResult>> {
    await delay(DEMO_LATENCY_MS);
    if (draft.simulateError) {
      return {
        ok: false,
        error:
          "Simulated validation service timeout (demo error test). Retry or disable error simulation.",
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    if (draft.sourceFileName && !/\.(csv|xlsx|xls|json)$/i.test(draft.sourceFileName.trim())) {
      return {
        ok: false,
        error: "Unsupported file extension. Upload a .csv, .xlsx, .xls, or .json complaint sheet.",
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    if (!draft.district.trim() || !draft.category.trim() || draft.narrative.trim().length < 12) {
      return {
        ok: false,
        error:
          "Required complaint fields missing: provide district, category, and a brief narrative (12+ characters).",
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    const extractedPreview = extractIndicatorsFromText(draft);
    const warnings: string[] = [];
    if (extractedPreview.length === 0) {
      warnings.push(
        "No UPI, phone, domain, or email pattern detected — you can still add indicators later.",
      );
    }
    if (draft.lossNumeric <= 0) {
      warnings.push("Reported financial loss is ₹0; review before escalation.");
    }

    return {
      ok: true,
      data: {
        valid: true,
        checkedFields: [
          "Unique Complaint ID reserved",
          "District & category normalized",
          "Privacy-safe victim redaction checked",
          "Digital indicator pattern scan complete",
        ],
        warnings,
        extractedPreview,
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 4: Correlate complaint indicators against centralized campaigns & regional matches */
  async runIntelligenceCorrelation(
    complaint: CentralComplaintRecord,
    indicators: CentralIndicatorRecord[],
  ): Promise<ApiResponse<CorrelationResult>> {
    await delay(DEMO_LATENCY_MS);
    const linked = indicators.filter((ind) => ind.sourceComplaintIds.includes(complaint.id));
    const shared = linked.filter((ind) => ind.sourceComplaintIds.length > 1);
    const relatedComplaintIds = Array.from(
      new Set(shared.flatMap((ind) => ind.sourceComplaintIds).filter((id) => id !== complaint.id)),
    );

    const matchedCampaignId =
      shared[0]?.campaignId ?? linked[0]?.campaignId ?? complaint.campaignId ?? "CL-103";
    const campaignNames: Record<string, string> = {
      "CL-103": "Investment Scam Syndicate",
      "CL-117": "Fake Trading Portal Wave",
      "CL-125": "Executive Impersonation Alerts",
      "CL-131": "Parcel Delivery Fee SMS",
    };

    const regionalTierMatched: CorrelationResult["regionalTierMatched"] = shared.some(
      (ind) => ind.nodeType === "UPI ID" || ind.nodeType === "Phone",
    )
      ? "Inter-State"
      : shared.length > 0
        ? "State"
        : linked.length > 0
          ? "District"
          : "Local";

    return {
      ok: true,
      data: {
        complaintId: complaint.id,
        matchedCampaignId,
        matchedCampaignName: campaignNames[matchedCampaignId] ?? "Investigated Cluster",
        relatedComplaintIds,
        sharedIndicators: shared.map((ind) => ind.value),
        regionalTierMatched,
        summary:
          shared.length > 0
            ? `Simulated correlation linked ${complaint.id} to ${relatedComplaintIds.length} related complaint(s) via ${shared.length} shared indicator(s) in ${matchedCampaignId}. Officer verification required.`
            : `No cross-complaint indicator overlap detected yet for ${complaint.id}. Logged as local investigative lead in ${matchedCampaignId}.`,
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 5: Simulated offline website investigation (never contacts live external sites) */
  async runWebsiteInvestigation(
    url: string,
    simulateError?: boolean,
  ): Promise<ApiResponse<WebsiteFinding>> {
    await delay(DEMO_LATENCY_MS);
    if (simulateError) {
      return {
        ok: false,
        error: "Simulated capture sandbox unavailable (demo error state). Please retry.",
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    const cleaned = url.trim();
    if (!cleaned) {
      return {
        ok: false,
        error: "Enter a URL or domain to create a simulated website review.",
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    const normalizedUrl = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    let hostname = cleaned.replace(/^https?:\/\//i, "").split("/")[0] ?? cleaned;
    try {
      hostname = new URL(normalizedUrl).hostname;
    } catch {
      return {
        ok: false,
        error:
          "Invalid URL format. Provide a valid hostname (e.g. https://portal-review.example.net).",
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    return {
      ok: true,
      data: {
        url: normalizedUrl,
        domain: hostname,
        httpStatus: "200 · Synthetic offline snapshot",
        redirectChain: hostname.includes("portal")
          ? "1 hop → signin-check.example.invalid"
          : "Direct (0 hops)",
        sslStatus: "Certificate metadata simulated · not verified",
        suspiciousForms: 2,
        ipAddress: "192.0.2.41",
        nameserver: "ns1.demo-host.invalid",
        registrar: "Sample Registrar Ltd. (Synthetic Demo)",
        urgencySignals: [
          "Time-limited deposit claim detected (simulated NLP)",
          "Credential / UPI collection prompt present (no live site contacted)",
        ],
        reviewedAt: nowStamp(),
        findingOrigin: "Simulated — Unverified",
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 6: Simulated payment reference analysis */
  async runPaymentAnalysis(
    complaint: CentralComplaintRecord,
    indicators: CentralIndicatorRecord[],
  ): Promise<ApiResponse<PaymentFinding[]>> {
    await delay(DEMO_LATENCY_MS);
    const paymentIndicators = indicators.filter(
      (ind) =>
        ind.sourceComplaintIds.includes(complaint.id) &&
        (ind.nodeType === "UPI ID" || ind.nodeType === "Payment Gateway"),
    );

    const results: PaymentFinding[] =
      paymentIndicators.length > 0
        ? paymentIndicators.map((ind, idx) => ({
            id: `PAY-${complaint.id}-${idx + 1}`,
            referenceType: ind.nodeType === "UPI ID" ? "UPI ID" : "Payment Gateway",
            value: ind.value,
            gatewayName:
              ind.nodeType === "UPI ID"
                ? "Unverified UPI Handle (Synthetic)"
                : "Simulated Payment Aggregator",
            reportedAmount: complaint.loss,
            repeatedCount: ind.sourceComplaintIds.length,
            verificationStatus: ind.verificationStatus,
          }))
        : [
            {
              id: `PAY-${complaint.id}-REF`,
              referenceType: "Bank Reference",
              value: `DEMO-REF-${complaint.id.slice(-4)}`,
              gatewayName: "Unverified Demo Payment Reference",
              reportedAmount: complaint.loss,
              repeatedCount: 1,
              verificationStatus: "Simulated — Unverified",
            },
          ];

    return {
      ok: true,
      data: results,
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 7: Deterministic simulated risk scoring based on centralized case indicators */
  async computeRiskScore(
    complaint: CentralComplaintRecord,
    indicators: CentralIndicatorRecord[],
    evidence: CentralEvidenceRecord[],
  ): Promise<ApiResponse<RiskAssessment>> {
    await delay(DEMO_LATENCY_MS);
    const linkedIndicators = indicators.filter((ind) =>
      ind.sourceComplaintIds.includes(complaint.id),
    );
    const linkedEvidence = evidence.filter((ev) => ev.complaintIds.includes(complaint.id));

    const maxOverlap = linkedIndicators.reduce(
      (max, ind) => Math.max(max, ind.sourceComplaintIds.length),
      1,
    );
    const hasHighUpiOrPhone = linkedIndicators.some(
      (ind) =>
        (ind.nodeType === "UPI ID" || ind.nodeType === "Phone") &&
        ind.sourceComplaintIds.length > 1,
    );
    const hasWebsite =
      Boolean(complaint.websiteFinding) ||
      linkedIndicators.some((i) => i.nodeType === "Domain/URL");
    const verifiedEvidenceCount = linkedEvidence.filter(
      (ev) => ev.verificationStatus === "Officer Verified (Demo)",
    ).length;

    const paymentRisk = Math.min(95, (hasHighUpiOrPhone ? 68 : 44) + maxOverlap * 4);
    const websiteRisk = hasWebsite ? 76 : 42;
    const compositeScore = Math.min(
      95,
      Math.round(
        paymentRisk * 0.55 + websiteRisk * 0.3 + Math.min(15, linkedIndicators.length * 4),
      ),
    );
    const confidencePct = Math.min(
      92,
      54 + verifiedEvidenceCount * 10 + (hasHighUpiOrPhone ? 12 : 0),
    );
    const category: RiskAssessment["category"] =
      compositeScore >= 70 ? "Elevated" : compositeScore >= 45 ? "Moderate" : "Low";

    const factors: RiskAssessment["factors"] = [
      {
        label: `Cross-complaint indicator reuse (max ${maxOverlap} case${maxOverlap === 1 ? "" : "s"})`,
        score: paymentRisk,
        severity: paymentRisk >= 75 ? "High" : paymentRisk >= 50 ? "Medium" : "Low",
        evidenceSource: linkedEvidence[0]
          ? `${linkedEvidence[0].id} · ${linkedEvidence[0].type}`
          : "Pending evidence annexure",
        confidence: hasHighUpiOrPhone ? "High" : "Medium",
      },
      {
        label: hasWebsite
          ? "Suspicious website / domain infrastructure signals"
          : "No website capture submitted yet",
        score: websiteRisk,
        severity: hasWebsite ? "Medium" : "Low",
        evidenceSource: complaint.websiteFinding
          ? `${complaint.websiteFinding.domain} · Simulated snapshot`
          : "Website step pending",
        confidence: hasWebsite ? "Medium" : "Low",
      },
      {
        label: `Reported loss tier (${formatRupees(complaint.lossNumeric)})`,
        score: complaint.lossNumeric >= 200000 ? 80 : complaint.lossNumeric >= 50000 ? 60 : 35,
        severity:
          complaint.lossNumeric >= 200000
            ? "High"
            : complaint.lossNumeric >= 50000
              ? "Medium"
              : "Low",
        evidenceSource: `${complaint.id} · Complaint intake`,
        confidence: "Medium",
      },
    ];

    const origin: VerificationStatus =
      complaint.verificationStatus === "Officer Verified (Demo)"
        ? "Officer Verified (Demo)"
        : "Simulated — Unverified";

    return {
      ok: true,
      data: {
        compositeScore,
        websiteRisk,
        paymentRisk,
        confidencePct,
        category,
        factors,
        computedAt: nowStamp(),
        origin,
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 13: Generate structured report draft from live centralized complaint state */
  async generateInvestigationReport(params: {
    complaint: CentralComplaintRecord;
    reportType: string;
    indicators: CentralIndicatorRecord[];
    evidence: CentralEvidenceRecord[];
    relatedComplaintIds: string[];
    regionalSummary: string;
    graphSummary?: GraphRelationshipSummary;
  }): Promise<ApiResponse<GeneratedReportRecord>> {
    await delay(DEMO_LATENCY_MS);
    const {
      complaint,
      reportType,
      indicators,
      evidence,
      relatedComplaintIds,
      regionalSummary,
      graphSummary,
    } = params;
    const createdAt = nowStamp();
    const id = `RPT-${complaint.id.slice(-4)}-${String(Date.now()).slice(-3)}`;

    const indicatorLines =
      indicators.length > 0
        ? indicators
            .map(
              (ind) =>
                `- [${ind.nodeType}] ${ind.value} | Risk: ${ind.risk} | Confidence: ${ind.confidence} | Status: ${ind.verificationStatus} | Linked cases: ${ind.sourceComplaintIds.join(", ")}`,
            )
            .join("\n")
        : "- No digital indicators extracted for this complaint yet.";

    const evidenceLines =
      evidence.length > 0
        ? evidence
            .map(
              (ev) =>
                `- ${ev.id} (${ev.type}) | Title: ${ev.title} | Custody: ${ev.custodyStatus} | Verification: ${ev.verificationStatus} | SHA-256: ${ev.sha256}`,
            )
            .join("\n")
        : "- No evidence items registered yet.";

    const fraudSummary =
      graphSummary?.fraudNetworkSummary ??
      `${indicators.length} indicator node(s) linking ${complaint.id} to ${relatedComplaintIds.length} related demonstration complaint(s) within ${complaint.campaignId}.`;
    const similaritySummary =
      graphSummary?.behaviouralSimilaritySummary ??
      `Campaign ${complaint.campaignId} compared against sibling synthetic clusters; linguistic similarity leads require independent officer review.`;
    const intelSummary = graphSummary?.intelligenceNetworkSummary ?? regionalSummary;

    const content = [
      `${SYNTHETIC_DEMO_BANNER}`,
      `${reportType.toUpperCase()} — CYBER SENTINEL AI (DEMONSTRATION PROTOTYPE)`,
      `Notice: Demonstration environment — all records are fictional. No live NCRP or police database connectivity.`,
      ``,
      `1. COMPLAINT INFORMATION & VERIFICATION STANDING`,
      `Report ID: ${id}`,
      `Complaint ID: ${complaint.id}`,
      `Date Recorded: ${complaint.date} | Intake Channel: ${complaint.intakeChannel}`,
      `District: ${complaint.district} | Category: ${complaint.category} | Reported Loss: ${complaint.loss}`,
      `Campaign Cluster: ${complaint.campaignId} | Case Status: ${complaint.status} | Priority: ${complaint.priority}`,
      `Officer Verification Status: ${complaint.verificationStatus}${complaint.verifiedBy ? ` (by ${complaint.verifiedBy} at ${complaint.verifiedAt ?? createdAt})` : " — Requires independent officer verification"}`,
      ``,
      `2. CASE SUMMARY`,
      complaint.narrative,
      ``,
      `3. EXTRACTED DIGITAL INDICATORS (${indicators.length})`,
      indicatorLines,
      ``,
      `4. WEBSITE ANALYSIS (OFFLINE SIMULATED)`,
      complaint.websiteFinding
        ? [
            `URL: ${complaint.websiteFinding.url} | Domain: ${complaint.websiteFinding.domain}`,
            `HTTP: ${complaint.websiteFinding.httpStatus} | Redirects: ${complaint.websiteFinding.redirectChain}`,
            `IP: ${complaint.websiteFinding.ipAddress} | NS: ${complaint.websiteFinding.nameserver} | SSL: ${complaint.websiteFinding.sslStatus}`,
            `Standing: ${complaint.websiteFinding.findingOrigin} (Reviewed ${complaint.websiteFinding.reviewedAt})`,
          ].join("\n")
        : `No website snapshot recorded for ${complaint.id}.`,
      ``,
      `5. PAYMENT ANALYSIS (UNVERIFIED SYNTHETIC REFERENCES)`,
      complaint.paymentFindings.length > 0
        ? complaint.paymentFindings
            .map(
              (p) =>
                `- ${p.referenceType}: ${p.value} | Channel: ${p.gatewayName} | Loss: ${p.reportedAmount} | Linked Cases: ${p.repeatedCount} | Status: ${p.verificationStatus}`,
            )
            .join("\n")
        : "- No payment references compiled yet.",
      ``,
      `6. PROVISIONAL RISK ASSESSMENT`,
      complaint.riskAssessment
        ? [
            `Composite Risk Score: ${complaint.riskAssessment.compositeScore}/100 (${complaint.riskAssessment.category})`,
            `Website Risk: ${complaint.riskAssessment.websiteRisk}/100 | Payment Risk: ${complaint.riskAssessment.paymentRisk}/100 | Confidence: ${complaint.riskAssessment.confidencePct}%`,
            `Origin: ${complaint.riskAssessment.origin} | Computed: ${complaint.riskAssessment.computedAt}`,
          ].join("\n")
        : `Provisional Risk Score: Not yet computed.`,
      ``,
      `7. GRAPH RELATIONSHIP SUMMARY`,
      `- Fraud Network Graph: ${fraudSummary}`,
      `- Behavioural Similarity Graph: ${similaritySummary}`,
      `- Intelligence Network Graph: ${intelSummary}`,
      `- Related Demo Complaints: ${relatedComplaintIds.length > 0 ? relatedComplaintIds.join(", ") : "None"}`,
      ``,
      `8. EVIDENCE INVENTORY (${evidence.length})`,
      evidenceLines,
      ``,
      `9. INVESTIGATION LIMITATIONS & OFFICER SAFEGUARD`,
      `- ${SYNTHETIC_DEMO_BANNER}`,
      `- No live NCRP integration, police database connectivity, bank/UPI gateway verification, or automated takedown execution exists in this prototype.`,
      `- Observed technical or behavioural graph relationships are investigative leads only and do not establish common ownership, coordination, or criminal identity.`,
      `- Independent legal verification and official evidentiary preservation through authorised channels remain mandatory.`,
    ].join("\n");

    return {
      ok: true,
      data: {
        id,
        complaintId: complaint.id,
        reportType,
        createdAt,
        preparedBy: "SI. Karthik R",
        verificationStatus: complaint.verificationStatus,
        content,
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },
};
