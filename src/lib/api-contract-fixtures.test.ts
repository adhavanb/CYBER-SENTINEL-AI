import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getApiAccessToken,
  investigationApi,
  requestFastApiEndpoint,
  setApiAccessToken,
  setApiUnauthorizedHandler,
} from "@/lib/investigation-api";
import {
  createEmptyInvestigationDataset,
  createInitialInvestigationDataset,
} from "@/lib/investigation-model";
import { apiContractFixtures, TEST_FASTAPI_ORIGIN } from "@/lib/api-contract-fixtures";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("Frontend-to-FastAPI deterministic contract fixture tests (Task 10)", () => {
  afterEach(() => {
    setApiAccessToken(null);
    setApiUnauthorizedHandler(null);
    vi.unstubAllGlobals();
  });

  it("1. handles valid backend responses across health, auth, complaint creation, website sandbox, evidence, and reports", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/v1/health")) return jsonResponse(apiContractFixtures.validHealth);
        if (url.endsWith("/api/v1/auth/login")) return jsonResponse(apiContractFixtures.validLogin);
        if (url.endsWith("/api/v1/complaints"))
          return jsonResponse(apiContractFixtures.validComplaint, 201);
        if (url.endsWith("/website-analysis"))
          return jsonResponse(apiContractFixtures.validWebsiteSafetyBlocked);
        if (url.endsWith("/api/v1/evidence"))
          return jsonResponse(apiContractFixtures.validEvidence, 201);
        if (url.endsWith("/api/v1/reports/generate"))
          return jsonResponse(apiContractFixtures.validReportBnss, 201);
        return jsonResponse({ detail: "Unexpected route" }, 404);
      }),
    );

    const health = await investigationApi.checkBackendHealth(TEST_FASTAPI_ORIGIN);
    expect(health.ok).toBe(true);
    if (health.ok) expect(health.sourceMode).toBe("FASTAPI_BACKEND");

    const login = await investigationApi.loginOfficer(
      { identifier: "karthik.r@tnpolice-demo.invalid", password: "fixture-password" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(login.ok).toBe(true);
    expect(getApiAccessToken()).toBe(apiContractFixtures.validLogin.access_token);

    const created = await investigationApi.createComplaint(
      {
        district: "Chennai",
        category: "Investment scam",
        lossNumeric: 210000,
        narrative: apiContractFixtures.validComplaint.narrative,
      },
      TEST_FASTAPI_ORIGIN,
    );
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.data.id).toBe("CC-2026-0901");
      expect(created.data.recordOrigin).toBe("SERVER_GENERATED");
    }

    const web = await investigationApi.runWebsiteInvestigation(
      "http://169.254.169.254/latest/meta-data/",
      false,
      TEST_FASTAPI_ORIGIN,
      "CC-2026-0901",
    );
    expect(web.ok).toBe(true);
    if (web.ok) {
      expect(web.data.inspectionStatus).toBe("safety_blocked");
      expect(web.data.investigationId).toBe("WEB-2026-0091");
    }

    const ev = await investigationApi.registerEvidence(
      {
        complaintId: "CC-2026-0901",
        type: "Web capture",
        title: "Sandbox PNG Capture (Fixture)",
        summary: "Test",
      },
      TEST_FASTAPI_ORIGIN,
    );
    expect(ev.ok).toBe(true);
    if (ev.ok) {
      expect(ev.data.recordOrigin).toBe("SERVER_GENERATED");
      expect(ev.data.hashOrigin).toBe("SERVER_GENERATED");
      expect(ev.data.sha256).toHaveLength(64);
    }

    const rpt = await investigationApi.generateInvestigationReport(
      {
        complaint: {
          ...apiContractFixtures.validComplaint,
          completedSteps: [...apiContractFixtures.validComplaint.completedSteps],
          officerNotes: [...apiContractFixtures.validComplaint.officerNotes],
          paymentFindings: [...apiContractFixtures.validComplaint.paymentFindings],
        },
        reportType: "Section 94 BNSS Notice",
        indicators: [],
        evidence: [],
        relatedComplaintIds: [],
        regionalSummary: "",
      },
      TEST_FASTAPI_ORIGIN,
    );
    expect(rpt.ok).toBe(true);
    if (rpt.ok) {
      expect(rpt.data.id).toBe("RPT-2026-0042");
      expect(rpt.data.legalReviewStatus).toContain("Requires Authorized Human & Legal Review");
    }
  });

  it("2. handles empty collection responses and empty HTTP body cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(jsonResponse(apiContractFixtures.emptyCollection)),
    );
    const emptyList = await requestFastApiEndpoint<{ items: unknown[]; total: number }>(
      "/api/v1/complaints",
      { method: "GET" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(emptyList.ok).toBe(true);
    if (emptyList.ok) {
      expect(emptyList.data.items).toEqual([]);
      expect(emptyList.data.total).toBe(0);
    }

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("", { status: 200 })));
    const emptyBody = await requestFastApiEndpoint(
      "/api/v1/health",
      { method: "GET" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(emptyBody.ok).toBe(false);
    if (!emptyBody.ok) {
      expect(emptyBody.errorKind).toBe("invalid_response");
      expect(emptyBody.sourceMode).toBe("FASTAPI_BACKEND");
    }
  });

  it("3. rejects responses with missing required fields (no silent fallback)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(jsonResponse(apiContractFixtures.missingFieldsLogin)),
    );
    const badLogin = await investigationApi.loginOfficer(
      { identifier: "karthik.r@tnpolice-demo.invalid", password: "fixture-password" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(badLogin.ok).toBe(false);
    if (!badLogin.ok) {
      expect(badLogin.errorKind).toBe("invalid_response");
      expect(badLogin.sourceMode).toBe("FASTAPI_BACKEND");
    }

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(jsonResponse(apiContractFixtures.missingFieldsComplaint, 201)),
    );
    const badComplaint = await investigationApi.createComplaint(
      {
        district: "Chennai",
        category: "Investment scam",
        lossNumeric: 1000,
        narrative: "Missing id fixture test narrative",
      },
      TEST_FASTAPI_ORIGIN,
    );
    expect(badComplaint.ok).toBe(false);
    if (!badComplaint.ok) {
      expect(badComplaint.errorKind).toBe("invalid_response");
    }
  });

  it("4. rejects malformed JSON and invalid primitive data types", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(apiContractFixtures.invalidJsonText, { status: 200 }))
        .mockResolvedValueOnce(
          new Response(apiContractFixtures.invalidNonObjectJson, {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        ),
    );

    const malformed = await requestFastApiEndpoint(
      "/api/v1/health",
      { method: "GET" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) expect(malformed.errorKind).toBe("invalid_response");

    const wrongType = await requestFastApiEndpoint(
      "/api/v1/health",
      { method: "GET" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(wrongType.ok).toBe(false);
    if (!wrongType.ok) expect(wrongType.errorKind).toBe("invalid_response");
  });

  it("5-10. handles HTTP 401, 403, 404, 422, 429, and 500 without silent mock substitution", async () => {
    const onUnauthorized = vi.fn();
    setApiUnauthorizedHandler(onUnauthorized);
    setApiAccessToken("active-session-token");

    const cases = [
      {
        status: 401,
        body: apiContractFixtures.error401,
        expectedKind: "unauthorized",
        retryable: false,
      },
      {
        status: 403,
        body: apiContractFixtures.error403,
        expectedKind: "unauthorized",
        retryable: false,
      },
      {
        status: 404,
        body: apiContractFixtures.error404,
        expectedKind: "not_found",
        retryable: false,
      },
      {
        status: 422,
        body: apiContractFixtures.error422,
        expectedKind: "validation",
        retryable: false,
      },
      {
        status: 429,
        body: apiContractFixtures.error429,
        expectedKind: "rate_limited",
        retryable: true,
        headers: { "Retry-After": "60" },
      },
      {
        status: 500,
        body: apiContractFixtures.error500,
        expectedKind: "server_unavailable",
        retryable: true,
      },
    ] as const;

    for (const c of cases) {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(jsonResponse(c.body, c.status, "headers" in c ? c.headers : {})),
      );
      const res = await requestFastApiEndpoint(
        "/api/v1/complaints",
        { method: "GET" },
        TEST_FASTAPI_ORIGIN,
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.httpStatus).toBe(c.status);
        expect(res.errorKind).toBe(c.expectedKind);
        expect(res.retryable).toBe(c.retryable);
        expect(res.sourceMode).toBe("FASTAPI_BACKEND");
        expect(res.error).toContain(c.body.detail);
      }
    }

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(getApiAccessToken()).toBeNull();
  });

  it("11-12. handles network failures and AbortController timeouts cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch: ECONNREFUSED")),
    );
    const networkFail = await requestFastApiEndpoint(
      "/api/v1/complaints",
      { method: "GET" },
      TEST_FASTAPI_ORIGIN,
    );
    expect(networkFail.ok).toBe(false);
    if (!networkFail.ok) {
      expect(networkFail.errorKind).toBe("server_unavailable");
      expect(networkFail.retryable).toBe(true);
      expect(networkFail.sourceMode).toBe("FASTAPI_BACKEND");
    }

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(Object.assign(new Error("aborted"), { name: "AbortError" })),
    );
    const timeoutFail = await requestFastApiEndpoint(
      "/api/v1/complaints",
      { method: "GET" },
      TEST_FASTAPI_ORIGIN,
      1000,
    );
    expect(timeoutFail.ok).toBe(false);
    if (!timeoutFail.ok) {
      expect(timeoutFail.errorKind).toBe("timeout");
      expect(timeoutFail.retryable).toBe(true);
      expect(timeoutFail.sourceMode).toBe("FASTAPI_BACKEND");
    }
  });

  it("enforces strict SYNTHETIC_DEMO vs FASTAPI_BACKEND empty-state separation", () => {
    const emptyLive = createEmptyInvestigationDataset();
    const demo = createInitialInvestigationDataset();

    expect(emptyLive.complaints).toHaveLength(0);
    expect(emptyLive.indicators).toHaveLength(0);
    expect(emptyLive.evidence).toHaveLength(0);
    expect(emptyLive.reports).toHaveLength(0);
    expect(demo.complaints).toHaveLength(10);
    expect(demo.evidence.every((ev) => ev.recordOrigin !== "SERVER_GENERATED")).toBe(true);
  });
});
