import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BellRing,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  FileCheck2,
  FileDown,
  FileOutput,
  FileText,
  Fingerprint,
  FolderOpen,
  Globe,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  useInvestigation,
  WorkflowPipelineBar,
} from "@/components/cyber-sentinel/investigation-context";
import { BulkComplaintImportPanel } from "@/components/cyber-sentinel/bulk-import-panel";
import { demoNotice, TAMIL_NADU_DISTRICTS } from "@/lib/cyber-sentinel-data";
import {
  SYNTHETIC_DEMO_BANNER,
  VERIFICATION_STATUSES,
  type CentralEvidenceRecord,
  type CentralIndicatorRecord,
  type VerificationStatus,
} from "@/lib/investigation-model";
import {
  ApiStateBanner,
  ProvenanceBadge,
  ReportStatusBadge,
} from "@/components/cyber-sentinel/api-status-ui";
import {
  getApiRuntimeInfo,
  mapApiErrorToUiState,
  type ApiUiState,
  type CorrelationResult,
  type ValidationResult,
} from "@/lib/investigation-api";
import { LOCAL_PERSISTENCE_NOTICE } from "@/lib/investigation-storage";
import type { FraudGraphNodeType } from "@/lib/graph-intelligence-data";

function useSafeNavigate() {
  try {
    return useNavigate();
  } catch {
    return null;
  }
}

function VerificationPill({ status }: { status: VerificationStatus | string }) {
  const lowered = status.toLowerCase();
  const isVerified = lowered.includes("verified") && !lowered.includes("unverified");
  const isPending = lowered.includes("pending");
  const isNeedsReview = lowered.includes("needs review");
  const isRejected = lowered.includes("rejected");

  const cls = isVerified
    ? "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]"
    : isRejected
      ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
      : isNeedsReview
        ? "border-[#FDBA74] bg-[#FFF7ED] text-[#C2410C]"
        : isPending
          ? "border-[#93C5FD] bg-[#EFF6FF] text-[#1D4073]"
          : "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]";

  return (
    <Badge variant="outline" className={cls}>
      {isVerified ? (
        <ShieldCheck className="mr-1 size-3" />
      ) : (
        <ShieldAlert className="mr-1 size-3" />
      )}
      {status}
    </Badge>
  );
}

function RiskPill({ label }: { label: string }) {
  const lowered = label.toLowerCase();
  const cls =
    lowered.includes("high") || lowered.includes("elevated")
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : lowered.includes("medium") ||
          lowered.includes("moderate") ||
          lowered.includes("await") ||
          lowered.includes("pending")
        ? "border-warning/30 bg-warning/10 text-warning"
        : lowered.includes("verified") ||
            lowered.includes("resolved") ||
            lowered.includes("success")
          ? "border-success/30 bg-success/10 text-success"
          : "border-border bg-muted/50 text-muted-foreground";
  return (
    <Badge variant="outline" className={cls}>
      {label}
    </Badge>
  );
}

function DemoDisclaimer({ extra }: { extra?: string }) {
  const runtime = getApiRuntimeInfo();
  return (
    <div
      role="note"
      className="flex items-start gap-2 rounded-lg border border-[#C7DCF8] bg-[#EFF6FF] p-3 text-xs leading-5 text-[#1D4073]"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#1D63D5]" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-bold tracking-tight text-[#0F2447]">{SYNTHETIC_DEMO_BANNER}</p>
        <p>
          <strong>{demoNotice}</strong>{" "}
          {extra ??
            "Simulated analytical outputs are clearly distinguished from officer-verified findings. No live NCRP, bank/UPI gateway, or police database connection exists."}
        </p>
        <p className="text-[11px] text-[#475569]">
          Mode: {runtime.label} · {LOCAL_PERSISTENCE_NOTICE}
        </p>
      </div>
    </div>
  );
}

function StatusAlert({
  state,
  message,
  onRetry,
}: {
  state: ApiUiState;
  message: string;
  onRetry?: (() => void) | undefined;
}) {
  return <ApiStateBanner state={state} message={message} {...(onRetry ? { onRetry } : {})} />;
}

function IndicatorEvidenceDrawerCard({
  indicator,
  evidenceItems,
  onToggleVerify,
}: {
  indicator: CentralIndicatorRecord | null;
  evidenceItems: CentralEvidenceRecord[];
  onToggleVerify: (id: string) => void;
}) {
  if (!indicator) {
    return (
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Selected Indicator &amp; Related Evidence</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center text-xs text-muted-foreground">
          Select any indicator to inspect its source complaints and related evidence records.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-md shadow-none" aria-label="Selected indicator evidence panel">
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {indicator.nodeType} · {indicator.campaignId}
          </p>
          <CardTitle className="mt-1 break-all text-base">{indicator.value}</CardTitle>
        </div>
        <VerificationPill status={indicator.verificationStatus} />
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs leading-5 text-muted-foreground">{indicator.note}</p>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-sm border p-2.5">
            <p className="text-[11px] text-muted-foreground">Linked Source Complaints</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {indicator.sourceComplaintIds.map((cid) => (
                <Link
                  key={cid}
                  to="/complaint-details/$id"
                  params={{ id: cid }}
                  className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4073] hover:bg-[#DCEBFE]"
                >
                  {cid}
                </Link>
              ))}
            </div>
          </div>
          <div className="rounded-sm border p-2.5">
            <p className="text-[11px] text-muted-foreground">Risk &amp; Confidence</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <RiskPill label={`${indicator.risk} Risk`} />
              <RiskPill label={`${indicator.confidence} Confidence`} />
            </div>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <FolderOpen className="size-3.5 text-primary" />
              Related Evidence ({evidenceItems.length})
            </p>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[11px]"
              onClick={() => {
                onToggleVerify(indicator.id);
                toast.success(`Updated verification standing for ${indicator.value} (demo).`);
              }}
            >
              <ShieldCheck className="size-3.5" />
              {indicator.verificationStatus === "Officer Verified (Demo)"
                ? "Revert to Unverified"
                : "Mark Officer Verified"}
            </Button>
          </div>
          {evidenceItems.length > 0 ? (
            <div className="space-y-2">
              {evidenceItems.map((ev) => (
                <div key={ev.id} className="rounded-sm border bg-muted/25 p-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {ev.id} · {ev.type}
                    </span>
                    <VerificationPill status={ev.verificationStatus} />
                  </div>
                  <p className="mt-1 font-medium text-foreground/90">{ev.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{ev.summary}</p>
                  <p className="mt-1 font-mono text-[10.5px] text-muted-foreground">
                    SHA-256: {ev.sha256} · {ev.custodyStatus} · {ev.collectedAt}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-sm border border-dashed p-4 text-center text-xs text-muted-foreground">
              No evidence records linked yet. Register evidence in Step 11 (Evidence Management).
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// STEPS 1 & 2 — COMPLAINT UPLOAD & DATA VALIDATION
// ============================================================================
export function UnifiedUploadComplaintsScreen() {
  const { dataset, validateDraft, ingestValidatedComplaint, setActiveComplaintId } =
    useInvestigation();
  const navigate = useSafeNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [district, setDistrict] = useState("Erode");
  const [category, setCategory] = useState("Investment scam");
  const [lossAmount, setLossAmount] = useState("185000");
  const [upiId, setUpiId] = useState("demo.sender@upi.invalid");
  const [phone, setPhone] = useState("+91 90000 00142");
  const [domain, setDomain] = useState("");
  const [narrative, setNarrative] = useState("");
  const [simulateError, setSimulateError] = useState(false);

  const [status, setStatus] = useState<ApiUiState>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState(0);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [createdComplaintId, setCreatedComplaintId] = useState<string | null>(null);

  const buildDraft = () => ({
    district,
    category,
    lossNumeric: Number.parseInt(lossAmount.replaceAll(/[^0-9]/g, ""), 10) || 0,
    narrative,
    upiId,
    phone,
    domain,
    ...(file ? { sourceFileName: file.name } : {}),
    simulateError,
  });

  const handleValidate = async () => {
    setStatus("loading");
    setStatusMsg("Validating complaint schema, redaction safeguards, and digital indicators…");
    setProgress(45);
    setCreatedComplaintId(null);

    const res = await validateDraft(buildDraft());
    if (!res.ok) {
      setProgress(0);
      setValidationResult(null);
      setStatus(mapApiErrorToUiState(res.errorKind));
      setStatusMsg(res.error);
      toast.error(res.error);
      return;
    }

    setProgress(100);
    setValidationResult(res.data);
    setStatus("success");
    setStatusMsg(
      `Validation passed (${res.data.extractedPreview.length} indicator pattern(s) detected · Synthetic demo). Ready to ingest into centralized investigation workflow.`,
    );
    toast.success("Complaint validated in synthetic demo workflow.");
  };

  const handleIngest = async (event: FormEvent) => {
    event.preventDefault();
    setStatus("loading");
    setStatusMsg(
      "Creating unique Complaint ID, linking indicators, and updating Fraud, Similarity & Intelligence graphs…",
    );
    setProgress(65);

    const res = await ingestValidatedComplaint(buildDraft());
    if (!res.ok) {
      setProgress(0);
      setStatus(mapApiErrorToUiState(res.errorKind));
      setStatusMsg(res.error);
      toast.error(res.error);
      return;
    }

    setProgress(100);
    setCreatedComplaintId(res.data.complaint.id);
    setActiveComplaintId(res.data.complaint.id);
    setStatus("success");
    setStatusMsg(
      `Ingested ${res.data.complaint.id} with ${res.data.extractedCount} linked indicator(s). Fraud Network Graph, Behavioural Similarity, and Intelligence Network updated.`,
    );
    toast.success(`Created ${res.data.complaint.id} in centralized investigation model.`);
  };

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep={validationResult ? "validation" : "upload"} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Steps 1–2 · Complaint Upload &amp; Data Validation
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Upload a synthetic complaint file or submit a demonstration case to validate fields,
            assign a unique Complaint ID, extract digital indicators, and propagate across all
            investigation modules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setDistrict("Coimbatore");
              setCategory("Fake trading portal");
              setLossAmount("240000");
              setUpiId("demo.sender@upi.invalid");
              setPhone("+91 90000 00142");
              setDomain("trade-vip.demo-portal.invalid");
              setNarrative(
                "Fictional complainant in Coimbatore deposited ₹2,40,000 via demo.sender@upi.invalid after receiving trading tips from +91 90000 00142 on trade-vip.demo-portal.invalid.",
              );
              setSimulateError(false);
              toast.info("Loaded synthetic demonstration complaint preset.");
            }}
          >
            <Sparkles className="size-4" /> Load Demo Preset
          </Button>
          {createdComplaintId && navigate && (
            <Button
              onClick={() =>
                void navigate({ to: "/$screen", params: { screen: "extracted-indicators" } })
              }
            >
              Step 3: View Extracted Indicators <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <StatusAlert state={status} message={statusMsg} onRetry={() => void handleValidate()} />

      <Tabs defaultValue="single" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="single">Single Complaint Intake</TabsTrigger>
          <TabsTrigger value="bulk">Bulk CSV / XLSX Import</TabsTrigger>
        </TabsList>

        <TabsContent value="bulk" className="mt-4">
          <BulkComplaintImportPanel />
        </TabsContent>

        <TabsContent value="single" className="mt-4">
          <form
            onSubmit={(e) => void handleIngest(e)}
            className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(310px,0.85fr)]"
          >
            <Card className="rounded-md shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  Synthetic Complaint Intake &amp; File Upload
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Accepts optional CSV/XLSX/JSON demo file plus structured case details. Never
                  connects to live NCRP.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files.item(0);
                    if (dropped) {
                      setFile(dropped);
                      setValidationResult(null);
                    }
                  }}
                  className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed bg-muted/30 px-4 text-center transition-colors hover:bg-muted/50"
                >
                  <Upload className="size-7 text-primary" />
                  <span className="mt-2 text-sm font-semibold">
                    {file ? `Selected: ${file.name}` : "Drop a synthetic CSV/Excel file (optional)"}
                  </span>
                  <span className="mt-0.5 text-xs text-muted-foreground">
                    or browse local file · CSV, XLSX, XLS, JSON
                  </span>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls,.json"
                    className="sr-only"
                    aria-label="Choose complaint file"
                    onChange={(e) => {
                      const chosen = e.currentTarget.files?.item(0) ?? null;
                      setFile(chosen);
                      setValidationResult(null);
                    }}
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="intake-district">Reporting District</Label>
                    <Select value={district} onValueChange={setDistrict}>
                      <SelectTrigger id="intake-district">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TAMIL_NADU_DISTRICTS.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="intake-category">Fraud Category</Label>
                    <Input
                      id="intake-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="intake-loss">Reported Loss (INR)</Label>
                    <Input
                      id="intake-loss"
                      value={lossAmount}
                      onChange={(e) => setLossAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="intake-upi">UPI ID Reference</Label>
                    <Input
                      id="intake-upi"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="demo.sender@upi.invalid"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="intake-phone">Contact Phone</Label>
                    <Input
                      id="intake-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 90000 00142"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="intake-domain">Portal Domain / URL</Label>
                    <Input
                      id="intake-domain"
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      placeholder="portal-review.example.net"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="intake-narrative">Fictional Complaint Narrative</Label>
                  <Textarea
                    id="intake-narrative"
                    rows={3}
                    value={narrative}
                    onChange={(e) => setNarrative(e.target.value)}
                  />
                </div>

                {progress > 0 && (
                  <Progress value={progress} className="h-2" aria-label="Validation progress" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={status === "loading"}
                      onClick={() => void handleValidate()}
                    >
                      <Check className="size-4" /> Step 2: Validate Data
                    </Button>
                    <Button type="submit" disabled={status === "loading"}>
                      {status === "loading" ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Plus className="size-4" />
                      )}
                      Ingest &amp; Extract Indicators
                    </Button>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch
                      checked={simulateError}
                      onCheckedChange={setSimulateError}
                      aria-label="Simulate validation error"
                    />
                    <span>Test error state</span>
                  </label>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card className="rounded-md shadow-none">
                <CardHeader>
                  <CardTitle className="text-base">Validation &amp; Extraction Preview</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Simulated validation results before committing to the unified store.
                  </p>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {validationResult ? (
                    <>
                      <div className="space-y-1.5">
                        {validationResult.checkedFields.map((item) => (
                          <div key={item} className="flex items-center gap-2 text-[#166534]">
                            <CheckCircle2 className="size-3.5 shrink-0 text-[#16A34A]" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                      <Separator />
                      <div>
                        <p className="font-semibold text-foreground">
                          Detected Indicators ({validationResult.extractedPreview.length})
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {validationResult.extractedPreview.map((ind) => (
                            <Badge key={`${ind.nodeType}-${ind.value}`} variant="secondary">
                              {ind.nodeType}: {ind.value}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      {validationResult.warnings.length > 0 && (
                        <div className="rounded border border-warning/40 bg-warning/10 p-2 text-warning">
                          {validationResult.warnings.map((w) => (
                            <p key={w}>{w}</p>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="py-6 text-center text-muted-foreground">
                      Run <strong>Validate Data</strong> to verify schema rules and preview
                      extracted indicators.
                    </p>
                  )}

                  {createdComplaintId && (
                    <div className="rounded-md border border-[#86EFAC] bg-[#F0FDF4] p-3">
                      <p className="font-semibold text-[#166534]">
                        Created {createdComplaintId} · Graphs Synchronised
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Button asChild size="sm" variant="outline" className="h-7 text-[11px]">
                          <Link to="/complaint-details/$id" params={{ id: createdComplaintId }}>
                            Open Case Details
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline" className="h-7 text-[11px]">
                          <Link to="/$screen" params={{ screen: "fraud-network" }}>
                            View in Fraud Graph
                          </Link>
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-md shadow-none">
                <CardHeader>
                  <CardTitle className="text-sm">
                    Centralized Complaints ({dataset.complaints.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dataset.complaints.slice(0, 4).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 border-b pb-2 text-xs last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="font-semibold">{c.id}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {c.district} · {c.category}
                        </p>
                      </div>
                      <VerificationPill status={c.verificationStatus} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </form>
        </TabsContent>
      </Tabs>

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// COMPLAINT MANAGEMENT & COMPLAINT DETAILS (UNIFIED IDS)
// ============================================================================
export function UnifiedComplaintManagementScreen() {
  const { dataset, activeComplaintId, setActiveComplaintId } = useInvestigation();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return dataset.complaints.filter((c) => {
      const matchesStatus = statusFilter === "all" || c.status === statusFilter;
      const matchesSearch =
        !term ||
        (c.id ?? "").toLowerCase().includes(term) ||
        (c.district ?? "").toLowerCase().includes(term) ||
        (c.category ?? "").toLowerCase().includes(term) ||
        (c.campaignId ?? "").toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [dataset.complaints, query, statusFilter]);

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="upload" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">Complaint Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Unified register of synthetic complaints with consistent Complaint IDs across all 13
            workflow stages.
          </p>
        </div>
        <Button asChild>
          <Link to="/$screen" params={{ screen: "upload-complaints" }}>
            <Plus className="size-4" /> Upload / Ingest Complaint
          </Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Complaints", value: String(dataset.complaints.length), icon: FileText },
          {
            label: "High Priority",
            value: String(dataset.complaints.filter((c) => c.priority === "High").length),
            icon: BellRing,
          },
          {
            label: "Officer Verified (Demo)",
            value: String(
              dataset.complaints.filter((c) => c.verificationStatus === "Officer Verified (Demo)")
                .length,
            ),
            icon: ShieldCheck,
          },
          {
            label: "Extracted Indicators",
            value: String(dataset.indicators.length),
            icon: Fingerprint,
          },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <Card key={tile.label} className="rounded-md shadow-none">
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="text-xs text-muted-foreground">{tile.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums">{tile.value}</p>
                </div>
                <Icon className="size-4 text-primary" />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="rounded-md shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search complaint ID, district, campaign…"
              aria-label="Search complaints"
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]" aria-label="Filter by complaint status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="New">New</SelectItem>
              <SelectItem value="Under investigation">Under investigation</SelectItem>
              <SelectItem value="Awaiting evidence">Awaiting evidence</SelectItem>
              <SelectItem value="Resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Complaint ID</TableHead>
                <TableHead>District</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Campaign</TableHead>
                <TableHead>Loss</TableHead>
                <TableHead>Standing</TableHead>
                <TableHead className="text-right">Workflow</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length > 0 ? (
                filtered.map((c) => (
                  <TableRow
                    key={c.id}
                    className={c.id === activeComplaintId ? "bg-[#EFF6FF]/60" : ""}
                  >
                    <TableCell className="font-semibold">{c.id}</TableCell>
                    <TableCell className="text-xs">{c.district}</TableCell>
                    <TableCell className="text-xs">{c.category}</TableCell>
                    <TableCell className="text-xs font-semibold text-[#1D4073]">
                      {c.campaignId}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">{c.loss}</TableCell>
                    <TableCell>
                      <VerificationPill status={c.verificationStatus} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant={c.id === activeComplaintId ? "default" : "outline"}
                          className="h-7 text-xs"
                          onClick={() => {
                            setActiveComplaintId(c.id);
                            toast.info(`Active investigation case switched to ${c.id}.`);
                          }}
                        >
                          {c.id === activeComplaintId ? "Active" : "Select"}
                        </Button>
                        <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
                          <Link to="/complaint-details/$id" params={{ id: c.id }}>
                            Details
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                    No matching complaints. Clear search or status filter.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <DemoDisclaimer />
    </div>
  );
}

export function UnifiedComplaintDetailsScreen({ complaintId }: { complaintId?: string }) {
  const {
    dataset,
    activeComplaintId,
    setActiveComplaintId,
    getIndicatorsForComplaint,
    getEvidenceForComplaint,
    getEvidenceForIndicator,
    toggleIndicatorVerification,
    addCaseNote,
  } = useInvestigation();
  const [selectedIndId, setSelectedIndId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");

  const resolvedId = complaintId ?? activeComplaintId;
  const complaint =
    dataset.complaints.find((item) => item.id === resolvedId) ?? dataset.complaints[0];
  if (!complaint) return <EmptyWorkflowState title="Investigation Workspace" />;

  const linkedIndicators = getIndicatorsForComplaint(complaint.id);
  const linkedEvidence = getEvidenceForComplaint(complaint.id);
  const selectedIndicator =
    linkedIndicators.find((i) => i.id === selectedIndId) ?? linkedIndicators[0] ?? null;

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="correlation" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold leading-tight">{complaint.id}</h1>
            <VerificationPill status={complaint.verificationStatus} />
            <RiskPill label={complaint.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {complaint.district} · {complaint.category} · Campaign {complaint.campaignId} · Loss{" "}
            {complaint.loss}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setActiveComplaintId(complaint.id);
              toast.success(`Focused ${complaint.id} as active case.`);
            }}
          >
            Focus in Workflow
          </Button>
          <Button asChild>
            <Link to="/$screen" params={{ screen: "reports" }}>
              <FileOutput className="size-4" /> Generate Report
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.85fr)]">
        <div className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Case Summary &amp; Privacy-Safe Intake</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm leading-6 text-muted-foreground">{complaint.narrative}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">Intake Channel</p>
                  <p className="mt-1 text-xs font-semibold">{complaint.intakeChannel}</p>
                </div>
                <div className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">Assigned Officer</p>
                  <p className="mt-1 text-xs font-semibold">{complaint.assignedTo}</p>
                </div>
                <div className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">Provisional Risk</p>
                  <p className="mt-1 text-xs font-semibold">
                    {complaint.riskAssessment
                      ? `${complaint.riskAssessment.compositeScore}/100 (${complaint.riskAssessment.category})`
                      : "Pending Step 7"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Linked Indicators ({linkedIndicators.length}) — Click Any Indicator for Evidence
              </CardTitle>
            </CardHeader>
            <CardContent>
              {linkedIndicators.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Indicator</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Standing</TableHead>
                      <TableHead className="text-right">Evidence</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linkedIndicators.map((ind) => (
                      <TableRow
                        key={ind.id}
                        className={
                          selectedIndicator?.id === ind.id
                            ? "cursor-pointer bg-[#EFF6FF]"
                            : "cursor-pointer"
                        }
                        onClick={() => setSelectedIndId(ind.id)}
                      >
                        <TableCell className="font-semibold">{ind.value}</TableCell>
                        <TableCell className="text-xs">{ind.nodeType}</TableCell>
                        <TableCell>
                          <VerificationPill status={ind.verificationStatus} />
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold text-primary">
                          {getEvidenceForIndicator(ind.id).length} item(s)
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No indicators extracted for {complaint.id} yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Officer Case Notes ({complaint.officerNotes.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Record an investigative note for this case…"
                  aria-label="Add case note"
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (!noteInput.trim()) return;
                    addCaseNote(complaint.id, noteInput);
                    setNoteInput("");
                    toast.success("Case note added to audit log.");
                  }}
                >
                  Save Note
                </Button>
              </div>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {complaint.officerNotes.map((note, idx) => (
                  <li key={`${idx}-${note.slice(0, 12)}`} className="rounded border p-2">
                    {note}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <IndicatorEvidenceDrawerCard
            indicator={selectedIndicator}
            evidenceItems={selectedIndicator ? getEvidenceForIndicator(selectedIndicator.id) : []}
            onToggleVerify={toggleIndicatorVerification}
          />
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">All Case Evidence ({linkedEvidence.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {linkedEvidence.length > 0 ? (
                linkedEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 border-b pb-2 last:border-b-0"
                  >
                    <div>
                      <p className="font-semibold">{ev.id}</p>
                      <p className="text-[11px] text-muted-foreground">{ev.type}</p>
                    </div>
                    <VerificationPill status={ev.verificationStatus} />
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">No evidence items registered yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// STEP 3 — EXTRACTED INDICATORS & INDICATOR DETAILS (WITH RELATED EVIDENCE)
// ============================================================================
export function UnifiedExtractedIndicatorsScreen() {
  const {
    dataset,
    activeComplaint,
    activeIndicatorId,
    setActiveIndicatorId,
    addIndicatorToComplaint,
    getEvidenceForIndicator,
    toggleIndicatorVerification,
  } = useInvestigation();

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [onlyActiveCase, setOnlyActiveCase] = useState(false);
  const [newValue, setNewValue] = useState("");
  const [newType, setNewType] = useState<Exclude<FraudGraphNodeType, "Complaint">>("UPI ID");
  const [feedback, setFeedback] = useState<{ state: "idle" | "success" | "error"; msg: string }>({
    state: "idle",
    msg: "",
  });

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return dataset.indicators.filter((ind) => {
      const matchesCase =
        !onlyActiveCase || !activeComplaint || ind.sourceComplaintIds.includes(activeComplaint.id);
      const matchesType = typeFilter === "all" || ind.nodeType === typeFilter;
      const matchesQuery =
        !term ||
        ind.value.toLowerCase().includes(term) ||
        ind.nodeType.toLowerCase().includes(term) ||
        ind.sourceComplaintIds.some((c) => c.toLowerCase().includes(term));
      return matchesCase && matchesType && matchesQuery;
    });
  }, [activeComplaint, dataset.indicators, onlyActiveCase, query, typeFilter]);

  const selectedIndicator =
    dataset.indicators.find((i) => i.id === activeIndicatorId) ?? filtered[0] ?? null;

  const handleAddIndicator = (e: FormEvent) => {
    e.preventDefault();
    if (!activeComplaint) return;
    if (!newValue.trim()) {
      setFeedback({ state: "error", msg: "Enter an indicator value before extracting." });
      return;
    }
    const created = addIndicatorToComplaint(activeComplaint.id, newValue, newType);
    if (created) {
      setNewValue("");
      setFeedback({
        state: "success",
        msg: `Linked ${created.nodeType} (${created.value}) to ${activeComplaint.id} and updated Fraud Network & Intelligence Network.`,
      });
      toast.success(`Indicator linked to ${activeComplaint.id}.`);
    }
  };

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="extraction" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Step 3 · Extracted Indicators &amp; Evidence Linkage
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every indicator is linked to its source Complaint ID(s). Select any indicator to view
            supporting evidence and verification status.
          </p>
        </div>
        <Button asChild>
          <Link to="/$screen" params={{ screen: "investigation-workspace" }}>
            Step 4: Intelligence Correlation <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <StatusAlert state={feedback.state} message={feedback.msg} />

      <Card className="rounded-md shadow-none">
        <CardContent className="p-4">
          <form onSubmit={handleAddIndicator} className="flex flex-wrap items-end gap-2.5">
            <div className="min-w-[200px] flex-1 space-y-1">
              <Label htmlFor="extract-ind-val" className="text-xs">
                Extract / Link Indicator to {activeComplaint?.id}
              </Label>
              <Input
                id="extract-ind-val"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="e.g. demo.relay@upi.invalid or +91 90000 00999"
              />
            </div>
            <div className="w-[175px] space-y-1">
              <Label htmlFor="extract-ind-type" className="text-xs">
                Indicator Type
              </Label>
              <Select
                value={newType}
                onValueChange={(v) => setNewType(v as Exclude<FraudGraphNodeType, "Complaint">)}
              >
                <SelectTrigger id="extract-ind-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "UPI ID",
                    "Phone",
                    "Domain/URL",
                    "Email",
                    "Social Handle",
                    "IP Address",
                    "Nameserver",
                    "SSL Certificate",
                    "Payment Gateway",
                  ].map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit">
              <Plus className="size-4" /> Extract &amp; Sync Graphs
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.85fr)]">
        <Card className="rounded-md shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search indicators or complaint ID…"
                aria-label="Search extracted indicators"
                className="pl-9"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[155px]" aria-label="Filter indicator type">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {[
                  "UPI ID",
                  "Phone",
                  "Domain/URL",
                  "Email",
                  "Social Handle",
                  "IP Address",
                  "Nameserver",
                  "SSL Certificate",
                  "Payment Gateway",
                ].map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Switch
                checked={onlyActiveCase}
                onCheckedChange={setOnlyActiveCase}
                aria-label="Only active complaint"
              />
              <span>Active case only</span>
            </label>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Indicator</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Source Complaint(s)</TableHead>
                  <TableHead>Standing</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length > 0 ? (
                  filtered.map((ind) => (
                    <TableRow
                      key={ind.id}
                      onClick={() => setActiveIndicatorId(ind.id)}
                      className={`cursor-pointer ${
                        selectedIndicator?.id === ind.id ? "bg-[#EFF6FF]" : ""
                      }`}
                    >
                      <TableCell className="font-semibold">{ind.value}</TableCell>
                      <TableCell className="text-xs">{ind.nodeType}</TableCell>
                      <TableCell className="text-xs font-medium text-[#1D4073]">
                        {ind.sourceComplaintIds.join(", ")}
                      </TableCell>
                      <TableCell>
                        <VerificationPill status={ind.verificationStatus} />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-24 text-center text-xs text-muted-foreground"
                    >
                      No indicators match the active filter.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        <IndicatorEvidenceDrawerCard
          indicator={selectedIndicator}
          evidenceItems={selectedIndicator ? getEvidenceForIndicator(selectedIndicator.id) : []}
          onToggleVerify={toggleIndicatorVerification}
        />
      </div>

      <DemoDisclaimer />
    </div>
  );
}

export function UnifiedIndicatorDetailsScreen() {
  const {
    dataset,
    activeIndicatorId,
    setActiveIndicatorId,
    getEvidenceForIndicator,
    toggleIndicatorVerification,
  } = useInvestigation();
  const indicator =
    dataset.indicators.find((i) => i.id === activeIndicatorId) ?? dataset.indicators[0] ?? null;

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="extraction" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">Indicator Intelligence Details</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect source complaints, related evidence records, and verification status.
          </p>
        </div>
        <Select value={indicator?.id ?? ""} onValueChange={(id) => setActiveIndicatorId(id)}>
          <SelectTrigger className="w-[260px]" aria-label="Select indicator">
            <SelectValue placeholder="Choose indicator" />
          </SelectTrigger>
          <SelectContent>
            {dataset.indicators.map((ind) => (
              <SelectItem key={ind.id} value={ind.id}>
                {ind.value} ({ind.nodeType})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <IndicatorEvidenceDrawerCard
        indicator={indicator}
        evidenceItems={indicator ? getEvidenceForIndicator(indicator.id) : []}
        onToggleVerify={toggleIndicatorVerification}
      />

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// STEPS 4 & 12 — INVESTIGATION WORKSPACE (CORRELATION + OFFICER VERIFICATION)
// ============================================================================
function EmptyWorkflowState({ title }: { title: string }) {
  return (
    <div className="rounded-lg border border-[#DCE4F0] bg-white p-6 text-center shadow-xs">
      <p className="text-sm font-semibold text-[#0F2447]">{title}</p>
      <p className="mt-1 text-xs text-[#475569]">
        No complaints are available in the active database yet. Create or upload a complaint first to run this workflow.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Button asChild size="sm" className="bg-[#0B2046] text-white hover:bg-[#132F63]">
          <Link to="/$screen" params={{ screen: "upload-complaints" }}>
            Upload Complaints
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/$screen" params={{ screen: "complaints" }}>
            Complaint Management
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function UnifiedInvestigationWorkspaceScreen() {
  const {
    activeComplaint,
    getIndicatorsForComplaint,
    getEvidenceForComplaint,
    getEvidenceForIndicator,
    runCorrelation,
    recordOfficerVerification,
    toggleIndicatorVerification,
    addCaseNote,
  } = useInvestigation();

  const [tab, setTab] = useState("correlation");
  const [corrStatus, setCorrStatus] = useState<ApiUiState>("idle");
  const [corrMsg, setCorrMsg] = useState("");
  const [corrResult, setCorrResult] = useState<CorrelationResult | null>(null);
  const [verifyNote, setVerifyNote] = useState("");
  const [selectedIndId, setSelectedIndId] = useState<string | null>(null);

  if (!activeComplaint) return <EmptyWorkflowState title="Risk Analysis" />;

  const linkedIndicators = getIndicatorsForComplaint(activeComplaint.id);
  const linkedEvidence = getEvidenceForComplaint(activeComplaint.id);
  const selectedIndicator =
    linkedIndicators.find((i) => i.id === selectedIndId) ?? linkedIndicators[0] ?? null;

  const handleCorrelate = async () => {
    setCorrStatus("loading");
    setCorrMsg(`Running simulated intelligence correlation for ${activeComplaint.id}…`);
    const res = await runCorrelation(activeComplaint.id);
    if (!res.ok) {
      setCorrStatus(mapApiErrorToUiState(res.errorKind));
      setCorrMsg(res.error);
      return;
    }
    setCorrResult(res.data);
    setCorrStatus("success");
    setCorrMsg(res.data.summary);
    toast.success(
      `Correlation complete for ${activeComplaint.id} (${res.data.matchedCampaignId}).`,
    );
  };

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="correlation" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Steps 4 &amp; 12 · Investigation Workspace &amp; Officer Verification
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Run simulated intelligence correlation across campaigns and record explicit Officer
            Verification for {activeComplaint.id}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={corrStatus === "loading"}
            onClick={() => void handleCorrelate()}
          >
            {corrStatus === "loading" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Run Step 4 Correlation
          </Button>
          <Button asChild>
            <Link to="/$screen" params={{ screen: "website-investigation" }}>
              Step 5: Website Investigation <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <StatusAlert state={corrStatus} message={corrMsg} onRetry={() => void handleCorrelate()} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.85fr)]">
        <div className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Active Centralized Case</p>
                  <h2 className="mt-0.5 text-lg font-bold">
                    {activeComplaint.id} · {activeComplaint.category}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {activeComplaint.district} · Reported {activeComplaint.date} · Loss{" "}
                    {activeComplaint.loss} · Cluster {activeComplaint.campaignId}
                  </p>
                </div>
                <VerificationPill status={activeComplaint.verificationStatus} />
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {activeComplaint.narrative}
              </p>
            </CardContent>
          </Card>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="correlation">Step 4: Correlation</TabsTrigger>
              <TabsTrigger value="indicators">Indicators ({linkedIndicators.length})</TabsTrigger>
              <TabsTrigger value="evidence">Evidence ({linkedEvidence.length})</TabsTrigger>
              <TabsTrigger value="verification">Step 12: Officer Verification</TabsTrigger>
            </TabsList>

            <TabsContent value="correlation" className="mt-3">
              <Card className="rounded-md shadow-none">
                <CardHeader>
                  <CardTitle className="text-sm">
                    Intelligence Correlation Output (Simulated Lead Only)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {corrResult ? (
                    <div className="space-y-3">
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div className="rounded-sm border p-2.5">
                          <p className="text-[11px] text-muted-foreground">Matched Campaign</p>
                          <p className="mt-1 font-bold text-[#0F2447]">
                            {corrResult.matchedCampaignId} · {corrResult.matchedCampaignName}
                          </p>
                        </div>
                        <div className="rounded-sm border p-2.5">
                          <p className="text-[11px] text-muted-foreground">Related Complaints</p>
                          <p className="mt-1 font-bold">
                            {corrResult.relatedComplaintIds.length > 0
                              ? corrResult.relatedComplaintIds.join(", ")
                              : "None yet"}
                          </p>
                        </div>
                        <div className="rounded-sm border p-2.5">
                          <p className="text-[11px] text-muted-foreground">
                            Simulated Regional Match
                          </p>
                          <p className="mt-1 font-bold text-[#1D63D5]">
                            {corrResult.regionalTierMatched} Tier (Demo PSI)
                          </p>
                        </div>
                      </div>
                      <p className="rounded-sm border bg-muted/30 p-3 text-muted-foreground">
                        {corrResult.summary}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link to="/$screen" params={{ screen: "fraud-network" }}>
                            Step 8: Fraud Network Graph
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <Link to="/$screen" params={{ screen: "campaign-similarity" }}>
                            Step 9: Behavioural Similarity
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <Link to="/$screen" params={{ screen: "intelligence-sharing" }}>
                            Step 10: Intelligence Network
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-muted-foreground">
                      Click <strong>Run Step 4 Correlation</strong> to correlate{" "}
                      {activeComplaint.id} against shared indicators, campaigns, and regional tiers.
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="indicators" className="mt-3">
              <Card className="rounded-md shadow-none">
                <CardContent className="p-3">
                  {linkedIndicators.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Indicator</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Standing</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {linkedIndicators.map((ind) => (
                          <TableRow
                            key={ind.id}
                            className={`cursor-pointer ${
                              selectedIndicator?.id === ind.id ? "bg-[#EFF6FF]" : ""
                            }`}
                            onClick={() => setSelectedIndId(ind.id)}
                          >
                            <TableCell className="font-semibold">{ind.value}</TableCell>
                            <TableCell className="text-xs">{ind.nodeType}</TableCell>
                            <TableCell>
                              <VerificationPill status={ind.verificationStatus} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No indicators linked yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="evidence" className="mt-3">
              <Card className="rounded-md shadow-none">
                <CardContent className="space-y-2 p-3 text-xs">
                  {linkedEvidence.length > 0 ? (
                    linkedEvidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5"
                      >
                        <div>
                          <p className="font-semibold">
                            {ev.id} · {ev.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            SHA-256: {ev.sha256} · {ev.custodyStatus}
                          </p>
                        </div>
                        <VerificationPill status={ev.verificationStatus} />
                      </div>
                    ))
                  ) : (
                    <p className="py-6 text-center text-muted-foreground">
                      No evidence records registered for {activeComplaint.id}.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="verification" className="mt-3">
              <Card className="rounded-md shadow-none">
                <CardHeader>
                  <CardTitle className="text-sm">
                    Step 12 · Officer Verification Sign-Off (Demo Session)
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Clearly separates unverified simulated leads from officer-reviewed findings in
                    this demonstration session.
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="officer-verify-note">Verification Rationale / Note</Label>
                    <Textarea
                      id="officer-verify-note"
                      rows={2}
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="e.g. Reviewed UPI receipt EVD-DEMO-140 and call log EVD-DEMO-144; confirmed consistent complaint references."
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => {
                        recordOfficerVerification(
                          activeComplaint.id,
                          "Officer Verified (Demo)",
                          verifyNote ||
                            "Officer reviewed synthetic evidence items in demo session.",
                        );
                        setVerifyNote("");
                        toast.success(`${activeComplaint.id} marked as Officer Verified (Demo).`);
                      }}
                    >
                      <BadgeCheck className="size-4" /> Record Officer Verification
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        recordOfficerVerification(
                          activeComplaint.id,
                          "Pending Officer Review",
                          verifyNote || "Queued for secondary officer verification (demo).",
                        );
                        setVerifyNote("");
                        toast.info(`${activeComplaint.id} marked Pending Officer Review.`);
                      }}
                    >
                      Pending Officer Review
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        recordOfficerVerification(
                          activeComplaint.id,
                          "Needs Review",
                          verifyNote || "Flagged as Needs Review pending additional evidence.",
                        );
                        setVerifyNote("");
                        toast.warning(`${activeComplaint.id} flagged as Needs Review.`);
                      }}
                    >
                      Flag Needs Review
                    </Button>
                    <Button
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        recordOfficerVerification(
                          activeComplaint.id,
                          "Rejected",
                          verifyNote || "Lead rejected during officer review (demo).",
                        );
                        setVerifyNote("");
                        toast.info(`${activeComplaint.id} marked Rejected.`);
                      }}
                    >
                      Reject Lead
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        recordOfficerVerification(
                          activeComplaint.id,
                          "Simulated — Unverified",
                          verifyNote || undefined,
                        );
                        toast.info(`${activeComplaint.id} reverted to Simulated — Unverified.`);
                      }}
                    >
                      Revert to Unverified Lead
                    </Button>
                    <Button asChild variant="secondary">
                      <Link to="/$screen" params={{ screen: "reports" }}>
                        Step 13: Generate Final Report <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4">
          <IndicatorEvidenceDrawerCard
            indicator={selectedIndicator}
            evidenceItems={selectedIndicator ? getEvidenceForIndicator(selectedIndicator.id) : []}
            onToggleVerify={toggleIndicatorVerification}
          />
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Quick Officer Note</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start text-xs"
                onClick={() => {
                  addCaseNote(
                    activeComplaint.id,
                    "Preservation checklist reviewed for bank/domain requests (demo).",
                  );
                  toast.success("Note logged to case timeline.");
                }}
              >
                <FileCheck2 className="size-4" /> Log Preservation Checklist Review
              </Button>
              <Button asChild variant="outline" className="w-full justify-start text-xs">
                <Link to="/$screen" params={{ screen: "evidence-management" }}>
                  <Send className="size-4" /> Open Step 11: Evidence Management
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// STEP 5 — WEBSITE INVESTIGATION & DOMAIN INTELLIGENCE
// ============================================================================
export function UnifiedWebsiteInvestigationScreen() {
  const { activeComplaint, runWebsiteReview, getIndicatorsForComplaint } = useInvestigation();
  const domainInd = activeComplaint
    ? getIndicatorsForComplaint(activeComplaint.id).find((i) => i.nodeType === "Domain/URL")
    : undefined;
  const defaultDomainUrl = domainInd
    ? domainInd.value.startsWith("http")
      ? domainInd.value
      : `https://${domainInd.value}`
    : "";
  const [urlInput, setUrlInput] = useState(
    activeComplaint?.websiteFinding?.url ?? defaultDomainUrl,
  );
  const [simulateError, setSimulateError] = useState(false);
  const [status, setStatus] = useState<ApiUiState>("idle");
  const [message, setMessage] = useState("");
  const [osintNet, setOsintNet] = useState<{
    ipAddresses: string[];
    nameservers: string[];
    registrar: string;
    domainAgeDays: number | null;
    status: string;
  } | null>(null);

  useEffect(() => {
    const nextUrl = activeComplaint?.websiteFinding?.url ?? defaultDomainUrl;
    if (nextUrl) {
      setUrlInput(nextUrl);
    }
  }, [activeComplaint?.id, activeComplaint?.websiteFinding?.url, defaultDomainUrl]);

  useEffect(() => {
    const rawTarget = (urlInput || activeComplaint?.websiteFinding?.domain || "").trim();
    const normDomain = rawTarget.replace(/^https?:\/\//i, "").split("/")[0]?.split(":")[0]?.toLowerCase() ?? "";
    if (!normDomain || normDomain.endsWith(".invalid") || normDomain.endsWith(".test")) {
      setOsintNet(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { getApiAccessToken, getApiRuntimeInfo } = await import("@/lib/investigation-api");
        const cfg = getApiRuntimeInfo();
        if (!cfg.isLiveBackend) return;
        const token = getApiAccessToken();
        const resp = await fetch(
          `${cfg.apiBaseUrl}/api/v1/osint/result?domain=${encodeURIComponent(normDomain)}`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} },
        );
        if (!resp.ok || cancelled) return;
        const payload = await resp.json();
        if (cancelled) return;
        if (payload?.found && payload.result) {
          setOsintNet({
            ipAddresses: Array.isArray(payload.result.ipAddresses) ? payload.result.ipAddresses : [],
            nameservers: Array.isArray(payload.result.nameservers) ? payload.result.nameservers : [],
            registrar: String(payload.result.registrar ?? "Unavailable"),
            domainAgeDays:
              typeof payload.result.domainAgeDays === "number" ? payload.result.domainAgeDays : null,
            status: String(payload.result.status ?? "ok"),
          });
        } else {
          setOsintNet(null);
        }
      } catch {
        if (!cancelled) setOsintNet(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [urlInput, activeComplaint?.websiteFinding?.domain]);

  if (!activeComplaint) return <EmptyWorkflowState title="Website Investigation" />;

  const submitReview = async (e?: FormEvent) => {
    e?.preventDefault();
    setStatus("loading");
    setMessage(`Running offline simulated website review for ${activeComplaint.id}…`);
    const res = await runWebsiteReview(activeComplaint.id, urlInput, simulateError);
    if (!res.ok) {
      setStatus(mapApiErrorToUiState(res.errorKind));
      setMessage(res.error);
      toast.error(res.error);
      return;
    }
    setStatus("success");
    setMessage(
      `Simulated website snapshot linked to ${activeComplaint.id} and archived in Evidence Management. No live website was contacted.`,
    );
    toast.success(`Website review saved for ${activeComplaint.id}.`);
  };

  const finding = activeComplaint.websiteFinding;

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="website" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Step 5 · Website Investigation ({activeComplaint.id})
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an offline simulated website review linked to {activeComplaint.id}. Results are
            marked as simulated and archived to Evidence Management.
          </p>
        </div>
        <Button asChild>
          <Link to="/$screen" params={{ screen: "payment-analysis" }}>
            Step 6: Payment Analysis <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <StatusAlert state={status} message={message} onRetry={() => void submitReview()} />

      {osintNet && (osintNet.ipAddresses.length > 0 || osintNet.nameservers.length > 0) && (
        <Card className="rounded-md border-[#BFDBFE] bg-[#F8FAFC] shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm text-[#0B2046]">
              Live OSINT Network Context (Auto-Loaded)
            </CardTitle>
            <Badge variant="outline">OSINT (SpiderFoot)</Badge>
          </CardHeader>
          <CardContent className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border bg-white p-2.5">
              <p className="text-[10px] uppercase text-muted-foreground">Resolved IP (OSINT)</p>
              <p className="mt-0.5 font-mono font-semibold">
                {osintNet.ipAddresses.length > 0 ? osintNet.ipAddresses.join(", ") : "Unavailable"}
              </p>
            </div>
            <div className="rounded border bg-white p-2.5">
              <p className="text-[10px] uppercase text-muted-foreground">Nameservers (OSINT)</p>
              <p className="mt-0.5 font-mono font-semibold">
                {osintNet.nameservers.length > 0 ? osintNet.nameservers.join(", ") : "Unavailable"}
              </p>
            </div>
            <div className="rounded border bg-white p-2.5">
              <p className="text-[10px] uppercase text-muted-foreground">Registrar</p>
              <p className="mt-0.5 font-semibold">{osintNet.registrar || "Unavailable"}</p>
            </div>
            <div className="rounded border bg-white p-2.5">
              <p className="text-[10px] uppercase text-muted-foreground">Domain Age</p>
              <p className="mt-0.5 font-semibold">
                {osintNet.domainAgeDays !== null ? `${osintNet.domainAgeDays} days` : "Unavailable"}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-md shadow-none">
        <CardContent className="space-y-3 p-4">
          <form onSubmit={(e) => void submitReview(e)} className="flex flex-wrap gap-2">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://portal-review.example.net"
              aria-label="Website URL"
              className="min-w-[240px] flex-1"
            />
            <Button type="submit" disabled={status === "loading"}>
              {status === "loading" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Search className="size-4" />
              )}
              Run Simulated Review
            </Button>
          </form>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch
              checked={simulateError}
              onCheckedChange={setSimulateError}
              aria-label="Simulate website capture error"
            />
            <span>Simulate capture sandbox failure (test error state)</span>
          </label>
        </CardContent>
      </Card>

      {status === "error" ||
      status === "unauthorized" ||
      status === "server_unavailable" ||
      status === "timeout" ? (
        <Card className="rounded-md border-[#FCA5A5] bg-[#FEF2F2] shadow-none">
          <CardContent className="p-4 text-xs text-[#991B1B]">
            <p className="font-semibold">Website review failed</p>
            <p className="mt-1">
              {message ||
                "The requested website review could not be completed. The previous snapshot is hidden to avoid confusion with this target."}
            </p>
          </CardContent>
        </Card>
      ) : finding ? (
        <div className="space-y-4">
          {finding.inspectionStatus === "safety_blocked" && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Sandbox Safety-Blocked Target</p>
                <p className="mt-0.5">
                  {finding.safetyBlockReason ||
                    "Target URL resolved to a restricted or non-public network range and was blocked by sandbox SSRF policy."}
                </p>
              </div>
            </div>
          )}
          {finding.inspectionStatus === "unavailable" && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155]"
            >
              <Globe className="mt-0.5 size-4 shrink-0 text-[#64748B]" aria-hidden="true" />
              <div>
                <p className="font-semibold">Inspection Result Unavailable</p>
                <p className="mt-0.5">
                  The isolated sandbox could not retrieve a live snapshot for this URL. Retry when
                  the target or sandbox service is reachable.
                </p>
              </div>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-md shadow-none">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm">Website Snapshot · {finding.domain}</CardTitle>
                <VerificationPill status={finding.findingOrigin} />
              </CardHeader>
              <CardContent className="grid gap-2.5 sm:grid-cols-2 text-xs">
                {[
                  { label: "Submitted URL", value: finding.url },
                  ...(finding.finalUrl ? [{ label: "Final URL", value: finding.finalUrl }] : []),
                  ...(finding.investigationId
                    ? [{ label: "Investigation ID", value: finding.investigationId }]
                    : []),
                  { label: "HTTP Status", value: finding.httpStatus },
                  { label: "Redirect Chain", value: finding.redirectChain },
                  { label: "SSL Metadata", value: finding.sslStatus },
                  {
                    label: osintNet && osintNet.ipAddresses.length > 0 ? "Resolved IP (OSINT)" : "Resolved IP (Simulated)",
                    value:
                      osintNet && osintNet.ipAddresses.length > 0
                        ? osintNet.ipAddresses.join(", ")
                        : finding.ipAddress,
                  },
                  {
                    label: osintNet && osintNet.nameservers.length > 0 ? "Nameserver (OSINT)" : "Nameserver (Simulated)",
                    value:
                      osintNet && osintNet.nameservers.length > 0
                        ? osintNet.nameservers.join(", ")
                        : finding.nameserver,
                  },
                  ...(finding.screenshotSha256
                    ? [{ label: "Screenshot SHA-256", value: finding.screenshotSha256 }]
                    : []),
                ].map((item) => (
                  <div key={item.label} className="rounded-sm border p-2.5">
                    <p className="text-[11px] text-muted-foreground">{item.label}</p>
                    <p className="mt-0.5 break-all font-medium">{item.value}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-md shadow-none">
              <CardHeader>
                <CardTitle className="text-sm">Simulated Content Signals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {finding.urgencySignals.map((sig) => (
                  <div key={sig} className="flex gap-2 rounded-sm border bg-warning/5 p-2.5">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span>{sig}</span>
                  </div>
                ))}
                <p className="pt-1 text-[11px] text-muted-foreground">
                  Reviewed {finding.reviewedAt} · Offline demonstration output only; no live website
                  was fetched.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Card className="rounded-md border-dashed shadow-none">
          <CardContent className="py-10 text-center text-xs text-muted-foreground">
            <Globe className="mx-auto mb-2 size-7 text-muted-foreground/60" />
            No website review has been run for <strong>{activeComplaint.id}</strong> yet. Submit a
            demo URL above to generate a synthetic capture and link it to the case.
          </CardContent>
        </Card>
      )}

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// STEP 6 — PAYMENT ANALYSIS
// ============================================================================
export function UnifiedPaymentAnalysisScreen() {
  const { activeComplaint, runPaymentReview } = useInvestigation();
  const [status, setStatus] = useState<ApiUiState>("idle");
  const [message, setMessage] = useState("");

  if (!activeComplaint) return <EmptyWorkflowState title="Risk Analysis" />;

  const handleRefresh = async () => {
    setStatus("loading");
    setMessage(`Correlating payment references for ${activeComplaint.id}…`);
    const res = await runPaymentReview(activeComplaint.id);
    if (!res.ok) {
      setStatus(mapApiErrorToUiState(res.errorKind));
      setMessage(res.error);
      return;
    }
    setStatus("success");
    setMessage(
      `Updated ${res.data.paymentFindings.length} payment reference(s) for ${activeComplaint.id} (unverified demo data).`,
    );
    toast.success("Payment analysis updated.");
  };

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="payment" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Step 6 · Payment Analysis ({activeComplaint.id})
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect unverified UPI handles, payment gateways, and cross-complaint reuse linked to{" "}
            {activeComplaint.id}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={status === "loading"}
            onClick={() => void handleRefresh()}
          >
            {status === "loading" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Run Payment Correlation
          </Button>
          <Button asChild>
            <Link to="/$screen" params={{ screen: "risk-analysis" }}>
              Step 7: Risk Scoring <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <StatusAlert state={status} message={message} onRetry={() => void handleRefresh()} />

      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">
            Payment References for {activeComplaint.id} ({activeComplaint.paymentFindings.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeComplaint.paymentFindings.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Value (Synthetic)</TableHead>
                  <TableHead>Gateway / Channel</TableHead>
                  <TableHead>Reported Loss</TableHead>
                  <TableHead>Linked Cases</TableHead>
                  <TableHead>Verification</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeComplaint.paymentFindings.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.referenceType}</TableCell>
                    <TableCell className="break-all font-semibold">{row.value}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {row.gatewayName}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">{row.reportedAmount}</TableCell>
                    <TableCell className="text-xs font-bold text-[#15803D]">
                      {row.repeatedCount} case(s)
                    </TableCell>
                    <TableCell>
                      <VerificationPill
                        status={row.verificationStatus ?? "Pending Officer Verification"}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="py-8 text-center text-xs text-muted-foreground">
              <CreditCard className="mx-auto mb-2 size-7 text-muted-foreground/60" />
              No payment findings compiled for <strong>{activeComplaint.id}</strong> yet. Click{" "}
              <strong>Run Payment Correlation</strong> above.
            </div>
          )}
        </CardContent>
      </Card>

      <DemoDisclaimer extra="Payment handles and gateway records are synthetic demonstration strings and do not confirm account ownership or bank transactions." />
    </div>
  );
}

// ============================================================================
// STEP 7 — RISK SCORING
// ============================================================================
export function UnifiedRiskAnalysisScreen() {
  const { activeComplaint, runRiskScoring } = useInvestigation();
  const [status, setStatus] = useState<ApiUiState>("idle");
  const [message, setMessage] = useState("");

  if (!activeComplaint) return <EmptyWorkflowState title="Risk Analysis" />;

  const handleCompute = async () => {
    setStatus("loading");
    setMessage(`Computing provisional risk indicators for ${activeComplaint.id}…`);
    const res = await runRiskScoring(activeComplaint.id);
    if (!res.ok) {
      setStatus(mapApiErrorToUiState(res.errorKind));
      setMessage(res.error);
      return;
    }
    setStatus("success");
    setMessage(
      `Computed provisional risk score ${res.data.riskAssessment?.compositeScore ?? 0}/100 for ${activeComplaint.id}. Investigative indicator only — not proof of guilt.`,
    );
    toast.success("Provisional risk score updated.");
  };

  const risk = activeComplaint.riskAssessment;

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="risk" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Step 7 · Investigative Risk Score ({activeComplaint.id})
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <strong>Investigative Risk Score, Not Fraud Probability.</strong> Deterministic scoring
            based on extracted indicator reuse, website review, and evidence standing.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={status === "loading"}
            onClick={() => void handleCompute()}
          >
            {status === "loading" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Activity className="size-4" />
            )}
            Recompute Risk Score
          </Button>
          <Button asChild>
            <Link to="/$screen" params={{ screen: "fraud-network" }}>
              Step 8: Fraud Network Graph <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <StatusAlert state={status} message={message} onRetry={() => void handleCompute()} />

      {risk ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Composite Risk",
                value: `${risk.compositeScore} / 100`,
                note: risk.category,
              },
              {
                label: "Website Risk",
                value: `${risk.websiteRisk} / 100`,
                note: "Simulated signals",
              },
              {
                label: "Payment Risk",
                value: `${risk.paymentRisk} / 100`,
                note: "Indicator overlap",
              },
              { label: "Confidence", value: `${risk.confidencePct}%`, note: risk.origin },
            ].map((item) => (
              <Card key={item.label} className="rounded-md shadow-none">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums">{item.value}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{item.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="rounded-md shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm">Evidence-Backed Risk Factors</CardTitle>
              <VerificationPill status={risk.origin} />
            </CardHeader>
            <CardContent className="space-y-4">
              {risk.factors.map((factor) => (
                <div key={factor.label}>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-medium">{factor.label}</span>
                      <span className="ml-2 text-[11px] text-muted-foreground">
                        · {factor.evidenceSource}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <RiskPill label={factor.severity} />
                      <span className="font-bold tabular-nums">{factor.score}</span>
                    </div>
                  </div>
                  <Progress value={factor.score} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="rounded-md border-dashed shadow-none">
          <CardContent className="py-10 text-center text-xs text-muted-foreground">
            No risk score has been computed for <strong>{activeComplaint.id}</strong> yet. Click{" "}
            <strong>Recompute Risk Score</strong> above.
          </CardContent>
        </Card>
      )}

      <DemoDisclaimer extra="Provisional scores are investigative prioritization leads only — never proof of criminal activity or attribution." />
    </div>
  );
}

// ============================================================================
// STEP 11 — EVIDENCE MANAGEMENT
// ============================================================================
export function UnifiedEvidenceManagementScreen() {
  const {
    dataset,
    activeComplaint,
    getIndicatorsForComplaint,
    registerEvidenceAsync,
    updateEvidenceVerificationAsync,
  } = useInvestigation();

  const [query, setQuery] = useState("");
  const [onlyActiveCase, setOnlyActiveCase] = useState(false);
  const [evType, setEvType] = useState("Payment receipt extract");
  const [evTitle, setEvTitle] = useState("");
  const [evIndicatorId, setEvIndicatorId] = useState<string>("none");
  const [evStatus, setEvStatus] = useState<ApiUiState>("idle");
  const [evMessage, setEvMessage] = useState("");

  const activeIndicators = activeComplaint ? getIndicatorsForComplaint(activeComplaint.id) : [];

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return dataset.evidence.filter((ev) => {
      const matchesCase =
        !onlyActiveCase || !activeComplaint || ev.complaintIds.includes(activeComplaint.id);
      const matchesSearch =
        !term ||
        ev.id.toLowerCase().includes(term) ||
        ev.title.toLowerCase().includes(term) ||
        ev.type.toLowerCase().includes(term) ||
        ev.complaintIds.some((c) => c.toLowerCase().includes(term));
      return matchesCase && matchesSearch;
    });
  }, [activeComplaint, dataset.evidence, onlyActiveCase, query]);

  const handleRegister = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!activeComplaint || !evTitle.trim()) {
      setEvStatus("error");
      setEvMessage("Provide an evidence title to register an evidence record.");
      toast.error("Provide an evidence title to register an evidence record.");
      return;
    }
    setEvStatus("loading");
    setEvMessage(`Registering evidence item and computing SHA-256 hash for ${activeComplaint.id}…`);
    const res = await registerEvidenceAsync({
      complaintId: activeComplaint.id,
      ...(evIndicatorId !== "none" ? { indicatorId: evIndicatorId } : {}),
      type: evType,
      title: evTitle.trim(),
      summary: `Registered during investigation workflow for ${activeComplaint.id}.`,
    });
    if (!res.ok) {
      setEvStatus(mapApiErrorToUiState(res.errorKind));
      setEvMessage(res.error);
      toast.error(res.error);
      return;
    }
    setEvTitle("");
    setEvStatus("success");
    const hashLabel =
      res.data.hashOrigin === "SERVER_GENERATED" ? "server-generated SHA-256" : "demo SHA-256";
    setEvMessage(
      `Registered ${res.data.id} with ${hashLabel} and linked to ${activeComplaint.id}.`,
    );
    toast.success(`Registered ${res.data.id} and linked to ${activeComplaint.id}.`);
  };

  const handleVerificationChange = async (evidenceId: string, nextStatus: VerificationStatus) => {
    setEvStatus("loading");
    setEvMessage(`Updating verification status for ${evidenceId}…`);
    const res = await updateEvidenceVerificationAsync(evidenceId, nextStatus);
    if (!res.ok) {
      setEvStatus(mapApiErrorToUiState(res.errorKind));
      setEvMessage(res.error);
      toast.error(res.error);
      return;
    }
    setEvStatus("success");
    setEvMessage(`${evidenceId} verification status updated to ${res.data.verificationStatus}.`);
    toast.success(`${evidenceId} updated to ${res.data.verificationStatus}.`);
  };

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="evidence" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Step 11 · Evidence Management &amp; Integrity Tracking
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every evidence artifact displays its Evidence ID, SHA-256 digest provenance
            (Server-Generated vs Demo Hash), linked Complaint ID(s), and Officer Verification
            status.
          </p>
        </div>
        <Button asChild>
          <Link to="/$screen" params={{ screen: "investigation-workspace" }}>
            Step 12: Officer Verification <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <StatusAlert state={evStatus} message={evMessage} onRetry={() => void handleRegister()} />

      <Card className="rounded-md shadow-none">
        <CardContent className="p-4">
          <form
            onSubmit={(e) => void handleRegister(e)}
            className="grid gap-3 md:grid-cols-[180px_1fr_200px_auto] md:items-end"
          >
            <div className="space-y-1">
              <Label htmlFor="ev-type" className="text-xs">
                Evidence Type
              </Label>
              <Select value={evType} onValueChange={setEvType}>
                <SelectTrigger id="ev-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "Payment receipt extract",
                    "Web capture",
                    "Call & Chat Metadata",
                    "Email header extract",
                    "Bank statement annexure",
                  ].map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-title" className="text-xs">
                Evidence Title (linked to {activeComplaint?.id})
              </Label>
              <Input
                id="ev-title"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="e.g. Verified UPI Transaction Statement (Synthetic)"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-ind" className="text-xs">
                Link Indicator (optional)
              </Label>
              <Select value={evIndicatorId} onValueChange={setEvIndicatorId}>
                <SelectTrigger id="ev-ind">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Case-level only</SelectItem>
                  {activeIndicators.map((ind) => (
                    <SelectItem key={ind.id} value={ind.id}>
                      {ind.value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={evStatus === "loading"}>
              {evStatus === "loading" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Register Evidence
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="rounded-md shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search evidence ID, title, complaint…"
              aria-label="Search evidence"
              className="pl-9"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch
              checked={onlyActiveCase}
              onCheckedChange={setOnlyActiveCase}
              aria-label="Filter evidence by active complaint"
            />
            <span>Active case ({activeComplaint?.id}) only</span>
          </label>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evidence ID</TableHead>
                <TableHead>Type &amp; Title</TableHead>
                <TableHead>Complaint(s)</TableHead>
                <TableHead>SHA-256 Digest</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length > 0 ? (
                filtered.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-semibold text-[#0F2447]">{ev.id}</span>
                        <ProvenanceBadge
                          origin={ev.recordOrigin}
                          serverLabel="Server ID"
                          demoLabel="Demo ID"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{ev.title}</p>
                      <p className="text-[11px] text-muted-foreground">{ev.type}</p>
                    </TableCell>
                    <TableCell className="text-xs font-medium text-[#1D4073]">
                      {ev.complaintIds.join(", ")}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {ev.sha256}
                        </span>
                        <ProvenanceBadge
                          origin={ev.hashOrigin}
                          serverLabel="Server SHA-256"
                          demoLabel="Demo Hash"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <VerificationPill status={ev.verificationStatus} />
                    </TableCell>
                    <TableCell className="text-right">
                      <select
                        aria-label={`Set verification status for ${ev.id}`}
                        value={ev.verificationStatus}
                        disabled={evStatus === "loading"}
                        onChange={(event) => {
                          const nextStatus = event.target.value as VerificationStatus;
                          void handleVerificationChange(ev.id, nextStatus);
                        }}
                        className="h-7 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                      >
                        {VERIFICATION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-xs text-muted-foreground">
                    No matching evidence records found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// STEP 13 — REPORT GENERATION (LIVE CENTRALIZED CASE DATA)
// ============================================================================
export function UnifiedReportsScreen() {
  const { dataset, activeComplaint, setActiveComplaintId, generateReport } = useInvestigation();
  const [reportType, setReportType] = useState("Investigation report");
  const [status, setStatus] = useState<ApiUiState>("idle");
  const [message, setMessage] = useState("");
  const [latestDraft, setLatestDraft] = useState<string>("");
  const activeId = activeComplaint?.id ?? "";

  useEffect(() => {
    setLatestDraft("");
    setStatus("idle");
    setMessage("");
  }, [activeId]);

  if (!activeComplaint) return <EmptyWorkflowState title="Risk Analysis" />;

  const existingForCase = dataset.reports.find(
    (r) => r.complaintId === activeComplaint.id && r.reportType === reportType,
  );
  const previewText =
    latestDraft ||
    existingForCase?.content ||
    `Click "Generate Report Draft" to compile live ${reportType} content for ${activeComplaint.id}.`;

  const handleGenerate = async () => {
    setStatus("loading");
    setMessage(`Compiling live investigation dossier for ${activeComplaint.id}…`);
    const res = await generateReport(activeComplaint.id, reportType);
    if (!res.ok) {
      setStatus(mapApiErrorToUiState(res.errorKind));
      setMessage(res.error);
      return;
    }
    setLatestDraft(res.data.content);
    setStatus("success");
    const originNote =
      res.data.recordOrigin === "SERVER_GENERATED" ? "Server Report ID" : "Demo Report ID";
    setMessage(
      `Generated ${res.data.id} (${originNote}) for ${activeComplaint.id} · Status: ${res.data.generationStatus ?? "Draft"}.`,
    );
    toast.success(`Report ${res.data.id} generated.`);
  };

  const downloadWord = async () => {
    const {
      AlignmentType,
      BorderStyle,
      Document,
      HeadingLevel,
      Packer,
      Paragraph,
      ShadingType,
      Table,
      TableCell,
      TableRow,
      TextRun,
      WidthType,
    } = await import("docx");

    const istTimestamp =
      new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }) + " IST";
    const caseIndicators = dataset.indicators.filter((ind) =>
      ind.sourceComplaintIds.includes(activeComplaint.id),
    );
    const caseEvidence = dataset.evidence.filter((ev) =>
      ev.complaintIds.includes(activeComplaint.id),
    );
    const payments = activeComplaint.paymentFindings ?? [];
    const riskScore = Number(
      activeComplaint.riskAssessment?.compositeScore ??
        (activeComplaint.riskAssessment as { score?: number } | null)?.score ??
        0,
    );
    const websiteRiskScore = Number(activeComplaint.riskAssessment?.websiteRisk ?? 0);
    const paymentRiskScore = Number(activeComplaint.riskAssessment?.paymentRisk ?? 0);
    const riskConfidencePct = Number(activeComplaint.riskAssessment?.confidencePct ?? 0);
    const caseAudit = dataset.auditLog.filter(
      (entry) => entry.complaintId === activeComplaint.id || entry.target === activeComplaint.id,
    );
    const riskBand =
      riskScore >= 75 ? "HIGH" : riskScore >= 40 ? "MODERATE" : riskScore > 0 ? "LOW" : "PENDING";

    const headerCell = (text: string, widthPct: number) =>
      new TableCell({
        width: { size: widthPct, type: WidthType.PERCENTAGE },
        shading: { fill: "0B2046", type: ShadingType.CLEAR },
        margins: { top: 80, bottom: 80, left: 100, right: 100 },
        children: [
          new Paragraph({
            children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 18, font: "Calibri" })],
          }),
        ],
      });

    const dataCell = (text: string, widthPct: number, bold = false, color = "0F172A") =>
      new TableCell({
        width: { size: widthPct, type: WidthType.PERCENTAGE },
        margins: { top: 70, bottom: 70, left: 100, right: 100 },
        children: [
          new Paragraph({
            children: [new TextRun({ text, bold, color, size: 18, font: "Calibri" })],
          }),
        ],
      });

    const noDataTable = (msg = "No data yet") =>
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC", type: ShadingType.CLEAR },
                margins: { top: 100, bottom: 100, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: msg, color: "64748B", italics: true, size: 18, font: "Calibri" })],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

    const sectionTitle = (title: string) =>
      new Paragraph({
        spacing: { before: 180, after: 70 },
        heading: HeadingLevel.HEADING_2,
        children: [new TextRun({ text: title, bold: true, color: "0B2046", size: 22, font: "Calibri" })],
      });

    const istDateOnly = new Date().toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const officerName = activeComplaint.assignedTo || "Investigating Officer";
    const statusLabel = activeComplaint.verificationStatus.toLowerCase().includes("verified")
      ? "VERIFIED"
      : "REVIEW";

    const documentFile = new Document({
      sections: [
        {
          properties: {
            page: { margin: { top: 480, right: 500, bottom: 480, left: 500 } },
          },
          children: [
            // Navy Cover Header Banner
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: "0B2046" },
                bottom: { style: BorderStyle.NONE, size: 0, color: "0B2046" },
                left: { style: BorderStyle.NONE, size: 0, color: "0B2046" },
                right: { style: BorderStyle.NONE, size: 0, color: "0B2046" },
                insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "0B2046" },
                insideVertical: { style: BorderStyle.NONE, size: 0, color: "0B2046" },
              },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 100, type: WidthType.PERCENTAGE },
                      shading: { fill: "0B2046", type: ShadingType.CLEAR },
                      margins: { top: 140, bottom: 120, left: 160, right: 160 },
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "CYBER SENTINEL AI",
                              bold: true,
                              color: "FFFFFF",
                              size: 32,
                              font: "Calibri",
                            }),
                          ],
                        }),
                        new Paragraph({
                          spacing: { before: 30 },
                          children: [
                            new TextRun({
                              text: `CASE: ${activeComplaint.id} · CONFIDENTIAL`,
                              bold: true,
                              color: "FFFFFF",
                              size: 18,
                              font: "Calibri",
                            }),
                          ],
                        }),
                        new Paragraph({
                          spacing: { before: 20 },
                          children: [
                            new TextRun({
                              text: "DEMO DATA · NOT AN OFFICIAL POLICE RECORD",
                              bold: true,
                              color: "F59E0B",
                              size: 15,
                              font: "Calibri",
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            // Title & Subtitle
            new Paragraph({
              spacing: { before: 120, after: 20 },
              children: [
                new TextRun({
                  text: reportType,
                  bold: true,
                  color: "0B2046",
                  size: 34,
                  font: "Calibri",
                }),
              ],
            }),
            new Paragraph({
              spacing: { after: 80 },
              children: [
                new TextRun({
                  text: `${activeComplaint.category} complaint linked to ${caseIndicators.length} extracted indicator(s)`,
                  color: "334155",
                  size: 18,
                  font: "Calibri",
                }),
              ],
            }),

            // Metadata Strip Table
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    headerCell("Report date", 22),
                    headerCell("Analyst", 32),
                    headerCell("Priority", 22),
                    headerCell("Status", 24),
                  ],
                }),
                new TableRow({
                  children: [
                    dataCell(istDateOnly, 22),
                    dataCell(officerName, 32),
                    dataCell(
                      riskBand,
                      22,
                      true,
                      riskBand === "HIGH" ? "B91C1C" : riskBand === "MODERATE" ? "B45309" : "15803D",
                    ),
                    dataCell(
                      statusLabel,
                      24,
                      true,
                      statusLabel === "VERIFIED" ? "15803D" : "B45309",
                    ),
                  ],
                }),
              ],
            }),

            // Summary: what happened?
            sectionTitle("Summary: what happened?"),
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({
                  text: activeComplaint.narrative || "No narrative recorded yet.",
                  color: "0F172A",
                  size: 18,
                  font: "Calibri",
                }),
              ],
            }),
            new Paragraph({
              spacing: { after: 100 },
              children: [
                new TextRun({
                  text: `District: ${activeComplaint.district} · Campaign: ${activeComplaint.campaignId || "Unassigned"} · Indicators: ${caseIndicators.length} · Loss: ${activeComplaint.loss ?? "₹0"}`,
                  bold: true,
                  color: "1E293B",
                  size: 17,
                  font: "Calibri",
                }),
              ],
            }),

            // Overall Risk Score Table
            sectionTitle(
              `Overall risk score: ${riskScore > 0 ? `${riskScore}/100` : "Pending"} (${riskBand})`,
            ),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    headerCell("Account behaviour", 20),
                    headerCell("Payment pattern", 20),
                    headerCell("Device & network", 20),
                    headerCell("Beneficiary risk", 20),
                    headerCell("Velocity", 20),
                  ],
                }),
                new TableRow({
                  children: [
                    dataCell(riskScore > 0 ? `${riskScore}/100` : "—", 20),
                    dataCell(paymentRiskScore > 0 ? `${paymentRiskScore}/100` : payments.length > 0 ? "Review" : "—", 20),
                    dataCell(websiteRiskScore > 0 ? `${websiteRiskScore}/100` : activeComplaint.websiteFinding ? "Reviewed" : "—", 20),
                    dataCell(riskConfidencePct > 0 ? `${riskConfidencePct}%` : caseIndicators.some((i) => i.nodeType === "UPI ID") ? "Flagged" : "—", 20),
                    dataCell("—", 20),
                  ],
                }),
              ],
            }),
            new Paragraph({
              spacing: { before: 70, after: 20 },
              children: [
                new TextRun({
                  text: "Officer verification required before legal action",
                  bold: true,
                  color: "B91C1C",
                  size: 17,
                  font: "Calibri",
                }),
              ],
            }),
            new Paragraph({
              spacing: { after: 100 },
              children: [
                new TextRun({
                  text: "IMMEDIATE ACTION: 1. Verify UPI beneficiary.  2. Preserve website evidence.  3. Officer approval before notice.",
                  bold: true,
                  color: "0F172A",
                  size: 17,
                  font: "Calibri",
                }),
              ],
            }),

            // 01 Indicators
            sectionTitle("01 Indicators"),
            caseIndicators.length > 0
              ? new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: [
                    new TableRow({
                      children: [
                        headerCell("Indicator", 22),
                        headerCell("Detail", 40),
                        headerCell("Source", 22),
                        headerCell("Severity", 16),
                      ],
                    }),
                    ...caseIndicators.map(
                      (ind) =>
                        new TableRow({
                          children: [
                            dataCell(ind.nodeType, 22),
                            dataCell(ind.value, 40, true),
                            dataCell("Complaint narrative", 22),
                            dataCell(
                              ind.confidence.toUpperCase(),
                              16,
                              true,
                              ind.confidence === "High" ? "B91C1C" : "B45309",
                            ),
                          ],
                        }),
                    ),
                  ],
                })
              : noDataTable(),

            // 02 Payment Analysis
            sectionTitle(`02 Payment Analysis (total ${activeComplaint.loss ?? "₹0"})`),
            payments.length > 0
              ? new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: [
                    new TableRow({
                      children: [
                        headerCell("Date", 18),
                        headerCell("Transaction → Beneficiary", 34),
                        headerCell("Amount", 16),
                        headerCell("Status", 16),
                        headerCell("Risk", 16),
                      ],
                    }),
                    ...payments.map(
                      (p) =>
                        new TableRow({
                          children: [
                            dataCell(istDateOnly, 18),
                            dataCell(`${p.referenceType}: ${p.value}`, 34, true),
                            dataCell(p.reportedAmount, 16),
                            dataCell("REVIEW", 16, true, "B45309"),
                            dataCell(riskBand, 16, true, riskBand === "HIGH" ? "B91C1C" : "B45309"),
                          ],
                        }),
                    ),
                  ],
                })
              : noDataTable(),

            // 03 Case Details (fill in by officer)
            sectionTitle("03 Case Details (fill in by officer)"),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                ["Police station", "District"],
                ["FIR / CSR no.", "Date & time"],
                ["Cyber portal ack. no.", "Sections of law"],
                ["Complainant name", "Mobile no."],
                ["Victim bank / A/c", "Investigating officer"],
              ].map(
                ([leftLabel, rightLabel]) =>
                  new TableRow({
                    children: [
                      dataCell(leftLabel!, 22, true, "334155"),
                      dataCell("", 28),
                      dataCell(rightLabel!, 22, true, "334155"),
                      dataCell(
                        rightLabel === "District" ? activeComplaint.district : "",
                        28,
                      ),
                    ],
                  }),
              ),
            }),

            // 04 Risk & Evidence
            sectionTitle("04 Risk & Evidence"),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    headerCell("#", 8),
                    headerCell("Risk factor", 26),
                    headerCell("Evidence", 36),
                    headerCell("Confidence", 15),
                    headerCell("Impact", 15),
                  ],
                }),
                new TableRow({
                  children: [
                    dataCell("R1", 8, true),
                    dataCell(activeComplaint.category, 26),
                    dataCell(`${caseIndicators.length} extracted indicator(s)`, 36),
                    dataCell(caseIndicators.length > 0 ? "Moderate" : "—", 15),
                    dataCell(riskBand, 15, true, riskBand === "HIGH" ? "B91C1C" : "B45309"),
                  ],
                }),
                new TableRow({
                  children: [
                    dataCell("R2", 8, true),
                    dataCell("Payment beneficiary", 26),
                    dataCell(payments[0]?.value ?? "No data yet", 36),
                    dataCell(payments.length > 0 ? "Review" : "—", 15),
                    dataCell(payments.length > 0 ? "MODERATE" : "—", 15, true, "B45309"),
                  ],
                }),
                new TableRow({
                  children: [
                    dataCell("R3", 8, true),
                    dataCell("Website review", 26),
                    dataCell(activeComplaint.websiteFinding?.url ?? "No data yet", 36),
                    dataCell(activeComplaint.websiteFinding ? "Simulated" : "—", 15),
                    dataCell(activeComplaint.websiteFinding ? "HIGH" : "—", 15, true, "B91C1C"),
                  ],
                }),
              ],
            }),

            // 05 Evidence & Chain of Custody
            sectionTitle("05 Evidence & Chain of Custody"),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    headerCell("ID", 16),
                    headerCell("Item", 32),
                    headerCell("Collected by", 18),
                    headerCell("Date & time", 18),
                    headerCell("Signature", 16),
                  ],
                }),
                ...(caseEvidence.length > 0
                  ? caseEvidence.map(
                      (ev) =>
                        new TableRow({
                          children: [
                            dataCell(ev.id, 16, true),
                            dataCell(
                              `${ev.title}${ev.sha256 ? ` (${ev.sha256.slice(0, 10)}…)` : ""}`,
                              32,
                            ),
                            dataCell("", 18),
                            dataCell("", 18),
                            dataCell("", 16),
                          ],
                        }),
                    )
                  : [
                      new TableRow({
                        children: [
                          dataCell("—", 16),
                          dataCell("No data yet", 32),
                          dataCell("", 18),
                          dataCell("", 18),
                          dataCell("", 16),
                        ],
                      }),
                    ]),
              ],
            }),

            // 06 Timeline
            sectionTitle("06 Timeline"),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [headerCell("Date", 22), headerCell("Event", 78)],
                }),
                ...(caseAudit.length > 0
                  ? caseAudit.slice(0, 6).map(
                      (entry) =>
                        new TableRow({
                          children: [
                            dataCell(entry.time, 22),
                            dataCell(`${entry.action} (${entry.result})`, 78),
                          ],
                        }),
                    )
                  : [
                      new TableRow({
                        children: [dataCell(istDateOnly, 22), dataCell("Complaint ingested", 78)],
                      }),
                      new TableRow({
                        children: [
                          dataCell(istDateOnly, 22),
                          dataCell(
                            `Indicators extracted (${caseIndicators.length}), cluster ${activeComplaint.campaignId || "Unassigned"}`,
                            78,
                          ),
                        ],
                      }),
                      new TableRow({
                        children: [
                          dataCell(istDateOnly, 22),
                          dataCell(
                            `Website review: ${activeComplaint.websiteFinding ? "Completed" : "Pending"} · Payment review: ${payments.length > 0 ? "Completed" : "Pending"}`,
                            78,
                          ),
                        ],
                      }),
                    ]),
                new TableRow({
                  children: [dataCell(istDateOnly, 22), dataCell(`Report generated (${istTimestamp})`, 78)],
                }),
                new TableRow({
                  children: [dataCell("Next", 22, true), dataCell("Officer verification", 78)],
                }),
              ],
            }),

            // 07 Recommendations
            sectionTitle("07 Recommendations"),
            ...[
              "☐ Verify beneficiary before freeze request",
              "☐ Verify complainant through official channel",
              "☐ Monitor domain and UPI indicators",
              `☐ Review campaign ${activeComplaint.campaignId || "cluster"} links`,
            ].map(
              (rec) =>
                new Paragraph({
                  spacing: { after: 30 },
                  children: [new TextRun({ text: rec, color: "0F172A", size: 18, font: "Calibri" })],
                }),
            ),

            // Sign-off (3-column table)
            sectionTitle("Sign-off"),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    headerCell("Analyst", 33),
                    headerCell("Investigating Officer", 34),
                    headerCell("Supervising Officer", 33),
                  ],
                }),
                new TableRow({
                  children: [
                    dataCell("Name:\n\nSignature:\n\nDate:", 33),
                    dataCell("Name:\n\nSignature:\n\nDate:", 34),
                    dataCell("Name:\n\nSignature:\n\nDate:", 33),
                  ],
                }),
              ],
            }),

            // Footer Note
            new Paragraph({
              spacing: { before: 100 },
              children: [
                new TextRun({
                  text: `Based on data as of ${istTimestamp}. AI analysis is an investigation aid and must be verified by the officer.`,
                  italics: true,
                  color: "475569",
                  size: 15,
                  font: "Calibri",
                }),
              ],
            }),
          ],
        },
      ],
    });
    const blob = await Packer.toBlob(documentFile);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeComplaint.id}-investigation-report-demo.docx`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded structured DOCX report.");
  };

  return (
    <div className="space-y-5">
      <WorkflowPipelineBar currentStep="report" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Step 13 · Investigation Report Generation ({activeComplaint.id})
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compiles live data from the centralized investigation model for {activeComplaint.id},
            preserving clear separation between simulated outputs and officer-verified findings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="size-4" /> Print / PDF
          </Button>
          <Button variant="outline" onClick={() => void downloadWord()}>
            <FileDown className="size-4" /> Download DOCX
          </Button>
        </div>
      </div>

      <StatusAlert state={status} message={message} onRetry={() => void handleGenerate()} />

      <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.4fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Report Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rep-case">Complaint Reference</Label>
              <Select
                value={activeComplaint.id}
                onValueChange={(id) => {
                  setActiveComplaintId(id);
                  setLatestDraft("");
                }}
              >
                <SelectTrigger id="rep-case">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {dataset.complaints.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.id} · {c.district}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rep-type">Report Template</Label>
              <Select
                value={reportType}
                onValueChange={(nextType) => {
                  setReportType(nextType);
                  setLatestDraft("");
                  setStatus("idle");
                  setMessage("");
                }}
              >
                <SelectTrigger id="rep-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "Investigation report",
                    "Website analysis report",
                    "Payment analysis report",
                    "Evidence custody summary",
                    "Draft preservation notice",
                    "Section 94 BNSS Notice",
                  ].map((tpl) => (
                    <SelectItem key={tpl} value={tpl}>
                      {tpl}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-sm border bg-muted/25 p-3 text-xs">
              <p className="font-semibold">Case Verification Standing</p>
              <div className="mt-1.5">
                <VerificationPill status={activeComplaint.verificationStatus} />
              </div>
              {activeComplaint.verificationStatus !== "Officer Verified (Demo)" && (
                <p className="mt-1.5 text-[11px] text-[#B45309]">
                  Unverified draft: complete Step 12 (Officer Verification) before formal sign-off.
                </p>
              )}
            </div>

            <Button
              className="w-full"
              disabled={status === "loading"}
              onClick={() => void handleGenerate()}
            >
              {status === "loading" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileOutput className="size-4" />
              )}
              Generate Report Draft
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm">Live Dossier Preview · {activeComplaint.id}</CardTitle>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const blob = new Blob([previewText], { type: "text/plain;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${activeComplaint.id}-report-demo.txt`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success("Downloaded plain-text report draft.");
              }}
            >
              <Download className="size-3.5" /> Export TXT
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Report ID:</span>
                <span className="font-mono font-semibold text-[#0F2447]">
                  {existingForCase?.id ?? "Not generated yet"}
                </span>
                {existingForCase && (
                  <ProvenanceBadge
                    origin={existingForCase.recordOrigin}
                    serverLabel="Server Report ID"
                    demoLabel="Demo Report ID"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Generation Status:</span>
                <ReportStatusBadge
                  status={
                    status === "error" || status === "timeout" || status === "server_unavailable"
                      ? "Failed"
                      : existingForCase
                        ? (existingForCase.generationStatus ?? "Draft")
                        : "Not Generated"
                  }
                />
                {existingForCase?.createdAt && (
                  <span className="text-[11px] text-muted-foreground">
                    · {existingForCase.createdAt}
                  </span>
                )}
              </div>
              <div className="w-full text-[11px] text-[#475569]">
                <span className="font-semibold text-[#0F2447]">Legal Review Status:</span>{" "}
                {existingForCase?.legalReviewStatus ??
                  "Draft — Requires Authorized Human & Legal Review (no automated notice sending)"}
              </div>
            </div>
            {(() => {
              const caseIndicators = dataset.indicators.filter((ind) =>
                ind.sourceComplaintIds.includes(activeComplaint.id),
              );
              const caseEvidence = dataset.evidence.filter((ev) =>
                ev.complaintIds.includes(activeComplaint.id),
              );
              const riskScore = Number(
                activeComplaint.riskAssessment?.compositeScore ??
                  (activeComplaint.riskAssessment as { score?: number } | null)?.score ??
                  0,
              );
              const riskBand =
                riskScore >= 75
                  ? "HIGH"
                  : riskScore >= 40
                    ? "MODERATE"
                    : riskScore > 0
                      ? "LOW"
                      : "PENDING";
              const riskColor =
                riskBand === "HIGH"
                  ? "text-[#DC2626] border-[#FCA5A5] bg-[#FEF2F2]"
                  : riskBand === "MODERATE"
                    ? "text-[#D97706] border-[#FCD34D] bg-[#FFFBEB]"
                    : riskBand === "LOW"
                      ? "text-[#15803D] border-[#86EFAC] bg-[#F0FDF4]"
                      : "text-[#475569] border-[#CBD5E1] bg-[#F8FAFC]";
              const istNow =
                new Date().toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                }) + " IST";
              const payments = activeComplaint.paymentFindings ?? [];
              return (
                <div className="overflow-hidden rounded-lg border border-[#CBD5E1] bg-white shadow-sm">
                  {/* Cover Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B2046] px-5 py-4 text-white">
                    <div className="flex items-center gap-3">
                      <div className="grid size-9 place-items-center rounded-md border border-white/25 bg-[#13294B]">
                        <ShieldCheck className="size-5 text-[#FACC15]" />
                      </div>
                      <div>
                        <p className="text-sm font-bold tracking-wider">CYBER SENTINEL AI</p>
                        <p className="text-[10px] tracking-[0.12em] text-[#B9CEEE]">
                          INTELLIGENCE · INVESTIGATION · PROTECTION
                        </p>
                      </div>
                    </div>
                    <div className="rounded-md border border-white/25 bg-[#13294B] px-3 py-1.5 text-right">
                      <p className="text-[9px] uppercase tracking-wider text-[#B9CEEE]">Case Ref</p>
                      <p className="font-mono text-sm font-bold">{activeComplaint.id}</p>
                      <p className="text-[9px] text-[#FCA5A5]">● CONFIDENTIAL · DEMO</p>
                    </div>
                  </div>

                  {/* Title & Metadata Strip */}
                  <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                          {activeComplaint.category} · Digital Investigation
                        </p>
                        <h3 className="mt-0.5 text-xl font-bold text-[#0B2046]">
                          {reportType}
                        </h3>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs">
                        <div>
                          <p className="text-[9px] uppercase text-[#64748B]">Report Date</p>
                          <p className="font-semibold text-[#0F172A]">{istNow}</p>
                        </div>
                        <div>
                          <p className="text-[9px] uppercase text-[#64748B]">District</p>
                          <p className="font-semibold text-[#0F172A]">{activeComplaint.district}</p>
                        </div>
                        <div>
                          <p className="text-[9px] uppercase text-[#64748B]">Loss</p>
                          <p className="font-semibold text-[#0F172A] tabular-nums">
                            {activeComplaint.loss ?? "₹0"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[9px] uppercase text-[#64748B]">Risk</p>
                          <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${riskColor}`}>
                            {riskBand}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 p-5">
                    {/* Executive Summary + Risk Score */}
                    <div className="grid gap-4 md:grid-cols-[1.35fr_0.65fr]">
                      <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#0B2046]">
                          Executive Summary
                        </p>
                        <p className="mt-1.5 text-xs leading-5 text-[#334155]">
                          {activeComplaint.narrative || "No narrative recorded yet."}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5 text-[10.5px]">
                          <span className="rounded border border-[#BFDBFE] bg-white px-2 py-0.5 font-medium text-[#1E3A8A]">
                            Cluster: {activeComplaint.campaignId || "CL-UNASSIGNED"}
                          </span>
                          <span className="rounded border border-[#BFDBFE] bg-white px-2 py-0.5 font-medium text-[#1E3A8A]">
                            Indicators: {caseIndicators.length}
                          </span>
                          <span className="rounded border border-[#BFDBFE] bg-white px-2 py-0.5 font-medium text-[#1E3A8A]">
                            Evidence: {caseEvidence.length}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] p-4">
                        <svg viewBox="0 0 100 100" className="size-24 shrink-0" aria-label="Risk score gauge">
                          <circle cx="50" cy="50" r="40" fill="none" stroke="#E2E8F0" strokeWidth="10" />
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            fill="none"
                            stroke={
                              riskBand === "HIGH"
                                ? "#DC2626"
                                : riskBand === "MODERATE"
                                  ? "#D97706"
                                  : riskBand === "LOW"
                                    ? "#16A34A"
                                    : "#94A3B8"
                            }
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray={`${(Math.min(100, Math.max(0, riskScore)) / 100) * 251.2} 251.2`}
                            transform="rotate(-90 50 50)"
                          />
                          <text x="50" y="48" textAnchor="middle" className="fill-[#0B2046] text-[22px] font-extrabold">
                            {riskScore > 0 ? riskScore : "—"}
                          </text>
                          <text x="50" y="62" textAnchor="middle" className="fill-[#64748B] text-[9px] font-bold">
                            {riskBand}
                          </text>
                        </svg>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                            Overall Risk Score
                          </p>
                          <p className="text-xs font-semibold text-[#0F172A]">
                            {riskScore > 0 ? `${riskScore} / 100` : "Not computed yet"}
                          </p>
                          <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${riskColor}`}>
                            {riskBand}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 01 Indicators + 02 Payment Analysis */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-md border border-[#E2E8F0]">
                        <div className="flex items-center gap-2 border-b bg-[#F8FAFC] px-3 py-2">
                          <span className="rounded bg-[#0B2046] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            01
                          </span>
                          <span className="text-xs font-bold text-[#0B2046]">Indicators</span>
                        </div>
                        {caseIndicators.length > 0 ? (
                          <div className="divide-y text-xs">
                            {caseIndicators.map((ind) => (
                              <div key={ind.id} className="flex items-center justify-between gap-2 px-3 py-2">
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[#0F172A]">{ind.value}</p>
                                  <p className="text-[10.5px] text-[#64748B]">{ind.nodeType}</p>
                                </div>
                                <span className="shrink-0 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-medium text-[#334155]">
                                  {ind.confidence}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="px-3 py-4 text-center text-xs text-[#64748B]">No data yet</p>
                        )}
                      </div>

                      <div className="rounded-md border border-[#E2E8F0]">
                        <div className="flex items-center gap-2 border-b bg-[#F8FAFC] px-3 py-2">
                          <span className="rounded bg-[#0B2046] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            02
                          </span>
                          <span className="text-xs font-bold text-[#0B2046]">Payment Analysis</span>
                        </div>
                        {payments.length > 0 ? (
                          <div className="divide-y text-xs">
                            {payments.map((p) => (
                              <div key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[#0F172A]">{p.value}</p>
                                  <p className="text-[10.5px] text-[#64748B]">{p.gatewayName}</p>
                                </div>
                                <span className="shrink-0 font-semibold text-[#0F172A] tabular-nums">
                                  {p.reportedAmount}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="px-3 py-4 text-center text-xs text-[#64748B]">No data yet</p>
                        )}
                      </div>
                    </div>

                    {/* 03 Evidence Index */}
                    <div className="rounded-md border border-[#E2E8F0]">
                      <div className="flex items-center justify-between border-b bg-[#F8FAFC] px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#0B2046] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            03
                          </span>
                          <span className="text-xs font-bold text-[#0B2046]">Evidence Index</span>
                        </div>
                        <span className="text-[10px] font-semibold text-[#15803D]">
                          SHA-256 Chain of Custody
                        </span>
                      </div>
                      {caseEvidence.length > 0 ? (
                        <div className="divide-y text-xs">
                          {caseEvidence.map((ev) => (
                            <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0F172A]">
                                  {ev.id} · {ev.title}
                                </p>
                                <p className="font-mono text-[10px] text-[#64748B]">
                                  SHA-256: {ev.sha256 ? `${ev.sha256.slice(0, 18)}…${ev.sha256.slice(-8)}` : "Pending"}
                                </p>
                              </div>
                              <VerificationPill status={ev.verificationStatus} />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="px-3 py-4 text-center text-xs text-[#64748B]">No data yet</p>
                      )}
                    </div>

                    {/* 04 Website Review + 05 Timeline */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-md border border-[#E2E8F0]">
                        <div className="flex items-center gap-2 border-b bg-[#F8FAFC] px-3 py-2">
                          <span className="rounded bg-[#0B2046] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            04
                          </span>
                          <span className="text-xs font-bold text-[#0B2046]">Website Review</span>
                        </div>
                        {activeComplaint.websiteFinding ? (
                          <div className="space-y-1 p-3 text-xs">
                            <p className="font-semibold text-[#0F172A] break-all">
                              {activeComplaint.websiteFinding.url}
                            </p>
                            <p className="text-[11px] text-[#475569]">
                              Domain: {activeComplaint.websiteFinding.domain} · SSL:{" "}
                              {activeComplaint.websiteFinding.sslStatus} · Score:{" "}
                              <strong>
                                {activeComplaint.riskAssessment?.websiteRisk != null
                                  ? `${activeComplaint.riskAssessment.websiteRisk}/100`
                                  : "Pending"}
                              </strong>
                            </p>
                          </div>
                        ) : (
                          <p className="px-3 py-4 text-center text-xs text-[#64748B]">No data yet</p>
                        )}
                      </div>

                      <div className="rounded-md border border-[#E2E8F0]">
                        <div className="flex items-center gap-2 border-b bg-[#F8FAFC] px-3 py-2">
                          <span className="rounded bg-[#0B2046] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            05
                          </span>
                          <span className="text-xs font-bold text-[#0B2046]">Timeline</span>
                        </div>
                        {(() => {
                          const caseAud = dataset.auditLog.filter(
                            (a) => a.complaintId === activeComplaint.id || a.target === activeComplaint.id,
                          );
                          return caseAud.length > 0 ? (
                            <div className="divide-y text-xs">
                              {caseAud.slice(0, 5).map((a) => (
                                <div key={a.id} className="px-3 py-2">
                                  <p className="font-semibold text-[#0F172A]">{a.action}</p>
                                  <p className="text-[10px] text-[#64748B]">{a.time}</p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="px-3 py-4 text-center text-xs text-[#64748B]">No data yet</p>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Officer Verification Sign-off */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-md border border-[#E2E8F0] bg-[#FAFBFD] p-3 text-xs">
                        <p className="font-bold text-[#0B2046]">Officer Verification Status</p>
                        <div className="mt-1.5">
                          <VerificationPill status={activeComplaint.verificationStatus} />
                        </div>
                        <p className="mt-2 text-[11px] text-[#64748B]">
                          All technical and behavioural relationships are investigative leads only and require independent officer verification.
                        </p>
                      </div>
                      <div className="rounded-md bg-[#0B2046] p-3 text-xs text-white">
                        <p className="text-[10px] uppercase tracking-wider text-[#B9CEEE]">
                          Legal Review &amp; Sign-Off
                        </p>
                        <p className="mt-1 font-semibold">
                          Draft — Authorized Human Review Required
                        </p>
                        <p className="mt-1 text-[10.5px] text-[#CBD5E1]">
                          Report ID: {existingForCase?.id ?? "Pending generation"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2 text-[10px] text-[#64748B]">
                    <span>CYBER SENTINEL AI · Synthetic demo data for illustration only</span>
                    <span>{istNow} · Page 1 of 1</span>
                  </div>
                </div>
              );
            })()}
            <details className="rounded-md border border-[#E2E8F0] bg-[#FAFBFD]">
              <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-[#475569]">
                View raw plain-text report (TXT export source)
              </summary>
              <pre
                aria-label="Generated report preview"
                className="max-h-[300px] overflow-auto whitespace-pre-wrap border-t p-4 font-mono text-xs leading-5 text-[#0F1E3A]"
              >
                {previewText}
              </pre>
            </details>
          </CardContent>
        </Card>
      </div>

      <DemoDisclaimer />
    </div>
  );
}

// ============================================================================
// UNIFIED AUDIT LOGS (REACTIVE TO WORKFLOW ACTIONS)
// ============================================================================
export function UnifiedAuditLogsScreen() {
  const { dataset } = useInvestigation();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-tight">Audit Logs &amp; Activity History</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live session trail of synthetic uploads, correlations, evidence updates, and officer
            verification actions.
          </p>
        </div>
      </div>

      <Card className="rounded-md shadow-none">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Officer / Engine</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dataset.auditLog.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="size-3" /> {entry.time}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs font-medium">{entry.officer}</TableCell>
                  <TableCell className="text-xs">{entry.action}</TableCell>
                  <TableCell className="text-xs font-semibold text-[#1D4073]">
                    {entry.target}
                  </TableCell>
                  <TableCell>
                    <RiskPill label={entry.result} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <DemoDisclaimer />
    </div>
  );
}
