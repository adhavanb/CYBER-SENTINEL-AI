import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronUp,
  Clock3,
  Download,
  FileSearch,
  Globe2,
  Info,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  Scan,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Waypoints,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  InvestigationBreadcrumb,
  useInvestigation,
} from "@/components/cyber-sentinel/investigation-context";
import { demoNotice } from "@/lib/cyber-sentinel-data";
import {
  type BehaviouralCampaignNode,
  type BehaviouralSimilarityEdge,
  type EvidenceConfidence,
} from "@/lib/graph-intelligence-data";

type CampaignFlowNodeData = BehaviouralCampaignNode & {
  focusedFromThread: boolean;
  onSelect: (id: string) => void;
};
type CampaignFlowNode = Node<CampaignFlowNodeData, "campaign">;

type SimilarityEdgeData = BehaviouralSimilarityEdge & {
  showDetails: boolean;
  isSelected: boolean;
  onSelectEdge: (id: string) => void;
};
type SimilarityFlowEdge = Edge<SimilarityEdgeData, "similarity">;

const campaignPositions: Record<string, { x: number; y: number }> = {
  "CL-103": { x: 55, y: 120 },
  "CL-117": { x: 560, y: 120 },
  "CL-125": { x: 305, y: 365 },
  "CL-131": { x: 640, y: 390 },
};

function scoreToStrokeWidth(score: number): number {
  const clamped = Math.max(50, Math.min(95, score));
  return Number((1.8 + ((clamped - 50) / 45) * 4.8).toFixed(2));
}

function scoreToColor(score: number): string {
  if (score >= 85) return "#1D63D5";
  if (score >= 70) return "#4F46E5";
  return "#64748B";
}

function confidenceClass(confidence: EvidenceConfidence): string {
  if (confidence === "High") return "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]";
  if (confidence === "Medium") return "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]";
  return "border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]";
}

function renderHighlightedExcerpt(text: string, matchedPhrases: string[]) {
  if (matchedPhrases.length === 0) return text;
  const escaped = matchedPhrases
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((a, b) => b.length - a.length);
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const isMatch = matchedPhrases.some((p) => p.toLowerCase() === part.toLowerCase());
    return isMatch ? (
      <mark
        key={`${part}-${idx}`}
        className="rounded bg-[#FEF08A] px-1 py-0.5 font-semibold text-[#713F12]"
      >
        {part}
      </mark>
    ) : (
      <span key={`${part}-${idx}`}>{part}</span>
    );
  });
}

function CampaignNodeCard({ id, data, selected }: NodeProps<CampaignFlowNode>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      data.onSelect(id);
    }
  };

  const riskBadge =
    data.risk === "High"
      ? "bg-[#FDE8E8] text-[#C81E1E]"
      : data.risk === "Medium"
        ? "bg-[#FEF3C7] text-[#B45309]"
        : "bg-[#F1F5F9] text-[#475569]";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Campaign ${data.id}: ${data.name}`}
      aria-pressed={selected}
      onKeyDown={handleKeyDown}
      onClick={() => data.onSelect(id)}
      className={`relative w-[258px] cursor-pointer rounded-xl border-2 bg-white px-3.5 py-3 shadow-[0_3px_12px_rgba(15,36,71,0.08)] transition-all hover:shadow-[0_6px_18px_rgba(15,36,71,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63D5] ${
        selected
          ? "border-[#1D63D5] ring-4 ring-[#1D63D5]/20"
          : data.focusedFromThread
            ? "border-[#102A5C] ring-2 ring-[#102A5C]/15"
            : "border-[#BFDBFE]"
      }`}
    >
      <Handle
        id="t-top"
        type="target"
        position={Position.Top}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="t-left"
        type="target"
        position={Position.Left}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="t-right"
        type="target"
        position={Position.Right}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="t-bottom"
        type="target"
        position={Position.Bottom}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="s-top"
        type="source"
        position={Position.Top}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="s-left"
        type="source"
        position={Position.Left}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="s-right"
        type="source"
        position={Position.Right}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="s-bottom"
        type="source"
        position={Position.Bottom}
        className="!size-2 !border-0 !bg-transparent"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#102A5C] px-2 py-0.5 text-[11.5px] font-bold text-white tabular-nums">
          <Waypoints className="size-3 text-[#93C5FD]" aria-hidden="true" />
          <span>{data.id}</span>
        </span>
        <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${riskBadge}`}>
          {data.risk} Priority
        </span>
      </div>

      <p className="mt-2 text-[14px] font-bold leading-snug text-[#0F1E3A]">{data.name}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-[#5B6B82]">{data.category}</p>

      <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-[11px] text-[#334155]">
        <span className="font-semibold tabular-nums">{data.complaintCount} complaints</span>
        <span className="text-[#94A3B8]">·</span>
        <span className="font-semibold tabular-nums">{data.indicatorCount} indicators</span>
        <span className="text-[#94A3B8]">·</span>
        <span className="truncate text-[#1D5AC7]">{data.districts[0]}</span>
      </div>
    </div>
  );
}

function SimilarityEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps<SimilarityFlowEdge>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  if (!data) return null;
  const strokeColor = data.isSelected ? "#102A5C" : scoreToColor(data.similarityScore);
  const width = scoreToStrokeWidth(data.similarityScore) + (data.isSelected ? 1.2 : 0);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        {...(markerEnd ? { markerEnd } : {})}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: width,
        }}
      />
      <EdgeLabelRenderer>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            data.onSelectEdge(id);
          }}
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
          }}
          className={`nodrag nopan rounded-lg border px-2.5 py-1.5 text-left shadow-sm transition-all ${
            data.isSelected
              ? "border-[#102A5C] bg-[#102A5C] text-white ring-4 ring-[#1D63D5]/20"
              : "border-[#CBD5E1] bg-white/95 text-[#0F1E3A] hover:border-[#1D63D5]"
          }`}
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold tabular-nums">
            <span>Similarity {data.similarityScore}</span>
            <span
              className={`rounded border px-1.5 py-px text-[9.5px] font-bold ${
                data.isSelected
                  ? "border-white/30 bg-white/15 text-white"
                  : confidenceClass(data.confidence)
              }`}
            >
              {data.confidence}
            </span>
          </div>
          {data.showDetails && (
            <div
              className={`mt-0.5 space-y-0.5 text-[9.5px] leading-tight tabular-nums ${
                data.isSelected ? "text-[#DBEAFE]" : "text-[#475569]"
              }`}
            >
              <p>
                Lang {data.languageSimilarity}% · Urgency {data.urgencyPhrases}% · Struct{" "}
                {data.messageStructure}%
              </p>
              <p
                className={`font-semibold ${
                  data.timingEvidence === "Available"
                    ? data.isSelected
                      ? "text-[#86EFAC]"
                      : "text-[#15803D]"
                    : data.isSelected
                      ? "text-[#FDE68A]"
                      : "text-[#B45309]"
                }`}
              >
                Timing evidence: {data.timingEvidence}
                {data.timingEvidence === "Unavailable" ? " (NOT AVAILABLE)" : ""}
              </p>
            </div>
          )}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { campaign: CampaignNodeCard };
const edgeTypes = { similarity: SimilarityEdge };

function MetricBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11.5px]">
        <span className="font-medium text-[#334155]">{label}</span>
        <span className="font-bold text-[#0F2447] tabular-nums">{value}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
        <div
          className="h-full rounded-full bg-[#1D63D5] transition-all duration-200"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function SummaryMetric({
  title,
  value,
  subtext,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string | number;
  subtext: string;
  icon: LucideIcon;
  tone: "blue" | "purple" | "green" | "amber";
}) {
  const styles = {
    blue: "border-[#D3E3FA] bg-[#F0F6FF] text-[#1D5AC7]",
    purple: "border-[#DFD6FB] bg-[#F6F2FF] text-[#6D3BE3]",
    green: "border-[#CBEEDB] bg-[#EFFBF4] text-[#17874A]",
    amber: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  }[tone];

  return (
    <div
      className={`flex min-h-[76px] items-center gap-3 rounded-xl border px-3.5 py-2.5 ${styles}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/80">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-semibold text-[#1E3F73]">{title}</p>
        <p className="mt-1 text-[22px] font-bold leading-none text-[#0F1E3A] tabular-nums">
          {value}
        </p>
        <p className="mt-0.5 truncate text-[10.5px] text-[#5B6B82]">{subtext}</p>
      </div>
    </div>
  );
}

function useSafeNavigate() {
  try {
    return useNavigate();
  } catch {
    return null;
  }
}

function BehaviouralSimilarityInner() {
  const navigate = useSafeNavigate();
  const { dataset, thread, focusCampaignInIntelligence } = useInvestigation();
  const campaignNodes = dataset.behaviouralCampaigns;
  const similarityEdges = dataset.similarityEdges;

  const [threshold, setThreshold] = useState<number>(70);
  const [search, setSearch] = useState("");
  const [timingFilter, setTimingFilter] = useState<"all" | "Available" | "Unavailable">("all");
  const [showMetricBadges, setShowMetricBadges] = useState(true);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>("sim-cl103-cl117");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    thread.campaignId ?? null,
  );
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);

  const handleSelectCampaign = useCallback((id: string) => {
    setSelectedCampaignId(id);
  }, []);

  const handleSelectEdge = useCallback((id: string) => {
    setSelectedEdgeId(id);
    setSelectedCampaignId(null);
  }, []);

  // Sync focus when arriving from Page 1 (Fraud Network)
  useEffect(() => {
    if (!thread.campaignId) return;
    setSelectedCampaignId(thread.campaignId);
    const matchingEdge = similarityEdges.find(
      (e) => e.source === thread.campaignId || e.target === thread.campaignId,
    );
    if (matchingEdge) setSelectedEdgeId(matchingEdge.id);
  }, [similarityEdges, thread.campaignId]);

  const initialNodes = useMemo<CampaignFlowNode[]>(
    () =>
      campaignNodes.map((campaign) => ({
        id: campaign.id,
        type: "campaign",
        position: campaignPositions[campaign.id] ?? { x: 100, y: 100 },
        selected: campaign.id === selectedCampaignId,
        data: {
          ...campaign,
          focusedFromThread: campaign.id === thread.campaignId,
          onSelect: handleSelectCampaign,
        },
      })),
    [campaignNodes, handleSelectCampaign, selectedCampaignId, thread.campaignId],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<CampaignFlowNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<SimilarityFlowEdge>([]);
  const { fitView, zoomIn, zoomOut } = useReactFlow<CampaignFlowNode, SimilarityFlowEdge>();

  // Keep node selection, complaint counts & focus synced without resetting user drag coordinates
  useEffect(() => {
    setNodes((curr) =>
      curr.map((n) => {
        const latest = campaignNodes.find((c) => c.id === n.id);
        return {
          ...n,
          selected: n.id === selectedCampaignId,
          data: {
            ...(latest ?? n.data),
            focusedFromThread: n.id === thread.campaignId,
            onSelect: handleSelectCampaign,
          },
        };
      }),
    );
  }, [campaignNodes, handleSelectCampaign, selectedCampaignId, setNodes, thread.campaignId]);

  // Dynamically recompute visible edges based on Threshold Slider (50-95) & Timing filter
  useEffect(() => {
    const visibleEdges: SimilarityFlowEdge[] = similarityEdges
      .filter((edge) => edge.similarityScore >= threshold)
      .filter((edge) => timingFilter === "all" || edge.timingEvidence === timingFilter)
      .map((edge) => {
        const stroke = scoreToColor(edge.similarityScore);
        const handles =
          edge.source === "CL-103" && edge.target === "CL-117"
            ? { sourceHandle: "s-right", targetHandle: "t-left" }
            : edge.source === "CL-103" && edge.target === "CL-125"
              ? { sourceHandle: "s-bottom", targetHandle: "t-left" }
              : edge.source === "CL-117" && edge.target === "CL-125"
                ? { sourceHandle: "s-bottom", targetHandle: "t-right" }
                : { sourceHandle: "s-bottom", targetHandle: "t-top" };

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          ...handles,
          type: "similarity",
          data: {
            ...edge,
            showDetails: showMetricBadges,
            isSelected: edge.id === selectedEdgeId,
            onSelectEdge: handleSelectEdge,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
            width: 15,
            height: 15,
          },
          style: {
            stroke,
            strokeWidth: scoreToStrokeWidth(edge.similarityScore),
          },
        };
      });

    setEdges(visibleEdges);
  }, [
    handleSelectEdge,
    selectedEdgeId,
    setEdges,
    showMetricBadges,
    similarityEdges,
    threshold,
    timingFilter,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fitView({ padding: 0.16, duration: 240 });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [fitView]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === canvasRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const activeSearch = search.trim().toLowerCase();

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => {
        const matches =
          !activeSearch ||
          node.data.id.toLowerCase().includes(activeSearch) ||
          node.data.name.toLowerCase().includes(activeSearch) ||
          node.data.category.toLowerCase().includes(activeSearch) ||
          node.data.districts.some((d) => d.toLowerCase().includes(activeSearch));
        return {
          ...node,
          style: {
            ...node.style,
            opacity: matches ? 1 : 0.2,
            transition: "opacity 160ms ease",
          },
        };
      }),
    [activeSearch, nodes],
  );

  const activeEdge = useMemo(
    () => similarityEdges.find((e) => e.id === selectedEdgeId) ?? similarityEdges[0]!,
    [selectedEdgeId, similarityEdges],
  );

  const selectedCampaign = useMemo(
    () =>
      selectedCampaignId ? (campaignNodes.find((c) => c.id === selectedCampaignId) ?? null) : null,
    [campaignNodes, selectedCampaignId],
  );

  const handleOpenIntelligence = (
    campaignId: string,
    campaignName: string,
    indicatorValue: string,
    relatedCampaignId?: string,
  ) => {
    focusCampaignInIntelligence(campaignId, campaignName, indicatorValue, relatedCampaignId);
    if (navigate) {
      void navigate({ to: "/$screen", params: { screen: "intelligence-sharing" } });
    }
    toast.info(`Tracing ${indicatorValue} across regional intelligence levels.`);
  };

  const resetView = () => {
    setThreshold(70);
    setSearch("");
    setTimingFilter("all");
    setShowMetricBadges(true);
    setSelectedEdgeId("sim-cl103-cl117");
    setSelectedCampaignId(null);
    setNodes(
      campaignNodes.map((campaign) => ({
        id: campaign.id,
        type: "campaign",
        position: campaignPositions[campaign.id] ?? { x: 100, y: 100 },
        selected: false,
        data: {
          ...campaign,
          focusedFromThread: campaign.id === thread.campaignId,
          onSelect: handleSelectCampaign,
        },
      })),
    );
    window.requestAnimationFrame(() => void fitView({ padding: 0.16, duration: 240 }));
  };

  const exportSimilarityJson = () => {
    const payload = {
      screen: "Behavioural Similarity Graph (Campaign <-> Campaign)",
      disclaimer:
        "Potentially related patterns only — officer verification required. Never attributes campaigns to one actor.",
      demoNotice,
      threshold,
      visiblePairs: edges.map((e) => e.data),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `behavioural-similarity-threshold-${threshold}-demo.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Behavioural Similarity report (JSON).");
  };

  const toggleFullscreen = async () => {
    const el = canvasRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
      window.setTimeout(() => void fitView({ padding: 0.16, duration: 200 }), 120);
    } catch {
      toast.info("Fullscreen mode is unavailable in this embedded preview.");
    }
  };

  const visiblePairCount = edges.length;
  const timingAvailableCount = edges.filter((e) => e.data?.timingEvidence === "Available").length;
  const highestScore = edges.reduce((max, e) => Math.max(max, e.data?.similarityScore ?? 0), 0);

  return (
    <div className="space-y-3">
      {/* THREE GRAPHS, ONE INVESTIGATION BREADCRUMB */}
      <InvestigationBreadcrumb currentStage="campaign-similarity" />

      {/* PAGE HEADER + DISCLAIMER */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center text-[#1552B8]">
            <Waypoints className="size-8" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[23px] font-bold leading-tight tracking-[-0.015em] text-[#0D234A]">
              Behavioural Similarity Graph
            </h1>
            <p className="mt-0.5 text-[13px] text-[#3B4E6B]">
              Campaign ↔ Campaign — compare linguistic patterns, urgency phrasing, and message
              structure across separate campaigns.
            </p>
          </div>
        </div>

        <div
          role="note"
          className="flex max-w-[520px] items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-[12px] leading-[1.45] text-[#78350F]"
        >
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <span>
            <strong>
              Potentially related patterns only — officer verification required. Never attributes
              campaigns to one actor.
            </strong>{" "}
            {demoNotice}
          </span>
        </div>
      </div>

      {/* KPI ROW */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryMetric
          title="Campaign Nodes"
          value={campaignNodes.length}
          subtext="Campaign-to-campaign only"
          icon={Waypoints}
          tone="blue"
        />
        <SummaryMetric
          title="Pairs Above Threshold"
          value={visiblePairCount}
          subtext={`Showing score ≥ ${threshold} (slider 50–95)`}
          icon={SlidersHorizontal}
          tone="purple"
        />
        <SummaryMetric
          title="Highest Pair Score"
          value={highestScore > 0 ? `${highestScore}` : "—"}
          subtext="CL-103 ↔ CL-117 (87)"
          icon={FileSearch}
          tone="green"
        />
        <SummaryMetric
          title="Verified Timing Pairs"
          value={`${timingAvailableCount} / ${visiblePairCount}`}
          subtext="Filing time never substituted"
          icon={Clock3}
          tone="amber"
        />
      </div>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <div className="grid min-w-0 grid-cols-1 items-stretch gap-3.5 xl:grid-cols-[minmax(0,3fr)_minmax(320px,1fr)]">
        {/* LEFT COLUMN: TOOLBAR + THRESHOLD SLIDER + GRAPH CANVAS + SIDE-BY-SIDE EXCERPT EVIDENCE */}
        <div className="flex min-w-0 flex-col">
          {/* TOOLBAR */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#DCE4F0] bg-white px-3.5 py-2.5 shadow-xs">
            <div className="relative min-w-[170px] flex-1 sm:max-w-[220px]">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearch("");
                }}
                placeholder="Search CL-103, CL-117, district…"
                aria-label="Search campaigns"
                className="h-9 rounded-lg border-[#CBD5E1] pl-8 pr-7 text-[12.5px]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear campaign search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* THRESHOLD SLIDER (50 - 95, DEFAULT 70) */}
            <div className="flex min-w-[220px] items-center gap-2.5 rounded-lg border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-1.5">
              <span className="whitespace-nowrap text-[11.5px] font-semibold text-[#0F2447]">
                Threshold:
              </span>
              <Slider
                value={[threshold]}
                min={50}
                max={95}
                step={1}
                aria-label="Similarity score threshold"
                onValueChange={(vals) => {
                  if (typeof vals[0] === "number") setThreshold(vals[0]);
                }}
                className="w-[108px]"
              />
              <span className="w-8 text-right text-[12.5px] font-bold text-[#1D63D5] tabular-nums">
                {threshold}+
              </span>
            </div>

            <Select
              value={timingFilter}
              onValueChange={(v) => setTimingFilter(v as "all" | "Available" | "Unavailable")}
            >
              <SelectTrigger
                aria-label="Filter by timing evidence"
                className="h-9 w-[155px] rounded-lg border-[#CBD5E1] bg-white text-[12px] font-medium"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Timing States</SelectItem>
                <SelectItem value="Available">Timing: Available</SelectItem>
                <SelectItem value="Unavailable">Timing: Unavailable</SelectItem>
              </SelectContent>
            </Select>

            <label className="flex h-9 cursor-pointer items-center gap-1.5 select-none">
              <Switch
                checked={showMetricBadges}
                onCheckedChange={setShowMetricBadges}
                aria-label="Show detailed edge scores"
                className="data-[state=checked]:bg-[#1D63D5]"
              />
              <span className="whitespace-nowrap text-[12px] font-medium text-[#0F1E3A]">
                Sub-metrics
              </span>
            </label>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={exportSimilarityJson}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold text-[#0F2447] hover:bg-[#F1F5F9]"
              >
                <Download className="size-3.5 text-[#1D5AC7]" aria-hidden="true" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={resetView}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold text-[#0F2447] hover:bg-[#F1F5F9]"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                className="grid size-9 place-items-center rounded-lg border border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            </div>
          </div>

          {/* REACT FLOW GRAPH CANVAS */}
          <div
            ref={canvasRef}
            aria-label="Behavioural Similarity interactive graph canvas"
            className={`relative mt-2.5 w-full min-w-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#FCFDFE] shadow-[0_1px_4px_rgba(15,36,71,0.05)] ${
              isFullscreen ? "h-screen rounded-none border-0" : "h-[430px] min-h-[430px]"
            }`}
          >
            <ReactFlow
              nodes={displayNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={(_, node) => handleSelectCampaign(node.id)}
              onEdgeClick={(_, edge) => handleSelectEdge(edge.id)}
              fitView
              fitViewOptions={{ padding: 0.16, minZoom: 0.45, maxZoom: 1.15 }}
              minZoom={0.35}
              maxZoom={1.7}
              nodesDraggable
              panOnDrag
              zoomOnScroll
              proOptions={{ hideAttribution: true }}
              className="h-full w-full bg-[#FCFDFE]"
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1.15} color="#CBD5E1" />
            </ReactFlow>

            {/* Thickness key */}
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-[#DCE4F0] bg-white/95 px-3 py-1.5 text-[11px] text-[#334155] shadow-xs">
              <span className="font-semibold text-[#0F2447]">
                Edge thickness = similarity score
              </span>
              <span className="text-[#64748B]">
                · Click any edge to inspect highlighted message excerpts
              </span>
            </div>

            {edges.length === 0 && (
              <div className="absolute left-1/2 top-14 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs text-[#334155] shadow-sm">
                <span>No campaign pairs score ≥ {threshold}.</span>
                <button
                  type="button"
                  onClick={() => setThreshold(70)}
                  className="font-semibold text-[#1D63D5] hover:underline"
                >
                  Reset to 70+
                </button>
              </div>
            )}

            <div
              role="toolbar"
              aria-label="Similarity graph zoom controls"
              className="absolute bottom-3 left-3 z-10 flex flex-col divide-y divide-[#E2E8F0] overflow-hidden rounded-lg border border-[#DCE4F0] bg-white shadow-sm"
            >
              <button
                type="button"
                aria-label="Zoom In"
                onClick={() => void zoomIn({ duration: 180 })}
                className="grid size-8 place-items-center text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <Plus className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom Out"
                onClick={() => void zoomOut({ duration: 180 })}
                className="grid size-8 place-items-center text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <Minus className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Fit View"
                onClick={() => void fitView({ padding: 0.16, duration: 240 })}
                className="grid size-8 place-items-center text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <Scan className="size-4" />
              </button>
            </div>
          </div>

          {/* SIDE-BY-SIDE MESSAGE EXCERPTS EVIDENCE CARD (FOR CLICKED EDGE) */}
          {activeEdge ? (
            <section
              aria-label="Side-by-side message excerpt evidence"
              className="mt-3 rounded-xl border border-[#DCE4F0] bg-white p-4 shadow-[0_1px_3px_rgba(15,36,71,0.04)]"
            >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="size-4 text-[#1D5AC7]" aria-hidden="true" />
                <h2 className="text-[13.5px] font-bold text-[#0F2447]">
                  Side-by-Side Message Evidence: {activeEdge.source} ↔ {activeEdge.target}
                </h2>
                <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#1D5AC7] tabular-nums">
                  Similarity Score {activeEdge.similarityScore}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                    activeEdge.timingEvidence === "Available"
                      ? "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]"
                      : "border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]"
                  }`}
                >
                  Timing evidence: {activeEdge.timingEvidence}
                </span>
                {activeEdge.timingEvidence === "Unavailable" && (
                  <span className="rounded-md border border-[#F59E0B] bg-[#FEF3C7] px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-[#92400E]">
                    NOT AVAILABLE
                  </span>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-[#DCE4F0] bg-[#FAFBFD] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#1D4073]">
                  {activeEdge.source} Sample Excerpt (Fictional)
                </p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#1E293B]">
                  &ldquo;
                  {renderHighlightedExcerpt(activeEdge.sourceExcerpt, activeEdge.matchedPhrases)}
                  &rdquo;
                </p>
              </div>
              <div className="rounded-lg border border-[#DCE4F0] bg-[#FAFBFD] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#1D4073]">
                  {activeEdge.target} Sample Excerpt (Fictional)
                </p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#1E293B]">
                  &ldquo;
                  {renderHighlightedExcerpt(activeEdge.targetExcerpt, activeEdge.matchedPhrases)}
                  &rdquo;
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#475569]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#0F2447]">Matched Phrases:</span>
                {activeEdge.matchedPhrases.map((phrase) => (
                  <span
                    key={phrase}
                    className="rounded bg-[#FEF08A]/80 px-1.5 py-0.5 text-[11px] font-semibold text-[#713F12]"
                  >
                    {phrase}
                  </span>
                ))}
              </div>
              <span className="text-[11px] text-[#64748B]">
                Complaint reporting time is never treated as scammer activity time.
              </span>
            </div>
            </section>
          ) : (
            <section
              aria-label="Side-by-side message excerpt evidence"
              className="mt-3 rounded-xl border border-[#DCE4F0] bg-white p-4 text-[12px] text-[#5B6B82] shadow-[0_1px_3px_rgba(15,36,71,0.04)]"
            >
              No behavioural similarity pairs available yet.
            </section>
          )}
        </div>

        {/* RIGHT DETAILS PANEL */}
        <aside
          aria-label="Behavioural similarity details"
          className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-[0_1px_4px_rgba(15,36,71,0.05)]"
        >
          <div className="flex h-[44px] shrink-0 items-center justify-between bg-[#102A5C] px-4 text-white">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-[#BFDBFE]" aria-hidden="true" />
              <h2 className="text-[14px] font-semibold">
                {selectedCampaign ? `Campaign ${selectedCampaign.id}` : "Similarity Pair Breakdown"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setDetailsOpen((o) => !o)}
              aria-expanded={detailsOpen}
              aria-label={detailsOpen ? "Collapse details" : "Expand details"}
              className="rounded p-1 text-white/80 hover:bg-white/10"
            >
              <ChevronUp
                className={`size-4 transition-transform ${detailsOpen ? "" : "rotate-180"}`}
              />
            </button>
          </div>

          {detailsOpen && (
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5 text-[12px]">
              {activeEdge ? (
                <>
                  {/* Pair Score Header */}
                  <div className="rounded-lg border border-[#DCE4F0] bg-[#FAFBFD] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[#0F2447]">
                    {activeEdge.source} ↔ {activeEdge.target}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${confidenceClass(activeEdge.confidence)}`}
                  >
                    {activeEdge.confidence} Confidence
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-2">
                  <span className="text-[30px] font-bold leading-none text-[#1D63D5] tabular-nums">
                    {activeEdge.similarityScore}
                  </span>
                  <span className="text-[12px] font-medium text-[#475569]">
                    / 100 composite behavioural similarity
                  </span>
                </div>
              </div>

              {/* Sub-metric breakdown */}
              <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-white p-3">
                <MetricBar label="Language similarity" value={activeEdge.languageSimilarity} />
                <MetricBar label="Urgency phrases" value={activeEdge.urgencyPhrases} />
                <MetricBar label="Message structure" value={activeEdge.messageStructure} />
              </div>

              {/* Timing Evidence Safeguard Box */}
              <div
                className={`rounded-lg border p-3 ${
                  activeEdge.timingEvidence === "Available"
                    ? "border-[#BBF7D0] bg-[#F0FDF4]"
                    : "border-[#FDE68A] bg-[#FFFBEB]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 font-bold text-[#0F2447]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Timing evidence: {activeEdge.timingEvidence}</span>
                  </span>
                  {activeEdge.timingEvidence === "Unavailable" && (
                    <span className="rounded border border-[#F59E0B] bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#92400E]">
                      NOT AVAILABLE
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#334155]">
                  {activeEdge.timingDetail}
                </p>
              </div>
                </>
              ) : (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-3 text-[#5B6B82]">
                  No similarity pair selected.
                </div>
              )}

              {/* Quick Switcher Between All Campaign Pairs */}
              <div className="rounded-lg border border-[#E2E8F0]">
                <p className="bg-[#F4F7FC] px-3 py-2 text-[11.5px] font-bold text-[#0F2447]">
                  Campaign Pair Comparisons
                </p>
                <ul className="divide-y divide-[#F1F5F9] px-2 py-1">
                  {similarityEdges.map((pair) => {
                    const belowThreshold = pair.similarityScore < threshold;
                    return (
                      <li key={pair.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (belowThreshold) setThreshold(pair.similarityScore);
                            handleSelectEdge(pair.id);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                            activeEdge?.id === pair.id ? "bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <div>
                            <p className="text-[12px] font-bold text-[#0F2447]">
                              {pair.source} ↔ {pair.target}
                            </p>
                            <p className="text-[10.5px] text-[#64748B]">
                              Timing evidence: {pair.timingEvidence}
                            </p>
                          </div>
                          <span className="rounded bg-[#E2E8F0] px-1.5 py-0.5 text-[11px] font-bold text-[#0F1E3A] tabular-nums">
                            {pair.similarityScore}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Selected Campaign Snapshot (if clicked) */}
              {selectedCampaign && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-3">
                  <p className="text-[11px] font-bold uppercase text-[#475569]">
                    Selected Campaign Node
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-[#0F2447]">
                    {selectedCampaign.id} · {selectedCampaign.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5B6B82]">
                    Districts: {selectedCampaign.districts.join(", ")} · Primary Indicator:{" "}
                    <span className="font-semibold text-[#0F1E3A]">
                      {selectedCampaign.primaryIndicator}
                    </span>
                  </p>
                </div>
              )}

              {/* INTERCONNECTION TO PAGE 3 — INTELLIGENCE NETWORK GRAPH */}
              {activeEdge && (
                <div className="mt-auto rounded-lg border border-[#C3DCFA] bg-[#F0F6FF] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#1D4073]">
                    <Globe2 className="size-3.5 text-[#1D63D5]" aria-hidden="true" />
                    <span>Regional Match Drill-Down</span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#334155]">
                    Check which regional level (Local, District, State, or Inter-State PSI) matched{" "}
                    <strong>{activeEdge.sharedIndicatorForRegionalTrace}</strong> for{" "}
                    <strong>
                      {activeEdge.source} &amp; {activeEdge.target}
                    </strong>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const sourceCamp = campaignNodes.find((c) => c.id === activeEdge.source);
                      handleOpenIntelligence(
                        activeEdge.source,
                        sourceCamp?.name ?? activeEdge.source,
                        activeEdge.sharedIndicatorForRegionalTrace,
                        activeEdge.target,
                      );
                    }}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D63D5] px-3 py-2 text-[12px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1752B5]"
                  >
                    <span>Inspect Regional Match in Intelligence Network</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* FOOTER DISCLAIMER */}
      <p className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11.5px] text-[#64748B]">
        <AlertTriangle className="size-3.5 text-[#D97706]" aria-hidden="true" />
        <span>
          Potentially related patterns only — officer verification required. Never attributes
          campaigns to one actor. · {demoNotice}
        </span>
      </p>
    </div>
  );
}

export function BehaviouralSimilarityGraph() {
  return (
    <ReactFlowProvider>
      <BehaviouralSimilarityInner />
    </ReactFlowProvider>
  );
}
