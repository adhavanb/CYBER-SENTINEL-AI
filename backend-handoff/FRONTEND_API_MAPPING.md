# CYBER SENTINEL AI — Complete 21-Screen Inventory & Frontend-to-API Mapping

This document provides the complete inventory of all **21 primary operational screens** (and explicitly distinguishes them from the **10 auxiliary detail, profile, authentication, and system-error routes** that make up the **31 total registered routes** in `src/lib/cyber-sentinel-data.ts`).

---

## 1. Clarification: 21 Primary Screens vs. 31 Registered Routes

- **21 Primary Operational Screens** = `16` primary sidebar navigation screens (`primarySidebarSections` in `src/components/cyber-sentinel/app-shell.tsx`) + `5` secondary administration/analytics sidebar screens (`secondarySidebarItems`).
- **10 Auxiliary / Sub-Route / Auth / System Screens** = `complaint-details` (`/complaint-details/$id`), `indicator-details`, `officer-profile`, `notifications`, `login`, `forgot-password`, `reset-password`, `access-denied`, `not-found`, `server-error`.
- **Total Registered Routes**: `21 + 10 = 31` (`screenDefinitions.length === 31`).
- **Route Protection (`shouldBlockProtectedRoute`)**: All **25** non-public routes (21 primary + `complaint-details`, `indicator-details`, `officer-profile`, `notifications`) are gated behind `OfficerLoginScreen` when unauthenticated; only the **6** public routes (`login`, `forgot-password`, `reset-password`, `access-denied`, `not-found`, `server-error`) are accessible without authentication.

---

## 2. Complete 21 Primary Operational Screen Inventory

| # | Screen Name | Route | Main Component | Data Consumed | Required FastAPI Endpoints | Loading / Empty / Error / Retry States (Actual Integration) | Auth Req. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Dashboard** | `/` | `DashboardScreen` (`dashboard.tsx`) | `dataset.complaints`, `indicators`, `campaigns`, `summarizeDashboardMetrics()` | `GET /api/v1/complaints`, `GET /api/v1/indicators`, `GET /api/v1/health` | Top-bar `BackendConnectionIndicator` (Connecting / Disconnected / Auth Required + Retry); empty-safe zero KPIs in empty live state; **note**: needs initial `GET /api/v1/complaints` hydration hook when FastAPI is connected | Yes |
| 2 | **Complaint Management** | `/complaints` | `UnifiedComplaintManagementScreen` (`workflow-screens.tsx`) | `dataset.complaints`, filters (district, status, search) | `GET /api/v1/complaints` | Empty filter/list table state integrated; top-bar connection indicator + retry; **note**: server pagination/fetch loading state wired upon live hydration | Yes |
| 3 | **Upload Complaints** | `/upload-complaints` | `UnifiedUploadComplaintsScreen` + `BulkImportPanel` (`workflow-screens.tsx`, `bulk-import-panel.tsx`) | Draft intake form, CSV/XLSX parser, `validateDraft()`, `ingestValidatedComplaint()` | `POST /api/v1/complaints/validate`, `POST /api/v1/complaints`, `POST /api/v1/complaints/bulk-import` | **Full 8-state `StatusAlert`/`ApiStateBanner` integrated** (Loading, Success, Empty, Error, Retry, Timeout, Unauthorized, Server Unavailable) + error simulation toggle | Yes |
| 4 | **Investigation Workspace** | `/investigation-workspace` | `UnifiedInvestigationWorkspaceScreen` (`workflow-screens.tsx`) | `activeComplaint`, indicators, evidence, `runCorrelation()`, `recordOfficerVerification()` | `POST /api/v1/complaints/{id}/correlate`, `PATCH /api/v1/complaints/{id}/verification` | **Full 8-state `StatusAlert`/`ApiStateBanner` + Retry integrated**; empty-case guard; officer verification audit logging | Yes |
| 5 | **Extracted Indicators** | `/extracted-indicators` | `UnifiedExtractedIndicatorsScreen` (`workflow-screens.tsx`) | `dataset.indicators`, `activeComplaint`, `getEvidenceForIndicator()` | `GET /api/v1/indicators`, `PATCH /api/v1/indicators/{id}/verify` | Empty search/filter state integrated; evidence drawer on click; verification selector; **note**: async PATCH banner to be wired on live FastAPI hydration | Yes |
| 6 | **Website Investigation** | `/website-investigation` | `UnifiedWebsiteInvestigationScreen` (`workflow-screens.tsx`) | `activeComplaint.websiteFinding`, `runWebsiteReview()` | `POST /api/v1/complaints/{id}/website-analysis` | **Full 8-state `StatusAlert`/`ApiStateBanner` + Retry integrated** + distinct **Safety-Blocked** and **Unavailable** inspection banners + empty state | Yes |
| 7 | **Domain Intelligence** | `/domain-intelligence` | `DomainIntelligence` (`screen-pages.tsx`) | Domain/URL & passive DNS findings from centralized dataset | `GET /api/v1/indicators?node_type=Domain/URL` | Empty-state fallback for missing domain snapshots; top-bar connection indicator | Yes |
| 8 | **Payment Analysis** | `/payment-analysis` | `UnifiedPaymentAnalysisScreen` (`workflow-screens.tsx`) | `activeComplaint.paymentFindings`, `runPaymentReview()` | `POST /api/v1/complaints/{id}/payment-analysis` | **Full 8-state `StatusAlert`/`ApiStateBanner` + Retry integrated** + empty findings state | Yes |
| 9 | **Fraud Network Graph** | `/fraud-network` | `InteractiveFraudNetwork` (`interactive-network.tsx`) | `dataset.fraudNodes`, `fraudEdges`, `campaigns`, `evidence` | `GET /api/v1/graphs/fraud-network`, `GET /api/v1/evidence` | Empty filter state + graph reset + evidence side panel; top-bar connection indicator | Yes |
| 10 | **Behavioural Similarity** | `/campaign-similarity` | `BehaviouralSimilarityGraph` (`behavioural-similarity-graph.tsx`) | `dataset.behaviouralCampaigns`, `similarityEdges` | `GET /api/v1/graphs/behavioural-similarity` | Empty filter/threshold state + view reset; top-bar connection indicator | Yes |
| 11 | **Risk Analysis** | `/risk-analysis` | `UnifiedRiskAnalysisScreen` (`workflow-screens.tsx`) | `activeComplaint.riskAssessment`, `runRiskScoring()` | `POST /api/v1/complaints/{id}/risk-score` | **Full 8-state `StatusAlert`/`ApiStateBanner` + Retry integrated** + empty state + explicit *"Investigative Risk Score, Not Fraud Probability"* label | Yes |
| 12 | **Evidence Management** | `/evidence-management` | `UnifiedEvidenceManagementScreen` (`workflow-screens.tsx`) | `dataset.evidence`, `registerEvidenceAsync()`, `updateEvidenceVerificationAsync()` | `GET /api/v1/evidence`, `POST /api/v1/evidence`, `PATCH /api/v1/evidence/{id}/verification` | **Full 8-state `StatusAlert`/`ApiStateBanner` + Retry integrated** + empty table state + `Server ID`/`Demo ID` and `Server SHA-256`/`Demo Hash` badges | Yes |
| 13 | **Monitoring & Alerts** | `/monitoring-alerts` | `MonitoringAlerts` (`screen-pages.tsx`) | Monitored domains & alert rules | `GET /api/v1/indicators?node_type=Domain/URL` | Filter empty state; currently static demo watchlist pending backend monitoring endpoint | Yes |
| 14 | **Intelligence Network** | `/intelligence-sharing` | `IntelligenceNetworkGraph` (`intelligence-network-graph.tsx`) | `dataset.intelligenceNodes` (L1–L5), `intelligenceEdges`, `crossLevelFlows` | `GET /api/v1/graphs/intelligence-network` | Fit-view auto-layout + tier filter empty state + L5 National inactive guard | Yes |
| 15 | **Reports & Notice Generation** | `/reports` | `UnifiedReportsScreen` (`workflow-screens.tsx`) | `dataset.reports`, `activeComplaint`, `generateReport()` | `GET /api/v1/reports`, `POST /api/v1/reports/generate` | **Full 8-state `StatusAlert`/`ApiStateBanner` + Retry integrated** + `ReportStatusBadge` (`Generated`/`Draft`/`Queued`/`Failed`/`Not Generated`) + `Legal Review Status` | Yes |
| 16 | **Audit Logs & History** | `/audit-logs` | `UnifiedAuditLogsScreen` (`workflow-screens.tsx`) | `dataset.auditLog` | `GET /api/v1/audit-logs` | Reactive session audit table; top-bar connection indicator | Yes |
| 17 | **District Analytics** | `/district-analytics` | `DistrictAnalytics` (`screen-pages.tsx`) | `summarizeDashboardMetrics(dataset)` (single unified source matching Dashboard) | `GET /api/v1/complaints` | Derived live from centralized complaints; handles 0-complaint empty state | Yes |
| 18 | **User Management** | `/user-management` | `UserManagement` (`screen-pages.tsx`) | `DEMO_OFFICER_PROFILES` / role permissions table | `GET /api/v1/auth/me` (future admin CRUD out of v1 scope) | Read-only demo role matrix; top-bar connection indicator | Yes |
| 19 | **System Settings** | `/system-settings` | `SystemSettings` (`screen-pages.tsx`) | Local UI preferences & safeguard toggles | None required in v1 | Local stateful controls; top-bar connection indicator | Yes |
| 20 | **System Health** | `/system-health` | `SystemHealth` (`screen-pages.tsx`) | `useAuth()` connection status + service summary | `GET /api/v1/health` | Uses live `BackendConnectionIndicator` + Retry button | Yes |
| 21 | **Help & User Guide** | `/help` | `HelpGuide` (`screen-pages.tsx`) | Static documentation articles & standalone screen links | None | Search empty-state message (`No guide topics match your search.`) | Yes |

---

## 3. Remaining 10 Auxiliary, Auth & System Routes (Completing All 31 Routes)

| # | Route | Main Component | Purpose | FastAPI Endpoint(s) | Auth Req. |
| --- | --- | --- | --- | --- | --- |
| 22 | `/complaint-details` & `/complaint-details/$id` | `UnifiedComplaintDetailsScreen` | Full complaint dossier, linked indicators, evidence, verification | `GET /api/v1/complaints`, `PATCH /api/v1/complaints/{id}/verification` | Yes |
| 23 | `/indicator-details` | `UnifiedIndicatorDetailsScreen` | Indicator deep dive & linked evidence custody table | `GET /api/v1/indicators`, `GET /api/v1/evidence` | Yes |
| 24 | `/officer-profile` | `OfficerProfile` | Signed-in officer profile & badge/unit metadata | `GET /api/v1/auth/me` | Yes |
| 25 | `/notifications` | `Notifications` | Alert inbox with read/unread filters | `GET /api/v1/audit-logs` (optional) | Yes |
| 26 | `/login` | `OfficerLoginScreen` (`officer-login-screen.tsx`) | Officer login (FastAPI JWT in backend mode; 4 demo profiles in demo mode) with full 8-state `ApiStateBanner` | `POST /api/v1/auth/login`, `GET /api/v1/health` | **Public** |
| 27 | `/forgot-password` | `ForgotPasswordScreen` | Standalone password reset request UI (demo flow) | Future v2 endpoint | **Public** |
| 28 | `/reset-password` | `ResetPasswordScreen` | Standalone password reset confirmation UI (demo flow) | Future v2 endpoint | **Public** |
| 29 | `/access-denied` | `ErrorScreen("access-denied")` | HTTP 403 RBAC access restriction screen | — | **Public** |
| 30 | `/not-found` | `ErrorScreen("not-found")` | HTTP 404 unknown route fallback screen | — | **Public** |
| 31 | `/server-error` | `ErrorScreen("server-error")` | HTTP 500 service interruption screen with retry reload | — | **Public** |

---

## 4. All-Screen Error Handling Audit Summary (Task 6)

- **Directly integrated with `ApiStateBanner` / `StatusAlert` (all 8 states + Retry)**: All **7** active mutation/workflow screens (`Upload Complaints`, `Investigation Workspace`, `Website Investigation`, `Payment Analysis`, `Risk Analysis`, `Evidence Management`, `Reports & Notice Generation`) plus `Officer Login` (`officer-login-screen.tsx`).
- **Global Connection & Auth Coverage on All 21 Operational Screens**: Every screen inside `AppShell` displays `BackendConnectionIndicator` (`Backend Connected`, `Backend Disconnected`, `Connecting`, `Authentication Required` + Retry) and is protected by the `401 Unauthorized` automatic token-clear + login-screen gate (`setApiUnauthorizedHandler`).
- **Hydration Note for Antigravity**: Read-only list/graph screens (`Dashboard`, `Complaint Management`, `Extracted Indicators`, `Fraud Network Graph`, `Behavioural Similarity`, `Intelligence Network`, `Audit Logs`, `District Analytics`) currently read from centralized `InvestigationContext` state (which starts empty in `FASTAPI_BACKEND` mode to prevent demo data bleed). When FastAPI goes live in Antigravity, add an authenticated initial data-hydration hook in `InvestigationProvider` (`GET /api/v1/complaints`, `GET /api/v1/indicators`, `GET /api/v1/evidence`, `GET /api/v1/graphs/*`, `GET /api/v1/reports`, `GET /api/v1/audit-logs`) wired to `ApiStateBanner` so read-only screens also show initial load/retry banners.
