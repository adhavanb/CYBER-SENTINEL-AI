import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarPlus2,
  ChartNoAxesCombined,
  CircleAlert,
  FileDown,
  Globe2,
  GlobeLock,
  IndianRupee,
  ShieldAlert,
  UsersRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { complaintTrend, demoNotice, riskDistribution } from "@/lib/cyber-sentinel-data";
import { useInvestigation } from "@/components/cyber-sentinel/investigation-context";
import { summarizeDashboardMetrics, SYNTHETIC_DEMO_BANNER } from "@/lib/investigation-model";
import { toast } from "sonner";

type DashboardMetric = {
  label: string;
  value: string;
  change: string;
  trend: "up" | "down";
  icon: typeof UsersRound;
  tint: string;
};

const alertItems = [
  {
    title: "Website content change monitoring",
    detail: "Active watched domains · awaiting officer check",
    level: "High",
  },
  {
    title: "Domain indicator review",
    detail: "Extracted URLs & domains · awaiting verification",
    level: "Medium",
  },
  {
    title: "Evidence review pending",
    detail: "Custody artifacts · SHA-256 verification required",
    level: "Medium",
  },
];

function MetricCard({ metric }: { metric: DashboardMetric }) {
  const Icon = metric.icon;
  return (
    <Card className="rounded-md shadow-none">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
          <p className="mt-2 text-2xl font-bold leading-none tabular-nums">{metric.value}</p>
          <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
            {metric.trend === "down" ? (
              <ArrowDownRight className="size-3 text-success" />
            ) : (
              <ArrowUpRight className="size-3 text-success" />
            )}
            {metric.change}
          </p>
        </div>
        <div className={`grid size-9 shrink-0 place-items-center rounded-md ${metric.tint}`}>
          <Icon className="size-[18px]" />
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardScreen() {
  const [range, setRange] = useState("7 days");
  const { dataset, setActiveComplaintId } = useInvestigation();

  const summary = summarizeDashboardMetrics(dataset);
  const maxDistrictCount = Math.max(1, ...summary.districtSummaries.map((d) => d.complaints));

  const metrics: DashboardMetric[] = [
    {
      label: "Active demo cases",
      value: String(summary.totalComplaints),
      change: `${summary.verifiedCasesCount} officer verified`,
      trend: "up",
      icon: UsersRound,
      tint: "bg-info/10 text-info",
    },
    {
      label: "New today",
      value: String(summary.newTodayCount),
      change: "New intake awaiting triage",
      trend: "up",
      icon: CalendarPlus2,
      tint: "bg-info/10 text-info",
    },
    {
      label: "Suspicious websites",
      value: String(summary.suspiciousWebsitesCount),
      change: "Flagged demo domains",
      trend: "up",
      icon: GlobeLock,
      tint: "bg-destructive/10 text-destructive",
    },
    {
      label: "Extracted indicators",
      value: String(dataset.indicators.length),
      change: "Linked to source cases",
      trend: "up",
      icon: CircleAlert,
      tint: "bg-warning/10 text-warning",
    },
    {
      label: "Under investigation",
      value: String(summary.underInvestigationCount),
      change: "Unified workflow queue",
      trend: "up",
      icon: ChartNoAxesCombined,
      tint: "bg-primary/10 text-primary",
    },
    {
      label: "Reviewed websites",
      value: String(summary.websiteReviewedCount),
      change: "Offline simulated snapshots",
      trend: "up",
      icon: Globe2,
      tint: "bg-destructive/10 text-destructive",
    },
    {
      label: "High-risk indicators",
      value: String(summary.highRiskIndicatorsCount),
      change: `${dataset.evidence.length} evidence records`,
      trend: "down",
      icon: ShieldAlert,
      tint: "bg-warning/10 text-warning",
    },
    {
      label: "Synthetic loss total",
      value: summary.totalLossFormatted,
      change: "Fictional demo figures",
      trend: "up",
      icon: IndianRupee,
      tint: "bg-success/10 text-success",
    },
  ];

  const recentComplaints = [...dataset.complaints].slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-normal">Dashboard</h1>
            <Badge variant="outline" className="border-info/30 bg-info/10 text-info">
              SYNTHETIC DEMO
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Cybercrime complaints and investigative intelligence · Tamil Nadu (Unified 13-Step
            Workflow)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm">
            <Link to="/$screen" params={{ screen: "upload-complaints" }}>
              Start Step 1: Upload Complaint
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const summaryPayload = {
                banner: SYNTHETIC_DEMO_BANNER,
                exportedAt: new Date().toISOString(),
                metrics: {
                  totalComplaints: summary.totalComplaints,
                  newToday: summary.newTodayCount,
                  suspiciousWebsites: summary.suspiciousWebsitesCount,
                  verifiedComplaints: summary.verifiedCasesCount,
                  extractedIndicators: dataset.indicators.length,
                  highRiskIndicators: summary.highRiskIndicatorsCount,
                  evidenceRecords: dataset.evidence.length,
                  syntheticLossInr: summary.totalLossNumeric,
                  syntheticLossFormatted: summary.totalLossFormatted,
                },
                recentComplaints: recentComplaints.map((c) => ({
                  id: c.id,
                  district: c.district,
                  category: c.category,
                  campaignId: c.campaignId,
                  loss: c.loss,
                  verificationStatus: c.verificationStatus,
                })),
              };
              const blob = new Blob([JSON.stringify(summaryPayload, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement("a");
              anchor.href = url;
              anchor.download = "cyber-sentinel-dashboard-summary-demo.json";
              anchor.click();
              URL.revokeObjectURL(url);
              toast.success("Downloaded synthetic dashboard summary (JSON).");
            }}
          >
            <FileDown /> Export summary
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} metric={metric} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 px-4 pb-0 pt-4">
            <div>
              <CardTitle className="text-sm">Complaint activity</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Reports received and resolved</p>
            </div>
            <div
              className="flex gap-1 rounded-md bg-muted p-1"
              aria-label="Complaint chart time range"
            >
              {["7 days", "30 days"].map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={range === item ? "secondary" : "ghost"}
                  className="h-7 px-2 text-[11px]"
                  onClick={() => setRange(item)}
                >
                  {item}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={complaintTrend}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="reportedFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="resolvedFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--success)" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="var(--success)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 6,
                      borderColor: "var(--border)",
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="reported"
                    name="Reported"
                    stroke="var(--primary)"
                    fill="url(#reportedFill)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="var(--success)"
                    fill="url(#resolvedFill)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex items-center justify-center gap-5 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <i className="size-2 rounded-full bg-primary" />
                Reported
              </span>
              <span className="flex items-center gap-2">
                <i className="size-2 rounded-full bg-success" />
                Resolved
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-md shadow-none">
          <CardHeader className="px-4 pb-0 pt-4">
            <CardTitle className="text-sm">Risk distribution</CardTitle>
            <p className="text-xs text-muted-foreground">Current indicator review queue</p>
          </CardHeader>
          <CardContent className="flex flex-col items-center pt-2 sm:flex-row xl:flex-col">
            <div className="h-[210px] w-full max-w-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="var(--card)"
                    isAnimationActive={false}
                  >
                    {riskDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 6,
                      borderColor: "var(--border)",
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid w-full gap-2 sm:max-w-[170px] xl:max-w-full xl:grid-cols-3">
              {riskDistribution.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <i className="size-2 rounded-full" style={{ backgroundColor: item.fill }} />
                    {item.name}
                  </span>
                  <strong>{item.value}%</strong>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] text-muted-foreground">
              Risk scores are investigative indicators, not proof of wrongdoing.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-3 pt-4">
            <div>
              <CardTitle className="text-sm">Recent investigations</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Live centralized case queue synchronized across all 13 workflow steps
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/$screen" params={{ screen: "complaints" }}>
                View all <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2 px-4 pb-4">
            {recentComplaints.map((complaint) => (
              <div
                key={complaint.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t py-2.5 first:border-t-0"
              >
                <div className="min-w-[165px]">
                  <Link
                    to="/complaint-details/$id"
                    params={{ id: complaint.id }}
                    onClick={() => setActiveComplaintId(complaint.id)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {complaint.id}
                  </Link>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {complaint.category} · {complaint.district}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      complaint.verificationStatus === "Officer Verified (Demo)"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-amber-300 bg-amber-50 text-amber-800"
                    }
                  >
                    {complaint.verificationStatus}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={
                      complaint.priority === "High"
                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                        : "border-warning/30 bg-warning/10 text-warning"
                    }
                  >
                    {complaint.priority}
                  </Badge>
                  <Link
                    to="/$screen"
                    params={{ screen: "investigation-workspace" }}
                    onClick={() => setActiveComplaintId(complaint.id)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-3 pt-4">
            <div>
              <CardTitle className="text-sm">Recent alerts</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Items requiring officer attention
              </p>
            </div>
            <BellRing className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3 px-4 pb-4">
            {alertItems.map((alert) => (
              <div
                key={alert.title}
                className="flex gap-3 border-t pt-3 first:border-t-0 first:pt-0"
              >
                <span
                  className={`mt-1 size-2 shrink-0 rounded-full ${alert.level === "High" ? "bg-destructive" : "bg-warning"}`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium">{alert.title}</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{alert.detail}</p>
                </div>
                <Badge
                  variant="outline"
                  className={`ml-auto h-fit ${alert.level === "High" ? "border-destructive/30 text-destructive" : "border-warning/30 text-warning"}`}
                >
                  {alert.level}
                </Badge>
              </div>
            ))}
            <Button asChild variant="outline" className="mt-1 w-full">
              <Link to="/$screen" params={{ screen: "notifications" }}>
                Open notifications <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="rounded-md shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-3 pt-4">
            <div>
              <CardTitle className="text-sm">District overview</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Top reporting districts · fictional demo data
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/$screen" params={{ screen: "district-analytics" }}>
                Analytics <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 px-4 pb-4">
            {summary.districtSummaries.map((district) => (
              <div
                key={district.district}
                className="grid grid-cols-[minmax(90px,1fr)_2fr_auto] items-center gap-3 text-xs"
              >
                <span className="truncate font-medium">{district.district}</span>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.max(18, Math.round((district.complaints / maxDistrictCount) * 100))}%`,
                    }}
                  />
                </div>
                <span className="tabular-nums text-muted-foreground">
                  {district.complaints} · {district.loss}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-md border-info/25 bg-info/5 shadow-none">
          <CardContent className="flex gap-3 p-4">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-info" />
            <div>
              <p className="text-sm font-semibold">Demonstration notice</p>
              <p className="mt-1 text-[11px] font-bold text-[#0F2447]">{SYNTHETIC_DEMO_BANNER}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{demoNotice}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
