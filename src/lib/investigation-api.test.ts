import * as XLSX from "xlsx";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createInitialInvestigationDataset,
  normalizeVerificationStatus,
  summarizeDashboardMetrics,
  SYNTHETIC_DEMO_BANNER,
} from "@/lib/investigation-model";
import {
  API_ENDPOINT_CONTRACTS,
  DEMO_OFFICER_PROFILES,
  extractIndicatorsFromText,
  getApiAccessToken,
  getApiRuntimeInfo,
  investigationApi,
  mapApiErrorToUiState,
  requestFastApiEndpoint,
  setApiAccessToken,
  setApiUnauthorizedHandler,
} from "@/lib/investigation-api";
import { shouldBlockProtectedRoute } from "@/components/cyber-sentinel/auth-context";
import {
  parseSpreadsheetBuffer,
  SAMPLE_SYNTHETIC_CSV,
  suggestColumnMapping,
  validateAndDeduplicateImportRows,
} from "@/lib/complaint-importer";
import {
  clearPersistedInvestigationState,
  INVESTIGATION_STORAGE_KEY,
  loadPersistedInvestigationState,
  savePersistedInvestigationState,
} from "@/lib/investigation-storage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("Centralized investigation data model & separated API layer", () => {
  it("maintains unique complaint IDs and valid indicator-to-complaint & evidence links", () => {
    const dataset = createInitialInvestigationDataset();
    const ids = dataset.complaints.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(10);

    const complaintSet = new Set(ids);
    const evidenceSet = new Set(dataset.evidence.map((e) => e.id));

    for (const indicator of dataset.indicators) {
      expect(indicator.sourceComplaintIds.length).toBeGreaterThan(0);
      for (const cid of indicator.sourceComplaintIds) {
        expect(complaintSet.has(cid)).toBe(true);
      }
      for (const eid of indicator.evidenceIds) {
        expect(evidenceSet.has(eid)).toBe(true);
      }
    }
  });

  it("extracts UPI, phone, domain, and email indicators without duplicates", () => {
    const found = extractIndicatorsFromText({
      narrative:
        "Victim contacted by +91 98400 11223 to pay demo.sender@upi.invalid via portal-review.example.net and analyst@example.invalid.",
      upiId: "demo.sender@upi.invalid",
    });
    const values = found.map((item) => item.value.toLowerCase());
    expect(values.filter((v) => v === "demo.sender@upi.invalid")).toHaveLength(1);
    expect(
      found.some((item) => item.nodeType === "Phone" && item.value === "+91 98400 11223"),
    ).toBe(true);
    expect(
      found.some(
        (item) => item.nodeType === "Domain/URL" && item.value === "portal-review.example.net",
      ),
    ).toBe(true);
    expect(
      found.some((item) => item.nodeType === "Email" && item.value === "analyst@example.invalid"),
    ).toBe(true);
  });

  it("validates complaint drafts and reports validation and simulated service errors", async () => {
    const missingResult = await investigationApi.validateComplaintDraft({
      district: "Chennai",
      category: "Investment fraud",
      lossNumeric: 50000,
      narrative: "too short",
    });
    expect(missingResult.ok).toBe(false);

    const badExt = await investigationApi.validateComplaintDraft({
      district: "Chennai",
      category: "Investment fraud",
      lossNumeric: 50000,
      narrative: "Valid synthetic complaint narrative with enough detail.",
      sourceFileName: "payload.exe",
    });
    expect(badExt.ok).toBe(false);

    const simError = await investigationApi.validateComplaintDraft({
      district: "Chennai",
      category: "Investment fraud",
      lossNumeric: 50000,
      narrative: "Valid synthetic complaint narrative with enough detail.",
      simulateError: true,
    });
    expect(simError.ok).toBe(false);

    const okResult = await investigationApi.validateComplaintDraft({
      district: "Madurai",
      category: "Investment approach",
      lossNumeric: 275000,
      narrative:
        "Synthetic victim sent funds to demo.sender@upi.invalid after visiting portal-review.example.net.",
    });
    expect(okResult.ok).toBe(true);
    expect(okResult.sourceMode).toBe("SYNTHETIC_DEMO");
    if (okResult.ok) {
      expect(okResult.data.extractedPreview.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("returns simulated provenance across website, correlation, risk, and enriched report APIs", async () => {
    const dataset = createInitialInvestigationDataset();
    const sample = dataset.complaints[0];
    expect(sample).toBeDefined();
    if (!sample) return;

    const webErr = await investigationApi.runWebsiteInvestigation("https://example.net", true);
    expect(webErr.ok).toBe(false);

    const webOk = await investigationApi.runWebsiteInvestigation(
      "https://portal-review.example.net",
    );
    expect(webOk.ok).toBe(true);
    if (webOk.ok) {
      expect(webOk.data.findingOrigin).toBe("Simulated — Unverified");
    }

    const corr = await investigationApi.runIntelligenceCorrelation(sample, dataset.indicators);
    expect(corr.ok).toBe(true);
    if (corr.ok) {
      expect(corr.data.complaintId).toBe(sample.id);
    }

    const risk = await investigationApi.computeRiskScore(
      sample,
      dataset.indicators,
      dataset.evidence,
    );
    expect(risk.ok).toBe(true);
    if (risk.ok) {
      expect(risk.data.compositeScore).toBeGreaterThan(0);
      expect(risk.data.compositeScore).toBeLessThanOrEqual(100);
    }

    const report = await investigationApi.generateInvestigationReport({
      complaint: sample,
      reportType: "Investigation report",
      indicators: dataset.indicators.filter((i) => i.sourceComplaintIds.includes(sample.id)),
      evidence: dataset.evidence.filter((e) => e.complaintIds.includes(sample.id)),
      relatedComplaintIds: corr.ok ? corr.data.relatedComplaintIds : [],
      regionalSummary: "Demo regional check",
      graphSummary: {
        fraudNetworkSummary: "5 edges linking shared UPI hub",
        behaviouralSimilaritySummary: "CL-103 ↔ CL-117 (score 87/100)",
        intelligenceNetworkSummary: "State & Inter-State simulated PSI tier",
      },
    });
    expect(report.ok).toBe(true);
    if (report.ok) {
      expect(report.data.content).toContain(SYNTHETIC_DEMO_BANNER);
      expect(report.data.content).toContain(sample.id);
      expect(report.data.content).toContain("GRAPH RELATIONSHIP SUMMARY");
      expect(report.data.content).toContain("INVESTIGATION LIMITATIONS");
      expect(report.data.content).toContain("No live NCRP or police database connectivity");
    }
  });

  it("distinguishes explicit Mock Synthetic mode vs configured VITE_API_BASE_URL FastAPI mode", async () => {
    const demoRuntime = getApiRuntimeInfo("");
    expect(demoRuntime.mode).toBe("SYNTHETIC_DEMO");
    expect(demoRuntime.isLiveBackend).toBe(false);

    const fastApiRuntime = getApiRuntimeInfo("https://api.cyber-sentinel.local/");
    expect(fastApiRuntime.mode).toBe("FASTAPI_BACKEND");
    expect(fastApiRuntime.apiBaseUrl).toBe("https://api.cyber-sentinel.local");
    expect(fastApiRuntime.isLiveBackend).toBe(true);

    const blockedCall = await requestFastApiEndpoint("/api/v1/complaints", { method: "GET" }, "");
    expect(blockedCall.ok).toBe(false);
    expect(blockedCall.sourceMode).toBe("SYNTHETIC_DEMO");
  });

  it("keeps Dashboard and District Analytics totals aligned from the single centralized dataset", () => {
    const dataset = createInitialInvestigationDataset();
    const summary = summarizeDashboardMetrics(dataset);

    expect(summary.totalComplaints).toBe(10);
    expect(summary.totalLossFormatted).toBe("₹23.3 L");
    expect(summary.newTodayCount).toBe(2);
    expect(summary.suspiciousWebsitesCount).toBe(2);

    const districtComplaintSum = summary.districtSummaries.reduce(
      (acc, d) => acc + d.complaints,
      0,
    );
    const districtLossSum = summary.districtSummaries.reduce((acc, d) => acc + d.lossNumeric, 0);
    expect(districtComplaintSum).toBe(summary.totalComplaints);
    expect(districtLossSum).toBe(summary.totalLossNumeric);
  });

  it("generates a Section 94 BNSS Notice draft with all required statutory and officer fields", async () => {
    const dataset = createInitialInvestigationDataset();
    const sample = dataset.complaints[0]!;
    const notice = await investigationApi.generateInvestigationReport({
      complaint: sample,
      reportType: "Section 94 BNSS Notice",
      indicators: dataset.indicators.filter((i) => i.sourceComplaintIds.includes(sample.id)),
      evidence: dataset.evidence.filter((e) => e.complaintIds.includes(sample.id)),
      relatedComplaintIds: ["DEMO-CC-0482", "DEMO-CC-0483"],
      regionalSummary: "Demo regional check",
    });

    expect(notice.ok).toBe(true);
    if (notice.ok) {
      expect(notice.data.reportType).toBe("Section 94 BNSS Notice");
      expect(notice.data.content).toContain("SECTION 94 BNSS NOTICE");
      expect(notice.data.content).toContain(
        "Section 94 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023",
      );
      expect(notice.data.content).toContain(`Complaint Reference: ${sample.id}`);
      expect(notice.data.content).toContain("Primary Verified URL / Handle:");
      expect(notice.data.content).toContain("RECIPIENT PLATFORM / INTERMEDIARY");
      expect(notice.data.content).toContain("Officer Name:");
      expect(notice.data.content).toContain("Designation:");
      expect(notice.data.content).toContain(`Date: ${notice.data.createdAt}`);
    }
  });
});

describe("CSV & XLSX synthetic complaint import parser, mapping, validation & duplicate detection", () => {
  it("parses CSV files, maps columns, separates valid/duplicate/invalid rows accurately", () => {
    const dataset = createInitialInvestigationDataset();
    const buffer = new TextEncoder().encode(SAMPLE_SYNTHETIC_CSV).buffer;
    const parsed = parseSpreadsheetBuffer("synthetic-demo-complaints.csv", buffer);

    expect(parsed.fileFormat).toBe("csv");
    expect(parsed.rows).toHaveLength(4);

    const mapping = suggestColumnMapping(parsed.headers);
    expect(mapping.district).toBe("ReportingDistrict");
    expect(mapping.category).toBe("ScamCategory");
    expect(mapping.lossNumeric).toBe("LossINR");
    expect(mapping.narrative).toBe("CaseSummary");

    const preview = validateAndDeduplicateImportRows({
      rows: parsed.rows,
      mapping,
      existingComplaints: dataset.complaints,
      fileName: parsed.fileName,
    });

    expect(preview.totalRows).toBe(4);
    expect(preview.validCount).toBe(2);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.invalidCount).toBe(1);
    expect(preview.validDrafts.map((d) => d.requestedId)).toEqual(["DEMO-CC-0495", "DEMO-CC-0496"]);
  });

  it("parses real binary XLSX workbooks and detects intra-file duplicates", () => {
    const dataset = createInitialInvestigationDataset();
    const sheetData = [
      ["Ref", "District", "Category", "Amount", "Details", "UPI"],
      [
        "DEMO-CC-0497",
        "Chennai",
        "Investment scam",
        "125000",
        "Fictional XLSX complaint row describing unverified UPI transfer.",
        "demo.sender@upi.invalid",
      ],
      [
        "DEMO-CC-0497",
        "Chennai",
        "Investment scam",
        "125000",
        "Duplicate Ref inside the same XLSX workbook.",
        "demo.sender@upi.invalid",
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Complaints");
    const uint8 = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const parsed = parseSpreadsheetBuffer("batch-upload.xlsx", uint8);
    expect(parsed.fileFormat).toBe("xlsx");
    expect(parsed.sheetName).toBe("Complaints");
    expect(parsed.rows).toHaveLength(2);

    const mapping = suggestColumnMapping(parsed.headers);
    const preview = validateAndDeduplicateImportRows({
      rows: parsed.rows,
      mapping,
      existingComplaints: dataset.complaints,
      fileName: parsed.fileName,
    });

    expect(preview.validCount).toBe(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.invalidCount).toBe(0);
  });
});

describe("Local demonstration persistence layer (localStorage)", () => {
  it("saves, reloads, deduplicates, strips forbidden PII keys, and clears state cleanly", () => {
    const storage = createMemoryStorage();
    const dataset = createInitialInvestigationDataset();

    // Inject duplicate complaint and a forbidden PII key to verify sanitizer
    const dirtyDataset = {
      ...dataset,
      complaints: [
        {
          ...dataset.complaints[0]!,
          ...({ victimName: "ShouldBeStripped", aadhaar: "0000-0000-0000" } as Record<
            string,
            unknown
          >),
        },
        dataset.complaints[0]!, // duplicate ID
        ...dataset.complaints.slice(1),
      ],
    };

    const saveRes = savePersistedInvestigationState(
      {
        dataset: dirtyDataset,
        activeComplaintId: "DEMO-CC-0482",
        activeIndicatorId: "ind-phone-01",
      },
      storage,
    );
    expect(saveRes.ok).toBe(true);

    const rawStored = storage.getItem(INVESTIGATION_STORAGE_KEY) ?? "";
    expect(rawStored).not.toContain("ShouldBeStripped");
    expect(rawStored).not.toContain("0000-0000-0000");

    const loaded = loadPersistedInvestigationState(storage);
    expect(loaded).not.toBeNull();
    expect(loaded?.activeComplaintId).toBe("DEMO-CC-0482");
    expect(loaded?.activeIndicatorId).toBe("ind-phone-01");
    expect(loaded?.dataset.complaints).toHaveLength(dataset.complaints.length);

    expect(normalizeVerificationStatus("Simulated · Unverified")).toBe("Simulated — Unverified");
    expect(normalizeVerificationStatus("Pending Officer Review")).toBe("Pending Officer Review");
    expect(normalizeVerificationStatus("Needs Review")).toBe("Needs Review");
    expect(normalizeVerificationStatus("Rejected")).toBe("Rejected");

    expect(clearPersistedInvestigationState(storage)).toBe(true);
    expect(loadPersistedInvestigationState(storage)).toBeNull();
  });
});

describe("Frontend backend readiness: contracts, auth gate, error handling & provenance", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    setApiAccessToken(null);
    setApiUnauthorizedHandler(null);
  });

  it("exposes all four required demonstration officer profiles and full endpoint contracts", () => {
    const names = DEMO_OFFICER_PROFILES.map((p) => p.name);
    expect(names).toEqual([
      "SI. Karthik R",
      "Inspector Divya S",
      "Inspector Arjun M",
      "SI. Priya N",
    ]);

    const paths = API_ENDPOINT_CONTRACTS.map((c) => `${c.method} ${c.path}`);
    expect(paths).toContain("GET /api/v1/health");
    expect(paths).toContain("POST /api/v1/auth/login");
    expect(paths).toContain("POST /api/v1/evidence");
    expect(paths).toContain("PATCH /api/v1/evidence/{id}/verification");
    expect(paths).toContain("POST /api/v1/reports/generate");
    expect(API_ENDPOINT_CONTRACTS.length).toBeGreaterThanOrEqual(20);
  });

  it("blocks unauthenticated users on protected investigation screens and allows public auth routes", () => {
    expect(
      shouldBlockProtectedRoute({
        runtimeMode: "FASTAPI_BACKEND",
        isAuthenticated: false,
        screenId: "dashboard",
      }),
    ).toBe(true);
    expect(
      shouldBlockProtectedRoute({
        runtimeMode: "FASTAPI_BACKEND",
        isAuthenticated: false,
        screenId: "evidence-management",
      }),
    ).toBe(true);
    expect(
      shouldBlockProtectedRoute({
        runtimeMode: "FASTAPI_BACKEND",
        isAuthenticated: true,
        screenId: "evidence-management",
      }),
    ).toBe(false);
    expect(
      shouldBlockProtectedRoute({
        runtimeMode: "FASTAPI_BACKEND",
        isAuthenticated: false,
        screenId: "login",
      }),
    ).toBe(false);
    expect(
      shouldBlockProtectedRoute({
        runtimeMode: "SYNTHETIC_DEMO",
        isAuthenticated: false,
        screenId: "reports",
      }),
    ).toBe(true);
  });

  it("rejects non-HTTP protocols in VITE_API_BASE_URL and maps all error kinds to UI states", () => {
    const badProtocol = getApiRuntimeInfo("javascript:alert(1)");
    expect(badProtocol.mode).toBe("SYNTHETIC_DEMO");
    expect(badProtocol.isLiveBackend).toBe(false);

    expect(mapApiErrorToUiState("unauthorized")).toBe("unauthorized");
    expect(mapApiErrorToUiState("timeout")).toBe("timeout");
    expect(mapApiErrorToUiState("server_unavailable")).toBe("server_unavailable");
    expect(mapApiErrorToUiState("validation")).toBe("error");
  });

  it("handles HTTP 401, 503, and timeout in FastAPI mode without silently falling back to mock data", async () => {
    const onUnauthorized = vi.fn();
    setApiUnauthorizedHandler(onUnauthorized);
    setApiAccessToken("ephemeral-test-token");

    // 401 Unauthorized clears in-memory token and invokes handler
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Token expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    const res401 = await requestFastApiEndpoint(
      "/api/v1/evidence",
      { method: "GET" },
      "https://api.cyber-sentinel.local",
    );
    expect(res401.ok).toBe(false);
    if (!res401.ok) {
      expect(res401.errorKind).toBe("unauthorized");
      expect(res401.httpStatus).toBe(401);
      expect(res401.error).toContain("Token expired");
    }
    expect(getApiAccessToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    // 503 Server Unavailable returns typed error without mock substitution
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Database pool warming" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    const res503 = await requestFastApiEndpoint(
      "/api/v1/reports",
      { method: "POST" },
      "https://api.cyber-sentinel.local",
    );
    expect(res503.ok).toBe(false);
    if (!res503.ok) {
      expect(res503.errorKind).toBe("server_unavailable");
      expect(res503.retryable).toBe(true);
    }

    // AbortError maps cleanly to timeout
    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortErr));
    const resTimeout = await requestFastApiEndpoint(
      "/api/v1/health",
      { method: "GET" },
      "https://api.cyber-sentinel.local",
    );
    expect(resTimeout.ok).toBe(false);
    if (!resTimeout.ok) {
      expect(resTimeout.errorKind).toBe("timeout");
      expect(resTimeout.retryable).toBe(true);
    }
  });

  it("tags synthetic evidence & reports with SYNTHETIC_DEMO provenance while supporting SERVER_GENERATED fields", async () => {
    const evRes = await investigationApi.registerEvidence({
      complaintId: "DEMO-CC-0481",
      type: "Bank statement annexure",
      title: "Synthetic Bank Extract",
      summary: "Demo custody test",
      officerName: "Inspector Divya S",
    });
    expect(evRes.ok).toBe(true);
    if (evRes.ok) {
      expect(evRes.data.recordOrigin).toBe("SYNTHETIC_DEMO");
      expect(evRes.data.hashOrigin).toBe("SYNTHETIC_DEMO");
      expect(evRes.data.sha256.length).toBeGreaterThanOrEqual(12);
      expect(evRes.data.officer).toBe("Inspector Divya S");
    }

    // Verify FastAPI mode preserves server-generated Evidence ID and SHA-256 hash provenance
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            id: "EVD-SRV-9001",
            type: "Bank statement annexure",
            title: "Server Hashed Bank Extract",
            complaintIds: ["DEMO-CC-0481"],
            indicatorIds: [],
            collectedAt: "2026-12-04 10:00",
            sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            custodyStatus: "Integrity verified",
            verificationStatus: "Officer Verified (Demo)",
            officer: "Inspector Divya S",
            summary: "Server stored artifact",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const srvEvRes = await investigationApi.registerEvidence(
      {
        complaintId: "DEMO-CC-0481",
        type: "Bank statement annexure",
        title: "Server Hashed Bank Extract",
        summary: "Server stored artifact",
        officerName: "Inspector Divya S",
      },
      "https://api.cyber-sentinel.local",
    );
    expect(srvEvRes.ok).toBe(true);
    if (srvEvRes.ok) {
      expect(srvEvRes.data.id).toBe("EVD-SRV-9001");
      expect(srvEvRes.data.recordOrigin).toBe("SERVER_GENERATED");
      expect(srvEvRes.data.hashOrigin).toBe("SERVER_GENERATED");
      expect(srvEvRes.data.sha256).toHaveLength(64);
    }

    const dataset = createInitialInvestigationDataset();
    const repRes = await investigationApi.generateInvestigationReport({
      complaint: dataset.complaints[0]!,
      reportType: "Section 94 BNSS Notice",
      indicators: [],
      evidence: [],
      relatedComplaintIds: [],
      regionalSummary: "Demo check",
    });
    expect(repRes.ok).toBe(true);
    if (repRes.ok) {
      expect(repRes.data.recordOrigin).toBe("SYNTHETIC_DEMO");
      expect(repRes.data.generationStatus).toBe("Draft");
    }
  });
});
