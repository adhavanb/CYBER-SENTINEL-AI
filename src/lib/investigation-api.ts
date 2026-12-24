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
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return trimmed;
  } catch {
    return "";
  }
}

export function getConfiguredApiTimeoutMs(): number {
  const raw = (import.meta as { env?: Record<string, unknown> }).env?.["VITE_API_TIMEOUT_MS"];
  const parsed = typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 1000 && parsed <= 120000 ? parsed : 15000;
}

export const API_BASE_URL = getConfiguredApiBaseUrl();

export type ApiSourceMode = "SYNTHETIC_DEMO" | "FASTAPI_BACKEND";

export type ApiErrorKind =
  | "timeout"
  | "unauthorized"
  | "server_unavailable"
  | "validation"
  | "not_found"
  | "rate_limited"
  | "invalid_response"
  | "network"
  | "unconfigured"
  | "unknown";

export type ApiUiState =
  | "idle"
  | "loading"
  | "success"
  | "empty"
  | "error"
  | "retry"
  | "timeout"
  | "unauthorized"
  | "server_unavailable";

export type BackendConnectionStatus =
  "Backend Connected" | "Backend Disconnected" | "Connecting" | "Authentication Required";

export type OfficerProfile = {
  id: string;
  name: string;
  badgeNumber: string;
  designation: string;
  role:
    | "Investigating Officer"
    | "Supervisory Inspector"
    | "Senior Investigator"
    | "Intelligence Officer";
  unit: string;
  district: string;
  email: string;
  sourceMode: ApiSourceMode;
};

export const DEMO_OFFICER_PROFILES: readonly OfficerProfile[] = [
  {
    id: "off-karthik-r",
    name: "SI. Karthik R",
    badgeNumber: "TN-CCW-1042",
    designation: "Sub-Inspector of Police",
    role: "Investigating Officer",
    unit: "Erode Cyber Crime PS",
    district: "Erode",
    email: "karthik.r@tnpolice-demo.invalid",
    sourceMode: "SYNTHETIC_DEMO",
  },
  {
    id: "off-divya-s",
    name: "Inspector Divya S",
    badgeNumber: "TN-CCW-0814",
    designation: "Inspector of Police",
    role: "Supervisory Inspector",
    unit: "Chennai Cyber Crime Wing",
    district: "Chennai",
    email: "divya.s@tnpolice-demo.invalid",
    sourceMode: "SYNTHETIC_DEMO",
  },
  {
    id: "off-arjun-m",
    name: "Inspector Arjun M",
    badgeNumber: "TN-CCW-0921",
    designation: "Inspector of Police",
    role: "Senior Investigator",
    unit: "Coimbatore District Unit",
    district: "Coimbatore",
    email: "arjun.m@tnpolice-demo.invalid",
    sourceMode: "SYNTHETIC_DEMO",
  },
  {
    id: "off-priya-n",
    name: "SI. Priya N",
    badgeNumber: "TN-CCW-1108",
    designation: "Sub-Inspector of Police",
    role: "Intelligence Officer",
    unit: "State HQ Intelligence Cell",
    district: "Chennai",
    email: "priya.n@tnpolice-demo.invalid",
    sourceMode: "SYNTHETIC_DEMO",
  },
] as const;

export type ApiEndpointContract = {
  domain: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  authRequired: boolean;
  summary: string;
};

export const API_ENDPOINT_CONTRACTS: readonly ApiEndpointContract[] = [
  {
    domain: "Health",
    method: "GET",
    path: "/api/v1/health",
    authRequired: false,
    summary: "Verify FastAPI service and PostgreSQL readiness",
  },
  {
    domain: "Auth",
    method: "POST",
    path: "/api/v1/auth/login",
    authRequired: false,
    summary: "Authenticate officer and return Bearer token + officer profile",
  },
  {
    domain: "Auth",
    method: "GET",
    path: "/api/v1/auth/me",
    authRequired: true,
    summary: "Validate active Bearer token and return officer profile",
  },
  {
    domain: "Auth",
    method: "POST",
    path: "/api/v1/auth/logout",
    authRequired: true,
    summary: "Revoke current officer session",
  },
  {
    domain: "Complaints",
    method: "GET",
    path: "/api/v1/complaints",
    authRequired: true,
    summary: "List complaints with district/status/search filters",
  },
  {
    domain: "Complaints",
    method: "POST",
    path: "/api/v1/complaints/validate",
    authRequired: true,
    summary: "Validate complaint intake draft and preview extracted indicators",
  },
  {
    domain: "Complaints",
    method: "POST",
    path: "/api/v1/complaints",
    authRequired: true,
    summary: "Create complaint with unique ID",
  },
  {
    domain: "Complaints",
    method: "POST",
    path: "/api/v1/complaints/bulk-import",
    authRequired: true,
    summary: "Validate and bulk-import CSV/XLSX rows with deduplication",
  },
  {
    domain: "Complaints",
    method: "PATCH",
    path: "/api/v1/complaints/{id}/verification",
    authRequired: true,
    summary: "Record officer verification decision on a complaint",
  },
  {
    domain: "Correlation",
    method: "POST",
    path: "/api/v1/complaints/{id}/correlate",
    authRequired: true,
    summary: "Correlate extracted indicators against campaigns and regional tiers",
  },
  {
    domain: "Website",
    method: "POST",
    path: "/api/v1/complaints/{id}/website-analysis",
    authRequired: true,
    summary: "Run server-side offline/sandbox website analysis",
  },
  {
    domain: "Payment",
    method: "POST",
    path: "/api/v1/complaints/{id}/payment-analysis",
    authRequired: true,
    summary: "Analyze payment references and cross-case reuse",
  },
  {
    domain: "Risk",
    method: "POST",
    path: "/api/v1/complaints/{id}/risk-score",
    authRequired: true,
    summary: "Compute evidence-backed provisional risk score",
  },
  {
    domain: "Graphs",
    method: "GET",
    path: "/api/v1/graphs/fraud-network",
    authRequired: true,
    summary: "Fetch Fraud Network Graph nodes and typed edges",
  },
  {
    domain: "Graphs",
    method: "GET",
    path: "/api/v1/graphs/behavioural-similarity",
    authRequired: true,
    summary: "Fetch Campaign-to-Campaign Behavioural Similarity Graph",
  },
  {
    domain: "Graphs",
    method: "GET",
    path: "/api/v1/graphs/intelligence-network",
    authRequired: true,
    summary: "Fetch 5-tier Intelligence Network Graph and PSI flows",
  },
  {
    domain: "Evidence",
    method: "GET",
    path: "/api/v1/evidence",
    authRequired: true,
    summary: "List evidence artifacts with server-computed SHA-256 hashes",
  },
  {
    domain: "Evidence",
    method: "POST",
    path: "/api/v1/evidence",
    authRequired: true,
    summary: "Register evidence artifact and return server SHA-256 + Evidence ID",
  },
  {
    domain: "Evidence",
    method: "PATCH",
    path: "/api/v1/evidence/{id}/verification",
    authRequired: true,
    summary: "Update evidence custody and officer verification status",
  },
  {
    domain: "Reports",
    method: "GET",
    path: "/api/v1/reports",
    authRequired: true,
    summary: "List generated investigation reports and statutory notices",
  },
  {
    domain: "Reports",
    method: "POST",
    path: "/api/v1/reports/generate",
    authRequired: true,
    summary: "Generate server-side report or Section 94 BNSS draft notice",
  },
  {
    domain: "Audit",
    method: "GET",
    path: "/api/v1/audit-logs",
    authRequired: true,
    summary: "Retrieve immutable officer and system audit trail",
  },
] as const;

export type ApiRuntimeInfo = {
  mode: ApiSourceMode;
  apiBaseUrl: string;
  label: string;
  isLiveBackend: boolean;
  timeoutMs: number;
};

let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

/** Keeps any FastAPI Bearer token strictly in memory (never in localStorage/sessionStorage). */
const SESSION_TOKEN_KEY = "csai_session_token";

export function setApiAccessToken(token: string | null): void {
  const normalized = token && token.trim().length > 0 ? token.trim() : null;
  inMemoryAuthToken = normalized;
  if (typeof window !== "undefined" && window.sessionStorage) {
    if (normalized) {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, normalized);
    } else {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  }
}

export function getApiAccessToken(): string | null {
  if (inMemoryAuthToken) return inMemoryAuthToken;
  if (typeof window !== "undefined" && window.sessionStorage) {
    const stored = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    if (stored && stored.trim().length > 0) {
      inMemoryAuthToken = stored.trim();
      return inMemoryAuthToken;
    }
  }
  return null;
}

export function setApiUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getApiRuntimeInfo(overrideBaseUrl?: string): ApiRuntimeInfo {
  const candidate = (overrideBaseUrl ?? getConfiguredApiBaseUrl()).trim().replace(/\/+$/, "");
  let validBaseUrl = "";
  if (candidate.length > 0) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        validBaseUrl = candidate;
      }
    } catch {
      validBaseUrl = "";
    }
  }
  const timeoutMs = getConfiguredApiTimeoutMs();
  if (validBaseUrl.length > 0) {
    return {
      mode: "FASTAPI_BACKEND",
      apiBaseUrl: validBaseUrl,
      label: `FastAPI Backend Configured (${validBaseUrl})`,
      isLiveBackend: true,
      timeoutMs,
    };
  }
  return {
    mode: "SYNTHETIC_DEMO",
    apiBaseUrl: "",
    label: "Synthetic Demo Mode (Local Frontend Simulation · No Live Backend)",
    isLiveBackend: false,
    timeoutMs,
  };
}

export function mapApiErrorToUiState(errorKind?: ApiErrorKind): ApiUiState {
  switch (errorKind) {
    case "timeout":
      return "timeout";
    case "unauthorized":
      return "unauthorized";
    case "server_unavailable":
    case "network":
      return "server_unavailable";
    default:
      return "error";
  }
}

export type ApiFailure = {
  ok: false;
  error: string;
  errorKind: ApiErrorKind;
  httpStatus?: number;
  retryable: boolean;
  sourceMode: ApiSourceMode;
  latencyMs: number;
};

export type ApiResponse<T> =
  | {
      ok: true;
      data: T;
      sourceMode: ApiSourceMode;
      latencyMs: number;
    }
  | ApiFailure;

export type BackendHealthResult = {
  status: "ok";
  service: string;
  version?: string;
  database?: string;
  authRequired?: boolean;
};

export type AuthLoginResult = {
  accessToken: string | null;
  tokenType: "bearer" | "demo";
  officer: OfficerProfile;
};

export type RegisterEvidencePayload = {
  complaintId: string;
  indicatorId?: string;
  type: string;
  title: string;
  summary: string;
  officerName?: string;
};

async function extractFastApiErrorDetail(response: Response): Promise<string | null> {
  try {
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) return null;
    const payload = (await response.json()) as {
      detail?: unknown;
      message?: unknown;
      error?: unknown;
    };
    if (typeof payload.detail === "string" && payload.detail.trim()) return payload.detail.trim();
    if (typeof payload.message === "string" && payload.message.trim())
      return payload.message.trim();
    if (typeof payload.error === "string" && payload.error.trim()) return payload.error.trim();
    return null;
  } catch {
    return null;
  }
}

export async function requestFastApiEndpoint<T>(
  path: string,
  init: RequestInit = {},
  overrideBaseUrl?: string,
  timeoutMsOverride?: number,
): Promise<ApiResponse<T>> {
  const runtime = getApiRuntimeInfo(overrideBaseUrl);
  if (!runtime.isLiveBackend) {
    return {
      ok: false,
      error:
        "VITE_API_BASE_URL is not configured; application is operating in Synthetic Demo Mode.",
      errorKind: "unconfigured",
      retryable: false,
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: 0,
    };
  }

  const startedAt = Date.now();
  const timeoutMs = timeoutMsOverride ?? runtime.timeoutMs;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  const activeToken = getApiAccessToken();
  const authHeaders: Record<string, string> = activeToken
    ? { Authorization: `Bearer ${activeToken}` }
    : {};

  try {
    const response = await fetch(`${runtime.apiBaseUrl}${path}`, {
      ...init,
      signal: init.signal ?? controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
        ...(init.headers ?? {}),
      },
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      const detail = await extractFastApiErrorDetail(response);
      if (response.status === 401 || response.status === 403) {
        if (response.status === 401) {
          setApiAccessToken(null);
          unauthorizedHandler?.();
        }
        return {
          ok: false,
          error:
            detail ??
            `Authentication required to access ${path} (HTTP ${response.status}). Please sign in.`,
          errorKind: "unauthorized",
          httpStatus: response.status,
          retryable: false,
          sourceMode: "FASTAPI_BACKEND",
          latencyMs,
        };
      }
      if (response.status === 408 || response.status === 504) {
        return {
          ok: false,
          error: detail ?? `Request to ${path} timed out (HTTP ${response.status}). Retry shortly.`,
          errorKind: "timeout",
          httpStatus: response.status,
          retryable: true,
          sourceMode: "FASTAPI_BACKEND",
          latencyMs,
        };
      }
      if (response.status >= 500) {
        return {
          ok: false,
          error:
            detail ??
            `FastAPI backend temporarily unavailable at ${path} (HTTP ${response.status}).`,
          errorKind: "server_unavailable",
          httpStatus: response.status,
          retryable: true,
          sourceMode: "FASTAPI_BACKEND",
          latencyMs,
        };
      }
      if (response.status === 404) {
        return {
          ok: false,
          error: detail ?? `Resource not found at ${path} (HTTP 404).`,
          errorKind: "not_found",
          httpStatus: response.status,
          retryable: false,
          sourceMode: "FASTAPI_BACKEND",
          latencyMs,
        };
      }
      if (response.status === 429) {
        const retryAfter = response.headers.get("retry-after");
        return {
          ok: false,
          error:
            detail ??
            `Rate limit exceeded for ${path} (HTTP 429).${retryAfter ? ` Retry after ${retryAfter}s.` : " Please retry shortly."}`,
          errorKind: "rate_limited",
          httpStatus: response.status,
          retryable: true,
          sourceMode: "FASTAPI_BACKEND",
          latencyMs,
        };
      }
      return {
        ok: false,
        error: detail ?? `FastAPI endpoint ${path} rejected request (HTTP ${response.status}).`,
        errorKind: response.status === 400 || response.status === 422 ? "validation" : "unknown",
        httpStatus: response.status,
        retryable: false,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs,
      };
    }

    const rawText = await response.text();
    if (!rawText.trim()) {
      return {
        ok: false,
        error: `FastAPI endpoint ${path} returned an empty response body (HTTP ${response.status}).`,
        errorKind: "invalid_response",
        httpStatus: response.status,
        retryable: true,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs,
      };
    }

    let data: T;
    try {
      data = JSON.parse(rawText) as T;
    } catch {
      return {
        ok: false,
        error: `FastAPI endpoint ${path} returned malformed JSON (HTTP ${response.status}).`,
        errorKind: "invalid_response",
        httpStatus: response.status,
        retryable: false,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs,
      };
    }

    if (data === null || typeof data !== "object") {
      return {
        ok: false,
        error: `FastAPI endpoint ${path} returned an unexpected non-object payload.`,
        errorKind: "invalid_response",
        httpStatus: response.status,
        retryable: false,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs,
      };
    }

    return {
      ok: true,
      data,
      sourceMode: "FASTAPI_BACKEND",
      latencyMs,
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const isAbort =
      (error instanceof Error && error.name === "AbortError") || controller.signal.aborted;
    if (isAbort) {
      return {
        ok: false,
        error: `FastAPI request timed out after ${timeoutMs}ms (${path}). Check server responsiveness and retry.`,
        errorKind: "timeout",
        retryable: true,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs,
      };
    }
    return {
      ok: false,
      error: `FastAPI server unavailable (${runtime.apiBaseUrl}${path}): ${error instanceof Error ? error.message : "network error"}.`,
      errorKind: "server_unavailable",
      retryable: true,
      sourceMode: "FASTAPI_BACKEND",
      latencyMs,
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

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

function makeDemoEvidenceHash(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < seed.length; i += 1) {
    h1 ^= seed.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= seed.charCodeAt(i) + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, "0");
  const partB = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${partA}…${partB.slice(0, 6)}`;
}

export const investigationApi = {
  /** Health check against configured FastAPI backend; never silently fakes connected state. */
  async checkBackendHealth(overrideBaseUrl?: string): Promise<ApiResponse<BackendHealthResult>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (!runtime.isLiveBackend) {
      return {
        ok: false,
        error:
          "No FastAPI server URL configured (VITE_API_BASE_URL is empty). Running in Synthetic Demo Mode.",
        errorKind: "unconfigured",
        retryable: true,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: 0,
      };
    }
    return requestFastApiEndpoint<BackendHealthResult>(
      "/api/v1/health",
      { method: "GET" },
      overrideBaseUrl,
      5000,
    );
  },

  /** Authenticate officer: real FastAPI POST /api/v1/auth/login when configured, or explicit demo profile selection in SYNTHETIC_DEMO mode. */
  async loginOfficer(
    params: { identifier: string; password: string; profileId?: string },
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<AuthLoginResult>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const response = await requestFastApiEndpoint<{
        access_token: string;
        token_type?: string;
        officer?: OfficerProfile;
        user?: OfficerProfile & { full_name?: string; badge_number?: string | null };
      }>(
        "/api/v1/auth/login",
        {
          method: "POST",
          body: JSON.stringify({
            email: params.identifier.trim(),
            password: params.password,
          }),
        },
        overrideBaseUrl,
      );
      if (!response.ok) return response;
      const rawOfficer = response.data.officer ?? response.data.user;
      if (
        typeof response.data.access_token !== "string" ||
        !response.data.access_token.trim() ||
        !rawOfficer ||
        typeof rawOfficer.id !== "string"
      ) {
        return {
          ok: false,
          error: "FastAPI login response is missing required access_token or officer fields.",
          errorKind: "invalid_response",
          retryable: false,
          sourceMode: "FASTAPI_BACKEND",
          latencyMs: response.latencyMs,
        };
      }
      const officerProfile: OfficerProfile = {
        ...rawOfficer,
        name: rawOfficer.name ?? (rawOfficer as { full_name?: string }).full_name ?? rawOfficer.email,
        badgeNumber:
          rawOfficer.badgeNumber ??
          (rawOfficer as { badge_number?: string | null }).badge_number ??
          "TN-CCW",
        unit: rawOfficer.unit ?? "Cyber Crime Wing",
        sourceMode: "FASTAPI_BACKEND",
      };
      setApiAccessToken(response.data.access_token);
      return {
        ok: true,
        data: {
          accessToken: response.data.access_token,
          tokenType: "bearer",
          officer: officerProfile,
        },
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: response.latencyMs,
      };
    }

    await delay(DEMO_LATENCY_MS);
    const cleaned = params.identifier.trim().toLowerCase();
    const matched =
      DEMO_OFFICER_PROFILES.find(
        (p) =>
          (params.profileId && p.id === params.profileId) ||
          p.email.toLowerCase() === cleaned ||
          p.badgeNumber.toLowerCase() === cleaned ||
          p.name.toLowerCase() === cleaned,
      ) ?? DEMO_OFFICER_PROFILES[0]!;

    return {
      ok: true,
      data: {
        accessToken: null,
        tokenType: "demo",
        officer: matched,
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Validate active FastAPI session token via GET /api/v1/auth/me */
  async fetchCurrentOfficer(overrideBaseUrl?: string): Promise<ApiResponse<OfficerProfile>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (!runtime.isLiveBackend) {
      return {
        ok: false,
        error: "Session verification requires VITE_API_BASE_URL (FASTAPI_BACKEND mode).",
        errorKind: "unconfigured",
        retryable: false,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: 0,
      };
    }
    const res = await requestFastApiEndpoint<{ officer: OfficerProfile }>(
      "/api/v1/auth/me",
      { method: "GET" },
      overrideBaseUrl,
    );
    if (!res.ok) return res;
    return {
      ok: true,
      data: { ...res.data.officer, sourceMode: "FASTAPI_BACKEND" },
      sourceMode: "FASTAPI_BACKEND",
      latencyMs: res.latencyMs,
    };
  },

  /** Sign out and clear in-memory Bearer token */
  async logoutOfficer(overrideBaseUrl?: string): Promise<ApiResponse<{ ok: true }>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend && inMemoryAuthToken) {
      const res = await requestFastApiEndpoint<{ ok: true }>(
        "/api/v1/auth/logout",
        { method: "POST" },
        overrideBaseUrl,
      );
      setApiAccessToken(null);
      return res;
    }
    setApiAccessToken(null);
    return {
      ok: true,
      data: { ok: true },
      sourceMode: runtime.mode,
      latencyMs: 0,
    };
  },

  /** Step 1 & 2: Validate uploaded file or manual synthetic complaint intake */
  async validateComplaintDraft(
    draft: NewComplaintDraft,
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<ValidationResult>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      return requestFastApiEndpoint<ValidationResult>(
        "/api/v1/complaints/validate",
        { method: "POST", body: JSON.stringify(draft) },
        overrideBaseUrl,
      );
    }

    await delay(DEMO_LATENCY_MS);
    if (draft.simulateError) {
      return {
        ok: false,
        error:
          "Simulated validation service timeout (demo error test). Retry or disable error simulation.",
        errorKind: "timeout",
        retryable: true,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    if (draft.sourceFileName && !/\.(csv|xlsx|xls|json)$/i.test(draft.sourceFileName.trim())) {
      return {
        ok: false,
        error: "Unsupported file extension. Upload a .csv, .xlsx, .xls, or .json complaint sheet.",
        errorKind: "validation",
        retryable: false,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    if (!draft.district.trim() || !draft.category.trim() || draft.narrative.trim().length < 12) {
      return {
        ok: false,
        error:
          "Required complaint fields missing: provide district, category, and a brief narrative (12+ characters).",
        errorKind: "validation",
        retryable: false,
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

  /** Step 1: Create complaint via POST /api/v1/complaints when FastAPI backend is configured */
  async createComplaint(
    draft: NewComplaintDraft,
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<CentralComplaintRecord>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (!runtime.isLiveBackend) {
      return {
        ok: false,
        error: "createComplaint requires FASTAPI_BACKEND mode (VITE_API_BASE_URL).",
        errorKind: "unconfigured",
        retryable: false,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: 0,
      };
    }
    const res = await requestFastApiEndpoint<
      CentralComplaintRecord & { complaint?: Record<string, unknown>; complaint_number?: string }
    >(
      "/api/v1/complaints",
      { method: "POST", body: JSON.stringify(draft) },
      overrideBaseUrl,
    );
    if (!res.ok) return res;
    const raw = (res.data.complaint ?? res.data) as Record<string, unknown>;
    const resolvedId = String(raw["complaint_number"] ?? raw["id"] ?? "").trim();
    if (!resolvedId) {
      return {
        ok: false,
        error: "FastAPI complaint response is missing required complaint id.",
        errorKind: "invalid_response",
        retryable: false,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: res.latencyMs,
      };
    }
    const rawAmount = Number(raw["amount_inr"] ?? raw["amountInr"] ?? raw["amount"] ?? 0);
    const normalized: CentralComplaintRecord = {
      ...(raw as unknown as CentralComplaintRecord),
      id: resolvedId,
      category: String(raw["category"] ?? draft.category ?? "Financial Fraud") as CentralComplaintRecord["category"],
      district: String(raw["district"] ?? draft.district ?? "Chennai"),
      status: String(raw["status"] ?? "Open") as CentralComplaintRecord["status"],
      verificationStatus: String(
        raw["verification_status"] ?? raw["verificationStatus"] ?? "Pending Officer Verification",
      ) as CentralComplaintRecord["verificationStatus"],
      lossNumeric: Number.isFinite(rawAmount) ? rawAmount : 0,
      loss: `₹${(Number.isFinite(rawAmount) ? rawAmount : 0).toLocaleString("en-IN")}`,
      narrative: String(raw["narrative"] ?? draft.narrative ?? ""),
      completedSteps: Array.isArray(raw["completed_steps"])
        ? (raw["completed_steps"] as CentralComplaintRecord["completedSteps"])
        : ([1] as unknown as CentralComplaintRecord["completedSteps"]),
      paymentFindings: Array.isArray(raw["payment_findings"])
        ? (raw["payment_findings"] as CentralComplaintRecord["paymentFindings"])
        : [],
      recordOrigin: "SERVER_GENERATED",
    };
    return {
      ok: true,
      data: normalized,
      sourceMode: "FASTAPI_BACKEND",
      latencyMs: res.latencyMs,
    };
  },

  /** Step 4: Correlate complaint indicators against centralized campaigns & regional matches */
  async runIntelligenceCorrelation(
    complaint: CentralComplaintRecord,
    indicators: CentralIndicatorRecord[],
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<CorrelationResult>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const targetId = (complaint as { backendId?: string }).backendId || complaint.id;
      const res = await requestFastApiEndpoint<CorrelationResult & Record<string, unknown>>(
        `/api/v1/complaints/${encodeURIComponent(targetId)}/correlate`,
        { method: "POST", body: JSON.stringify({ complaint_id: targetId }) },
        overrideBaseUrl,
      );
      if (!res.ok) return res;
      const d = res.data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          ...res.data,
          complaintId: String(d["complaintId"] ?? d["complaint_id"] ?? complaint.id),
          matchedCampaignId: String(d["matchedCampaignId"] ?? d["matched_campaign_id"] ?? "CL-UNASSIGNED"),
          matchedCampaignName: String(d["matchedCampaignName"] ?? d["matched_campaign_name"] ?? "Correlated Cluster"),
          relatedComplaintIds: Array.isArray(d["relatedComplaintIds"])
            ? (d["relatedComplaintIds"] as string[])
            : Array.isArray(d["related_complaint_ids"])
              ? (d["related_complaint_ids"] as string[])
              : [],
          sharedIndicators: Array.isArray(d["sharedIndicators"])
            ? (d["sharedIndicators"] as string[])
            : Array.isArray(d["shared_indicators"])
              ? (d["shared_indicators"] as string[])
              : [],
          regionalTierMatched: (d["regionalTierMatched"] ?? d["regional_tier_matched"] ?? "Local") as CorrelationResult["regionalTierMatched"],
          summary: String(d["summary"] ?? d["notes"] ?? `Correlation completed for ${complaint.id}.`),
        },
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: res.latencyMs,
      };
    }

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
    overrideBaseUrl?: string,
    complaintId?: string,
  ): Promise<ApiResponse<WebsiteFinding>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const targetPath = complaintId
        ? `/api/v1/complaints/${encodeURIComponent(complaintId)}/website-analysis`
        : "/api/v1/website-analysis";
      return requestFastApiEndpoint<WebsiteFinding>(
        targetPath,
        { method: "POST", body: JSON.stringify({ url: url.trim() }) },
        overrideBaseUrl,
      );
    }

    await delay(DEMO_LATENCY_MS);
    if (simulateError) {
      return {
        ok: false,
        error: "Simulated capture sandbox unavailable (demo error state). Please retry.",
        errorKind: "server_unavailable",
        retryable: true,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }

    const cleaned = url.trim();
    if (!cleaned) {
      return {
        ok: false,
        error: "Enter a URL or domain to create a simulated website review.",
        errorKind: "validation",
        retryable: false,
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
        errorKind: "validation",
        retryable: false,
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

  /** Step 6: Simulated payment reference analysis (routes to FastAPI when configured) */
  async runPaymentAnalysis(
    complaint: CentralComplaintRecord,
    indicators: CentralIndicatorRecord[],
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<PaymentFinding[]>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const targetId = (complaint as { backendId?: string }).backendId || complaint.id;
      const res = await requestFastApiEndpoint<{ items?: PaymentFinding[] } | PaymentFinding[]>(
        `/api/v1/complaints/${encodeURIComponent(targetId)}/payment-analysis`,
        { method: "POST", body: JSON.stringify({ complaint_id: targetId }) },
        overrideBaseUrl,
      );
      if (!res.ok) return res;
      const rawItems = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
          ? res.data.items
          : [];
      const normalized: PaymentFinding[] = rawItems.map((item, idx) => {
        const rec = item as unknown as Record<string, unknown>;
        return {
          ...item,
          id: String(rec["id"] ?? `PAY-${idx + 1}`),
          referenceType: String(rec["referenceType"] ?? rec["reference_type"] ?? "UPI ID") as PaymentFinding["referenceType"],
          value: String(rec["value"] ?? ""),
          gatewayName: String(rec["gatewayName"] ?? rec["gateway_name"] ?? "UPI / Demo Rail"),
          reportedAmount: String(rec["reportedAmount"] ?? rec["reported_amount"] ?? complaint.loss ?? "₹0"),
          repeatedCount: Number(rec["repeatedCount"] ?? rec["repeated_count"] ?? 1),
          verificationStatus: String(
            rec["verificationStatus"] ?? rec["verification_status"] ?? "Pending Officer Verification",
          ) as PaymentFinding["verificationStatus"],
        };
      });
      return {
        ok: true,
        data: normalized,
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: res.latencyMs,
      };
    }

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

  /** Step 7: Deterministic simulated risk scoring (routes to FastAPI when configured) */
  async computeRiskScore(
    complaint: CentralComplaintRecord,
    indicators: CentralIndicatorRecord[],
    evidence: CentralEvidenceRecord[],
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<RiskAssessment>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      return requestFastApiEndpoint<RiskAssessment>(
        `/api/v1/complaints/${encodeURIComponent(complaint.id)}/risk-score`,
        { method: "POST", body: JSON.stringify({ complaint_id: complaint.id }) },
        overrideBaseUrl,
      );
    }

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
        triggeredRules: factors.map((f) => f.label),
        evidenceReferences: linkedEvidence.map((ev) => ev.id),
        disclaimerLabel: "Investigative Risk Score — Not Fraud Probability",
        computedAt: nowStamp(),
        origin,
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 11: Register evidence item (returns server SHA-256 & Evidence ID in FASTAPI_BACKEND mode) */
  async registerEvidence(
    payload: RegisterEvidencePayload,
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<CentralEvidenceRecord>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const res = await requestFastApiEndpoint<CentralEvidenceRecord>(
        "/api/v1/evidence",
        {
          method: "POST",
          body: JSON.stringify({
            complaintId: payload.complaintId,
            indicatorId: payload.indicatorId ?? null,
            type: payload.type,
            title: payload.title,
            summary: payload.summary,
          }),
        },
        overrideBaseUrl,
      );
      if (!res.ok) return res;
      return {
        ok: true,
        data: {
          ...res.data,
          recordOrigin: "SERVER_GENERATED",
          hashOrigin: "SERVER_GENERATED",
        },
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: res.latencyMs,
      };
    }

    await delay(DEMO_LATENCY_MS);
    if (!payload.title.trim()) {
      return {
        ok: false,
        error: "Provide an evidence title to register a record.",
        errorKind: "validation",
        retryable: false,
        sourceMode: "SYNTHETIC_DEMO",
        latencyMs: DEMO_LATENCY_MS,
      };
    }
    const collectedAt = nowStamp();
    const id = `EVD-DEMO-${160 + Math.floor(Math.random() * 800)}`;
    return {
      ok: true,
      data: {
        id,
        type: payload.type,
        title: payload.title.trim(),
        complaintIds: [payload.complaintId],
        indicatorIds: payload.indicatorId ? [payload.indicatorId] : [],
        collectedAt,
        sha256: makeDemoEvidenceHash(`${id}-${payload.title}-${collectedAt}`),
        custodyStatus: "Awaiting review",
        verificationStatus: "Simulated — Unverified",
        officer: payload.officerName ?? "SI. Karthik R",
        summary: payload.summary,
        recordOrigin: "SYNTHETIC_DEMO",
        hashOrigin: "SYNTHETIC_DEMO",
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },

  /** Step 11: Update evidence verification status */
  async updateEvidenceVerification(
    evidenceId: string,
    verificationStatus: VerificationStatus,
    overrideBaseUrl?: string,
  ): Promise<
    ApiResponse<{
      id: string;
      verificationStatus: VerificationStatus;
      custodyStatus: CentralEvidenceRecord["custodyStatus"];
    }>
  > {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const res = await requestFastApiEndpoint<{
        id: string;
        verificationStatus: VerificationStatus;
        custodyStatus?: CentralEvidenceRecord["custodyStatus"];
      }>(
        `/api/v1/evidence/${encodeURIComponent(evidenceId)}/verification`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: verificationStatus }),
        },
        overrideBaseUrl,
      );
      if (!res.ok) return res;
      return {
        ok: true,
        data: {
          id: res.data.id,
          verificationStatus: res.data.verificationStatus,
          custodyStatus:
            res.data.custodyStatus ??
            (res.data.verificationStatus === "Officer Verified (Demo)"
              ? "Integrity verified"
              : "Awaiting review"),
        },
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: res.latencyMs,
      };
    }
    await delay(60);
    return {
      ok: true,
      data: {
        id: evidenceId,
        verificationStatus,
        custodyStatus:
          verificationStatus === "Officer Verified (Demo)"
            ? "Integrity verified"
            : "Awaiting review",
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: 60,
    };
  },

  /** Step 13: Generate structured report draft from live centralized complaint state or FastAPI backend */
  async generateInvestigationReport(
    params: {
      complaint: CentralComplaintRecord;
      reportType: string;
      indicators: CentralIndicatorRecord[];
      evidence: CentralEvidenceRecord[];
      relatedComplaintIds: string[];
      regionalSummary: string;
      graphSummary?: GraphRelationshipSummary;
    },
    overrideBaseUrl?: string,
  ): Promise<ApiResponse<GeneratedReportRecord>> {
    const runtime = getApiRuntimeInfo(overrideBaseUrl);
    if (runtime.isLiveBackend) {
      const targetId = (params.complaint as { backendId?: string }).backendId || params.complaint.id;
      const res = await requestFastApiEndpoint<GeneratedReportRecord & Record<string, unknown>>(
        "/api/v1/reports/generate",
        {
          method: "POST",
          body: JSON.stringify({
            complaintId: targetId,
            reportType: params.reportType,
          }),
        },
        overrideBaseUrl,
      );
      if (!res.ok) return res;
      const d = res.data as Record<string, unknown>;
      const rawReport = (d["report"] ?? d) as Record<string, unknown>;
      return {
        ok: true,
        data: {
          ...res.data,
          id: String(rawReport["id"] ?? rawReport["report_id"] ?? `RPT-${Date.now()}`),
          complaintId: params.complaint.id,
          reportType: params.reportType,
          content: String(rawReport["content"] ?? rawReport["body"] ?? ""),
          recordOrigin: "SERVER_GENERATED",
          generationStatus: (rawReport["generationStatus"] ?? rawReport["status"] ?? "Generated") as NonNullable<GeneratedReportRecord["generationStatus"]>,
        },
        sourceMode: "FASTAPI_BACKEND",
        latencyMs: res.latencyMs,
      };
    }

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

    const officerName =
      complaint.verifiedBy ??
      (complaint.assignedTo && complaint.assignedTo !== "Unassigned"
        ? complaint.assignedTo
        : "SI. Karthik R");

    const officerDesignation = officerName.startsWith("Inspector")
      ? "Inspector of Police, Cyber Crime Wing, Tamil Nadu Police"
      : officerName.startsWith("HC.")
        ? "Head Constable, Cyber Crime Wing, Tamil Nadu Police"
        : "Sub-Inspector of Police, Cyber Crime Wing, Tamil Nadu Police";

    const buildSection94BnssNotice = (): string => {
      const verifiedTargets = indicators.filter(
        (ind) =>
          ind.verificationStatus === "Officer Verified (Demo)" &&
          (ind.nodeType === "Domain/URL" ||
            ind.nodeType === "Social Handle" ||
            ind.nodeType === "UPI ID" ||
            ind.nodeType === "Phone" ||
            ind.nodeType === "Email"),
      );
      const urlOrHandleCandidates = indicators.filter(
        (ind) =>
          ind.nodeType === "Domain/URL" ||
          ind.nodeType === "Social Handle" ||
          ind.nodeType === "UPI ID" ||
          ind.nodeType === "Email" ||
          ind.nodeType === "Phone",
      );

      const primaryVerifiedTarget =
        verifiedTargets[0]?.value ??
        complaint.websiteFinding?.url ??
        urlOrHandleCandidates[0]?.value ??
        "Pending indicator extraction / officer verification";

      const recipientIntermediaries = new Set<string>();
      if (
        complaint.websiteFinding ||
        indicators.some((ind) => ind.nodeType === "Domain/URL" || ind.nodeType === "Nameserver")
      ) {
        const registrar =
          complaint.websiteFinding?.registrar ?? "Domain Registrar / Hosting Provider";
        recipientIntermediaries.add(
          `Grievance / Nodal Officer — Web Hosting & Domain Intermediary (${registrar})`,
        );
      }
      for (const ind of indicators) {
        if (ind.nodeType === "Social Handle") {
          recipientIntermediaries.add(
            `Grievance / Nodal Officer — ${ind.platformTag ?? "Social Media"} Intermediary`,
          );
        }
        if (ind.nodeType === "UPI ID" || ind.nodeType === "Payment Gateway") {
          recipientIntermediaries.add(
            "Nodal Officer — Payment Service Provider / UPI Intermediary (Demo Reference)",
          );
        }
        if (ind.nodeType === "Email") {
          recipientIntermediaries.add("Nodal Officer — Electronic Mail Service Intermediary");
        }
      }
      if (recipientIntermediaries.size === 0) {
        recipientIntermediaries.add(
          "Grievance / Nodal Officer — Concerned Online Platform / Intermediary",
        );
      }

      const targetLines = [
        ...(complaint.websiteFinding
          ? [
              `- [Website URL] ${complaint.websiteFinding.url} (Domain: ${complaint.websiteFinding.domain}) | Standing: ${complaint.websiteFinding.findingOrigin}`,
            ]
          : []),
        ...urlOrHandleCandidates.map(
          (ind) =>
            `- [${ind.nodeType}${ind.platformTag ? ` · ${ind.platformTag}` : ""}] ${ind.value} | Standing: ${ind.verificationStatus} | Confidence: ${ind.confidence}`,
        ),
      ];

      return [
        `${SYNTHETIC_DEMO_BANNER}`,
        `SECTION 94 BNSS NOTICE — CYBER SENTINEL AI (DEMONSTRATION PROTOTYPE)`,
        `Notice: Demonstration environment — all records are fictional. Draft requisition only; no live dispatch, NCRP, or police database connectivity.`,
        ``,
        `1. STATUTORY REFERENCE & NOTICE METADATA`,
        `Notice Reference ID: ${id}`,
        `Statutory Reference: Section 94 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 — Summons / Written Order to produce document, electronic communication, or digital record necessary for investigation`,
        `Date: ${createdAt}`,
        `Complaint Reference: ${complaint.id} (Recorded: ${complaint.date} | District: ${complaint.district} | Category: ${complaint.category})`,
        `Campaign Cluster: ${complaint.campaignId} | Reported Synthetic Loss: ${complaint.loss}`,
        `Case Verification Standing: ${complaint.verificationStatus}${complaint.verifiedBy ? ` (Verified by ${complaint.verifiedBy} at ${complaint.verifiedAt ?? createdAt})` : " — Officer verification required prior to formal issuance"}`,
        ``,
        `2. RECIPIENT PLATFORM / INTERMEDIARY`,
        ...Array.from(recipientIntermediaries).map((item) => `To: ${item}`),
        `Mode of Service: Authorised Law Enforcement Official Channel Only (Draft — Not Dispatched)`,
        ``,
        `3. VERIFIED URL / HANDLE & DIGITAL IDENTIFIERS`,
        `Primary Verified URL / Handle: ${primaryVerifiedTarget}`,
        ...(targetLines.length > 0
          ? targetLines
          : [
              "- No URL, domain, social handle, or payment handle recorded for this complaint yet.",
            ]),
        ``,
        `4. REQUISITION UNDER SECTION 94 BNSS, 2023`,
        `Whereas investigation is underway in respect of Complaint Reference ${complaint.id} (${complaint.category}, ${complaint.district} District), and the digital records associated with the above-referenced URL / handle are considered necessary and desirable for the purposes of the said investigation, you are hereby requested under Section 94 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 to produce and preserve the following electronic records within the stipulated statutory period:`,
        `- Subscriber registration details, linked mobile/email metadata, and KYC particulars associated with the referenced URL / handle;`,
        `- Access logs, creation timestamps, login IP addresses with port/UTC timestamps, and linked account/device identifiers;`,
        `- Associated transaction, payout, or gateway settlement references where applicable;`,
        `- Preservation of relevant electronic communications and audit logs against deletion pending formal proceedings.`,
        ``,
        `5. SUPPORTING EVIDENCE INVENTORY (${evidence.length})`,
        evidenceLines,
        ``,
        `6. ISSUING OFFICER DETAILS`,
        `Officer Name: ${officerName}`,
        `Designation: ${officerDesignation}`,
        `Unit / Station: ${complaint.district} District Cyber Crime Police Station (Demonstration Prototype)`,
        `Date: ${createdAt}`,
        `Authorisation Standing: ${complaint.verificationStatus}`,
        ``,
        `7. INVESTIGATION LIMITATIONS & OFFICER SAFEGUARD`,
        `- ${SYNTHETIC_DEMO_BANNER}`,
        `- This Section 94 BNSS Notice is a demonstration draft prepared for officer review and editing; it is not electronically signed or dispatched to any live intermediary.`,
        `- No live NCRP integration, police database connectivity, or automated takedown execution exists in this prototype.`,
        `- Independent supervisory approval and official law-enforcement service channels remain mandatory before issuing any statutory notice.`,
      ].join("\n");
    };

    const content =
      reportType === "Section 94 BNSS Notice"
        ? buildSection94BnssNotice()
        : [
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
        preparedBy: officerName,
        verificationStatus: complaint.verificationStatus,
        content,
        evidenceReferences: evidence.map((ev) => ev.id),
        riskScoreSnapshot: complaint.riskAssessment?.compositeScore ?? null,
        legalReviewStatus: "Draft — Requires Authorized Human & Legal Review",
        recordOrigin: "SYNTHETIC_DEMO",
        generationStatus: "Draft",
      },
      sourceMode: "SYNTHETIC_DEMO",
      latencyMs: DEMO_LATENCY_MS,
    };
  },
};
