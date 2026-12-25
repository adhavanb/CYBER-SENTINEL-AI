import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CheckCircle2,
  ChevronRight,
  Compass,
  Database,
  Globe2,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Waypoints,
} from "lucide-react";
import {
  createEmptyInvestigationDataset,
  createInitialInvestigationDataset,
  formatRupees,
  markStepComplete,
  nextComplaintId,
  relationTypeForIndicator,
  WORKFLOW_STEPS,
  type CentralComplaintRecord,
  type CentralEvidenceRecord,
  type CentralIndicatorRecord,
  type GeneratedReportRecord,
  type InvestigationDataset,
  type VerificationStatus,
  type WorkflowStepId,
} from "@/lib/investigation-model";
import {
  extractIndicatorsFromText,
  investigationApi,
  type ApiResponse,
  type CorrelationResult,
  type NewComplaintDraft,
  type ValidationResult,
} from "@/lib/investigation-api";
import {
  clearPersistedInvestigationState,
  loadPersistedInvestigationState,
  LOCAL_PERSISTENCE_NOTICE,
  savePersistedInvestigationState,
} from "@/lib/investigation-storage";
import { buildComplaintFingerprint } from "@/lib/complaint-importer";
import type { FraudGraphNodeType } from "@/lib/graph-intelligence-data";
import { useAuth } from "@/components/cyber-sentinel/auth-context";

export type InvestigationStage = "fraud-network" | "campaign-similarity" | "intelligence-sharing";

export type InvestigationThread = {
  campaignId: string | null;
  campaignName: string | null;
  relatedCampaignId: string | null;
  indicatorValue: string | null;
  matchedLevel: string | null;
  startedFrom: InvestigationStage | null;
};

type InvestigationContextValue = {
  // Existing 3-graph thread state (preserved for backward compatibility)
  thread: InvestigationThread;
  focusCampaignInSimilarity: (
    campaignId: string,
    campaignName: string,
    indicatorValue?: string,
  ) => void;
  focusCampaignInIntelligence: (
    campaignId: string,
    campaignName: string,
    indicatorValue: string,
    relatedCampaignId?: string,
  ) => void;
  setActiveIndicator: (indicatorValue: string, matchedLevel?: string) => void;
  clearThread: () => void;

  // Centralized unified workflow state
  dataset: InvestigationDataset;
  activeComplaintId: string;
  activeIndicatorId: string;
  activeComplaint: CentralComplaintRecord | undefined;
  setActiveComplaintId: (complaintId: string) => void;
  setActiveIndicatorId: (indicatorId: string) => void;

  // Cross-entity lookups
  getIndicatorsForComplaint: (complaintId: string) => CentralIndicatorRecord[];
  getEvidenceForComplaint: (complaintId: string) => CentralEvidenceRecord[];
  getEvidenceForIndicator: (indicatorIdOrValue: string) => CentralEvidenceRecord[];

  // Persistence status
  isPersistedLocally: boolean;
  lastSavedAt: string | null;

  // Async workflow actions (routed through separated investigationApi)
  validateDraft: (draft: NewComplaintDraft) => Promise<ApiResponse<ValidationResult>>;
  ingestValidatedComplaint: (
    draft: NewComplaintDraft,
  ) => Promise<ApiResponse<{ complaint: CentralComplaintRecord; extractedCount: number }>>;
  ingestValidatedComplaintsBulk: (
    drafts: Array<NewComplaintDraft & { requestedId?: string; date?: string }>,
    fileName?: string,
  ) => {
    importedIds: string[];
    skippedDuplicates: number;
    totalExtracted: number;
  };
  addIndicatorToComplaint: (
    complaintId: string,
    value: string,
    nodeType: Exclude<FraudGraphNodeType, "Complaint">,
  ) => CentralIndicatorRecord | null;
  runCorrelation: (complaintId: string) => Promise<ApiResponse<CorrelationResult>>;
  runWebsiteReview: (
    complaintId: string,
    url: string,
    simulateError?: boolean,
  ) => Promise<ApiResponse<CentralComplaintRecord>>;
  runPaymentReview: (complaintId: string) => Promise<ApiResponse<CentralComplaintRecord>>;
  runRiskScoring: (complaintId: string) => Promise<ApiResponse<CentralComplaintRecord>>;
  registerEvidence: (input: {
    complaintId: string;
    indicatorId?: string;
    type: string;
    title: string;
    summary: string;
  }) => CentralEvidenceRecord;
  registerEvidenceAsync: (input: {
    complaintId: string;
    indicatorId?: string;
    type: string;
    title: string;
    summary: string;
  }) => Promise<ApiResponse<CentralEvidenceRecord>>;
  updateEvidenceVerificationAsync: (
    evidenceId: string,
    status: VerificationStatus,
  ) => Promise<
    ApiResponse<{ id: string; verificationStatus: VerificationStatus; custodyStatus: string }>
  >;
  toggleEvidenceVerification: (evidenceId: string) => void;
  setEvidenceVerificationStatus: (evidenceId: string, status: VerificationStatus) => void;
  toggleIndicatorVerification: (indicatorIdOrValue: string) => void;
  setIndicatorVerificationStatus: (indicatorIdOrValue: string, status: VerificationStatus) => void;
  recordOfficerVerification: (
    complaintId: string,
    status: VerificationStatus,
    note?: string,
  ) => void;
  addCaseNote: (complaintId: string, note: string) => void;
  generateReport: (
    complaintId: string,
    reportType: string,
  ) => Promise<ApiResponse<GeneratedReportRecord>>;
  resetDemoDataset: () => void;
};

const emptyThread: InvestigationThread = {
  campaignId: null,
  campaignName: null,
  relatedCampaignId: null,
  indicatorValue: null,
  matchedLevel: null,
  startedFrom: null,
};

const defaultDataset = createInitialInvestigationDataset();

function nowLabel(): string {
  return (
    new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

function makeDemoHash(seed: string): string {
  let acc = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    acc ^= seed.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  const hex = (acc >>> 0).toString(16).padStart(8, "0");
  return `${hex.slice(0, 6)}…${hex.slice(2, 8)}`;
}

const InvestigationContext = createContext<InvestigationContextValue | null>(null);

function applyDraftIngestion(
  prev: InvestigationDataset,
  draft: NewComplaintDraft & { requestedId?: string; date?: string },
  timestamp: string,
  batchIndex = 0,
): {
  nextDataset: InvestigationDataset;
  record: CentralComplaintRecord | null;
  extractedCount: number;
  skippedDuplicate: boolean;
} {
  const existingFingerprints = new Set(
    prev.complaints.map((c) =>
      buildComplaintFingerprint({
        district: c.district,
        category: c.category,
        lossNumeric: c.lossNumeric,
        narrative: c.narrative,
      }),
    ),
  );
  const candidateFingerprint = buildComplaintFingerprint({
    district: draft.district,
    category: draft.category,
    lossNumeric: draft.lossNumeric,
    narrative: draft.narrative,
  });

  const requestedClean = draft.requestedId?.trim();
  if (
    (requestedClean &&
      prev.complaints.some((c) => c.id.toLowerCase() === requestedClean.toLowerCase())) ||
    existingFingerprints.has(candidateFingerprint)
  ) {
    return { nextDataset: prev, record: null, extractedCount: 0, skippedDuplicate: true };
  }

  const newId = requestedClean || nextComplaintId(prev.complaints);
  const extractedRaw = extractIndicatorsFromText(draft);
  const complaintNodeId = `cmp-${newId.toLowerCase()}`;
  const nextIndicators = [...prev.indicators];
  const nextFraudNodes = [...prev.fraudNodes];
  const nextFraudEdges = [...prev.fraudEdges];
  const nextEvidence = [...prev.evidence];
  const nextFlows = [...prev.crossLevelFlows];

  let matchedCampaignId = "CL-103";
  for (const item of extractedRaw) {
    const existing = nextIndicators.find(
      (ind) => ind.value.toLowerCase() === item.value.toLowerCase(),
    );
    if (existing) {
      matchedCampaignId = existing.campaignId;
      break;
    }
  }
  if (extractedRaw.length === 0 && draft.category.toLowerCase().includes("imperson")) {
    matchedCampaignId = "CL-125";
  } else if (extractedRaw.length === 0 && draft.category.toLowerCase().includes("trading")) {
    matchedCampaignId = "CL-117";
  }

  const intakeEvdId = `EVD-DEMO-${150 + prev.evidence.length + batchIndex}`;
  const linkedIndicatorIds: string[] = [];

  for (const extracted of extractedRaw) {
    const existingIdx = nextIndicators.findIndex(
      (ind) => ind.value.toLowerCase() === extracted.value.toLowerCase(),
    );
    const relSpec = relationTypeForIndicator(extracted.nodeType);

    if (existingIdx >= 0) {
      const existing = nextIndicators[existingIdx]!;
      const updatedSources = existing.sourceComplaintIds.includes(newId)
        ? existing.sourceComplaintIds
        : [...existing.sourceComplaintIds, newId];
      const updatedEvd = existing.evidenceIds.includes(intakeEvdId)
        ? existing.evidenceIds
        : [...existing.evidenceIds, intakeEvdId];
      nextIndicators[existingIdx] = {
        ...existing,
        sourceComplaintIds: updatedSources,
        evidenceIds: updatedEvd,
        lastObserved: timestamp,
      };
      linkedIndicatorIds.push(existing.id);

      nextFraudEdges.push({
        id: `edge-${existing.id}-${newId.toLowerCase()}`,
        source: existing.id,
        target: complaintNodeId,
        relationType: relSpec.relationType,
        confidence: relSpec.confidence,
        strength: relSpec.strength,
        evidenceSummary: `Shared ${extracted.nodeType} (${extracted.value}) extracted during intake of ${newId} (simulated match).`,
        evidenceIds: [intakeEvdId],
      });

      const flowIdx = nextFlows.findIndex(
        (f) => f.indicator.toLowerCase() === extracted.value.toLowerCase(),
      );
      if (flowIdx >= 0) {
        const flow = nextFlows[flowIdx]!;
        nextFlows[flowIdx] = {
          ...flow,
          localCount: flow.localCount + 1,
          districtCount: flow.districtCount + 1,
          stateCount: flow.stateCount + 1,
        };
      }
    } else {
      const newIndId = `ind-user-${Date.now()}-${batchIndex}-${nextIndicators.length}`;
      const createdInd: CentralIndicatorRecord = {
        id: newIndId,
        value: extracted.value,
        nodeType: extracted.nodeType,
        sourceComplaintIds: [newId],
        campaignId: matchedCampaignId,
        risk: extracted.nodeType === "UPI ID" || extracted.nodeType === "Phone" ? "High" : "Medium",
        confidence: relSpec.confidence,
        status: "Extracted — Unverified",
        verificationStatus: "Simulated — Unverified",
        firstObserved: timestamp,
        lastObserved: timestamp,
        note: `Extracted from ${newId} during synthetic intake validation.`,
        evidenceIds: [intakeEvdId],
      };
      nextIndicators.unshift(createdInd);
      linkedIndicatorIds.push(newIndId);

      nextFraudNodes.push({
        id: newIndId,
        label: extracted.value,
        nodeType: extracted.nodeType,
        campaignId: matchedCampaignId,
        risk: createdInd.risk,
        firstObserved: timestamp,
        lastObserved: timestamp,
        status: "Extracted — Unverified",
        note: createdInd.note,
        evidenceReferences: [`${intakeEvdId} · Intake submission capture`],
      });

      nextFraudEdges.push({
        id: `edge-${newIndId}-${newId.toLowerCase()}`,
        source: newIndId,
        target: complaintNodeId,
        relationType: relSpec.relationType,
        confidence: relSpec.confidence,
        strength: relSpec.strength,
        evidenceSummary: `Extracted ${extracted.nodeType} linked to ${newId} during intake validation (simulated).`,
        evidenceIds: [intakeEvdId],
      });

      nextFlows.unshift({
        id: `flow-${newIndId}`,
        indicator: extracted.value,
        type: extracted.nodeType,
        localCount: 1,
        districtCount: 1,
        stateCount: 1,
        interStateCount: 0,
        highestLevelReached: "State",
        officerVerifiedStatus: "Unverified Lead",
        campaignIds: [matchedCampaignId],
        matchedNodeIds: ["node-erode", "node-coimbatore", "node-tn"],
      });
    }
  }

  const newComplaintNode: InvestigationDataset["fraudNodes"][number] = {
    id: complaintNodeId,
    label: newId,
    nodeType: "Complaint",
    campaignId: matchedCampaignId,
    risk: draft.lossNumeric >= 150000 ? "High" : "Medium",
    district: draft.district,
    reportedLoss: formatRupees(draft.lossNumeric),
    firstObserved: timestamp,
    lastObserved: timestamp,
    status: "New",
    note: `${draft.district} ${draft.category} intake (${draft.sourceFileName ?? "Manual synthetic form"}).`,
    evidenceReferences: [`${intakeEvdId} · Intake submission capture`],
  };
  nextFraudNodes.push(newComplaintNode);

  nextEvidence.unshift({
    id: intakeEvdId,
    type: draft.sourceFileName ? "Complaint intake sheet" : "Complaint narrative capture",
    title: `Validated Intake Record — ${newId} (Synthetic)`,
    complaintIds: [newId],
    indicatorIds: linkedIndicatorIds,
    collectedAt: timestamp,
    sha256: makeDemoHash(`${newId}-${timestamp}-${batchIndex}`),
    custodyStatus: "Awaiting review",
    verificationStatus: "Pending Officer Review",
    officer: "SI. Karthik R",
    summary: `Validated demonstration complaint record (${draft.district}, ${draft.category}) with ${linkedIndicatorIds.length} extracted indicator(s).`,
  });

  const nextCampaigns = prev.campaigns.map((camp) =>
    camp.id === matchedCampaignId
      ? {
        ...camp,
        complaintCount: camp.complaintCount + 1,
        districts: camp.districts.includes(draft.district)
          ? camp.districts
          : [...camp.districts, draft.district],
      }
      : camp,
  );

  const nextBehaviouralCampaigns = prev.behaviouralCampaigns.map((camp) =>
    camp.id === matchedCampaignId
      ? {
        ...camp,
        complaintCount: camp.complaintCount + 1,
        districts: camp.districts.includes(draft.district)
          ? camp.districts
          : [...camp.districts, draft.district],
      }
      : camp,
  );

  const nextIntelNodes = prev.intelligenceNodes.map((node) => {
    if (node.disabled) return node;
    if (node.name.toLowerCase() === draft.district.toLowerCase() || node.tier === "State") {
      return {
        ...node,
        totalIndicators: node.totalIndicators + Math.max(1, extractedRaw.length),
        matchedIndicators: node.matchedIndicators + (extractedRaw.length > 0 ? 1 : 0),
        lastSynchronisation: timestamp,
      };
    }
    return node;
  });

  const record: CentralComplaintRecord = {
    id: newId,
    date:
      draft.date?.trim() ||
      new Date().toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    district: draft.district,
    category: draft.category,
    loss: formatRupees(draft.lossNumeric),
    lossNumeric: draft.lossNumeric,
    status: "New",
    priority: draft.lossNumeric >= 150000 ? "High" : draft.lossNumeric >= 50000 ? "Medium" : "Low",
    assignedTo: "SI. Karthik R",
    campaignId: matchedCampaignId,
    narrative: draft.narrative,
    intakeChannel: draft.sourceFileName
      ? `Validated import (${draft.sourceFileName})`
      : "Synthetic Intake Form",
    completedSteps:
      extractedRaw.length > 0 ? ["upload", "validation", "extraction"] : ["upload", "validation"],
    verificationStatus: "Pending Officer Review",
    officerNotes: [
      `Complaint validated in synthetic workflow (${extractedRaw.length} indicator(s) extracted).`,
    ],
    websiteFinding: null,
    paymentFindings: extractedRaw
      .filter((item) => item.nodeType === "UPI ID")
      .map((item, idx) => ({
        id: `PAY-${newId}-${idx + 1}`,
        referenceType: "UPI ID",
        value: item.value,
        gatewayName: "Unverified UPI Handle (Synthetic)",
        reportedAmount: formatRupees(draft.lossNumeric),
        repeatedCount:
          nextIndicators.find((ind) => ind.value.toLowerCase() === item.value.toLowerCase())
            ?.sourceComplaintIds.length ?? 1,
        verificationStatus: "Simulated — Unverified",
      })),
    riskAssessment: null,
  };

  return {
    nextDataset: {
      ...prev,
      complaints: [record, ...prev.complaints],
      indicators: nextIndicators,
      evidence: nextEvidence,
      campaigns: nextCampaigns,
      behaviouralCampaigns: nextBehaviouralCampaigns,
      fraudNodes: nextFraudNodes,
      fraudEdges: nextFraudEdges,
      intelligenceNodes: nextIntelNodes,
      crossLevelFlows: nextFlows,
      auditLog: [
        {
          id: `AUD-${Date.now()}-${batchIndex}`,
          time: timestamp,
          officer: "SI. Karthik R",
          action: `Complaint ingested & ${extractedRaw.length} indicator(s) extracted`,
          target: newId,
          complaintId: newId,
          result: "Simulated",
        },
        ...prev.auditLog,
      ],
    },
    record,
    extractedCount: extractedRaw.length,
    skippedDuplicate: false,
  };
}

export function InvestigationProvider({ children }: { children: ReactNode }) {
  const { officer, runtime, isAuthenticated } = useAuth();
  const activeOfficerName = officer?.name ?? "SI. Karthik R";
  const [thread, setThread] = useState<InvestigationThread>(emptyThread);
  const [dataset, setDataset] = useState<InvestigationDataset>(() =>
    runtime.isLiveBackend ? createEmptyInvestigationDataset() : createInitialInvestigationDataset(),
  );
  const [activeComplaintId, setActiveComplaintIdState] = useState<string>(() =>
    runtime.isLiveBackend ? "" : "DEMO-CC-0481",
  );
  const [activeIndicatorId, setActiveIndicatorIdState] = useState<string>(() =>
    runtime.isLiveBackend ? "" : "ind-upi-01",
  );
  const [isPersistedLocally, setIsPersistedLocally] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hasHydrated, setHasHydrated] = useState(false);
  const [hydrateNonce, setHydrateNonce] = useState(0);
  const skipNextPersistRef = useRef(false);
  const datasetRef = useRef<InvestigationDataset>(dataset);
  datasetRef.current = dataset;

  // Hydrate persisted state: from FastAPI /api/v1/complaints when authenticated in live mode,
  // or from localStorage in SYNTHETIC_DEMO mode.
  useEffect(() => {
    if (runtime.isLiveBackend) {
      setHasHydrated(true);
      if (!isAuthenticated) return;
      let cancelled = false;
      (async () => {
        try {
          const { getApiAccessToken } = await import("@/lib/investigation-api");
          const token = getApiAccessToken();
          if (!token) return;
          const resp = await fetch(`${runtime.apiBaseUrl}/api/v1/complaints`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!resp.ok || cancelled) return;
          const payload = (await resp.json()) as {
            complaints?: Array<Record<string, unknown>>;
            items?: Array<Record<string, unknown>>;
          };
          const rows = Array.isArray(payload)
            ? payload
            : (payload.complaints ?? payload.items ?? []);
          if (!Array.isArray(rows) || rows.length === 0 || cancelled) return;
          const mapped = rows.map((row) => ({
            ...row,
            id: String(row.complaint_number ?? row.id ?? ""),
            backendId: String(row.uuid ?? row.id ?? ""),
            uuid: String(row.uuid ?? row.id ?? ""),
            title: String(row.title ?? row.category ?? "Cybercrime Complaint"),
            category: String(row.category ?? "Financial Fraud"),
            district: String(row.district ?? "Chennai"),
            campaignId: String(row.campaign_id ?? row.campaignId ?? "CL-UNASSIGNED"),
            status: String(row.status ?? "Open"),
            priority: String(row.priority ?? "Medium"),
            assignedTo: String(row.assignedTo ?? row.officer_name ?? activeOfficerName),
            verificationStatus: String(
              row.verification_status ?? row.verificationStatus ?? "Pending Officer Verification",
            ),
            amountInr: Number.isFinite(Number(row.amount_inr ?? row.amountInr ?? row.amount))
              ? Number(row.amount_inr ?? row.amountInr ?? row.amount)
              : 0,
            lossNumeric: Number.isFinite(Number(row.amount_inr ?? row.amountInr ?? row.amount ?? row.lossNumeric))
              ? Number(row.amount_inr ?? row.amountInr ?? row.amount ?? row.lossNumeric)
              : 0,
            loss: `₹${(Number.isFinite(Number(row.amount_inr ?? row.amountInr ?? row.amount ?? row.lossNumeric))
              ? Number(row.amount_inr ?? row.amountInr ?? row.amount ?? row.lossNumeric)
              : 0
            ).toLocaleString("en-IN")}`,
            narrative: String(row.narrative ?? ""),
            filedAt: String(row.created_at ?? row.filedAt ?? new Date().toISOString()),
            officerName: String(row.officer_name ?? activeOfficerName),
            completedSteps: Array.isArray(row.completedSteps ?? row.completed_steps)
              ? (row.completedSteps ?? row.completed_steps)
              : [1],
            riskScore: Number.isFinite(Number(row.risk_score ?? (row.riskAssessment as { compositeScore?: number } | null)?.compositeScore))
              ? Number(row.risk_score ?? (row.riskAssessment as { compositeScore?: number } | null)?.compositeScore)
              : 0,
            riskAssessment: (row.riskAssessment ?? row.risk_assessment ?? null) as InvestigationDataset["complaints"][number]["riskAssessment"],
            websiteFinding: (row.websiteFinding ?? row.website_finding ?? null) as InvestigationDataset["complaints"][number]["websiteFinding"],
            evidenceIds: Array.isArray(row.evidenceIds ?? row.evidence_ids)
              ? (row.evidenceIds ?? row.evidence_ids)
              : [],
            extractedIndicators: Array.isArray(row.extractedIndicators ?? row.extracted_indicators)
              ? (row.extractedIndicators ?? row.extracted_indicators)
              : [],
            officerNotes: Array.isArray(row.officerNotes ?? row.officer_notes)
              ? (row.officerNotes ?? row.officer_notes)
              : [],
            paymentFindings: Array.isArray(row.paymentFindings ?? row.payment_findings)
              ? (row.paymentFindings ?? row.payment_findings)
              : [],
            upiIds: Array.isArray(row.upi_ids) ? row.upi_ids : [],
            phoneNumbers: Array.isArray(row.phone_numbers) ? row.phone_numbers : [],
            domains: Array.isArray(row.domains) ? row.domains : [],
            emails: Array.isArray(row.emails) ? row.emails : [],
          }));
          console.info("[CSAI hydrate] complaints:", mapped.length, mapped.map((c) => ({
            id: c.id,
            risk: c.riskAssessment?.compositeScore ?? null,
            web: Boolean(c.websiteFinding),
            payments: c.paymentFindings.length,
          })));
          setDataset((prev) => ({
            ...prev,
            complaints: mapped as unknown as InvestigationDataset["complaints"],
          }));
          setActiveComplaintIdState((prevId) => prevId || mapped[0]?.id || "");

          // Hydrate indicators, evidence, reports, audit logs, and fraud network graph from backend
          try {
            const [indResp, graphResp, evResp, repResp, audResp] = await Promise.all([
              fetch(`${runtime.apiBaseUrl}/api/v1/indicators`, {
                headers: { Authorization: `Bearer ${token}` },
              }),
              fetch(`${runtime.apiBaseUrl}/api/v1/graphs/fraud-network`, {
                headers: { Authorization: `Bearer ${token}` },
              }),
              fetch(`${runtime.apiBaseUrl}/api/v1/evidence`, {
                headers: { Authorization: `Bearer ${token}` },
              }),
              fetch(`${runtime.apiBaseUrl}/api/v1/reports`, {
                headers: { Authorization: `Bearer ${token}` },
              }),
              fetch(`${runtime.apiBaseUrl}/api/v1/audit-logs`, {
                headers: { Authorization: `Bearer ${token}` },
              }),
            ]);
            if (!cancelled && indResp.ok) {
              const indPayload = (await indResp.json()) as {
                indicators?: InvestigationDataset["indicators"];
                items?: InvestigationDataset["indicators"];
              };
              const indRows = Array.isArray(indPayload)
                ? indPayload
                : (indPayload.indicators ?? indPayload.items ?? []);
              if (Array.isArray(indRows) && indRows.length > 0) {
                setDataset((prev) => ({ ...prev, indicators: indRows }));
                setActiveIndicatorIdState((prevId) => prevId || indRows[0]?.id || "");
              }
            }
            if (!cancelled && graphResp.ok) {
              const graphPayload = (await graphResp.json()) as {
                nodes?: InvestigationDataset["fraudNodes"];
                edges?: InvestigationDataset["fraudEdges"];
              };
              if (Array.isArray(graphPayload.nodes) && Array.isArray(graphPayload.edges)) {
                setDataset((prev) => ({
                  ...prev,
                  fraudNodes: graphPayload.nodes!,
                  fraudEdges: graphPayload.edges!,
                }));
              }
            }
            if (!cancelled && evResp.ok) {
              const evPayload = (await evResp.json()) as InvestigationDataset["evidence"];
              if (Array.isArray(evPayload)) {
                console.info("[CSAI hydrate] evidence:", evPayload.length);
                setDataset((prev) => ({ ...prev, evidence: evPayload }));
              }
            }
            if (!cancelled && repResp.ok) {
              const repPayload = (await repResp.json()) as InvestigationDataset["reports"];
              if (Array.isArray(repPayload)) {
                console.info("[CSAI hydrate] reports:", repPayload.length);
                setDataset((prev) => ({ ...prev, reports: repPayload }));
              }
            }
            if (!cancelled && audResp.ok) {
              const audPayload = (await audResp.json()) as InvestigationDataset["auditLog"];
              if (Array.isArray(audPayload)) {
                console.info("[CSAI hydrate] auditLog:", audPayload.length);
                setDataset((prev) => ({ ...prev, auditLog: audPayload }));
              }
            }
          } catch {
            // Optional hydration endpoints; ignore if unavailable
          }
        } catch {
          // Keep current state if backend fetch fails
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    const restored = loadPersistedInvestigationState();
    if (restored) {
      datasetRef.current = restored.dataset;
      setDataset(restored.dataset);
      setActiveComplaintIdState(restored.activeComplaintId);
      setActiveIndicatorIdState(restored.activeIndicatorId);
      setIsPersistedLocally(true);
      setLastSavedAt(restored.savedAt);
    }
    setHasHydrated(true);
    return undefined;
  }, [activeOfficerName, hydrateNonce, isAuthenticated, runtime.apiBaseUrl, runtime.isLiveBackend]);

  // Persist subsequent synthetic demo mutations ONLY in SYNTHETIC_DEMO mode
  useEffect(() => {
    if (!hasHydrated || runtime.isLiveBackend) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    const result = savePersistedInvestigationState({
      dataset,
      activeComplaintId,
      activeIndicatorId,
    });
    if (result.ok) {
      setIsPersistedLocally(true);
      setLastSavedAt(result.savedAt);
    }
  }, [hasHydrated, runtime.isLiveBackend, activeComplaintId, activeIndicatorId, dataset]);

  const focusCampaignInSimilarity = useCallback(
    (campaignId: string, campaignName: string, indicatorValue?: string) => {
      setThread((prev) => ({
        ...prev,
        campaignId,
        campaignName,
        indicatorValue: indicatorValue ?? prev.indicatorValue,
        startedFrom: prev.startedFrom ?? "fraud-network",
      }));
    },
    [],
  );

  const focusCampaignInIntelligence = useCallback(
    (
      campaignId: string,
      campaignName: string,
      indicatorValue: string,
      relatedCampaignId?: string,
    ) => {
      setThread((prev) => ({
        ...prev,
        campaignId,
        campaignName,
        relatedCampaignId: relatedCampaignId ?? prev.relatedCampaignId,
        indicatorValue,
        startedFrom: prev.startedFrom ?? "campaign-similarity",
      }));
    },
    [],
  );

  const setActiveIndicator = useCallback((indicatorValue: string, matchedLevel?: string) => {
    setThread((prev) => ({
      ...prev,
      indicatorValue,
      matchedLevel: matchedLevel ?? prev.matchedLevel,
    }));
  }, []);

  const clearThread = useCallback(() => {
    setThread(emptyThread);
  }, []);

  const setActiveComplaintId = useCallback((complaintId: string) => {
    setActiveComplaintIdState(complaintId);
  }, []);

  const setActiveIndicatorId = useCallback((indicatorId: string) => {
    setActiveIndicatorIdState(indicatorId);
  }, []);

  const activeComplaint = useMemo(
    () => dataset.complaints.find((item) => item.id === activeComplaintId) ?? dataset.complaints[0],
    [activeComplaintId, dataset.complaints],
  );

  const getIndicatorsForComplaint = useCallback(
    (complaintId: string) =>
      dataset.indicators.filter((ind) => ind.sourceComplaintIds.includes(complaintId)),
    [dataset.indicators],
  );

  const getEvidenceForComplaint = useCallback(
    (complaintId: string) => dataset.evidence.filter((ev) => ev.complaintIds.includes(complaintId)),
    [dataset.evidence],
  );

  const getEvidenceForIndicator = useCallback(
    (indicatorIdOrValue: string) => {
      const lowered = indicatorIdOrValue.trim().toLowerCase();
      const matchedIndicator = dataset.indicators.find(
        (ind) => ind.id.toLowerCase() === lowered || ind.value.toLowerCase() === lowered,
      );
      if (!matchedIndicator) return [];
      return dataset.evidence.filter(
        (ev) =>
          ev.indicatorIds.includes(matchedIndicator.id) ||
          matchedIndicator.evidenceIds.includes(ev.id),
      );
    },
    [dataset.evidence, dataset.indicators],
  );

  const validateDraft = useCallback((draft: NewComplaintDraft) => {
    return investigationApi.validateComplaintDraft(draft);
  }, []);

  const ingestValidatedComplaint = useCallback(
    async (
      draft: NewComplaintDraft,
    ): Promise<ApiResponse<{ complaint: CentralComplaintRecord; extractedCount: number }>> => {
      const validation = await investigationApi.validateComplaintDraft(draft);
      if (!validation.ok) {
        return validation;
      }

      // In FASTAPI_BACKEND mode, create strictly via POST /api/v1/complaints with zero synthetic fallback
      if (runtime.isLiveBackend) {
        const created = await investigationApi.createComplaint(draft);
        if (!created.ok) return created;
        setDataset((prev) => {
          const withoutDup = prev.complaints.filter((c) => c.id !== created.data.id);
          const next = {
            ...prev,
            complaints: [created.data, ...withoutDup],
          };
          datasetRef.current = next;
          return next;
        });
        setActiveComplaintIdState(created.data.id);
        // Immediately re-hydrate complaints, indicators, fraud graph, evidence, reports & audit logs
        setHydrateNonce((n) => n + 1);
        return {
          ok: true,
          data: {
            complaint: created.data,
            extractedCount: validation.data.extractedPreview.length,
          },
          sourceMode: "FASTAPI_BACKEND",
          latencyMs: created.latencyMs,
        };
      }

      const timestamp = nowLabel();
      const applied = applyDraftIngestion(datasetRef.current, draft, timestamp, 0);

      if (applied.skippedDuplicate) {
        return {
          ok: false,
          error:
            "Duplicate complaint detected: an identical district, category, loss, and narrative already exists in the centralized demo store.",
          errorKind: "validation",
          retryable: false,
          sourceMode: "SYNTHETIC_DEMO",
          latencyMs: validation.latencyMs,
        };
      }

      if (applied.record) {
        datasetRef.current = applied.nextDataset;
        setDataset(applied.nextDataset);
        setActiveComplaintIdState(applied.record.id);
        return {
          ok: true,
          data: { complaint: applied.record, extractedCount: applied.extractedCount },
          sourceMode: validation.sourceMode,
          latencyMs: validation.latencyMs,
        };
      }

      return {
        ok: false,
        error: "Unable to create synthetic complaint record.",
        errorKind: "unknown",
        retryable: true,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: validation.latencyMs,
      };
    },
    [runtime.isLiveBackend],
  );

  const ingestValidatedComplaintsBulk = useCallback(
    (
      drafts: Array<NewComplaintDraft & { requestedId?: string; date?: string }>,
      fileName?: string,
    ): { importedIds: string[]; skippedDuplicates: number; totalExtracted: number } => {
      const timestamp = nowLabel();
      const importedIds: string[] = [];
      let skippedDuplicates = 0;
      let totalExtracted = 0;
      let working = datasetRef.current;

      drafts.forEach((draft, idx) => {
        const applied = applyDraftIngestion(
          working,
          { ...draft, ...(fileName && !draft.sourceFileName ? { sourceFileName: fileName } : {}) },
          timestamp,
          idx,
        );
        if (applied.skippedDuplicate || !applied.record) {
          skippedDuplicates += 1;
        } else {
          working = applied.nextDataset;
          importedIds.push(applied.record.id);
          totalExtracted += applied.extractedCount;
        }
      });

      if (importedIds.length > 0 && fileName) {
        working = {
          ...working,
          auditLog: [
            {
              id: `AUD-BULK-${Date.now()}`,
              time: timestamp,
              officer: "SI. Karthik R",
              action: `Bulk spreadsheet import completed (${importedIds.length} added, ${skippedDuplicates} duplicate skipped)`,
              target: fileName,
              result: "Simulated",
            },
            ...working.auditLog,
          ],
        };
      }

      if (importedIds.length > 0) {
        datasetRef.current = working;
        setDataset(working);
        if (importedIds[0]) {
          setActiveComplaintIdState(importedIds[0]);
        }
      }

      return { importedIds, skippedDuplicates, totalExtracted };
    },
    [],
  );

  const addIndicatorToComplaint = useCallback(
    (
      complaintId: string,
      value: string,
      nodeType: Exclude<FraudGraphNodeType, "Complaint">,
    ): CentralIndicatorRecord | null => {
      const cleaned = value.trim();
      if (!cleaned) return null;
      const timestamp = nowLabel();
      let createdOrUpdated: CentralIndicatorRecord | null = null;

      const prev = datasetRef.current;
      const complaint = prev.complaints.find((c) => c.id === complaintId);
      if (!complaint) return null;

      const complaintNodeId =
        prev.fraudNodes.find((n) => n.nodeType === "Complaint" && n.label === complaintId)?.id ??
        `cmp-${complaintId.toLowerCase()}`;

      const nextFraudNodes = [...prev.fraudNodes];
      if (!nextFraudNodes.some((n) => n.id === complaintNodeId)) {
        nextFraudNodes.push({
          id: complaintNodeId,
          label: complaint.id,
          nodeType: "Complaint",
          campaignId: complaint.campaignId,
          risk: complaint.priority === "High" ? "High" : "Medium",
          district: complaint.district,
          reportedLoss: complaint.loss,
          firstObserved: complaint.date,
          lastObserved: timestamp,
          status: complaint.status,
          note: complaint.narrative,
          evidenceReferences: [],
        });
      }

      const relSpec = relationTypeForIndicator(nodeType);
      const existingIdx = prev.indicators.findIndex(
        (i) => i.value.toLowerCase() === cleaned.toLowerCase(),
      );
      const nextIndicators = [...prev.indicators];
      const nextFraudEdges = [...prev.fraudEdges];
      const nextFlows = [...prev.crossLevelFlows];

      if (existingIdx >= 0) {
        const existing = nextIndicators[existingIdx]!;
        const updated: CentralIndicatorRecord = {
          ...existing,
          sourceComplaintIds: existing.sourceComplaintIds.includes(complaintId)
            ? existing.sourceComplaintIds
            : [...existing.sourceComplaintIds, complaintId],
          lastObserved: timestamp,
        };
        nextIndicators[existingIdx] = updated;
        createdOrUpdated = updated;

        const edgeExists = nextFraudEdges.some(
          (e) =>
            (e.source === existing.id && e.target === complaintNodeId) ||
            (e.target === existing.id && e.source === complaintNodeId),
        );
        if (!edgeExists) {
          nextFraudEdges.push({
            id: `edge-${existing.id}-${complaintNodeId}`,
            source: existing.id,
            target: complaintNodeId,
            relationType: relSpec.relationType,
            confidence: relSpec.confidence,
            strength: relSpec.strength,
            evidenceSummary: `Officer linked existing indicator ${cleaned} to ${complaintId}.`,
            evidenceIds: existing.evidenceIds.slice(0, 1),
          });
        }
      } else {
        const newId = `ind-ext-${Date.now()}`;
        const evdId =
          prev.evidence.find((e) => e.complaintIds.includes(complaintId))?.id ?? "EVD-DEMO-141";
        const created: CentralIndicatorRecord = {
          id: newId,
          value: cleaned,
          nodeType,
          sourceComplaintIds: [complaintId],
          campaignId: complaint.campaignId,
          risk: nodeType === "UPI ID" || nodeType === "Phone" ? "High" : "Medium",
          confidence: relSpec.confidence,
          status: "Extracted · Unverified",
          verificationStatus: "Simulated — Unverified",
          firstObserved: timestamp,
          lastObserved: timestamp,
          note: `Manually extracted indicator linked to ${complaintId}.`,
          evidenceIds: [evdId],
        };
        nextIndicators.unshift(created);
        createdOrUpdated = created;

        nextFraudNodes.push({
          id: newId,
          label: cleaned,
          nodeType,
          campaignId: complaint.campaignId,
          risk: created.risk,
          firstObserved: timestamp,
          lastObserved: timestamp,
          status: "Extracted · Unverified",
          note: created.note,
          evidenceReferences: [`${evdId} · Linked case evidence`],
        });

        nextFraudEdges.push({
          id: `edge-${newId}-${complaintNodeId}`,
          source: newId,
          target: complaintNodeId,
          relationType: relSpec.relationType,
          confidence: relSpec.confidence,
          strength: relSpec.strength,
          evidenceSummary: `Extracted ${nodeType} linked to ${complaintId}.`,
          evidenceIds: [evdId],
        });

        nextFlows.unshift({
          id: `flow-${newId}`,
          indicator: cleaned,
          type: nodeType,
          localCount: 1,
          districtCount: 1,
          stateCount: 1,
          interStateCount: 0,
          highestLevelReached: "State",
          officerVerifiedStatus: "Unverified Lead",
          campaignIds: [complaint.campaignId],
          matchedNodeIds: ["node-erode", "node-tn"],
        });
      }

      const nextComplaints = prev.complaints.map((c) =>
        c.id === complaintId
          ? { ...c, completedSteps: markStepComplete(c.completedSteps, "extraction") }
          : c,
      );

      const nextDataset: InvestigationDataset = {
        ...prev,
        complaints: nextComplaints,
        indicators: nextIndicators,
        fraudNodes: nextFraudNodes,
        fraudEdges: nextFraudEdges,
        crossLevelFlows: nextFlows,
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "SI. Karthik R",
            action: `Indicator extracted (${nodeType})`,
            target: cleaned,
            complaintId,
            result: "Simulated",
          },
          ...prev.auditLog,
        ],
      };

      datasetRef.current = nextDataset;
      setDataset(nextDataset);

      if (createdOrUpdated) {
        setActiveIndicatorIdState(createdOrUpdated.id);
      }
      return createdOrUpdated;
    },
    [],
  );

  const runCorrelation = useCallback(
    async (complaintId: string): Promise<ApiResponse<CorrelationResult>> => {
      const target = dataset.complaints.find((c) => c.id === complaintId);
      if (!target) {
        return {
          ok: false,
          error: `Complaint ${complaintId} was not found in the centralized investigation store.`,
          errorKind: "not_found",
          retryable: false,
          sourceMode: "SYNTHETIC_DEMO",
          latencyMs: 0,
        };
      }
      const res = await investigationApi.runIntelligenceCorrelation(target, dataset.indicators);
      if (!res.ok) return res;

      const timestamp = nowLabel();
      setDataset((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? {
              ...c,
              campaignId: res.data.matchedCampaignId,
              completedSteps: markStepComplete(c.completedSteps, "correlation"),
              officerNotes: (c.officerNotes ?? []).includes(res.data.summary)
                ? c.officerNotes ?? []
                : [res.data.summary, ...(c.officerNotes ?? [])],
            }
            : c,
        ),
        intelligenceNodes: prev.intelligenceNodes.map((node) =>
          !node.disabled && node.tier === res.data.regionalTierMatched
            ? { ...node, lastSynchronisation: timestamp }
            : node,
        ),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "Cyber Sentinel Engine (Demo)",
            action: `Intelligence correlation → ${res.data.matchedCampaignId} (${res.data.regionalTierMatched})`,
            target: complaintId,
            complaintId,
            result: "Simulated",
          },
          ...prev.auditLog,
        ],
      }));

      setThread((prev) => ({
        ...prev,
        campaignId: res.data.matchedCampaignId,
        campaignName: res.data.matchedCampaignName,
        indicatorValue: res.data.sharedIndicators[0] ?? prev.indicatorValue,
        matchedLevel: res.data.regionalTierMatched,
      }));

      return res;
    },
    [dataset.complaints, dataset.indicators],
  );

  const runWebsiteReview = useCallback(
    async (
      complaintId: string,
      url: string,
      simulateError?: boolean,
    ): Promise<ApiResponse<CentralComplaintRecord>> => {
      const target = dataset.complaints.find((c) => c.id === complaintId);
      const targetId = (target as { backendId?: string } | undefined)?.backendId || complaintId;
      const res = await investigationApi.runWebsiteInvestigation(
        url,
        simulateError,
        undefined,
        targetId,
      );
      if (!res.ok) return res;

      const timestamp = nowLabel();
      let updatedComplaint: CentralComplaintRecord | null = null;
      const evdId = `EVD-WEB-${String(Date.now()).slice(-4)}`;

      setDataset((prev) => {
        const nextComplaints = prev.complaints.map((c) => {
          if (c.id !== complaintId) return c;
          const nextRecord: CentralComplaintRecord = {
            ...c,
            websiteFinding: res.data,
            completedSteps: markStepComplete(c.completedSteps, "website"),
          };
          updatedComplaint = nextRecord;
          return nextRecord;
        });

        // Also link domain indicator if not already linked to this complaint
        const existingIndIdx = prev.indicators.findIndex(
          (i) => i.value.toLowerCase() === res.data.domain.toLowerCase(),
        );
        const nextIndicators = [...prev.indicators];
        let domainIndId = "";
        if (existingIndIdx >= 0) {
          const ind = nextIndicators[existingIndIdx]!;
          domainIndId = ind.id;
          nextIndicators[existingIndIdx] = {
            ...ind,
            sourceComplaintIds: ind.sourceComplaintIds.includes(complaintId)
              ? ind.sourceComplaintIds
              : [...ind.sourceComplaintIds, complaintId],
            evidenceIds: ind.evidenceIds.includes(evdId)
              ? ind.evidenceIds
              : [...ind.evidenceIds, evdId],
            lastObserved: timestamp,
          };
        } else {
          domainIndId = `ind-web-${Date.now()}`;
          nextIndicators.unshift({
            id: domainIndId,
            value: res.data.domain,
            nodeType: "Domain/URL",
            sourceComplaintIds: [complaintId],
            campaignId: prev.complaints.find((c) => c.id === complaintId)?.campaignId ?? "CL-103",
            risk: "Medium",
            confidence: "Medium",
            status: "Simulated review",
            verificationStatus: "Simulated — Unverified",
            firstObserved: timestamp,
            lastObserved: timestamp,
            note: `Offline simulated website review for ${res.data.url}.`,
            evidenceIds: [evdId],
          });
        }

        const newEvidence: CentralEvidenceRecord = {
          id: evdId,
          type: "Simulated web capture",
          title: `Offline Website Review — ${res.data.domain}`,
          complaintIds: [complaintId],
          indicatorIds: [domainIndId],
          collectedAt: timestamp,
          sha256: makeDemoHash(`${res.data.url}-${timestamp}`),
          custodyStatus: "Awaiting review",
          verificationStatus: "Simulated — Unverified",
          officer: "SI. Karthik R",
          summary: `Synthetic website snapshot for ${res.data.url}. No live website was contacted.`,
        };

        return {
          ...prev,
          complaints: nextComplaints,
          indicators: nextIndicators,
          evidence: [newEvidence, ...prev.evidence],
          auditLog: [
            {
              id: `AUD-${Date.now()}`,
              time: timestamp,
              officer: "SI. Karthik R",
              action: `Simulated website review saved (${res.data.domain})`,
              target: complaintId,
              complaintId,
              result: "Simulated",
            },
            ...prev.auditLog,
          ],
        };
      });

      if (!updatedComplaint) {
        return {
          ok: false,
          error: `Complaint ${complaintId} not found.`,
          errorKind: "not_found",
          retryable: false,
          sourceMode: res.sourceMode,
          latencyMs: res.latencyMs,
        };
      }
      return {
        ok: true,
        data: updatedComplaint,
        sourceMode: res.sourceMode,
        latencyMs: res.latencyMs,
      };
    },
    [],
  );

  const runPaymentReview = useCallback(
    async (complaintId: string): Promise<ApiResponse<CentralComplaintRecord>> => {
      const target = dataset.complaints.find((c) => c.id === complaintId);
      if (!target) {
        return {
          ok: false,
          error: `Complaint ${complaintId} not found.`,
          errorKind: "not_found",
          retryable: false,
          sourceMode: "SYNTHETIC_DEMO",
          latencyMs: 0,
        };
      }
      const res = await investigationApi.runPaymentAnalysis(target, dataset.indicators);
      if (!res.ok) return res;

      const timestamp = nowLabel();
      let updated: CentralComplaintRecord | null = null;
      setDataset((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) => {
          if (c.id !== complaintId) return c;
          const nextRecord: CentralComplaintRecord = {
            ...c,
            paymentFindings: res.data,
            completedSteps: markStepComplete(c.completedSteps, "payment"),
          };
          updated = nextRecord;
          return nextRecord;
        }),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "Cyber Sentinel Engine (Demo)",
            action: `Payment analysis refreshed (${res.data.length} reference(s))`,
            target: complaintId,
            complaintId,
            result: "Simulated",
          },
          ...prev.auditLog,
        ],
      }));

      return {
        ok: true,
        data: updated ?? target,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: res.latencyMs,
      };
    },
    [dataset.complaints, dataset.indicators],
  );

  const runRiskScoring = useCallback(
    async (complaintId: string): Promise<ApiResponse<CentralComplaintRecord>> => {
      const target = dataset.complaints.find((c) => c.id === complaintId);
      if (!target) {
        return {
          ok: false,
          error: `Complaint ${complaintId} not found.`,
          errorKind: "not_found",
          retryable: false,
          sourceMode: "SYNTHETIC_DEMO",
          latencyMs: 0,
        };
      }
      const res = await investigationApi.computeRiskScore(
        target,
        dataset.indicators,
        dataset.evidence,
      );
      if (!res.ok) return res;

      const timestamp = nowLabel();
      let updated: CentralComplaintRecord | null = null;
      setDataset((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) => {
          if (c.id !== complaintId) return c;
          const nextRecord: CentralComplaintRecord = {
            ...c,
            riskAssessment: res.data,
            completedSteps: markStepComplete(c.completedSteps, "risk"),
          };
          updated = nextRecord;
          return nextRecord;
        }),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "Cyber Sentinel Engine (Demo)",
            action: `Provisional risk score computed (${res.data.compositeScore}/100)`,
            target: complaintId,
            complaintId,
            result: "Simulated",
          },
          ...prev.auditLog,
        ],
      }));

      return {
        ok: true,
        data: updated ?? target,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: res.latencyMs,
      };
    },
    [dataset.complaints, dataset.evidence, dataset.indicators],
  );

  const registerEvidence = useCallback(
    (input: {
      complaintId: string;
      indicatorId?: string;
      type: string;
      title: string;
      summary: string;
    }): CentralEvidenceRecord => {
      const timestamp = nowLabel();
      const id = `EVD-DEMO-${160 + Math.floor(Math.random() * 800)}`;
      const record: CentralEvidenceRecord = {
        id,
        type: input.type,
        title: input.title,
        complaintIds: [input.complaintId],
        indicatorIds: input.indicatorId ? [input.indicatorId] : [],
        collectedAt: timestamp,
        sha256: makeDemoHash(`${id}-${input.title}-${timestamp}`),
        custodyStatus: "Awaiting review",
        verificationStatus: "Simulated — Unverified",
        officer: activeOfficerName,
        summary: input.summary,
        recordOrigin: "SYNTHETIC_DEMO",
        hashOrigin: "SYNTHETIC_DEMO",
      };

      setDataset((prev) => ({
        ...prev,
        evidence: [record, ...prev.evidence],
        indicators: input.indicatorId
          ? prev.indicators.map((ind) =>
            ind.id === input.indicatorId
              ? { ...ind, evidenceIds: [...ind.evidenceIds, id] }
              : ind,
          )
          : prev.indicators,
        complaints: prev.complaints.map((c) =>
          c.id === input.complaintId
            ? { ...c, completedSteps: markStepComplete(c.completedSteps, "evidence") }
            : c,
        ),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: activeOfficerName,
            action: `Evidence registered (${input.type})`,
            target: id,
            complaintId: input.complaintId,
            result: "Success",
          },
          ...prev.auditLog,
        ],
      }));
      return record;
    },
    [activeOfficerName],
  );

  const registerEvidenceAsync = useCallback(
    async (input: {
      complaintId: string;
      indicatorId?: string;
      type: string;
      title: string;
      summary: string;
    }): Promise<ApiResponse<CentralEvidenceRecord>> => {
      const res = await investigationApi.registerEvidence({
        ...input,
        officerName: activeOfficerName,
      });
      if (!res.ok) return res;

      const record = res.data;
      const timestamp = nowLabel();
      setDataset((prev) => ({
        ...prev,
        evidence: [record, ...prev.evidence],
        indicators: input.indicatorId
          ? prev.indicators.map((ind) =>
            ind.id === input.indicatorId
              ? { ...ind, evidenceIds: [...ind.evidenceIds, record.id] }
              : ind,
          )
          : prev.indicators,
        complaints: prev.complaints.map((c) =>
          c.id === input.complaintId
            ? { ...c, completedSteps: markStepComplete(c.completedSteps, "evidence") }
            : c,
        ),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: activeOfficerName,
            action: `Evidence registered (${input.type}${record.hashOrigin === "SERVER_GENERATED" ? " · Server SHA-256" : " · Demo Hash"})`,
            target: record.id,
            complaintId: input.complaintId,
            result: "Success",
          },
          ...prev.auditLog,
        ],
      }));
      return res;
    },
    [activeOfficerName],
  );

  const updateEvidenceVerificationAsync = useCallback(
    async (
      evidenceId: string,
      status: VerificationStatus,
    ): Promise<
      ApiResponse<{ id: string; verificationStatus: VerificationStatus; custodyStatus: string }>
    > => {
      const res = await investigationApi.updateEvidenceVerification(evidenceId, status);
      if (!res.ok) return res;

      const timestamp = nowLabel();
      setDataset((prev) => ({
        ...prev,
        evidence: prev.evidence.map((ev) =>
          ev.id === evidenceId
            ? {
              ...ev,
              custodyStatus: res.data.custodyStatus,
              verificationStatus: res.data.verificationStatus,
            }
            : ev,
        ),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: activeOfficerName,
            action: `Evidence status set to ${res.data.verificationStatus}`,
            target: evidenceId,
            result: "Success",
          },
          ...prev.auditLog,
        ],
      }));
      return res;
    },
    [activeOfficerName],
  );

  const setEvidenceVerificationStatus = useCallback(
    (evidenceId: string, status: VerificationStatus) => {
      const timestamp = nowLabel();
      setDataset((prev) => ({
        ...prev,
        evidence: prev.evidence.map((ev) => {
          if (ev.id !== evidenceId) return ev;
          return {
            ...ev,
            custodyStatus:
              status === "Officer Verified (Demo)" ? "Integrity verified" : "Awaiting review",
            verificationStatus: status,
          };
        }),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "SI. Karthik R",
            action: `Evidence status set to ${status}`,
            target: evidenceId,
            result: "Success",
          },
          ...prev.auditLog,
        ],
      }));
    },
    [],
  );

  const toggleEvidenceVerification = useCallback((evidenceId: string) => {
    const timestamp = nowLabel();
    setDataset((prev) => ({
      ...prev,
      evidence: prev.evidence.map((ev) => {
        if (ev.id !== evidenceId) return ev;
        const verified = ev.verificationStatus !== "Officer Verified (Demo)";
        return {
          ...ev,
          custodyStatus: verified ? "Integrity verified" : "Awaiting review",
          verificationStatus: verified ? "Officer Verified (Demo)" : "Simulated — Unverified",
        };
      }),
      auditLog: [
        {
          id: `AUD-${Date.now()}`,
          time: timestamp,
          officer: "SI. Karthik R",
          action: "Evidence verification toggled",
          target: evidenceId,
          result: "Success",
        },
        ...prev.auditLog,
      ],
    }));
  }, []);

  const setIndicatorVerificationStatus = useCallback(
    (indicatorIdOrValue: string, status: VerificationStatus) => {
      const timestamp = nowLabel();
      const lowered = indicatorIdOrValue.trim().toLowerCase();
      setDataset((prev) => {
        let targetValue = indicatorIdOrValue;
        const isVerified = status === "Officer Verified (Demo)";

        const nextIndicators = prev.indicators.map((ind) => {
          if (ind.id.toLowerCase() !== lowered && ind.value.toLowerCase() !== lowered) return ind;
          targetValue = ind.value;
          return {
            ...ind,
            verificationStatus: status,
            status,
          };
        });

        const nextFlows = prev.crossLevelFlows.map((flow) =>
          flow.indicator.toLowerCase() === targetValue.toLowerCase()
            ? {
              ...flow,
              officerVerifiedStatus: isVerified
                ? ("Officer Verified" as const)
                : status === "Pending Officer Review" || status === "Needs Review"
                  ? ("Pending Review" as const)
                  : ("Unverified Lead" as const),
            }
            : flow,
        );

        const nextFraudNodes = prev.fraudNodes.map((node) =>
          node.label.toLowerCase() === targetValue.toLowerCase()
            ? {
              ...node,
              status,
            }
            : node,
        );

        return {
          ...prev,
          indicators: nextIndicators,
          crossLevelFlows: nextFlows,
          fraudNodes: nextFraudNodes,
          auditLog: [
            {
              id: `AUD-${Date.now()}`,
              time: timestamp,
              officer: "SI. Karthik R",
              action: `Indicator status updated to ${status}`,
              target: targetValue,
              result: "Success",
            },
            ...prev.auditLog,
          ],
        };
      });
    },
    [],
  );

  const toggleIndicatorVerification = useCallback((indicatorIdOrValue: string) => {
    const timestamp = nowLabel();
    const lowered = indicatorIdOrValue.trim().toLowerCase();
    setDataset((prev) => {
      let targetValue = indicatorIdOrValue;
      let nextVerified = true;

      const nextIndicators = prev.indicators.map((ind) => {
        if (ind.id.toLowerCase() !== lowered && ind.value.toLowerCase() !== lowered) return ind;
        targetValue = ind.value;
        nextVerified = ind.verificationStatus !== "Officer Verified (Demo)";
        return {
          ...ind,
          verificationStatus: nextVerified
            ? ("Officer Verified (Demo)" as const)
            : ("Simulated — Unverified" as const),
          status: nextVerified ? "Officer Verified (Demo)" : "Under review",
        };
      });

      const nextFlows = prev.crossLevelFlows.map((flow) =>
        flow.indicator.toLowerCase() === targetValue.toLowerCase()
          ? {
            ...flow,
            officerVerifiedStatus: nextVerified
              ? ("Officer Verified" as const)
              : ("Pending Review" as const),
          }
          : flow,
      );

      const nextFraudNodes = prev.fraudNodes.map((node) =>
        node.label.toLowerCase() === targetValue.toLowerCase()
          ? {
            ...node,
            status: nextVerified ? "Officer Verified (Demo)" : "Under Investigation",
          }
          : node,
      );

      return {
        ...prev,
        indicators: nextIndicators,
        crossLevelFlows: nextFlows,
        fraudNodes: nextFraudNodes,
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "SI. Karthik R",
            action: nextVerified
              ? "Indicator marked Officer Verified (Demo)"
              : "Indicator reverted to Simulated — Unverified",
            target: targetValue,
            result: "Success",
          },
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const recordOfficerVerification = useCallback(
    (complaintId: string, status: VerificationStatus, note?: string) => {
      const timestamp = nowLabel();
      setDataset((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) => {
          if (c.id !== complaintId) return c;
          const nextNotes = note?.trim() ? [note.trim(), ...c.officerNotes] : c.officerNotes;
          return {
            ...c,
            verificationStatus: status,
            ...(status === "Officer Verified (Demo)" || status === "Rejected"
              ? { verifiedBy: "SI. Karthik R", verifiedAt: timestamp }
              : {}),
            status:
              status === "Officer Verified (Demo)"
                ? "Under investigation"
                : status === "Needs Review"
                  ? "Awaiting evidence"
                  : c.status,
            completedSteps:
              status === "Officer Verified (Demo)" || status === "Rejected"
                ? markStepComplete(c.completedSteps, "verification")
                : c.completedSteps.filter((s) => s !== "verification"),
            officerNotes: nextNotes,
            riskAssessment: c.riskAssessment ? { ...c.riskAssessment, origin: status } : null,
          };
        }),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "SI. Karthik R",
            action: `Officer verification status set to ${status}`,
            target: complaintId,
            complaintId,
            result: "Success",
          },
          ...prev.auditLog,
        ],
      }));
    },
    [],
  );

  const addCaseNote = useCallback((complaintId: string, note: string) => {
    const cleaned = note.trim();
    if (!cleaned) return;
    const timestamp = nowLabel();
    setDataset((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId ? { ...c, officerNotes: [cleaned, ...c.officerNotes] } : c,
      ),
      auditLog: [
        {
          id: `AUD-${Date.now()}`,
          time: timestamp,
          officer: "SI. Karthik R",
          action: "Officer case note recorded",
          target: complaintId,
          complaintId,
          result: "Success",
        },
        ...prev.auditLog,
      ],
    }));
  }, []);

  const generateReport = useCallback(
    async (
      complaintId: string,
      reportType: string,
    ): Promise<ApiResponse<GeneratedReportRecord>> => {
      const complaint = dataset.complaints.find((c) => c.id === complaintId);
      if (!complaint) {
        return {
          ok: false,
          error: `Complaint ${complaintId} not found.`,
          errorKind: "not_found",
          retryable: false,
          sourceMode: "SYNTHETIC_DEMO",
          latencyMs: 0,
        };
      }
      const linkedIndicators = dataset.indicators.filter((ind) =>
        ind.sourceComplaintIds.includes(complaintId),
      );
      const linkedEvidence = dataset.evidence.filter((ev) => ev.complaintIds.includes(complaintId));
      const relatedComplaintIds = Array.from(
        new Set(
          linkedIndicators
            .flatMap((ind) => ind.sourceComplaintIds)
            .filter((id) => id !== complaintId),
        ),
      );
      const matchingFlows = dataset.crossLevelFlows.filter((f) =>
        linkedIndicators.some((ind) => ind.value.toLowerCase() === f.indicator.toLowerCase()),
      );
      const regionalSummary =
        matchingFlows.length > 0
          ? `${matchingFlows.length} indicator(s) observed in simulated PSI network (highest tier: ${matchingFlows[0]!.highestLevelReached}; National integration disabled; no live police network connection).`
          : "No cross-district simulated PSI matches recorded yet (no live police network connection).";

      const caseNodeIds = new Set(
        dataset.fraudNodes
          .filter((n) => n.label === complaintId || linkedIndicators.some((i) => i.id === n.id))
          .map((n) => n.id),
      );
      const relatedFraudEdges = dataset.fraudEdges.filter(
        (e) => caseNodeIds.has(e.source) || caseNodeIds.has(e.target),
      );
      const strongEdgesCount = relatedFraudEdges.filter((e) => e.strength === "strong").length;
      const weakEdgesCount = relatedFraudEdges.length - strongEdgesCount;

      const relatedSimPairs = dataset.similarityEdges.filter(
        (e) => e.source === complaint.campaignId || e.target === complaint.campaignId,
      );
      const similaritySummary =
        relatedSimPairs.length > 0
          ? relatedSimPairs
            .map(
              (p) =>
                `${p.source} ↔ ${p.target} (score ${p.similarityScore}/100, timing: ${p.timingEvidence === "Unavailable" ? "NOT AVAILABLE" : "Available"})`,
            )
            .join("; ")
          : `No cross-campaign similarity edges recorded for ${complaint.campaignId}.`;

      const fraudNetworkSummary = `${relatedFraudEdges.length} graph edge(s) (${strongEdgesCount} strong indicator matches, ${weakEdgesCount} weak infrastructure leads) connecting ${linkedIndicators.length} indicator(s) and ${relatedComplaintIds.length} related complaint(s).`;

      const res = await investigationApi.generateInvestigationReport({
        complaint,
        reportType,
        indicators: linkedIndicators,
        evidence: linkedEvidence,
        relatedComplaintIds,
        regionalSummary,
        graphSummary: {
          fraudNetworkSummary,
          behaviouralSimilaritySummary: similaritySummary,
          intelligenceNetworkSummary: regionalSummary,
        },
      });
      if (!res.ok) return res;

      const timestamp = nowLabel();
      setDataset((prev) => ({
        ...prev,
        reports: [res.data, ...prev.reports],
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? { ...c, completedSteps: markStepComplete(c.completedSteps, "report") }
            : c,
        ),
        auditLog: [
          {
            id: `AUD-${Date.now()}`,
            time: timestamp,
            officer: "SI. Karthik R",
            action: `${reportType} draft generated (${res.data.id})`,
            target: complaintId,
            complaintId,
            result: "Draft",
          },
          ...prev.auditLog,
        ],
      }));
      return res;
    },
    [
      dataset.complaints,
      dataset.crossLevelFlows,
      dataset.evidence,
      dataset.fraudEdges,
      dataset.fraudNodes,
      dataset.indicators,
      dataset.similarityEdges,
    ],
  );

  const resetDemoDataset = useCallback(() => {
    // Demo reset must NEVER affect or clear backend records in FASTAPI_BACKEND mode
    if (runtime.isLiveBackend) return;
    skipNextPersistRef.current = true;
    clearPersistedInvestigationState();
    const fresh = createInitialInvestigationDataset();
    datasetRef.current = fresh;
    setDataset(fresh);
    setActiveComplaintIdState("DEMO-CC-0481");
    setActiveIndicatorIdState("ind-upi-01");
    setThread(emptyThread);
    setIsPersistedLocally(false);
    setLastSavedAt(null);
  }, [runtime.isLiveBackend]);

  const value = useMemo<InvestigationContextValue>(
    () => ({
      thread,
      focusCampaignInSimilarity,
      focusCampaignInIntelligence,
      setActiveIndicator,
      clearThread,
      dataset,
      activeComplaintId,
      activeIndicatorId,
      activeComplaint,
      setActiveComplaintId,
      setActiveIndicatorId,
      getIndicatorsForComplaint,
      getEvidenceForComplaint,
      getEvidenceForIndicator,
      isPersistedLocally,
      lastSavedAt,
      validateDraft,
      ingestValidatedComplaint,
      ingestValidatedComplaintsBulk,
      addIndicatorToComplaint,
      runCorrelation,
      runWebsiteReview,
      runPaymentReview,
      runRiskScoring,
      registerEvidence,
      registerEvidenceAsync,
      updateEvidenceVerificationAsync,
      toggleEvidenceVerification,
      setEvidenceVerificationStatus,
      toggleIndicatorVerification,
      setIndicatorVerificationStatus,
      recordOfficerVerification,
      addCaseNote,
      generateReport,
      resetDemoDataset,
    }),
    [
      activeComplaint,
      activeComplaintId,
      activeIndicatorId,
      addCaseNote,
      addIndicatorToComplaint,
      clearThread,
      dataset,
      focusCampaignInIntelligence,
      focusCampaignInSimilarity,
      generateReport,
      getEvidenceForComplaint,
      getEvidenceForIndicator,
      getIndicatorsForComplaint,
      ingestValidatedComplaint,
      ingestValidatedComplaintsBulk,
      isPersistedLocally,
      lastSavedAt,
      recordOfficerVerification,
      registerEvidence,
      registerEvidenceAsync,
      resetDemoDataset,
      runCorrelation,
      runPaymentReview,
      runRiskScoring,
      runWebsiteReview,
      setActiveComplaintId,
      setActiveIndicator,
      setActiveIndicatorId,
      setEvidenceVerificationStatus,
      setIndicatorVerificationStatus,
      thread,
      toggleEvidenceVerification,
      toggleIndicatorVerification,
      updateEvidenceVerificationAsync,
      validateDraft,
    ],
  );

  return <InvestigationContext.Provider value={value}>{children}</InvestigationContext.Provider>;
}

const noopFallback: InvestigationContextValue = {
  thread: emptyThread,
  focusCampaignInSimilarity: () => { },
  focusCampaignInIntelligence: () => { },
  setActiveIndicator: () => { },
  clearThread: () => { },
  dataset: defaultDataset,
  activeComplaintId: "DEMO-CC-0481",
  activeIndicatorId: "ind-upi-01",
  activeComplaint: defaultDataset.complaints[0],
  setActiveComplaintId: () => { },
  setActiveIndicatorId: () => { },
  getIndicatorsForComplaint: (id) =>
    defaultDataset.indicators.filter((ind) => ind.sourceComplaintIds.includes(id)),
  getEvidenceForComplaint: (id) =>
    defaultDataset.evidence.filter((ev) => ev.complaintIds.includes(id)),
  getEvidenceForIndicator: (key) => {
    const lowered = key.trim().toLowerCase();
    const ind = defaultDataset.indicators.find(
      (i) => i.id.toLowerCase() === lowered || i.value.toLowerCase() === lowered,
    );
    if (!ind) return [];
    return defaultDataset.evidence.filter(
      (ev) => ev.indicatorIds.includes(ind.id) || ind.evidenceIds.includes(ev.id),
    );
  },
  isPersistedLocally: false,
  lastSavedAt: null,
  validateDraft: (draft) => investigationApi.validateComplaintDraft(draft),
  ingestValidatedComplaint: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  ingestValidatedComplaintsBulk: () => ({
    importedIds: [],
    skippedDuplicates: 0,
    totalExtracted: 0,
  }),
  addIndicatorToComplaint: () => null,
  runCorrelation: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  runWebsiteReview: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  runPaymentReview: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  runRiskScoring: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  registerEvidence: () => defaultDataset.evidence[0]!,
  registerEvidenceAsync: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  updateEvidenceVerificationAsync: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  toggleEvidenceVerification: () => { },
  setEvidenceVerificationStatus: () => { },
  toggleIndicatorVerification: () => { },
  setIndicatorVerificationStatus: () => { },
  recordOfficerVerification: () => { },
  addCaseNote: () => { },
  generateReport: async () => ({
    ok: false,
    error: "Provider not mounted",
    errorKind: "unknown",
    retryable: false,
    sourceMode: "SYNTHETIC_DEMO",
    latencyMs: 0,
  }),
  resetDemoDataset: () => { },
};

export function useInvestigation(): InvestigationContextValue {
  return useContext(InvestigationContext) ?? noopFallback;
}

function useSafeNavigate() {
  try {
    return useNavigate();
  } catch {
    return null;
  }
}

export function InvestigationBreadcrumb({ currentStage }: { currentStage: InvestigationStage }) {
  const { thread, clearThread, activeComplaint } = useInvestigation();
  const navigate = useSafeNavigate();

  const goTo = (screen: InvestigationStage) => {
    if (navigate) {
      void navigate({ to: "/$screen", params: { screen } });
    }
  };

  const hasContext = Boolean(thread.campaignId || thread.indicatorValue);

  const steps: ReadonlyArray<{
    id: InvestigationStage;
    stepNum: string;
    label: string;
    contextDetail: string | null;
    icon: typeof Network;
  }> = [
      {
        id: "fraud-network",
        stepNum: "1",
        label: "Fraud Network",
        contextDetail: thread.campaignId
          ? `${thread.campaignId}`
          : activeComplaint
            ? activeComplaint.id
            : "Indicators ↔ Complaints",
        icon: Network,
      },
      {
        id: "campaign-similarity",
        stepNum: "2",
        label: "Behavioural Similarity",
        contextDetail:
          thread.campaignId && thread.relatedCampaignId
            ? `${thread.campaignId} ↔ ${thread.relatedCampaignId}`
            : thread.campaignId
              ? `Focused: ${thread.campaignId}`
              : "Campaign ↔ Campaign",
        icon: Waypoints,
      },
      {
        id: "intelligence-sharing",
        stepNum: "3",
        label: "Intelligence Network",
        contextDetail: thread.indicatorValue ? thread.indicatorValue : "Local → Inter-State PSI",
        icon: Globe2,
      },
    ];

  return (
    <nav
      aria-label="Three graphs, one investigation breadcrumb"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D3E3FA] bg-white px-3.5 py-2 shadow-[0_1px_2px_rgba(15,36,71,0.03)]"
    >
      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
        <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#1D4073]">
          <Compass className="size-3.5 text-[#1D63D5]" aria-hidden="true" />
          <span>Three Graphs · One Investigation</span>
        </span>

        {steps.map((step, index) => {
          const Icon = step.icon;
          const isCurrent = step.id === currentStage;
          return (
            <div key={step.id} className="flex items-center gap-1.5">
              {index > 0 && (
                <ChevronRight className="size-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => goTo(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-left transition-colors ${isCurrent
                    ? "bg-[#102A5C] font-semibold text-white shadow-sm"
                    : "bg-[#F4F7FC] font-medium text-[#334155] hover:bg-[#E5F0FF] hover:text-[#102A5C]"
                  }`}
              >
                <Icon
                  className={`size-3.5 shrink-0 ${isCurrent ? "text-[#93C5FD]" : "text-[#1D5AC7]"}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">
                  {step.stepNum}. {step.label}
                </span>
                {step.contextDetail && (
                  <span
                    className={`hidden max-w-[165px] truncate text-[11px] sm:inline ${isCurrent ? "text-[#BFDBFE]" : "text-[#64748B]"
                      }`}
                  >
                    · {step.contextDetail}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {hasContext && (
        <button
          type="button"
          onClick={clearThread}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F2447]"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          <span>Clear thread</span>
        </button>
      )}
    </nav>
  );
}

function statusToneClasses(status: VerificationStatus): string {
  switch (status) {
    case "Officer Verified (Demo)":
      return "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]";
    case "Pending Officer Review":
      return "border-[#93C5FD] bg-[#EFF6FF] text-[#1D4073]";
    case "Needs Review":
      return "border-[#FDBA74] bg-[#FFF7ED] text-[#C2410C]";
    case "Rejected":
      return "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]";
    default:
      return "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]";
  }
}

export function WorkflowPipelineBar({ currentStep }: { currentStep: WorkflowStepId }) {
  const { runtime } = useAuth();
  const { dataset, activeComplaint, setActiveComplaintId, isPersistedLocally, resetDemoDataset } =
    useInvestigation();
  const [confirmReset, setConfirmReset] = useState(false);
  const navigate = useSafeNavigate();

  if (!activeComplaint) return null;

  const isVerified = activeComplaint.verificationStatus === "Officer Verified (Demo)";

  return (
    <section
      aria-label="End-to-end complaint investigation workflow"
      className="rounded-xl border border-[#D3E3FA] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,36,71,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F7] pb-2">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#1D4073]">
            Active Investigation Case
          </span>
          <select
            aria-label="Select active complaint ID"
            value={activeComplaint.id}
            onChange={(event) => setActiveComplaintId(event.target.value)}
            className="h-7 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[12px] font-bold text-[#0F2447] focus:outline-none focus:ring-2 focus:ring-[#1D63D5]/30"
          >
            {dataset.complaints.map((complaint) => (
              <option key={complaint.id} value={complaint.id}>
                {complaint.id} · {complaint.district} ({complaint.campaignId})
              </option>
            ))}
          </select>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusToneClasses(activeComplaint.verificationStatus)}`}
          >
            {isVerified ? (
              <ShieldCheck className="size-3.5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="size-3.5" aria-hidden="true" />
            )}
            {activeComplaint.verificationStatus}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            title={
              runtime.isLiveBackend
                ? `Connected store: ${runtime.apiBaseUrl}`
                : LOCAL_PERSISTENCE_NOTICE
            }
            className="inline-flex items-center gap-1 rounded-md border border-[#DCE4F0] bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-medium text-[#475569]"
          >
            <Database className="size-3 text-[#1D5AC7]" aria-hidden="true" />
            <span>
              {runtime.isLiveBackend
                ? "FastAPI Backend Store"
                : isPersistedLocally
                  ? "Local Demo Storage"
                  : "Session Demo"}
            </span>
          </span>

          <span className="text-[11px] font-medium text-[#5B6B82]">
            {WORKFLOW_STEPS.filter((s) => activeComplaint.completedSteps.includes(s.id)).length} /{" "}
            {WORKFLOW_STEPS.length} stages completed
          </span>

          {!runtime.isLiveBackend &&
            (confirmReset ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-2 py-0.5 text-[11px]">
                <span className="font-semibold text-[#B91C1C]">Reset demo?</span>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoDataset();
                    setConfirmReset(false);
                  }}
                  className="rounded bg-[#DC2626] px-1.5 py-0.5 text-[10.5px] font-bold text-white hover:bg-[#B91C1C]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded px-1.5 py-0.5 text-[10.5px] font-medium text-[#475569] hover:bg-white"
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                aria-label="Reset Demo Environment"
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#334155] transition-colors hover:border-[#94A3B8] hover:bg-[#F1F5F9]"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                <span>Reset Demo Environment</span>
              </button>
            ))}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 overflow-x-auto pb-0.5">
        {WORKFLOW_STEPS.map((step) => {
          const isCurrent = step.id === currentStep;
          const isDone = activeComplaint.completedSteps.includes(step.id);
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => {
                if (navigate) {
                  void navigate({ to: "/$screen", params: { screen: step.screen } });
                }
              }}
              aria-current={isCurrent ? "step" : undefined}
              title={`Step ${step.number}: ${step.label}`}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${isCurrent
                  ? "bg-[#102A5C] font-semibold text-white"
                  : isDone
                    ? "bg-[#EFF6FF] text-[#1D4073] hover:bg-[#DCEBFE]"
                    : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#EEF2F7] hover:text-[#1E293B]"
                }`}
            >
              {isDone && !isCurrent ? (
                <CheckCircle2 className="size-3 text-[#16A34A]" aria-hidden="true" />
              ) : (
                <span className="tabular-nums opacity-80">{step.number}.</span>
              )}
              <span>{step.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
