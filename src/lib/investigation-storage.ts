/**
 * Cyber Sentinel AI — Local Demonstration Persistence Layer
 *
 * Persists synthetic demonstration state in browser localStorage so complaints,
 * extracted indicators, workflow progress, evidence, officer verifications,
 * risk scores, campaigns, intelligence matches, and generated reports survive
 * browser refreshes.
 *
 * IMPORTANT:
 * - Local demonstration persistence ONLY — NOT production database storage.
 * - Never stores real victim PII (names, personal phone numbers, Aadhaar, etc.).
 * - Planned production persistence will use Python FastAPI + PostgreSQL.
 */

import {
  normalizeVerificationStatus,
  type CentralAuditRecord,
  type CentralComplaintRecord,
  type CentralEvidenceRecord,
  type CentralIndicatorRecord,
  type GeneratedReportRecord,
  type InvestigationDataset,
} from "@/lib/investigation-model";

export const INVESTIGATION_STORAGE_KEY = "cyber_sentinel_demo_state_v1";
export const INVESTIGATION_STORAGE_VERSION = 1;

export const LOCAL_PERSISTENCE_NOTICE =
  "Local demonstration persistence only (browser localStorage) — not production database storage. Synthetic demo data only; never enter real victim information.";

const FORBIDDEN_PII_KEYS = new Set([
  "victimname",
  "victim_name",
  "complainantname",
  "complainant_name",
  "aadhaar",
  "aadhaarnumber",
  "aadhaar_number",
  "pan",
  "pannumber",
  "pan_number",
  "homeaddress",
  "home_address",
  "victimphone",
  "victim_phone",
  "victimemail",
  "victim_email",
]);

export type PersistedInvestigationState = {
  version: number;
  savedAt: string;
  storageType: "localStorage";
  activeComplaintId: string;
  activeIndicatorId: string;
  dataset: InvestigationDataset;
};

function getSafeStorage(customStorage?: Storage | null): Storage | null {
  if (customStorage !== undefined) return customStorage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function stripForbiddenPiiKeys<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripForbiddenPiiKeys(item)) as unknown as T;
  }
  if (input && typeof input === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (FORBIDDEN_PII_KEYS.has(key.toLowerCase())) {
        continue;
      }
      clean[key] = stripForbiddenPiiKeys(value);
    }
    return clean as T;
  }
  return input;
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== "string") continue;
    const key = item.id.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function normalizeDataset(raw: InvestigationDataset): InvestigationDataset {
  const complaints: CentralComplaintRecord[] = dedupeById(raw.complaints ?? []).map((c) => ({
    ...c,
    verificationStatus: normalizeVerificationStatus(c.verificationStatus),
    websiteFinding: c.websiteFinding
      ? {
          ...c.websiteFinding,
          findingOrigin: normalizeVerificationStatus(c.websiteFinding.findingOrigin),
        }
      : null,
    paymentFindings: (c.paymentFindings ?? []).map((p) => ({
      ...p,
      verificationStatus: normalizeVerificationStatus(p.verificationStatus),
    })),
    riskAssessment: c.riskAssessment
      ? {
          ...c.riskAssessment,
          origin: normalizeVerificationStatus(c.riskAssessment.origin),
        }
      : null,
  }));

  const indicators: CentralIndicatorRecord[] = dedupeById(raw.indicators ?? []).map((ind) => ({
    ...ind,
    sourceComplaintIds: Array.from(new Set(ind.sourceComplaintIds ?? [])),
    evidenceIds: Array.from(new Set(ind.evidenceIds ?? [])),
    verificationStatus: normalizeVerificationStatus(ind.verificationStatus),
  }));

  const evidence: CentralEvidenceRecord[] = dedupeById(raw.evidence ?? []).map((ev) => ({
    ...ev,
    complaintIds: Array.from(new Set(ev.complaintIds ?? [])),
    indicatorIds: Array.from(new Set(ev.indicatorIds ?? [])),
    verificationStatus: normalizeVerificationStatus(ev.verificationStatus),
  }));

  const reports: GeneratedReportRecord[] = dedupeById(raw.reports ?? []).map((rep) => ({
    ...rep,
    verificationStatus: normalizeVerificationStatus(rep.verificationStatus),
  }));

  const auditLog: CentralAuditRecord[] = dedupeById(raw.auditLog ?? []).slice(0, 250);

  return {
    ...raw,
    complaints,
    indicators,
    evidence,
    campaigns: dedupeById(raw.campaigns ?? []),
    behaviouralCampaigns: dedupeById(raw.behaviouralCampaigns ?? []),
    similarityEdges: dedupeById(raw.similarityEdges ?? []),
    fraudNodes: dedupeById(raw.fraudNodes ?? []),
    fraudEdges: dedupeById(raw.fraudEdges ?? []),
    intelligenceNodes: dedupeById(raw.intelligenceNodes ?? []),
    intelligenceEdges: dedupeById(raw.intelligenceEdges ?? []),
    crossLevelFlows: dedupeById(raw.crossLevelFlows ?? []),
    auditLog,
    reports,
  };
}

export function savePersistedInvestigationState(
  payload: {
    dataset: InvestigationDataset;
    activeComplaintId: string;
    activeIndicatorId: string;
  },
  customStorage?: Storage | null,
): { ok: true; savedAt: string } | { ok: false; error: string } {
  const storage = getSafeStorage(customStorage);
  if (!storage) {
    return { ok: false, error: "Browser localStorage is unavailable." };
  }

  try {
    const savedAt = new Date().toISOString();
    const sanitizedDataset = normalizeDataset(stripForbiddenPiiKeys(payload.dataset));
    const envelope: PersistedInvestigationState = {
      version: INVESTIGATION_STORAGE_VERSION,
      savedAt,
      storageType: "localStorage",
      activeComplaintId: payload.activeComplaintId,
      activeIndicatorId: payload.activeIndicatorId,
      dataset: sanitizedDataset,
    };
    storage.setItem(INVESTIGATION_STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true, savedAt };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to write demo state to localStorage.",
    };
  }
}

export function loadPersistedInvestigationState(
  customStorage?: Storage | null,
): PersistedInvestigationState | null {
  const storage = getSafeStorage(customStorage);
  if (!storage) return null;

  try {
    const raw = storage.getItem(INVESTIGATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedInvestigationState>;
    if (
      !parsed ||
      parsed.version !== INVESTIGATION_STORAGE_VERSION ||
      !parsed.dataset ||
      !Array.isArray(parsed.dataset.complaints) ||
      parsed.dataset.complaints.length === 0
    ) {
      return null;
    }

    const normalizedDataset = normalizeDataset(stripForbiddenPiiKeys(parsed.dataset));
    const validComplaintId = normalizedDataset.complaints.some(
      (c) => c.id === parsed.activeComplaintId,
    )
      ? (parsed.activeComplaintId as string)
      : (normalizedDataset.complaints[0]?.id ?? "DEMO-CC-0481");

    const validIndicatorId = normalizedDataset.indicators.some(
      (i) => i.id === parsed.activeIndicatorId,
    )
      ? (parsed.activeIndicatorId as string)
      : (normalizedDataset.indicators[0]?.id ?? "ind-upi-01");

    return {
      version: INVESTIGATION_STORAGE_VERSION,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
      storageType: "localStorage",
      activeComplaintId: validComplaintId,
      activeIndicatorId: validIndicatorId,
      dataset: normalizedDataset,
    };
  } catch {
    return null;
  }
}

export function clearPersistedInvestigationState(customStorage?: Storage | null): boolean {
  const storage = getSafeStorage(customStorage);
  if (!storage) return false;
  try {
    storage.removeItem(INVESTIGATION_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function hasPersistedDemoData(customStorage?: Storage | null): boolean {
  return loadPersistedInvestigationState(customStorage) !== null;
}
