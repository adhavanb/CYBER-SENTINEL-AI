import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BellRing,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  FileCheck2,
  FileDown,
  FileSearch,
  FileOutput,
  FileText,
  Fingerprint,
  Globe,
  KeyRound,
  LockKeyhole,
  Mail,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { DashboardScreen } from "@/components/cyber-sentinel/dashboard";
import { InteractiveNetwork } from "@/components/cyber-sentinel/interactive-network";
import { BehaviouralSimilarityGraph } from "@/components/cyber-sentinel/behavioural-similarity-graph";
import { IntelligenceNetworkGraph } from "@/components/cyber-sentinel/intelligence-network-graph";
import { OfficerLoginScreen } from "@/components/cyber-sentinel/officer-login-screen";
import { useAuth } from "@/components/cyber-sentinel/auth-context";
import { useInvestigation } from "@/components/cyber-sentinel/investigation-context";
import { summarizeDashboardMetrics, SYNTHETIC_DEMO_BANNER } from "@/lib/investigation-model";
import {
  UnifiedAuditLogsScreen,
  UnifiedComplaintDetailsScreen,
  UnifiedComplaintManagementScreen,
  UnifiedEvidenceManagementScreen,
  UnifiedExtractedIndicatorsScreen,
  UnifiedIndicatorDetailsScreen,
  UnifiedInvestigationWorkspaceScreen,
  UnifiedPaymentAnalysisScreen,
  UnifiedReportsScreen,
  UnifiedRiskAnalysisScreen,
  UnifiedUploadComplaintsScreen,
  UnifiedWebsiteInvestigationScreen,
} from "@/components/cyber-sentinel/workflow-screens";
import {
  demoNotice,
  getScreenDefinition,
  monitoringRecords,
  officers,
  screenDefinitions,
  type ScreenDefinition,
} from "@/lib/cyber-sentinel-data";

type DataRow = Record<string, string>;
type DataColumn = { key: string; label: string };

function rowsFrom<T extends object>(items: T[]): DataRow[] {
  return items.map(
    (item) =>
      Object.fromEntries(
        Object.entries(item).map(([key, value]) => [key, String(value)]),
      ) as DataRow,
  );
}

function PageHeading({ screen, action }: { screen: ScreenDefinition; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="mb-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">
            Dashboard
          </Link>
          <span>/</span>
          <span>{screen.group}</span>
        </div>
        <h1 className="text-2xl font-bold leading-tight">{screen.title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{screen.description}</p>
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

function StatusBadge({ label }: { label: string }) {
  const lowered = label.toLowerCase();
  const style =
    lowered.includes("high") ||
    lowered.includes("changed") ||
    lowered.includes("denied") ||
    lowered.includes("error")
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : lowered.includes("medium") ||
          lowered.includes("review") ||
          lowered.includes("pending") ||
          lowered.includes("draft")
        ? "border-warning/30 bg-warning/10 text-warning"
        : lowered.includes("verified") ||
            lowered.includes("active") ||
            lowered.includes("resolved") ||
            lowered.includes("success")
          ? "border-success/30 bg-success/10 text-success"
          : "border-border bg-muted/50 text-muted-foreground";
  return (
    <Badge variant="outline" className={style}>
      {label}
    </Badge>
  );
}

function StatTile({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string;
  note?: string;
  icon: typeof Activity;
}) {
  return (
    <div className="rounded-md border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold">{value}</p>
        </div>
        <Icon className="size-4 text-primary" />
      </div>
      {note && <p className="mt-2 text-[11px] text-muted-foreground">{note}</p>}
    </div>
  );
}

function NoteBanner({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warning";
}) {
  return (
    <div
      className={`flex gap-2 rounded-md border p-3 text-xs leading-5 ${tone === "warning" ? "border-warning/30 bg-warning/10 text-warning" : "border-info/30 bg-info/10 text-info"}`}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

function exportCsv(filename: string, columns: DataColumn[], rows: DataRow[]) {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const csv = [
    columns.map((column) => quote(column.label)).join(","),
    ...rows.map((row) => columns.map((column) => quote(row[column.key] ?? "")).join(",")),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function DataTableScreen({
  screen,
  rows,
  columns,
  filterKey,
  metrics,
  action,
}: {
  screen: ScreenDefinition;
  rows: DataRow[];
  columns: DataColumn[];
  filterKey?: string;
  metrics?: { label: string; value: string; icon?: typeof Activity }[];
  action?: { label: string; onClick: () => void };
}) {
  const [query, setQuery] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<{
    title: string;
    category: string;
    text: string;
  } | null>(null);
  const [filterValue, setFilterValue] = useState("all");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState(columns[0]?.key ?? "");
  const [descending, setDescending] = useState(false);
  const [selectedRow, setSelectedRow] = useState<DataRow | null>(null);
  const selectedComplaintId = selectedRow?.["id"];
  const pageSize = 6;
  const filterOptions = useMemo(
    () =>
      filterKey
        ? Array.from(
            new Set(
              rows.map((row) => row[filterKey]).filter((value): value is string => Boolean(value)),
            ),
          )
        : [],
    [filterKey, rows],
  );
  const filteredRows = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matching = rows.filter((row) => {
      const matchesQuery =
        !term || Object.values(row).some((value) => value.toLowerCase().includes(term));
      const matchesFilter = filterValue === "all" || !filterKey || row[filterKey] === filterValue;
      return matchesQuery && matchesFilter;
    });
    return [...matching].sort((a, b) => {
      const left = a[sortKey] ?? "";
      const right = b[sortKey] ?? "";
      return descending ? right.localeCompare(left) : left.localeCompare(right);
    });
  }, [filterKey, filterValue, query, rows, sortKey, descending]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const visibleRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <>
            <Button
              variant="outline"
              onClick={() => exportCsv(`${screen.id}-demo.csv`, columns, filteredRows)}
            >
              <Download /> Export CSV
            </Button>
            {action && (
              <Button onClick={action.onClick}>
                <Plus /> {action.label}
              </Button>
            )}
          </>
        }
      />
      {metrics && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <StatTile
              key={metric.label}
              label={metric.label}
              value={metric.value}
              icon={metric.icon ?? Activity}
            />
          ))}
        </div>
      )}
      <div className="rounded-md border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              aria-label={`Search ${screen.title}`}
              placeholder={`Search ${screen.title.toLowerCase()}…`}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-muted-foreground" />
            {filterKey && (
              <Select
                value={filterValue}
                onValueChange={(value) => {
                  setFilterValue(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[170px]" aria-label="Filter records">
                  <SelectValue placeholder="All records" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All records</SelectItem>
                  {filterOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.key}>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                      onClick={() => {
                        setDescending(sortKey === column.key ? !descending : false);
                        setSortKey(column.key);
                      }}
                    >
                      {column.label}
                      <span aria-hidden="true">↕</span>
                    </button>
                  </TableHead>
                ))}
                <TableHead className="w-20 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.length ? (
                visibleRows.map((row, index) => (
                  <TableRow key={`${row[columns[0]?.key ?? "row"] ?? "record"}-${index}`}>
                    {columns.map((column) => (
                      <TableCell key={column.key} className="whitespace-nowrap text-xs">
                        {column.key.toLowerCase().includes("status") ||
                        column.key.toLowerCase().includes("priority") ||
                        column.key.toLowerCase().includes("risk") ||
                        column.key.toLowerCase().includes("severity") ||
                        column.key.toLowerCase().includes("result") ? (
                          <StatusBadge label={row[column.key] ?? "Unknown"} />
                        ) : (
                          <span
                            className={
                              column.key === columns[0]?.key
                                ? "font-semibold text-foreground"
                                : "text-muted-foreground"
                            }
                          >
                            {row[column.key] ?? "—"}
                          </span>
                        )}
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedRow(row)}>
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + 1}
                    className="h-28 text-center text-sm text-muted-foreground"
                  >
                    No matching records. Adjust the search or filter.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2.5 text-xs text-muted-foreground">
          <span>
            Showing {filteredRows.length === 0 ? 0 : (page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, filteredRows.length)} of {filteredRows.length}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft />
            </Button>
            <span>
              Page {page} of {pageCount}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              disabled={page >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              aria-label="Next page"
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
      <NoteBanner>{demoNotice}</NoteBanner>
      <Dialog
        open={selectedRow !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedRow(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record details</DialogTitle>
            <DialogDescription>Fictional details from the demonstration dataset.</DialogDescription>
          </DialogHeader>
          {selectedRow && (
            <div className="grid gap-3 sm:grid-cols-2">
              {columns.map((column) => (
                <div key={column.key} className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">{column.label}</p>
                  <p className="mt-1 break-words text-sm font-medium">
                    {selectedRow[column.key] ?? "—"}
                  </p>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            {screen.id === "complaints" && selectedComplaintId && (
              <Button asChild>
                <Link to="/complaint-details/$id" params={{ id: selectedComplaintId }}>
                  Open complaint details
                </Link>
              </Button>
            )}
            <Button variant="outline" onClick={() => setSelectedRow(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ComplaintManagement() {
  return <UnifiedComplaintManagementScreen />;
}

export function ComplaintDetailsScreen({ complaintId }: { complaintId?: string }) {
  return <UnifiedComplaintDetailsScreen {...(complaintId ? { complaintId } : {})} />;
}

function UploadComplaints() {
  return <UnifiedUploadComplaintsScreen />;
}

function InvestigationWorkspace() {
  return <UnifiedInvestigationWorkspaceScreen />;
}

function ExtractedIndicators() {
  return <UnifiedExtractedIndicatorsScreen />;
}

function IndicatorDetails() {
  return <UnifiedIndicatorDetailsScreen />;
}

function WebsiteInvestigation() {
  return <UnifiedWebsiteInvestigationScreen />;
}

function DomainIntelligence() {
  const screen = getScreenDefinition("domain-intelligence");
  const { activeComplaint, getIndicatorsForComplaint } = useInvestigation();
  const { runtime } = useAuth();
  const activeDomainInd = activeComplaint
    ? getIndicatorsForComplaint(activeComplaint.id).find((i) => i.nodeType === "Domain/URL")
    : undefined;
  const resolvedActiveDomain = (
    activeComplaint?.websiteFinding?.domain ||
    activeDomainInd?.value ||
    ""
  )
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    ?.split(":")[0] ?? "";
  const [domain, setDomain] = useState(resolvedActiveDomain);

  useEffect(() => {
    if (resolvedActiveDomain) {
      setDomain(resolvedActiveDomain);
      setSearched(false);
    }
  }, [activeComplaint?.id, resolvedActiveDomain]);
  const [searched, setSearched] = useState(false);
  const [osintLoading, setOsintLoading] = useState(false);
  const [osintResult, setOsintResult] = useState<{
    domain: string;
    status: string;
    message: string;
    cached: boolean;
    partial: boolean;
    source: string;
    scannedAt: string;
    domainAgeDays: number | null;
    creationDate: string;
    registrar: string;
    nameservers: string[];
    mxRecords?: string[];
    txtRecords?: string[];
    ipAddresses: string[];
    country: string;
    asn: string;
    subdomains: string[];
    relatedDomains: string[];
    similarDomains?: string[];
    coHostedSites?: string[];
    socialAccounts?: string[];
    webServer?: string;
    analyticsIds?: string[];
    emails: string[];
    phones: string[];
    blacklistHits: string[];
    sslDetails: string;
    disclaimer: string;
  } | null>(null);
  const [osintServiceOnline, setOsintServiceOnline] = useState<boolean | null>(null);
  const [osintQueueCounts, setOsintQueueCounts] = useState<{
    queued: number;
    scanning: number;
    complete: number;
    failed: number;
    cachedDomains: number;
  } | null>(null);

  useEffect(() => {
    if (!runtime.isLiveBackend) return;
    const normDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0]?.split(":")[0] ?? "";
    if (!normDomain) return;
    let cancelled = false;
    (async () => {
      try {
        const { getApiAccessToken } = await import("@/lib/investigation-api");
        const token = getApiAccessToken();
        const resp = await fetch(
          `${runtime.apiBaseUrl}/api/v1/osint/result?domain=${encodeURIComponent(normDomain)}`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} },
        );
        if (!resp.ok || cancelled) return;
        const payload = await resp.json();
        if (cancelled) return;
        if (payload?.found && payload.result) {
          setOsintResult(payload.result);
        }
      } catch {
        // Non-fatal: user can still click Run OSINT Enrichment manually
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [domain, runtime.apiBaseUrl, runtime.isLiveBackend]);

  useEffect(() => {
    if (!runtime.isLiveBackend) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const { getApiAccessToken } = await import("@/lib/investigation-api");
        const token = getApiAccessToken();
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
        const [stRes, qRes] = await Promise.all([
          fetch(`${runtime.apiBaseUrl}/api/v1/osint/status`, { headers }),
          fetch(`${runtime.apiBaseUrl}/api/v1/osint/queue`, { headers }),
        ]);
        if (cancelled) return;
        if (stRes.ok) {
          const stData = await stRes.json();
          setOsintServiceOnline(Boolean(stData.available));
        } else {
          setOsintServiceOnline(false);
        }
        if (qRes.ok) {
          const qData = await qRes.json();
          setOsintQueueCounts({
            queued: Number(qData?.counts?.queued ?? 0),
            scanning: Number(qData?.counts?.scanning ?? 0),
            complete: Number(qData?.counts?.complete ?? 0),
            failed: Number(qData?.counts?.failed ?? 0),
            cachedDomains: Number(qData?.cachedDomains ?? 0),
          });
        }
      } catch {
        if (!cancelled) setOsintServiceOnline(false);
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [runtime.isLiveBackend, runtime.apiBaseUrl]);

  if (!screen) return null;

  const runOsintEnrich = async (rescan = false) => {
    const trimmed = domain.trim();
    if (!trimmed) {
      toast.error("Enter a domain name.");
      return;
    }
    if (!runtime.isLiveBackend) {
      toast.info("OSINT service requires FastAPI backend mode (VITE_API_BASE_URL).");
      return;
    }
    setOsintLoading(true);
    try {
      const { getApiAccessToken } = await import("@/lib/investigation-api");
      const token = getApiAccessToken();
      const resp = await fetch(`${runtime.apiBaseUrl}/api/v1/osint/enrich`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          complaint_id: activeComplaint?.id ?? null,
          domain: trimmed,
          rescan,
        }),
      });
      if (!resp.ok) {
        toast.error(`OSINT enrichment failed (HTTP ${resp.status}).`);
        return;
      }
      const data = await resp.json();
      setOsintResult(data);
      if (data.status === "offline") {
        toast.warning("OSINT service offline — showing passive DNS fallback only.");
      } else if (data.status === "demo_domain") {
        toast.info("Demo domain — no public OSINT data.");
      } else {
        toast.success(`OSINT enrichment complete for ${data.domain}.`);
      }
    } catch {
      toast.error("OSINT service offline or unreachable.");
    } finally {
      setOsintLoading(false);
    }
  };

  const activeFinding = activeComplaint?.websiteFinding;

  const exportDomainSummary = () => {
    const payload = {
      banner: SYNTHETIC_DEMO_BANNER,
      complaintId: activeComplaint?.id ?? "UNASSIGNED",
      domain,
      registrar: activeFinding?.registrar ?? "Sample Registrar Ltd. (Demo)",
      ipAddress: activeFinding?.ipAddress ?? "192.0.2.41",
      nameserver: activeFinding?.nameserver ?? "ns1.demo-host.invalid",
      sslStatus: activeFinding?.sslStatus ?? "Sample only — unverified",
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${domain.replace(/[^a-z0-9.-]/gi, "_")}-domain-summary-demo.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded synthetic domain intelligence summary (JSON).");
  };

  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button variant="outline" onClick={exportDomainSummary}>
            <Download /> Export summary
          </Button>
        }
      />
      {runtime.isLiveBackend && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`inline-block size-2 rounded-full ${
                osintServiceOnline === true
                  ? "bg-emerald-600"
                  : osintServiceOnline === false
                    ? "bg-amber-500"
                    : "bg-slate-400"
              }`}
            />
            <span className="font-medium text-foreground">
              OSINT Automation (SpiderFoot):{" "}
              {osintServiceOnline === true
                ? "Online (30 passive modules)"
                : osintServiceOnline === false
                  ? "Offline"
                  : "Checking…"}
            </span>
          </div>
          {osintQueueCounts && (
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <span>Queued: <strong className="text-foreground">{osintQueueCounts.queued}</strong></span>
              <span>Scanning: <strong className="text-foreground">{osintQueueCounts.scanning}</strong></span>
              <span>Complete: <strong className="text-foreground">{osintQueueCounts.complete}</strong></span>
              <span>Failed: <strong className="text-foreground">{osintQueueCounts.failed}</strong></span>
              <span>Cached: <strong className="text-foreground">{osintQueueCounts.cachedDomains}</strong></span>
            </div>
          )}
        </div>
      )}
      <Card className="rounded-md shadow-none">
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row">
          <Input
            value={domain}
            onChange={(event) => {
              setDomain(event.target.value);
              setSearched(false);
            }}
            aria-label="Domain name"
            placeholder="Enter a domain"
          />
          <Button
            onClick={() => {
              if (!domain.trim()) {
                toast.error("Enter a domain name.");
                return;
              }
              setSearched(true);
              toast.success("Demo domain record loaded; no live lookup was performed.");
            }}
          >
            <Search /> Lookup sample
          </Button>
          <Button
            variant="secondary"
            disabled={osintLoading}
            onClick={() => void runOsintEnrich(false)}
          >
            <Globe className="size-4" />{" "}
            {osintLoading ? "Scanning OSINT…" : "Run OSINT Enrichment"}
          </Button>
          {osintResult && (
            <Button
              variant="outline"
              disabled={osintLoading}
              onClick={() => void runOsintEnrich(true)}
            >
              <RefreshCw className="size-4" /> Re-scan
            </Button>
          )}
        </CardContent>
      </Card>
      {osintResult && (
        <Card className="rounded-md border-[#BFDBFE] bg-[#F8FAFC] shadow-none">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="text-sm text-[#0B2046]">
                {osintResult.source} · {osintResult.domain}
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Scanned: {osintResult.scannedAt}
                {osintResult.cached ? " · Cached" : ""}
                {osintResult.partial ? " · Partial" : ""}
              </p>
            </div>
            <StatusBadge
              label={
                osintResult.status === "ok"
                  ? "OSINT Complete"
                  : osintResult.status === "partial"
                    ? "Partial (Timeout)"
                    : osintResult.status === "offline"
                      ? "OSINT Offline"
                      : osintResult.status === "demo_domain"
                        ? "Demo Domain"
                        : osintResult.status
              }
            />
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-muted-foreground">{osintResult.message}</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">Domain Age</p>
                <p
                  className={`font-semibold ${
                    osintResult.domainAgeDays !== null && osintResult.domainAgeDays < 30
                      ? "text-[#DC2626]"
                      : "text-foreground"
                  }`}
                >
                  {osintResult.domainAgeDays !== null
                    ? `${osintResult.domainAgeDays} days (${osintResult.creationDate})`
                    : "Unavailable"}
                </p>
              </div>
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">Registrar</p>
                <p className="font-semibold">{osintResult.registrar}</p>
              </div>
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">IP Addresses</p>
                <p className="font-mono font-semibold">
                  {osintResult.ipAddresses.length > 0
                    ? osintResult.ipAddresses.join(", ")
                    : "Unavailable"}
                </p>
              </div>
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">Country / ASN</p>
                <p className="font-semibold">
                  {osintResult.country} / {osintResult.asn}
                </p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">
                  Nameservers ({osintResult.nameservers.length})
                </p>
                <p className="font-mono">
                  {osintResult.nameservers.length > 0
                    ? osintResult.nameservers.join(", ")
                    : "Unavailable"}
                </p>
              </div>
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">
                  Blacklist Hits ({osintResult.blacklistHits.length})
                </p>
                <p className="font-semibold">
                  {osintResult.blacklistHits.length > 0
                    ? osintResult.blacklistHits.join(", ")
                    : "None reported"}
                </p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">
                  Subdomains ({osintResult.subdomains.length})
                </p>
                <p className="font-mono">
                  {osintResult.subdomains.length > 0
                    ? osintResult.subdomains.slice(0, 8).join(", ")
                    : "Unavailable"}
                </p>
              </div>
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">
                  Public Emails / Phones
                </p>
                <p>
                  {osintResult.emails.length > 0 || osintResult.phones.length > 0
                    ? [...osintResult.emails, ...osintResult.phones].slice(0, 6).join(", ")
                    : "Unavailable"}
                </p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">
                  Similar / Co-Hosted Domains
                </p>
                <p className="font-mono">
                  {(osintResult.similarDomains?.length ?? 0) > 0 || (osintResult.coHostedSites?.length ?? 0) > 0
                    ? [...(osintResult.similarDomains ?? []), ...(osintResult.coHostedSites ?? [])].slice(0, 8).join(", ")
                    : "Unavailable"}
                </p>
              </div>
              <div className="rounded border bg-white p-2.5">
                <p className="text-[10px] uppercase text-muted-foreground">
                  Web Server / Social / Analytics
                </p>
                <p>
                  {[
                    osintResult.webServer && osintResult.webServer !== "Unavailable" ? osintResult.webServer : null,
                    ...(osintResult.socialAccounts ?? []).slice(0, 3),
                    ...(osintResult.analyticsIds ?? []).slice(0, 2),
                  ]
                    .filter(Boolean)
                    .join(", ") || "Unavailable"}
                </p>
              </div>
            </div>
            <p className="text-[11px] italic text-muted-foreground">{osintResult.disclaimer}</p>
          </CardContent>
        </Card>
      )}
      {searched && (
        <p className="text-xs text-muted-foreground">
          Showing local sample context for{" "}
          <span className="font-medium text-foreground">{domain}</span> (linked case{" "}
          <span className="font-semibold text-foreground">{activeComplaint?.id}</span>); data is not
          verified.
        </p>
      )}
      {(() => {
        const normDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0]?.split(":")[0] ?? "";
        const isDemo =
          !normDomain ||
          normDomain.endsWith(".invalid") ||
          normDomain.endsWith(".test") ||
          normDomain === "example.com" ||
          normDomain === "example.net" ||
          normDomain === "example.org" ||
          normDomain.endsWith(".example.com") ||
          normDomain.endsWith(".example.net") ||
          normDomain.endsWith(".example.org");
        const matchedOsint =
          osintResult && osintResult.domain.toLowerCase() === normDomain ? osintResult : null;
        const hasLiveOsint = matchedOsint !== null && (matchedOsint.status === "ok" || matchedOsint.status === "partial");
        const isOffline = matchedOsint !== null && matchedOsint.status === "offline";
        const emptyLabel = isOffline
          ? "OSINT service offline — live data unavailable"
          : isDemo
            ? "Simulated demo data — domain does not resolve"
            : "Run OSINT Enrichment to load live domain data";
        const overviewBadge = hasLiveOsint
          ? "OSINT (SpiderFoot)"
          : isOffline
            ? "OSINT Offline"
            : isDemo
              ? "Simulated demo data — domain does not resolve"
              : "Awaiting OSINT";

        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-md shadow-none">
              <CardHeader className="flex flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle className="text-sm">Domain overview</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">{normDomain || "No domain selected"}</p>
                </div>
                <StatusBadge label={overviewBadge} />
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {hasLiveOsint ? (
                  [
                    { label: "Registrar", value: matchedOsint.registrar },
                    { label: "Registration date", value: matchedOsint.creationDate },
                    { label: "Country / ASN", value: `${matchedOsint.country} / ${matchedOsint.asn}` },
                    {
                      label: "Domain age",
                      value:
                        matchedOsint.domainAgeDays !== null
                          ? `${matchedOsint.domainAgeDays} days`
                          : "Unavailable",
                    },
                    {
                      label: "Nameserver",
                      value:
                        matchedOsint.nameservers.length > 0
                          ? matchedOsint.nameservers.join(", ")
                          : "Unavailable",
                    },
                    {
                      label: "IP address",
                      value:
                        matchedOsint.ipAddresses.length > 0
                          ? matchedOsint.ipAddresses.join(", ")
                          : "Unavailable",
                    },
                  ].map((item) => (
                    <div key={item.label} className="rounded-sm border p-3">
                      <p className="text-[11px] text-muted-foreground">{item.label}</p>
                      <p className="mt-1 break-all text-sm font-medium">{item.value}</p>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full rounded-sm border bg-muted/30 p-4 text-xs text-muted-foreground">
                    {emptyLabel}
                    {isDemo && activeFinding && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <div>
                          <span className="font-semibold text-foreground">Registrar:</span>{" "}
                          {activeFinding.registrar}
                        </div>
                        <div>
                          <span className="font-semibold text-foreground">IP:</span>{" "}
                          {activeFinding.ipAddress}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="rounded-md shadow-none">
              <CardHeader>
                <CardTitle className="text-sm">DNS &amp; nameservers</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {hasLiveOsint ? (
                  [
                    {
                      type: "A",
                      value:
                        matchedOsint.ipAddresses.length > 0
                          ? matchedOsint.ipAddresses.join(", ")
                          : "Unavailable",
                    },
                    {
                      type: "NS",
                      value:
                        matchedOsint.nameservers.length > 0
                          ? matchedOsint.nameservers.join(", ")
                          : "Unavailable",
                    },
                    {
                      type: "MX",
                      value:
                        (matchedOsint.mxRecords?.length ?? 0) > 0
                          ? (matchedOsint.mxRecords ?? []).join(", ")
                          : "Unavailable",
                    },
                    {
                      type: "TXT",
                      value:
                        (matchedOsint.txtRecords?.length ?? 0) > 0
                          ? (matchedOsint.txtRecords ?? []).join(", ")
                          : "Unavailable",
                    },
                  ].map((item) => (
                    <div
                      key={item.type}
                      className="grid grid-cols-[48px_minmax(0,1fr)] gap-3 border-b pb-2 text-xs last:border-b-0"
                    >
                      <Badge variant="secondary">{item.type}</Badge>
                      <span className="break-all font-medium">{item.value}</span>
                    </div>
                  ))
                ) : (
                  <p className="rounded-sm border bg-muted/30 p-4 text-xs text-muted-foreground">
                    {emptyLabel}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card className="rounded-md shadow-none">
              <CardHeader>
                <CardTitle className="text-sm">SSL certificate</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {hasLiveOsint ? (
                  <>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Status</span>
                      <StatusBadge label={matchedOsint.sslDetails !== "Unavailable" ? "OSINT Retrieved" : "Unavailable"} />
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Issuer / Details</span>
                      <span className="break-all text-right font-medium">{matchedOsint.sslDetails}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Scanned</span>
                      <span className="font-medium">{matchedOsint.scannedAt}</span>
                    </div>
                  </>
                ) : (
                  <p className="rounded-sm border bg-muted/30 p-4 text-xs text-muted-foreground">
                    {emptyLabel}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card className="rounded-md shadow-none">
              <CardHeader>
                <CardTitle className="text-sm">Related investigation records</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link
                  to="/$screen"
                  params={{ screen: "website-investigation" }}
              className="flex items-center justify-between rounded-sm border p-3 text-sm hover:bg-muted/40"
            >
              Website investigation <ArrowUpRight className="size-4 text-primary" />
            </Link>
            <Link
              to="/$screen"
              params={{ screen: "fraud-network" }}
              className="flex items-center justify-between rounded-sm border p-3 text-sm hover:bg-muted/40"
            >
              Fraud network graph <ArrowUpRight className="size-4 text-primary" />
            </Link>
          </CardContent>
        </Card>
          </div>
        );
      })()}
      <NoteBanner tone="warning">
        Live OSINT results come from local SpiderFoot passive modules (no API keys). Unavailable
        fields are never replaced with sample data and require independent officer verification.
      </NoteBanner>
    </div>
  );
}

function PaymentAnalysis() {
  return <UnifiedPaymentAnalysisScreen />;
}

function FraudNetwork() {
  return <InteractiveNetwork />;
}

function CampaignSimilarity() {
  return <BehaviouralSimilarityGraph />;
}

function RiskAnalysis() {
  return <UnifiedRiskAnalysisScreen />;
}

function EvidenceManagement() {
  return <UnifiedEvidenceManagementScreen />;
}

function MonitoringAlerts() {
  const screen = getScreenDefinition("monitoring-alerts");
  const [rows, setRows] = useState(rowsFrom(monitoringRecords));
  const [open, setOpen] = useState(false);
  const [domain, setDomain] = useState("");
  if (!screen) return null;
  const addDomain = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!domain.trim()) return;
    setRows((current) => [
      {
        domain,
        lastChecked: "Not checked",
        status: "Monitoring enabled",
        severity: "Low",
        owner: "Demo Officer A",
      },
      ...current,
    ]);
    setDomain("");
    setOpen(false);
    toast.success("Domain added to this session's demo watch list.");
  };
  return (
    <div className="space-y-5">
      <DataTableScreen
        screen={screen}
        rows={rows}
        filterKey="severity"
        columns={[
          { key: "domain", label: "Monitored domain" },
          { key: "lastChecked", label: "Last checked" },
          { key: "status", label: "Latest change" },
          { key: "severity", label: "Severity" },
          { key: "owner", label: "Assigned officer" },
        ]}
        metrics={[
          { label: "Monitored domains", value: String(rows.length), icon: Globe },
          {
            label: "High severity",
            value: String(rows.filter((r) => String(r["severity"] ?? "").toLowerCase() === "high").length),
            icon: ShieldAlert,
          },
          {
            label: "DNS changes",
            value: String(rows.filter((r) => String(r["status"] ?? "").toLowerCase().includes("dns")).length),
            icon: Activity,
          },
          { label: "Last check", value: rows[0]?.["lastChecked"] ? String(rows[0]["lastChecked"]) : "—", icon: Clock3 },
        ]}
        action={{ label: "Monitor domain", onClick: () => setOpen(true) }}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a domain to monitoring</DialogTitle>
            <DialogDescription>
              This adds a local demo row only; no external site is contacted.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addDomain} className="space-y-3">
            <Label htmlFor="monitor-domain">Domain name</Label>
            <Input
              id="monitor-domain"
              required
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
              placeholder="example.net"
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add to demo watch list</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function IntelligenceSharing() {
  return <IntelligenceNetworkGraph />;
}

function ReportsScreen() {
  return <UnifiedReportsScreen />;
}

function AuditLogs() {
  return <UnifiedAuditLogsScreen />;
}

function DistrictAnalytics() {
  const screen = getScreenDefinition("district-analytics");
  const { dataset } = useInvestigation();
  const [selectedDistrict, setSelectedDistrict] = useState("All districts");
  const summary = useMemo(() => summarizeDashboardMetrics(dataset), [dataset]);
  if (!screen) return null;

  const activeDistrict =
    selectedDistrict === "All districts"
      ? null
      : (summary.districtSummaries.find((item) => item.district === selectedDistrict) ?? null);

  const visibleComplaintsCount = activeDistrict
    ? activeDistrict.complaints
    : summary.totalComplaints;
  const visibleHighRiskCount = activeDistrict
    ? activeDistrict.highRiskCases
    : summary.highRiskCasesCount;
  const visibleLossLabel = activeDistrict ? activeDistrict.loss : summary.totalLossFormatted;
  const visibleResolutionRate = activeDistrict
    ? activeDistrict.resolutionRatePct
    : summary.resolutionRatePct;
  const visibleResolvedCount = activeDistrict
    ? activeDistrict.resolvedCases
    : summary.resolvedCasesCount;

  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button
            variant="outline"
            onClick={() => {
              const payload = {
                banner: SYNTHETIC_DEMO_BANNER,
                selectedDistrict,
                totals: {
                  complaints: visibleComplaintsCount,
                  highRiskCases: visibleHighRiskCount,
                  reportedLoss: visibleLossLabel,
                  resolutionRatePct: visibleResolutionRate,
                },
                districts: activeDistrict ? [activeDistrict] : summary.districtSummaries,
                exportedAt: new Date().toISOString(),
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `district-analytics-${selectedDistrict.toLowerCase().replace(/\s+/g, "-")}-demo.json`;
              a.click();
              URL.revokeObjectURL(url);
              toast.success("Downloaded synthetic district analytics report (JSON).");
            }}
          >
            <Download /> Export report
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <MapPin className="size-4 text-primary" />
          Reporting area
        </div>
        <Select value={selectedDistrict} onValueChange={setSelectedDistrict}>
          <SelectTrigger className="w-[200px]" aria-label="Select district">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All districts">All districts</SelectItem>
            {summary.districtSummaries.map((item) => (
              <SelectItem key={item.district} value={item.district}>
                {item.district}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Complaints"
          value={String(visibleComplaintsCount)}
          note="Synced with active demo cases"
          icon={FileText}
        />
        <StatTile
          label="High-risk cases"
          value={String(visibleHighRiskCount)}
          note="High-priority officer review"
          icon={ShieldAlert}
        />
        <StatTile
          label="Reported loss"
          value={visibleLossLabel}
          note="Fictional demo dataset total"
          icon={Activity}
        />
        <StatTile
          label="Resolution rate"
          value={`${visibleResolutionRate}%`}
          note={`${visibleResolvedCount} of ${visibleComplaintsCount} resolved`}
          icon={CheckCircle2}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.8fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Complaint volume by district</CardTitle>
            <p className="text-xs text-muted-foreground">
              Active reporting districts · unified synthetic demo dataset
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.districtSummaries}
                  margin={{ top: 8, right: 12, left: -20, bottom: 4 }}
                >
                  <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="district"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 6,
                      borderColor: "var(--border)",
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Bar dataKey="complaints" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">District statistics</CardTitle>
            <p className="text-xs text-muted-foreground">
              Select a district in the filter to focus.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {summary.districtSummaries.map((item) => (
              <button
                key={item.district}
                type="button"
                onClick={() => setSelectedDistrict(item.district)}
                className={`flex w-full items-center justify-between gap-2 rounded-sm border p-3 text-left ${selectedDistrict === item.district ? "border-primary/40 bg-primary/5" : "hover:bg-muted/40"}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.district}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.complaints} {item.complaints === 1 ? "case" : "cases"} · {item.loss}
                  </span>
                </span>
                <span className="text-xs font-medium text-primary">{item.sharePct}% share</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
      <NoteBanner>
        District comparisons use the same centralized synthetic demo dataset shown on the Dashboard
        and should not be interpreted as live crime statistics.
      </NoteBanner>
    </div>
  );
}

function UserManagement() {
  const screen = getScreenDefinition("user-management");
  const { officer } = useAuth();
  const [users, setUsers] = useState(() => {
    const base = rowsFrom(officers);
    if (
      officer &&
      !base.some((u) => String(u["name"] ?? "").toLowerCase() === officer.name.toLowerCase())
    ) {
      return [
        {
          name: `${officer.name} (${officer.badgeNumber})`,
          unit: officer.unit,
          role: officer.role,
          status: "Active",
          lastActive: "Now",
        },
        ...base,
      ];
    }
    return base;
  });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  if (!screen) return null;
  const addUser = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !unit.trim()) return;
    setUsers((items) => [
      { name, unit, role: "Investigator", status: "Invited", lastActive: "Never" },
      ...items,
    ]);
    setName("");
    setUnit("");
    setOpen(false);
    toast.success("Demo officer added to this session.");
  };
  return (
    <div className="space-y-5">
      <DataTableScreen
        screen={screen}
        rows={users}
        filterKey="status"
        columns={[
          { key: "name", label: "Officer" },
          { key: "unit", label: "Unit" },
          { key: "role", label: "Role" },
          { key: "status", label: "Status" },
          { key: "lastActive", label: "Last active" },
        ]}
        metrics={[
          { label: "Total users", value: String(users.length), icon: Users },
          {
            label: "Active",
            value: String(users.filter((u) => String(u["status"] ?? "").toLowerCase() === "active").length),
            icon: Activity,
          },
          {
            label: "Invited",
            value: String(users.filter((u) => String(u["status"] ?? "").toLowerCase() === "invited").length),
            icon: Mail,
          },
          {
            label: "Roles configured",
            value: String(new Set(users.map((u) => String(u["role"] ?? ""))).size),
            icon: LockKeyhole,
          },
        ]}
        action={{ label: "Add officer", onClick: () => setOpen(true) }}
      />
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Role permissions overview</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { role: "Administrator", access: "System settings, user roles, audit review" },
            { role: "Senior Investigator", access: "Case assignment, evidence review, reports" },
            { role: "Investigator", access: "Assigned cases, evidence, draft reports" },
            { role: "Analyst", access: "Indicator review, analytics, shared intelligence" },
          ].map((item) => (
            <div key={item.role} className="rounded-sm border p-3">
              <p className="text-sm font-semibold">{item.role}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.access}</p>
            </div>
          ))}
        </CardContent>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add demo officer</DialogTitle>
            <DialogDescription>
              This creates a temporary fictional row in the current browser session.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addUser} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="officer-name">Display name</Label>
              <Input
                id="officer-name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Demo Officer E"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="officer-unit">Unit</Label>
              <Input
                id="officer-unit"
                required
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                placeholder="Cyber Crime Unit"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add officer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OfficerProfile() {
  const screen = getScreenDefinition("officer-profile");
  const [saved, setSaved] = useState(false);
  if (!screen) return null;
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(true);
    toast.success("Profile changes saved for this demo session.");
  };
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button
            variant="outline"
            onClick={() => toast.info("Password change is simulated in this prototype.")}
          >
            <KeyRound /> Change password
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="rounded-md shadow-none">
          <CardContent className="flex flex-col items-center p-6 text-center">
            <div className="grid size-20 place-items-center rounded-full bg-primary/10 text-2xl font-bold text-primary">
              DO
            </div>
            <h2 className="mt-3 text-base font-semibold">Demo Officer A</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Investigator · Chennai Cyber Crime Unit
            </p>
            <Badge variant="outline" className="mt-3 border-success/30 bg-success/10 text-success">
              Active session
            </Badge>
            <Separator className="my-5" />
            <div className="w-full space-y-3 text-left text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Officer ID</span>
                <span className="font-medium">DEMO-OFC-014</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last sign-in</span>
                <span className="font-medium">Today · demo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Assigned cases</span>
                <span className="font-medium">12</span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Personal information</CardTitle>
            <p className="text-xs text-muted-foreground">
              Edits are stored only for this demo session.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-name">Display name</Label>
                <Input id="profile-name" defaultValue="Demo Officer A" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-email">Work email</Label>
                <Input
                  id="profile-email"
                  type="email"
                  defaultValue="officer.a@example.invalid"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-unit">Unit</Label>
                <Input id="profile-unit" defaultValue="Chennai Cyber Crime Unit" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-role">Assigned role</Label>
                <Input id="profile-role" value="Investigator" readOnly />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit">
                  {saved ? <Check /> : <FileCheck2 />}{" "}
                  {saved ? "Saved for this session" : "Save profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Access permissions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            "View assigned complaints",
            "Manage evidence records",
            "Prepare draft reports",
            "Review shared indicators",
          ].map((permission) => (
            <div key={permission} className="flex items-center gap-2 rounded-sm border p-3 text-sm">
              <CheckCircle2 className="size-4 text-success" />
              {permission}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function SystemSettings() {
  const screen = getScreenDefinition("system-settings");
  const [auditNotifications, setAuditNotifications] = useState(true);
  const [weeklySummary, setWeeklySummary] = useState(false);
  const [strictPrivacy, setStrictPrivacy] = useState(true);
  if (!screen) return null;
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button onClick={() => toast.success("Preferences saved for this demo session.")}>
            <Check /> Save settings
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Notification preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              {
                label: "High priority alerts",
                desc: "Show urgent monitoring changes",
                value: auditNotifications,
                set: setAuditNotifications,
              },
              {
                label: "Weekly activity summary",
                desc: "Include a weekly digest in notifications",
                value: weeklySummary,
                set: setWeeklySummary,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 border-b pb-4 last:border-b-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
                <Switch checked={item.value} onCheckedChange={item.set} aria-label={item.label} />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Privacy & safety</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b pb-4">
              <div>
                <p className="text-sm font-medium">Mask personal data by default</p>
                <p className="text-xs text-muted-foreground">
                  Keep the demo display limited to fictional identifiers.
                </p>
              </div>
              <Switch
                checked={strictPrivacy}
                onCheckedChange={setStrictPrivacy}
                aria-label="Mask personal data by default"
              />
            </div>
            <div className="rounded-sm border bg-muted/30 p-3">
              <p className="text-sm font-semibold">Session behavior</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Preferences are stored locally in the browser session; authentication and complaint
                records use the configured FastAPI backend when connected.
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Application preferences</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "Language", value: "English" },
              { label: "Timezone", value: "Asia/Kolkata · sample" },
              { label: "Date format", value: "DD MMM YYYY" },
              { label: "Default landing screen", value: "Dashboard" },
            ].map((item) => (
              <div key={item.label} className="rounded-sm border p-3">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-sm font-medium">{item.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SystemHealth() {
  const screen = getScreenDefinition("system-health");
  const { runtime, connectionStatus, lastCheckedAt, retryConnection } = useAuth();
  const [refreshedAt, setRefreshedAt] = useState("Just now");
  if (!screen) return null;
  const refresh = () => {
    void retryConnection();
    setRefreshedAt(new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST");
    toast.success("Service health status refreshed.");
  };
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button variant="outline" onClick={refresh}>
            <RefreshCw /> Refresh status
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { title: "Application shell", status: "Operational", detail: "Frontend SPA active" },
          {
            title: "FastAPI backend",
            status: connectionStatus === "Backend Connected" ? "Operational" : connectionStatus,
            detail: runtime.isLiveBackend ? runtime.apiBaseUrl : "Synthetic Demo Mode",
          },
          {
            title: "Authentication",
            status: runtime.isLiveBackend ? "JWT Active" : "Simulated",
            detail: runtime.isLiveBackend ? "Session validated via /auth/me" : "No backend connected",
          },
          { title: "External lookups", status: "Disabled", detail: "Sandbox/SSRF protected" },
        ].map((item) => (
          <Card key={item.title} className="rounded-md shadow-none">
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <Server className="size-4 text-primary" />
                <StatusBadge label={item.status} />
              </div>
              <p className="mt-3 text-sm font-semibold">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.8fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Service status</CardTitle>
            <p className="text-xs text-muted-foreground">Updated {refreshedAt}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { service: "Frontend rendering", latency: "Local" },
              { service: "Graph interaction", latency: "Local" },
              { service: "Chart rendering", latency: "Local" },
              { service: "Report export", latency: "Browser" },
            ].map((item) => (
              <div
                key={item.service}
                className="flex items-center justify-between gap-3 border-b pb-2 text-sm last:border-b-0"
              >
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-success" />
                  {item.service}
                </span>
                <span className="text-xs text-muted-foreground">{item.latency}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Service limitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-5 text-muted-foreground">
            <p>
              {runtime.isLiveBackend
                ? `Connected to FastAPI backend (${runtime.apiBaseUrl}) with JWT session validation via /api/v1/auth/me. External internet lookups remain sandboxed and SSRF-protected.`
                : "Running in Synthetic Demo Mode. Configure VITE_API_BASE_URL to connect a FastAPI backend, database, and JWT authentication."}
            </p>
            <p>All investigation leads require independent officer verification before action.</p>
            <Link
              to="/$screen"
              params={{ screen: "help" }}
              className="inline-flex items-center gap-2 font-medium text-primary"
            >
              Read the user guide <ArrowRight className="size-3" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Notifications() {
  const screen = getScreenDefinition("notifications");
  const [readIds, setReadIds] = useState<string[]>([]);
  const [filter, setFilter] = useState("all");
  if (!screen) return null;
  const items = [
    {
      id: "alert-1",
      title: "Website content changed",
      detail: "Flagged domain status updated · awaiting officer review",
      type: "Monitoring",
    },
    {
      id: "alert-2",
      title: "New complaint assigned",
      detail: "Recent complaint record · awaiting officer review",
      type: "Complaint",
    },
    {
      id: "alert-3",
      title: "Evidence review pending",
      detail: "Evidence artifact · SHA-256 verification pending",
      type: "Evidence",
    },
    {
      id: "alert-4",
      title: "Weekly summary is ready",
      detail: "Demo activity · Yesterday",
      type: "System",
    },
  ];
  const unreadCount = items.filter((item) => !readIds.includes(item.id)).length;
  const filtered = items.filter(
    (item) => filter === "all" || (filter === "unread" && !readIds.includes(item.id)),
  );
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button variant="outline" onClick={() => setReadIds(items.map((item) => item.id))}>
            <Check /> Mark all read
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Unread" value={String(unreadCount)} icon={BellRing} />
        <StatTile label="Monitoring alerts" value="14" icon={Globe} />
        <StatTile label="Pending actions" value="4" icon={Clock3} />
      </div>
      <Card className="rounded-md shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm">Notification inbox</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">{unreadCount} unread · demo data</p>
          </div>
          <div className="flex gap-1 rounded-md bg-muted p-1">
            <Button
              size="sm"
              variant={filter === "all" ? "secondary" : "ghost"}
              onClick={() => setFilter("all")}
            >
              All
            </Button>
            <Button
              size="sm"
              variant={filter === "unread" ? "secondary" : "ghost"}
              onClick={() => setFilter("unread")}
            >
              Unread
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {filtered.map((item) => {
            const read = readIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-sm border p-3 ${read ? "bg-background" : "bg-info/5"}`}
              >
                <div className="flex min-w-0 gap-3">
                  <span
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${read ? "bg-muted-foreground/30" : "bg-info"}`}
                  />
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                    <Badge variant="secondary" className="mt-2">
                      {item.type}
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setReadIds((current) =>
                      read ? current.filter((id) => id !== item.id) : [...current, item.id],
                    )
                  }
                >
                  {read ? "Mark unread" : "Mark read"}
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

function HelpGuide() {
  const screen = getScreenDefinition("help");
  const [query, setQuery] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<{
    title: string;
    category: string;
    text: string;
  } | null>(null);
  if (!screen) return null;
  const articles = [
    {
      title: "Complaint review workflow",
      category: "Investigations",
      text: "Search by complaint ID, filter by district or status, then open a record for review.",
    },
    {
      title: "Preserving evidence",
      category: "Evidence",
      text: "Record collection time, related case, hash, and current custody status.",
    },
    {
      title: "Website review",
      category: "Investigations",
      text: "Use the prototype form to create a local review entry; no live website is contacted.",
    },
    {
      title: "Risk scores and confidence",
      category: "Intelligence",
      text: "Treat every score as an indicator for review, not a finding of guilt.",
    },
    {
      title: "Preparing draft reports",
      category: "Reports",
      text: "Generated notices remain drafts and require officer and legal review.",
    },
    {
      title: "Privacy-preserving sharing",
      category: "Administration",
      text: "Share only necessary, non-identifying indicators with an approved purpose.",
    },
  ];
  const visibleArticles = articles.filter((article) =>
    `${article.title} ${article.category} ${article.text}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const demoLinks = screenDefinitions.filter((item) =>
    [
      "login",
      "forgot-password",
      "reset-password",
      "access-denied",
      "not-found",
      "server-error",
    ].includes(item.id),
  );
  return (
    <div className="space-y-5">
      <PageHeading screen={screen} />
      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the user guide…"
          aria-label="Search the user guide"
          className="pl-9"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visibleArticles.map((article) => (
          <Card key={article.title} className="rounded-md shadow-none">
            <CardContent className="p-4">
              <Badge variant="secondary">{article.category}</Badge>
              <h2 className="mt-3 text-sm font-semibold">{article.title}</h2>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{article.text}</p>
              <Button
                variant="link"
                className="mt-2 h-auto px-0"
                onClick={() => setSelectedArticle(article)}
              >
                Read guide <ArrowRight />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <Dialog
        open={selectedArticle !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedArticle(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedArticle?.title}</DialogTitle>
            <DialogDescription>{selectedArticle?.category}</DialogDescription>
          </DialogHeader>
          <p className="text-sm leading-6 text-muted-foreground">{selectedArticle?.text}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedArticle(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {visibleArticles.length === 0 && (
        <p className="rounded-md border bg-card p-6 text-center text-sm text-muted-foreground">
          No guide topics match your search.
        </p>
      )}
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Authentication and error screen examples</CardTitle>
          <p className="text-xs text-muted-foreground">
            These routes demonstrate the expected standalone workflows.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {demoLinks.map((item) => (
            <Button key={item.id} asChild variant="outline" size="sm">
              <Link to="/$screen" params={{ screen: item.id }}>
                {item.title}
              </Link>
            </Button>
          ))}
        </CardContent>
      </Card>
      <NoteBanner>{demoNotice}</NoteBanner>
    </div>
  );
}

function AuthBrand() {
  return (
    <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 border-b bg-primary px-4 py-4 text-primary-foreground">
      <div className="flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-sm border border-primary-foreground/30">
          <ShieldCheck className="size-6" />
        </div>
        <div>
          <p className="text-xs font-semibold">TAMIL NADU POLICE</p>
          <p className="text-[10px] opacity-80">Cyber Crime Wing</p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-sm font-bold">CYBER SENTINEL AI</p>
        <p className="text-[10px] opacity-80">Investigation & Intelligence Portal</p>
      </div>
    </div>
  );
}

function ForgotPasswordScreen() {
  const [sent, setSent] = useState(false);
  const screen = getScreenDefinition("forgot-password");
  if (!screen) return null;
  return (
    <div className="mx-auto min-h-screen max-w-4xl bg-muted/30 px-4 py-8 sm:px-8">
      <AuthBrand />
      <div className="mx-auto max-w-lg bg-background p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="text-success">1 · Verify officer</span>
          <span>→</span>
          <span>2 · Reset password</span>
        </div>
        <div className="mx-auto max-w-sm text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <Mail className="size-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">Forgot password?</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter the work email associated with your demo officer account.
          </p>
        </div>
        <form
          className="mx-auto mt-6 max-w-sm space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setSent(true);
            toast.success("A simulated reset link is ready.");
          }}
        >
          <Label htmlFor="forgot-email">Work email</Label>
          <Input id="forgot-email" type="email" required placeholder="officer@example.invalid" />
          <Button type="submit" className="w-full">
            Send reset link <ArrowRight />
          </Button>
          {sent && (
            <div className="rounded-sm border border-success/30 bg-success/10 p-3 text-xs text-success">
              Demo reset request recorded. Continue to the reset screen to finish the simulated
              flow.
            </div>
          )}
          <Button asChild type="button" variant="link" className="w-full">
            <Link to="/$screen" params={{ screen: "reset-password" }}>
              Continue to reset password
            </Link>
          </Button>
          <Button asChild type="button" variant="ghost" className="w-full">
            <Link to="/$screen" params={{ screen: "login" }}>
              <ArrowLeft /> Back to login
            </Link>
          </Button>
        </form>
        <p className="mt-6 text-center text-[10px] text-muted-foreground">
          Authentication is simulated in this frontend-only prototype.
        </p>
      </div>
    </div>
  );
}

function ResetPasswordScreen() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const screen = getScreenDefinition("reset-password");
  if (!screen) return null;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("The passwords do not match.");
      return;
    }
    toast.success("Demo password updated. Sign in to continue.");
    void navigate({ to: "/$screen", params: { screen: "login" } });
  };
  return (
    <div className="mx-auto min-h-screen max-w-4xl bg-muted/30 px-4 py-8 sm:px-8">
      <AuthBrand />
      <div className="mx-auto max-w-lg bg-background p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-center gap-2 text-xs">
          <span className="text-success">✓ Verify officer</span>
          <span>→</span>
          <span className="font-semibold text-primary">2 · Reset password</span>
        </div>
        <div className="mx-auto max-w-sm text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <KeyRound className="size-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">Reset password</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Create a new password for the simulated demo flow.
          </p>
        </div>
        <form onSubmit={submit} className="mx-auto mt-6 max-w-sm space-y-3">
          <div className="space-y-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm new password</Label>
            <Input
              id="confirm-password"
              type="password"
              minLength={8}
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Use at least 8 characters. Passwords are not stored by this demo.
          </p>
          <Button type="submit" className="w-full">
            Update password
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link to="/$screen" params={{ screen: "login" }}>
              Back to login
            </Link>
          </Button>
        </form>
      </div>
    </div>
  );
}

function ErrorScreen({ screenId }: { screenId: "access-denied" | "not-found" | "server-error" }) {
  const screen = getScreenDefinition(screenId);
  if (!screen) return null;
  const status = screenId === "not-found" ? "404" : screenId === "server-error" ? "500" : "403";
  const title =
    screenId === "not-found"
      ? "Page not found"
      : screenId === "server-error"
        ? "Internal server error"
        : "Access denied";
  const detail =
    screenId === "not-found"
      ? "The requested page could not be found in this demonstration."
      : screenId === "server-error"
        ? "The demo service could not complete this request."
        : "Your demo role does not have permission to open this area.";
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col bg-muted/30 px-4 py-8 sm:px-8">
      <AuthBrand />
      <main className="mx-auto my-auto w-full max-w-xl bg-background p-6 text-center shadow-sm sm:p-9">
        <div className="text-6xl font-bold text-primary">{status}</div>
        <div className="mx-auto mt-3 grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          {screenId === "access-denied" ? (
            <LockKeyhole />
          ) : screenId === "server-error" ? (
            <Server />
          ) : (
            <FileSearch />
          )}
        </div>
        <h1 className="mt-3 text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
        <div className="mx-auto mt-5 max-w-sm rounded-sm border bg-muted/30 p-3 text-left text-xs">
          <p>
            <span className="text-muted-foreground">Reference:</span> DEMO-{status}-028
          </p>
          <p className="mt-1">
            <span className="text-muted-foreground">Environment:</span> Frontend prototype
          </p>
          <p className="mt-1">
            <span className="text-muted-foreground">Timestamp:</span> Demo session
          </p>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to="/">Return to dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/$screen" params={{ screen: "login" }}>
              Go to login
            </Link>
          </Button>
          {screenId === "server-error" && (
            <Button variant="outline" onClick={() => window.location.reload()}>
              <RefreshCw /> Try again
            </Button>
          )}
        </div>
        <p className="mt-5 text-[10px] text-muted-foreground">
          This is a demonstration screen. No incident has been recorded.
        </p>
      </main>
    </div>
  );
}

export function ScreenPage({ screenId }: { screenId: string }) {
  const screen = getScreenDefinition(screenId);
  if (!screen) return <ErrorScreen screenId="not-found" />;
  switch (screen.id) {
    case "dashboard":
      return <DashboardScreen />;
    case "complaints":
      return <ComplaintManagement />;
    case "complaint-details":
      return <ComplaintDetailsScreen />;
    case "upload-complaints":
      return <UploadComplaints />;
    case "investigation-workspace":
      return <InvestigationWorkspace />;
    case "extracted-indicators":
      return <ExtractedIndicators />;
    case "indicator-details":
      return <IndicatorDetails />;
    case "website-investigation":
      return <WebsiteInvestigation />;
    case "domain-intelligence":
      return <DomainIntelligence />;
    case "payment-analysis":
      return <PaymentAnalysis />;
    case "fraud-network":
      return <FraudNetwork />;
    case "campaign-similarity":
      return <CampaignSimilarity />;
    case "risk-analysis":
      return <RiskAnalysis />;
    case "evidence-management":
      return <EvidenceManagement />;
    case "monitoring-alerts":
      return <MonitoringAlerts />;
    case "intelligence-sharing":
      return <IntelligenceSharing />;
    case "reports":
      return <ReportsScreen />;
    case "audit-logs":
      return <AuditLogs />;
    case "district-analytics":
      return <DistrictAnalytics />;
    case "user-management":
      return <UserManagement />;
    case "officer-profile":
      return <OfficerProfile />;
    case "system-settings":
      return <SystemSettings />;
    case "system-health":
      return <SystemHealth />;
    case "notifications":
      return <Notifications />;
    case "help":
      return <HelpGuide />;
    case "login":
      return <OfficerLoginScreen />;
    case "forgot-password":
      return <ForgotPasswordScreen />;
    case "reset-password":
      return <ResetPasswordScreen />;
    case "access-denied":
      return <ErrorScreen screenId="access-denied" />;
    case "not-found":
      return <ErrorScreen screenId="not-found" />;
    case "server-error":
      return <ErrorScreen screenId="server-error" />;
    default:
      return <ErrorScreen screenId="not-found" />;
  }
}
