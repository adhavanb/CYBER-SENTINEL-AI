import { useMemo, useState, type FormEvent, type ReactNode } from "react";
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
  Eye,
  EyeOff,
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
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  auditRecords,
  complaints,
  demoNotice,
  districtStats,
  evidenceRecords,
  getScreenDefinition,
  indicators,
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
  const screen = getScreenDefinition("complaints");
  if (!screen) return null;
  const data = rowsFrom(complaints);
  return (
    <DataTableScreen
      screen={screen}
      rows={data}
      filterKey="status"
      columns={[
        { key: "id", label: "Complaint ID" },
        { key: "date", label: "Date" },
        { key: "district", label: "District" },
        { key: "category", label: "Category" },
        { key: "loss", label: "Financial loss" },
        { key: "status", label: "Status" },
        { key: "priority", label: "Priority" },
        { key: "assignedTo", label: "Assigned officer" },
      ]}
      metrics={[
        { label: "Total complaints", value: "1,284", icon: FileText },
        { label: "New complaints", value: "48", icon: BellRing },
        { label: "Under investigation", value: "212", icon: Search },
        { label: "Closed this month", value: "186", icon: CheckCircle2 },
      ]}
    />
  );
}

export function ComplaintDetailsScreen({ complaintId }: { complaintId?: string }) {
  const screen = getScreenDefinition("complaint-details");
  const complaint = complaints.find((item) => item.id === complaintId) ?? complaints[0];
  if (!screen || !complaint) return null;
  const relatedIndicators = indicators.filter((item) => item.source === complaint.id);
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <>
            <Button
              variant="outline"
              onClick={() => toast.info("Case note panel opened in this demo.")}
            >
              <FileCheck2 /> Add note
            </Button>
            <Button onClick={() => toast.info("Draft report prepared for review.")}>
              <FileOutput /> Create report
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(290px,0.8fr)]">
        <div className="min-w-0 space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <p className="text-xs text-muted-foreground">Complaint ID</p>
                <CardTitle className="mt-1 text-lg">{complaint.id}</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Received {complaint.date} · {complaint.district}
                </p>
              </div>
              <StatusBadge label={complaint.status} />
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "Category", value: complaint.category },
                { label: "Reported financial loss", value: complaint.loss },
                { label: "Priority", value: complaint.priority },
              ].map((item) => (
                <div key={item.label} className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">{item.label}</p>
                  <p className="mt-1 text-sm font-medium">{item.value}</p>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Complaint overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { label: "Reporting district", value: complaint.district },
                  { label: "Assigned officer", value: complaint.assignedTo },
                  { label: "Received date", value: complaint.date },
                  { label: "Intake channel", value: "Demo portal entry" },
                ].map((item) => (
                  <div key={item.label} className="border-b pb-2">
                    <p className="text-[11px] text-muted-foreground">{item.label}</p>
                    <p className="mt-1 text-sm font-medium">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-sm border bg-muted/30 p-3">
                <p className="text-xs font-semibold">Summary</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  A fictional complainant reports an online {complaint.category.toLowerCase()}{" "}
                  approach. The amount, date, and references are illustrative and must be
                  independently verified.
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Extracted indicators</CardTitle>
              <p className="text-xs text-muted-foreground">
                Demo references associated with this complaint.
              </p>
            </CardHeader>
            <CardContent>
              {relatedIndicators.length ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Value</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Risk</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {relatedIndicators.map((item) => (
                        <TableRow key={item.value}>
                          <TableCell className="font-medium">{item.value}</TableCell>
                          <TableCell>{item.type}</TableCell>
                          <TableCell>
                            <StatusBadge label={item.status} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge label={item.risk} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No sample indicators are linked to this complaint.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        <aside className="min-w-0 space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Victim information</CardTitle>
              <p className="text-xs text-muted-foreground">Privacy-safe demo view</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-[11px] text-muted-foreground">Name</p>
                <p className="mt-1 text-sm font-medium">Withheld in prototype</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Contact details</p>
                <p className="mt-1 text-sm font-medium">Not included</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">District</p>
                <p className="mt-1 text-sm font-medium">{complaint.district}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Investigation timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { time: "28 Nov · 10:42", event: "Evidence record linked", detail: "EVD-DEMO-142" },
                {
                  time: "28 Nov · 10:15",
                  event: "Indicators extracted",
                  detail: `${relatedIndicators.length} sample references`,
                },
                {
                  time: "28 Nov · 09:50",
                  event: "Complaint reviewed",
                  detail: complaint.assignedTo,
                },
              ].map((item) => (
                <div key={item.event} className="flex gap-3">
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                  <div>
                    <p className="text-xs font-medium">{item.event}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {item.time} · {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <NoteBanner>{demoNotice}</NoteBanner>
        </aside>
      </div>
    </div>
  );
}

function UploadComplaints() {
  const screen = getScreenDefinition("upload-complaints");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [validated, setValidated] = useState(false);
  if (!screen) return null;
  const acceptFile = (candidate: File | undefined) => {
    if (!candidate) return;
    setFile(candidate);
    setProgress(0);
    setValidated(false);
  };
  const validate = () => {
    if (!file) {
      toast.error("Choose a CSV or Excel file first.");
      return;
    }
    setProgress(18);
    setValidated(false);
    window.setTimeout(() => setProgress(64), 180);
    window.setTimeout(() => {
      setProgress(100);
      setValidated(true);
      toast.success("File checked in demo mode. No records were imported.");
    }, 560);
  };
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button
            variant="outline"
            onClick={() => toast.info("Downloadable CSV template is ready for the demo.")}
          >
            <ArrowDownToLine /> Download template
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.8fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Upload complaint file</CardTitle>
            <p className="text-sm text-muted-foreground">CSV or Excel · Maximum 10 MB</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <label
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                acceptFile(event.dataTransfer.files.item(0) ?? undefined);
              }}
              className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed bg-muted/30 px-4 text-center transition-colors hover:bg-muted/60"
            >
              <Upload className="size-8 text-primary" />
              <span className="mt-3 text-sm font-semibold">Drop a complaint file here</span>
              <span className="mt-1 text-xs text-muted-foreground">
                or browse your device · CSV, XLSX, XLS
              </span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="sr-only"
                onChange={(event) => acceptFile(event.currentTarget.files?.item(0) ?? undefined)}
                aria-label="Choose complaint file"
              />
            </label>
            {file && (
              <div className="rounded-md border p-3">
                <div className="flex items-center gap-3">
                  <FileText className="size-5 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB ·{" "}
                      {file.type || "File type detected by extension"}
                    </p>
                  </div>
                  <StatusBadge
                    label={validated ? "Validated" : progress > 0 ? "Validating" : "Selected"}
                  />
                </div>
                {progress > 0 && (
                  <Progress
                    value={progress}
                    className="mt-3 h-2"
                    aria-label="Upload validation progress"
                  />
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={validate} disabled={!file}>
                <Check /> Validate file
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setFile(null);
                  setValidated(false);
                  setProgress(0);
                }}
              >
                Clear selection
              </Button>
            </div>
            <NoteBanner tone="warning">
              This frontend preview validates the selected file name and displays sample rows only.
              It does not read or import file contents.
            </NoteBanner>
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Validation summary</CardTitle>
            <p className="text-sm text-muted-foreground">
              Review before any future import workflow.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: "File type", value: file ? "Accepted for demo" : "Waiting for file" },
              {
                label: "File size",
                value: file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "—",
              },
              {
                label: "Required columns",
                value: validated ? "7 of 7 present (sample)" : "Not checked",
              },
              { label: "Records ready", value: validated ? "12 sample rows" : "—" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex justify-between gap-3 border-b pb-2 text-sm last:border-b-0"
              >
                <span className="text-muted-foreground">{item.label}</span>
                <span className="text-right font-medium">{item.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Sample complaint preview</CardTitle>
          <p className="text-sm text-muted-foreground">
            Fictional rows shown to demonstrate the review step.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Complaint ID</TableHead>
                  <TableHead>District</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Loss</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {complaints.slice(0, 4).map((complaint) => (
                  <TableRow key={complaint.id}>
                    <TableCell className="font-medium">{complaint.id}</TableCell>
                    <TableCell>{complaint.district}</TableCell>
                    <TableCell>{complaint.category}</TableCell>
                    <TableCell>{complaint.loss}</TableCell>
                    <TableCell>
                      <StatusBadge label={complaint.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function InvestigationWorkspace() {
  const screen = getScreenDefinition("investigation-workspace");
  const [tab, setTab] = useState("overview");
  if (!screen) return null;
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <>
            <Button
              variant="outline"
              onClick={() => toast.success("Case note saved in this session.")}
            >
              <FileCheck2 /> Add case note
            </Button>
            <Button onClick={() => toast.info("Investigation report draft opened.")}>
              <FileOutput /> Create report
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.8fr)]">
        <div className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Active investigation</p>
                  <h2 className="mt-1 text-lg font-bold">DEMO-CC-0481</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Investment approach · Chennai · Reported 28 Nov 2026
                  </p>
                </div>
                <StatusBadge label="Under investigation" />
              </div>
              <Separator className="my-4" />
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Assigned officer</p>
                  <p className="mt-1 text-sm font-medium">Demo Officer A</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Reported loss</p>
                  <p className="mt-1 text-sm font-medium">₹4,80,000</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Priority</p>
                  <StatusBadge label="High" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="evidence">Evidence</TabsTrigger>
              <TabsTrigger value="indicators">Indicators</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              <Card className="rounded-md shadow-none">
                <CardHeader>
                  <CardTitle className="text-sm">Case summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                  <p>
                    A fictional complainant reports being approached through a simulated investment
                    portal. The complaint contains a demo URL and an unverified payment reference.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-sm border p-3">
                      <p className="font-semibold text-foreground">Current assessment</p>
                      <p className="mt-1 text-xs">
                        Preserve provided materials and verify independently through authorized
                        channels.
                      </p>
                    </div>
                    <div className="rounded-sm border p-3">
                      <p className="font-semibold text-foreground">Next action</p>
                      <p className="mt-1 text-xs">
                        Review the submitted website capture and request supporting transaction
                        records.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="timeline">
              <Card className="rounded-md shadow-none">
                <CardHeader>
                  <CardTitle className="text-sm">Investigation timeline</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {[
                    {
                      time: "28 Nov · 10:42",
                      event: "Web capture preserved",
                      detail: "EVD-DEMO-142 · Integrity verified",
                    },
                    {
                      time: "28 Nov · 10:15",
                      event: "Indicator extraction completed",
                      detail: "4 fictional references found",
                    },
                    { time: "28 Nov · 09:50", event: "Case assigned", detail: "Demo Officer A" },
                  ].map((item) => (
                    <div key={item.time} className="flex gap-3">
                      <div className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                      <div>
                        <p className="text-sm font-medium">{item.event}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.time} · {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="evidence">
              <DataTableScreen
                screen={getScreenDefinition("evidence-management") ?? screen}
                rows={rowsFrom(evidenceRecords.slice(0, 2))}
                columns={[
                  { key: "id", label: "Evidence ID" },
                  { key: "type", label: "Type" },
                  { key: "status", label: "Status" },
                  { key: "collected", label: "Collected" },
                ]}
              />
            </TabsContent>
            <TabsContent value="indicators">
              <DataTableScreen
                screen={getScreenDefinition("extracted-indicators") ?? screen}
                rows={rowsFrom(indicators.slice(0, 4))}
                columns={[
                  { key: "value", label: "Indicator" },
                  { key: "type", label: "Type" },
                  { key: "risk", label: "Risk" },
                  { key: "status", label: "Status" },
                ]}
              />
            </TabsContent>
          </Tabs>
        </div>
        <aside className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Investigation progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { name: "Complaint review", state: "Complete" },
                { name: "Indicator extraction", state: "Complete" },
                { name: "Evidence verification", state: "In progress" },
                { name: "Report preparation", state: "Pending" },
              ].map((step, index) => (
                <div key={step.name} className="flex items-center gap-3">
                  <span
                    className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${step.state === "Complete" ? "bg-success/10 text-success" : step.state === "In progress" ? "bg-warning/10 text-warning" : "bg-muted text-muted-foreground"}`}
                  >
                    {step.state === "Complete" ? <Check className="size-4" /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">{step.name}</p>
                    <p className="text-[11px] text-muted-foreground">{step.state}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Suggested actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => toast.info("Website review opened.")}
              >
                <Globe /> Review website
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => toast.info("Evidence checklist opened.")}
              >
                <FileCheck2 /> Verify evidence
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => toast.info("A draft request was prepared for review.")}
              >
                <Send /> Prepare information request
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ExtractedIndicators() {
  const screen = getScreenDefinition("extracted-indicators");
  if (!screen) return null;
  return (
    <DataTableScreen
      screen={screen}
      rows={rowsFrom(indicators)}
      columns={[
        { key: "value", label: "Indicator" },
        { key: "type", label: "Type" },
        { key: "source", label: "Source complaint" },
        { key: "status", label: "Status" },
        { key: "risk", label: "Risk" },
      ]}
      filterKey="type"
      metrics={[
        { label: "Total indicators", value: "248", icon: Fingerprint },
        { label: "Domains & URLs", value: "86", icon: Globe },
        { label: "Payment references", value: "38", icon: FileText },
        { label: "Awaiting review", value: "41", icon: Clock3 },
      ]}
      action={{
        label: "Indicator details",
        onClick: () => toast.info("Select an indicator row to inspect its details."),
      }}
    />
  );
}

function IndicatorDetails() {
  const screen = getScreenDefinition("indicator-details");
  if (!screen) return null;
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button asChild variant="outline">
            <Link to="/$screen" params={{ screen: "extracted-indicators" }}>
              <ArrowLeft /> Back to indicators
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(290px,0.8fr)]">
        <div className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <p className="text-xs text-muted-foreground">Indicator value</p>
                <CardTitle className="mt-2 break-all text-lg">portal-review.example.net</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  IND-DEMO-062 · Domain · First seen 28 Nov 2026
                </p>
              </div>
              <StatusBadge label="Not verified" />
            </CardHeader>
            <CardContent>
              <NoteBanner tone="warning">
                This is a fictional example domain. The demonstration does not perform live lookups
                or confirm ownership.
              </NoteBanner>
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Indicator intelligence</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Type", value: "Domain" },
                { label: "Source complaint", value: "DEMO-CC-0481" },
                { label: "Risk indicator", value: "High · provisional" },
                { label: "Confidence", value: "Medium · 0.68" },
                { label: "First observed", value: "28 Nov 2026, 09:50" },
                { label: "Last observed", value: "28 Nov 2026, 10:42" },
              ].map((item) => (
                <div key={item.label} className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">{item.label}</p>
                  <p className="mt-1 text-sm font-medium">{item.value}</p>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Related records</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                to="/$screen"
                params={{ screen: "investigation-workspace" }}
                className="flex items-center justify-between gap-3 rounded-sm border p-3 hover:bg-muted/40"
              >
                <span>
                  <span className="block text-sm font-medium">DEMO-CC-0481</span>
                  <span className="text-xs text-muted-foreground">
                    Investment approach · Chennai
                  </span>
                </span>
                <ArrowUpRight className="size-4 text-primary" />
              </Link>
              <Link
                to="/$screen"
                params={{ screen: "domain-intelligence" }}
                className="flex items-center justify-between gap-3 rounded-sm border p-3 hover:bg-muted/40"
              >
                <span>
                  <span className="block text-sm font-medium">Domain intelligence review</span>
                  <span className="text-xs text-muted-foreground">Open demo record</span>
                </span>
                <ArrowRight className="size-4 text-primary" />
              </Link>
            </CardContent>
          </Card>
        </div>
        <aside className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Investigation history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  date: "28 Nov 2026 · 10:42",
                  title: "Added to case workspace",
                  desc: "DEMO-CC-0481",
                },
                {
                  date: "28 Nov 2026 · 10:15",
                  title: "Indicator extracted",
                  desc: "Automated demo extraction",
                },
              ].map((item) => (
                <div key={item.date} className="border-l-2 border-primary/30 pl-3">
                  <p className="text-xs font-medium">{item.title}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {item.date} · {item.desc}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Officer action panel</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                className="w-full"
                onClick={() => toast.success("Indicator marked for officer review.")}
              >
                Mark for review
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => toast.info("A note can be added in the case workspace.")}
              >
                Add to case note
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => toast.info("The indicator export is ready for the demo.")}
              >
                Export details
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function WebsiteInvestigation() {
  const screen = getScreenDefinition("website-investigation");
  const [url, setUrl] = useState("");
  const [submittedUrl, setSubmittedUrl] = useState("");
  if (!screen) return null;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedUrl(url);
    toast.success("Demo website review created. No live website was contacted.");
  };
  return (
    <div className="space-y-5">
      <PageHeading screen={screen} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
        <div className="space-y-4">
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Investigation input</CardTitle>
              <p className="text-xs text-muted-foreground">
                Enter a URL to create a simulated review record.
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="url"
                  required
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.net"
                  aria-label="Website URL"
                />
                <Button type="submit">
                  <Search /> Start investigation
                </Button>
              </form>
              {submittedUrl && (
                <p className="mt-3 break-all text-xs text-muted-foreground">
                  Review request created for{" "}
                  <span className="font-medium text-foreground">{submittedUrl}</span>
                </p>
              )}
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm">Investigation status</CardTitle>
              <StatusBadge label="Demo review complete" />
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Requested URL", value: submittedUrl || "portal-review.example.net" },
                { label: "HTTP status", value: "200 · sample" },
                { label: "Redirect chain", value: "1 hop · sample" },
                { label: "SSL certificate", value: "Present · not verified" },
                { label: "Suspicious forms", value: "2 fields · sample" },
                { label: "Last reviewed", value: "28 Nov 2026 · 10:42" },
              ].map((item) => (
                <div key={item.label} className="rounded-sm border p-3">
                  <p className="text-[11px] text-muted-foreground">{item.label}</p>
                  <p className="mt-1 break-all text-sm font-medium">{item.value}</p>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Content analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex gap-3">
                <AlertTriangle className="size-4 shrink-0 text-warning" />
                <div>
                  <p className="font-medium">Urgency language detected</p>
                  <p className="text-xs text-muted-foreground">
                    Sample text uses time-sensitive investment claims.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <AlertTriangle className="size-4 shrink-0 text-warning" />
                <div>
                  <p className="font-medium">Credential form present</p>
                  <p className="text-xs text-muted-foreground">
                    Example finding only; no page was fetched.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        <aside className="space-y-4">
          <div className="grid min-h-52 place-items-center rounded-md border bg-muted/50 p-6 text-center">
            <div>
              <Globe className="mx-auto size-9 text-primary" />
              <p className="mt-3 text-sm font-semibold">Website preview unavailable</p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Live capture is disabled in this frontend-only demonstration.
              </p>
            </div>
          </div>
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Investigation history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="border-l-2 border-primary/30 pl-3">
                <p className="text-xs font-medium">Demo analysis prepared</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  28 Nov 2026 · no live request sent
                </p>
              </div>
              <div className="border-l-2 border-muted pl-3">
                <p className="text-xs font-medium">Case reference created</p>
                <p className="mt-1 text-[11px] text-muted-foreground">DEMO-CC-0481</p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function DomainIntelligence() {
  const screen = getScreenDefinition("domain-intelligence");
  const [domain, setDomain] = useState("portal-review.example.net");
  const [searched, setSearched] = useState(false);
  if (!screen) return null;
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button variant="outline" onClick={() => toast.info("Demo domain summary exported.")}>
            <Download /> Export summary
          </Button>
        }
      />
      <Card className="rounded-md shadow-none">
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row">
          <Input
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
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
        </CardContent>
      </Card>
      {searched && (
        <p className="text-xs text-muted-foreground">
          Showing local sample context for{" "}
          <span className="font-medium text-foreground">{domain}</span>; data is not verified.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="text-sm">Domain overview</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">{domain}</p>
            </div>
            <StatusBadge label="Not verified" />
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "Registrar", value: "Sample Registrar Ltd." },
              { label: "Registration date", value: "17 Aug 2026 · sample" },
              { label: "Expiry date", value: "17 Aug 2027 · sample" },
              { label: "Domain age", value: "103 days · sample" },
              { label: "Hosting provider", value: "Example Hosting Network" },
              { label: "IP address", value: "192.0.2.41" },
            ].map((item) => (
              <div key={item.label} className="rounded-sm border p-3">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-sm font-medium">{item.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">DNS & nameservers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { type: "A", value: "192.0.2.41", ttl: "3600" },
              { type: "MX", value: "mail.example.invalid", ttl: "3600" },
              { type: "NS", value: "ns1.example.invalid", ttl: "86400" },
              { type: "TXT", value: "v=spf1 sample", ttl: "3600" },
            ].map((item) => (
              <div
                key={item.type}
                className="grid grid-cols-[48px_minmax(0,1fr)_70px] gap-3 border-b pb-2 text-xs last:border-b-0"
              >
                <Badge variant="secondary">{item.type}</Badge>
                <span className="break-all font-medium">{item.value}</span>
                <span className="text-right text-muted-foreground">TTL {item.ttl}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">SSL certificate</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status</span>
              <StatusBadge label="Sample only" />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Issuer</span>
              <span className="font-medium">Example Certificate Authority</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Valid until</span>
              <span className="font-medium">Not verified</span>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Related demo records</CardTitle>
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
      <NoteBanner tone="warning">
        Domain registration, hosting, DNS, and SSL values are sample data and have not been
        independently verified.
      </NoteBanner>
    </div>
  );
}

function PaymentAnalysis() {
  const screen = getScreenDefinition("payment-analysis");
  if (!screen) return null;
  const paymentRows = [
    {
      type: "UPI reference",
      value: "demo.sender@upi.invalid",
      linked: "DEMO-CC-0479",
      status: "NOT VERIFIED",
    },
    {
      type: "Payment link",
      value: "paylink-demo.example.net",
      linked: "DEMO-CC-0475",
      status: "NOT VERIFIED",
    },
    {
      type: "Bank reference",
      value: "DEMO-REF-000241",
      linked: "DEMO-CC-0481",
      status: "NOT VERIFIED",
    },
  ];
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button
            variant="outline"
            onClick={() => toast.info("Payment analysis export is ready in demo mode.")}
          >
            <Download /> Export analysis
          </Button>
        }
      />
      <NoteBanner tone="warning">
        Payment information is unverified demonstration data. Do not treat it as a confirmed
        account, transaction, or recipient.
      </NoteBanner>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Payment references"
          value="38"
          note="Across demo cases"
          icon={CreditCard}
        />
        <StatTile
          label="Patterns for review"
          value="12"
          note="Provisional indicators"
          icon={Activity}
        />
        <StatTile
          label="Linked complaints"
          value="9"
          note="Fictional sample records"
          icon={FileText}
        />
        <StatTile
          label="Highest indicator score"
          value="78 / 100"
          note="Not a finding of guilt"
          icon={ShieldAlert}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.8fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Payment references</CardTitle>
            <p className="text-xs text-muted-foreground">
              All entries below are clearly unverified sample strings.
            </p>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference type</TableHead>
                    <TableHead>Sample value</TableHead>
                    <TableHead>Complaint</TableHead>
                    <TableHead>Verification</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentRows.map((row) => (
                    <TableRow key={row.type}>
                      <TableCell className="font-medium">{row.type}</TableCell>
                      <TableCell className="break-all">{row.value}</TableCell>
                      <TableCell>{row.linked}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="border-warning/30 bg-warning/10 text-warning"
                        >
                          {row.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Provisional risk indicators</CardTitle>
            <p className="text-xs text-muted-foreground">
              Indicators inform review only; they do not prove fraud.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: "Repeated payment prompt", value: 76 },
              { label: "Short-lived demo link", value: 64 },
              { label: "Multiple case references", value: 58 },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span>{item.label}</span>
                  <span className="font-medium">{item.value}%</span>
                </div>
                <Progress value={item.value} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Payment gateway details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Gateway", value: "Unknown · not verified" },
            { label: "QR code", value: "No image attached" },
            { label: "Bank account", value: "Not provided in demo" },
          ].map((item) => (
            <div key={item.label} className="rounded-sm border p-3">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-sm font-medium">{item.value}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
function FraudNetwork() {
  return <InteractiveNetwork />;
}

function CampaignSimilarity() {
  return <BehaviouralSimilarityGraph />;
}

function RiskAnalysis() {
  const screen = getScreenDefinition("risk-analysis");
  if (!screen) return null;
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button
            variant="outline"
            onClick={() => toast.info("Risk review report prepared for the demo.")}
          >
            <FileOutput /> Create report
          </Button>
        }
      />
      <NoteBanner tone="warning">
        Scores are provisional investigative indicators, not proof of criminal activity. Verify each
        finding independently before taking action.
      </NoteBanner>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Website risk" value="78 / 100" note="High · provisional" icon={Globe} />
        <StatTile
          label="Payment risk"
          value="71 / 100"
          note="Medium confidence"
          icon={CreditCard}
        />
        <StatTile
          label="Confidence level"
          value="68%"
          note="Based on sample records"
          icon={Activity}
        />
        <StatTile
          label="Risk category"
          value="Elevated"
          note="Officer review advised"
          icon={ShieldAlert}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Risk factor breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: "Urgency language", value: 82, severity: "High" },
              { label: "Unverified payment reference", value: 71, severity: "Medium" },
              { label: "Credential collection form", value: 65, severity: "Medium" },
              { label: "Domain age signal", value: 38, severity: "Low" },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span>{item.label}</span>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={item.severity} />
                    <span className="font-semibold">{item.value}</span>
                  </div>
                </div>
                <Progress value={item.value} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Evidence supporting each indicator</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                finding: "Urgency language",
                source: "Web capture · EVD-DEMO-142",
                confidence: "Medium",
              },
              {
                finding: "Payment prompt referenced",
                source: "Complaint · DEMO-CC-0481",
                confidence: "Medium",
              },
              {
                finding: "Credential form sample",
                source: "Website review · demo only",
                confidence: "Low",
              },
            ].map((item) => (
              <div
                key={item.finding}
                className="flex items-start justify-between gap-3 rounded-sm border p-3"
              >
                <div>
                  <p className="text-sm font-medium">{item.finding}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.source}</p>
                </div>
                <StatusBadge label={`${item.confidence} confidence`} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card className="rounded-md shadow-none">
        <CardHeader>
          <CardTitle className="text-sm">Risk explanation</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-6 text-muted-foreground">
          <p>
            The sample score combines fictional signals such as urgent claims, an unverified payment
            reference, and form presence. It does not account for every benign explanation and must
            not be used as a standalone decision.
          </p>
          <Button asChild variant="link" className="mt-2 h-auto px-0">
            <Link to="/$screen" params={{ screen: "evidence-management" }}>
              Review supporting evidence <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function EvidenceManagement() {
  const screen = getScreenDefinition("evidence-management");
  if (!screen) return null;
  return (
    <DataTableScreen
      screen={screen}
      rows={rowsFrom(evidenceRecords)}
      filterKey="status"
      columns={[
        { key: "id", label: "Evidence ID" },
        { key: "type", label: "Evidence type" },
        { key: "complaint", label: "Related complaint" },
        { key: "collected", label: "Collected" },
        { key: "hash", label: "SHA-256 hash" },
        { key: "status", label: "Status" },
        { key: "officer", label: "Officer" },
      ]}
      metrics={[
        { label: "Evidence items", value: "142", icon: FileCheck2 },
        { label: "Integrity verified", value: "67", icon: BadgeCheck },
        { label: "Pending review", value: "21", icon: Clock3 },
        { label: "Collection events", value: "98", icon: Activity },
      ]}
      action={{
        label: "Register evidence",
        onClick: () => toast.info("Evidence intake form opened in demo mode."),
      }}
    />
  );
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
          { label: "Monitored domains", value: "128", icon: Globe },
          { label: "High severity", value: "4", icon: ShieldAlert },
          { label: "DNS changes", value: "7", icon: Activity },
          { label: "Last check", value: "2 min ago", icon: Clock3 },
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
  const screen = getScreenDefinition("reports");
  const [reportType, setReportType] = useState("Investigation report");
  const [complaintId, setComplaintId] = useState("DEMO-CC-0481");
  const [draftReady, setDraftReady] = useState(false);
  if (!screen) return null;
  const reportText = `${reportType}\n\nCase reference: ${complaintId}\nPrepared in: Cyber Sentinel AI demonstration prototype\n\nSummary\nThis fictional report summarizes a sample cybercrime investigation record. All details are demonstration-only and require independent verification.\n\nEvidence summary\n- EVD-DEMO-142 · Web capture · integrity verified in demo\n- IND-DEMO-062 · Domain indicator · not verified\n\nOfficer review\nPrepared for officer review. No legal conclusion is made.`;
  const downloadWord = async () => {
    const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx");
    const documentFile = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: reportType, heading: HeadingLevel.TITLE }),
            new Paragraph({
              children: [new TextRun({ text: `Case reference: ${complaintId}`, bold: true })],
            }),
            ...reportText
              .split("\n")
              .slice(2)
              .filter(Boolean)
              .map((line) => new Paragraph({ text: line })),
          ],
        },
      ],
    });
    const blob = await Packer.toBlob(documentFile);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${complaintId}-draft-report.docx`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Draft Word document downloaded.");
  };
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print / Save PDF
            </Button>
            <Button onClick={() => void downloadWord()}>
              <FileDown /> Download DOCX
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.4fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Report selection</CardTitle>
            <p className="text-xs text-muted-foreground">
              Choose a fictional case and preview the draft.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="report-type">Report type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger id="report-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Investigation report">Investigation report</SelectItem>
                  <SelectItem value="Website analysis report">Website analysis report</SelectItem>
                  <SelectItem value="Payment analysis report">Payment analysis report</SelectItem>
                  <SelectItem value="Evidence summary">Evidence summary</SelectItem>
                  <SelectItem value="Draft notice">Draft notice</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-complaint">Complaint reference</Label>
              <Select value={complaintId} onValueChange={setComplaintId}>
                <SelectTrigger id="report-complaint">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {complaints.slice(0, 6).map((complaint) => (
                    <SelectItem key={complaint.id} value={complaint.id}>
                      {complaint.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              className="w-full"
              onClick={() => {
                setDraftReady(true);
                toast.success("Draft report generated for review.");
              }}
            >
              <FileOutput /> Generate draft
            </Button>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-semibold">Included sections</p>
              {[
                "Investigation summary",
                "Website analysis",
                "Payment references",
                "Evidence summary",
                "Officer review",
              ].map((section) => (
                <div
                  key={section}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <CheckCircle2 className="size-3.5 text-success" />
                  {section}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card id="report-preview" className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="text-sm">
                {draftReady ? "Generated draft preview" : "Investigation report preview"}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Case {complaintId} · prepared 28 Nov 2026
              </p>
            </div>
            <Badge variant="outline" className="border-warning/30 bg-warning/10 text-warning">
              DRAFT
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="border-b pb-3">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                Tamil Nadu Police · Cyber Crime Wing
              </p>
              <h2 className="mt-2 text-lg font-bold">{reportType}</h2>
              <p className="mt-1 text-xs text-muted-foreground">Reference: {complaintId}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Investigation summary</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                A fictional complaint describes an online investment approach. Sample records
                indicate a domain reference, a payment prompt, and a web capture pending independent
                verification.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Evidence summary</h3>
              <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                <li>EVD-DEMO-142 — web capture · integrity verified in demo.</li>
                <li>IND-DEMO-062 — domain indicator · not verified.</li>
                <li>Payment references — not verified.</li>
              </ul>
            </div>
            <div className="rounded-sm border border-warning/30 bg-warning/10 p-3">
              <p className="text-sm font-bold text-warning">
                DRAFT – REQUIRES OFFICER AND LEGAL REVIEW
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                This prototype document is not a legal notice or finding.
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Fictional sample report · not for official use
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AuditLogs() {
  const screen = getScreenDefinition("audit-logs");
  if (!screen) return null;
  return (
    <DataTableScreen
      screen={screen}
      rows={rowsFrom(auditRecords)}
      filterKey="result"
      columns={[
        { key: "time", label: "Timestamp" },
        { key: "officer", label: "Officer" },
        { key: "action", label: "Activity" },
        { key: "target", label: "Target record" },
        { key: "result", label: "Result" },
      ]}
      metrics={[
        { label: "Events today", value: "12,487", icon: Activity },
        { label: "Officer sessions", value: "1,084", icon: Users },
        { label: "Review flags", value: "6", icon: AlertTriangle },
        { label: "System events", value: "294", icon: Server },
      ]}
      action={{
        label: "Export activity",
        onClick: () => toast.info("Audit export is available using Export CSV."),
      }}
    />
  );
}

function DistrictAnalytics() {
  const screen = getScreenDefinition("district-analytics");
  const [selectedDistrict, setSelectedDistrict] = useState("All districts");
  if (!screen) return null;
  return (
    <div className="space-y-5">
      <PageHeading
        screen={screen}
        action={
          <Button
            variant="outline"
            onClick={() => toast.success("District summary exported for the demo.")}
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
            {districtStats.map((item) => (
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
          value={
            selectedDistrict === "All districts"
              ? "4,832"
              : String(
                  districtStats.find((item) => item.district === selectedDistrict)?.complaints ?? 0,
                )
          }
          note="Current reporting period"
          icon={FileText}
        />
        <StatTile
          label="High-risk cases"
          value="728"
          note="Officer review advised"
          icon={ShieldAlert}
        />
        <StatTile
          label="Reported loss"
          value="₹18.6 Cr"
          note="Fictional, aggregated sample"
          icon={Activity}
        />
        <StatTile
          label="Resolution rate"
          value="68%"
          note="Across demo records"
          icon={CheckCircle2}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.8fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Complaint volume by district</CardTitle>
            <p className="text-xs text-muted-foreground">
              Top reporting districts · fictional data
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtStats} margin={{ top: 8, right: 12, left: -20, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="district"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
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
            {districtStats.map((item) => (
              <button
                key={item.district}
                type="button"
                onClick={() => setSelectedDistrict(item.district)}
                className={`flex w-full items-center justify-between gap-2 rounded-sm border p-3 text-left ${selectedDistrict === item.district ? "border-primary/40 bg-primary/5" : "hover:bg-muted/40"}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.district}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.complaints} cases · {item.loss}
                  </span>
                </span>
                <span className="text-xs font-medium text-success">{item.change}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
      <NoteBanner>
        District comparisons use fictional aggregated records and should not be interpreted as live
        crime statistics.
      </NoteBanner>
    </div>
  );
}

function UserManagement() {
  const screen = getScreenDefinition("user-management");
  const [users, setUsers] = useState(rowsFrom(officers));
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
          { label: "Total users", value: "87", icon: Users },
          { label: "Active today", value: "64", icon: Activity },
          { label: "Pending invitations", value: "12", icon: Mail },
          { label: "Roles configured", value: "5", icon: LockKeyhole },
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
                No authentication, case records, or settings are sent to a server in this
                frontend-only prototype.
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
  const [refreshedAt, setRefreshedAt] = useState("Just now");
  if (!screen) return null;
  const refresh = () => {
    setRefreshedAt(new Date().toLocaleTimeString());
    toast.success("Local prototype status refreshed.");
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
          { title: "Application shell", status: "Operational", detail: "Local preview" },
          { title: "Mock data services", status: "Operational", detail: "Browser memory" },
          { title: "Authentication", status: "Simulated", detail: "No backend connected" },
          { title: "External lookups", status: "Disabled", detail: "No outbound requests" },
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
              This is a self-contained frontend demonstration. There is no live API, database,
              authentication provider, scheduler, or external intelligence lookup.
            </p>
            <p>All status values refer to the current browser preview only.</p>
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
      detail: "portal-review.example.net · High severity · 11 min ago",
      type: "Monitoring",
    },
    {
      id: "alert-2",
      title: "New complaint assigned",
      detail: "DEMO-CC-0481 · 35 min ago",
      type: "Complaint",
    },
    {
      id: "alert-3",
      title: "Evidence review pending",
      detail: "EVD-DEMO-141 · 1 hr ago",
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
                onClick={() => toast.info(`${article.title} guide opened.`)}
              >
                Read guide <ArrowRight />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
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

function LoginScreen() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (typeof window !== "undefined")
      window.sessionStorage.setItem("cyber-sentinel-demo-auth", "true");
    toast.success(
      remember ? "Demo sign-in remembered for this browser session." : "Demo sign-in successful.",
    );
    void navigate({ to: "/" });
  };
  return (
    <div className="mx-auto min-h-screen max-w-5xl bg-muted/30 px-4 py-8 sm:px-8">
      <AuthBrand />
      <div className="grid gap-6 bg-background p-5 shadow-sm sm:grid-cols-[1.1fr_0.9fr] sm:p-8">
        <div className="flex flex-col justify-center">
          <Badge variant="outline" className="w-fit border-info/30 bg-info/10 text-info">
            OFFICER PORTAL
          </Badge>
          <h1 className="mt-4 text-3xl font-bold">Cyber Sentinel AI</h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            A unified workspace for cybercrime complaint review, evidence tracking, and
            investigative intelligence.
          </p>
          <div className="mt-6 grid gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" /> Secure case review workspace
            </div>
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-primary" /> Investigation activity overview
            </div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="size-4 text-primary" /> Evidence-led workflows
            </div>
          </div>
        </div>
        <div className="rounded-md border p-5 sm:p-6">
          <h2 className="text-xl font-bold">Officer Login</h2>
          <p className="mt-1 text-xs text-muted-foreground">Sign in to the demonstration portal.</p>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-user">Email or officer ID</Label>
              <Input
                id="login-user"
                required
                autoComplete="username"
                placeholder="officer@example.invalid"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  required
                  minLength={6}
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0"
                  onClick={() => setVisible((value) => !value)}
                  aria-label={visible ? "Hide password" : "Show password"}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={remember}
                  onCheckedChange={(checked) => setRemember(checked === true)}
                />
                Remember me
              </label>
              <Link
                to="/$screen"
                params={{ screen: "forgot-password" }}
                className="font-medium text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Button type="submit" className="w-full">
              Sign in
            </Button>
          </form>
          <div className="mt-4 rounded-sm border border-warning/30 bg-warning/10 p-3 text-[11px] leading-5 text-muted-foreground">
            <span className="font-semibold text-warning">Simulated authentication.</span> This
            frontend demo does not verify credentials or connect to a sign-in service.
          </div>
        </div>
      </div>
      <div className="mx-auto mt-4 flex max-w-3xl items-center justify-between text-[10px] text-muted-foreground">
        <span>Tamil Nadu Police · Cyber Crime Wing</span>
        <span>Demo environment · Fictional data only</span>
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
      return <LoginScreen />;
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
