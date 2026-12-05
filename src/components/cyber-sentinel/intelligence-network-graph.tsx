import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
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
  BadgeCheck,
  Building2,
  ChevronUp,
  Clock3,
  Download,
  Globe2,
  Info,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Plus,
  RefreshCw,
  Scan,
  Search,
  ShieldAlert,
  ShieldCheck,
  TableProperties,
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  InvestigationBreadcrumb,
  useInvestigation,
} from "@/components/cyber-sentinel/investigation-context";
import { demoNotice } from "@/lib/cyber-sentinel-data";
import {
  type EvidenceConfidence,
  type IntelligenceEdgeRecord,
  type IntelligenceNodeRecord,
  type IntelligenceTier,
} from "@/lib/graph-intelligence-data";

type TierBandData = {
  tier: IntelligenceTier;
  caption: string;
  disabled?: boolean;
};

type JurisdictionNodeData = IntelligenceNodeRecord & {
  highlightedByFlow: boolean;
  onSelect: (id: string) => void;
};

type IntelFlowNode = Node<TierBandData, "tierBand"> | Node<JurisdictionNodeData, "jurisdiction">;

type PsiEdgeData = IntelligenceEdgeRecord & {
  showLabel: boolean;
  isSelected: boolean;
  highlightedByFlow: boolean;
  onSelectEdge: (id: string) => void;
};
type PsiFlowEdge = Edge<PsiEdgeData, "psi">;

// Layered horizontal bands: National (top, disabled) -> Inter-State -> State -> District -> Local (bottom)
const TIER_BAND_WIDTH = 1080;
const TIER_BAND_X = 20;

const tierBands: ReadonlyArray<{
  id: string;
  tier: IntelligenceTier;
  caption: string;
  y: number;
  height: number;
  disabled?: boolean;
}> = [
  {
    id: "band-national",
    tier: "National",
    caption: "NATIONAL · FUTURE (DISABLED)",
    y: 12,
    height: 196,
    disabled: true,
  },
  {
    id: "band-interstate",
    tier: "Inter-State",
    caption: "INTER-STATE · SIMULATED PSI",
    y: 252,
    height: 220,
  },
  {
    id: "band-state",
    tier: "State",
    caption: "STATE · HQ VAULT (DEMO)",
    y: 518,
    height: 220,
  },
  {
    id: "band-district",
    tier: "District",
    caption: "DISTRICT UNITS (DEMO)",
    y: 784,
    height: 220,
  },
  {
    id: "band-local",
    tier: "Local",
    caption: "LOCAL STATION (DEMO)",
    y: 1050,
    height: 220,
  },
];

const jurisdictionPositions: Record<string, { x: number; y: number }> = {
  "node-national": { x: 415, y: 44 },
  "node-karnataka": { x: 145, y: 286 },
  "node-kerala": { x: 685, y: 286 },
  "node-tamil-nadu": { x: 415, y: 552 },
  "node-salem": { x: 145, y: 818 },
  "node-coimbatore": { x: 685, y: 818 },
  "node-erode": { x: 415, y: 1084 },
};

const INTEL_FIT_VIEW_OPTIONS = {
  padding: 0.04,
  minZoom: 0.2,
  maxZoom: 1,
};

function tierBadgeStyle(tier: IntelligenceTier): string {
  switch (tier) {
    case "Local":
      return "bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]";
    case "District":
      return "bg-[#EFF6FF] text-[#1D5AC7] border-[#93C5FD]";
    case "State":
      return "bg-[#EEF2FF] text-[#4338CA] border-[#A5B4FC]";
    case "Inter-State":
      return "bg-[#F5F3FF] text-[#6D28D9] border-[#C4B5FD]";
    case "National":
      return "bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]";
  }
}

function confidenceClass(confidence: EvidenceConfidence): string {
  if (confidence === "High") return "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]";
  if (confidence === "Medium") return "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]";
  return "border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]";
}

function TierBandNode({ data }: NodeProps<Node<TierBandData, "tierBand">>) {
  return (
    <div
      className={`pointer-events-none flex h-full w-full items-start rounded-xl border px-3 py-2 ${
        data.disabled
          ? "border-dashed border-[#CBD5E1] bg-[#F1F5F9]/85"
          : "border-[#E2E8F0] bg-[#F8FAFC]/70"
      }`}
    >
      <span
        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-[0.05em] ${
          data.disabled
            ? "border-[#CBD5E1] bg-[#E2E8F0] text-[#64748B]"
            : "border-[#DCE4F0] bg-white text-[#1D4073]"
        }`}
      >
        {data.caption}
      </span>
    </div>
  );
}

function JurisdictionNode({
  id,
  data,
  selected,
}: NodeProps<Node<JurisdictionNodeData, "jurisdiction">>) {
  const isDisabled = Boolean(data.disabled);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      data.onSelect(id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${data.name} (${data.tier})${isDisabled ? ", Future Disabled" : ""}`}
      aria-disabled={isDisabled}
      aria-pressed={selected}
      onKeyDown={handleKeyDown}
      onClick={() => data.onSelect(id)}
      className={`relative w-[290px] rounded-xl border-2 px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63D5] ${
        isDisabled
          ? "cursor-not-allowed border-dashed border-[#CBD5E1] bg-[#F1F5F9] opacity-70 grayscale"
          : selected
            ? "cursor-pointer border-[#1D63D5] bg-white shadow-[0_6px_18px_rgba(29,99,213,0.18)] ring-4 ring-[#1D63D5]/15"
            : data.highlightedByFlow
              ? "cursor-pointer border-[#16A34A] bg-[#F7FEF9] shadow-[0_4px_14px_rgba(22,163,74,0.16)] ring-2 ring-[#16A34A]/20"
              : "cursor-pointer border-[#CBD5E1] bg-white shadow-[0_2px_8px_rgba(15,36,71,0.06)] hover:border-[#93C5FD]"
      }`}
    >
      <Handle
        id="t-bottom"
        type="target"
        position={Position.Bottom}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="t-top"
        type="target"
        position={Position.Top}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="s-top"
        type="source"
        position={Position.Top}
        className="!size-2 !border-0 !bg-transparent"
      />
      <Handle
        id="s-bottom"
        type="source"
        position={Position.Bottom}
        className="!size-2 !border-0 !bg-transparent"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className={`truncate text-[13.5px] font-bold leading-tight ${isDisabled ? "text-[#64748B]" : "text-[#0F1E3A]"}`}
          >
            {data.name}
          </p>
          <p className="truncate text-[10px] font-medium text-[#64748B]">{data.subtitle}</p>
        </div>
        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${tierBadgeStyle(data.tier)}`}
        >
          {isDisabled ? "Future · Disabled" : data.tier}
        </span>
      </div>

      {/* All 5 Required Operational & Security Fields */}
      <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 border-t border-[#E2E8F0] pt-1.5 text-[10px]">
        <div className="col-span-2 flex items-center justify-between gap-1">
          <dt className="text-[#64748B]">Connection:</dt>
          <dd
            className={`truncate font-semibold ${isDisabled ? "text-[#64748B]" : "text-[#1D5AC7]"}`}
          >
            {data.connectionStatus}
          </dd>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-1">
          <dt className="text-[#64748B]">Last sync:</dt>
          <dd className="truncate font-medium text-[#334155] tabular-nums">
            {data.lastSynchronisation}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-1 rounded bg-[#F8FAFC] px-1.5 py-0.5">
          <dt className="text-[#64748B]">Total:</dt>
          <dd className="font-bold text-[#0F1E3A] tabular-nums">{data.totalIndicators}</dd>
        </div>
        <div className="flex items-center justify-between gap-1 rounded bg-[#ECFDF5] px-1.5 py-0.5">
          <dt className="text-[#15803D]">Matched:</dt>
          <dd className="font-bold text-[#15803D] tabular-nums">{data.matchedIndicators}</dd>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-1">
          <dt className="flex items-center gap-1 text-[#64748B]">
            <Lock className="size-2.5" aria-hidden="true" />
            <span>Security:</span>
          </dt>
          <dd className="truncate font-semibold text-[#334155]">{data.securityStatus}</dd>
        </div>
      </dl>
    </div>
  );
}

function PsiConnectionEdge({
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
}: EdgeProps<PsiFlowEdge>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 12,
  });

  if (!data) return null;
  const isDisabled = Boolean(data.disabled);
  const strokeColor = isDisabled
    ? "#94A3B8"
    : data.isSelected
      ? "#102A5C"
      : data.highlightedByFlow
        ? "#16A34A"
        : "#4F46E5";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        {...(markerEnd ? { markerEnd } : {})}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: isDisabled ? 1.5 : data.highlightedByFlow ? 3 : 2.2,
          strokeDasharray: isDisabled ? "4 5" : "7 3",
        }}
      />
      {data.showLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            disabled={isDisabled}
            onClick={(event) => {
              event.stopPropagation();
              if (!isDisabled) data.onSelectEdge(id);
            }}
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            className={`nodrag nopan inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold shadow-xs ${
              isDisabled
                ? "cursor-not-allowed border-[#CBD5E1] bg-[#F1F5F9] text-[#64748B]"
                : data.isSelected
                  ? "border-[#102A5C] bg-[#102A5C] text-white"
                  : "border-[#C4B5FD] bg-white/95 text-[#3730A3] hover:border-[#4F46E5]"
            }`}
          >
            <span>{data.protocolLabel}</span>
            {!isDisabled && (
              <span
                className={`rounded border px-1 py-px text-[9px] font-bold ${confidenceClass(data.confidence)}`}
              >
                {data.confidence}
              </span>
            )}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = { tierBand: TierBandNode, jurisdiction: JurisdictionNode };
const edgeTypes = { psi: PsiConnectionEdge };

function SummaryTile({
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
  tone: "blue" | "purple" | "green" | "slate";
}) {
  const styles = {
    blue: "border-[#D3E3FA] bg-[#F0F6FF] text-[#1D5AC7]",
    purple: "border-[#DFD6FB] bg-[#F6F2FF] text-[#6D3BE3]",
    green: "border-[#CBEEDB] bg-[#EFFBF4] text-[#17874A]",
    slate: "border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]",
  }[tone];

  return (
    <div
      className={`flex min-h-[76px] items-center gap-3 rounded-xl border px-3.5 py-2.5 ${styles}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/85">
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

function IntelligenceNetworkInner() {
  const { dataset, thread, setActiveIndicator, toggleIndicatorVerification } = useInvestigation();
  const intelNodes = dataset.intelligenceNodes;
  const intelEdges = dataset.intelligenceEdges;
  const flows = dataset.crossLevelFlows;

  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(() => {
    if (thread.indicatorValue) {
      return flows.find((f) => f.indicator === thread.indicatorValue)?.id ?? "flow-upi-01";
    }
    return "flow-upi-01";
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>("node-tamil-nadu");
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [showPsiLabels, setShowPsiLabels] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);

  // Sync highlighted indicator when arriving from Page 2 (Behavioural Similarity)
  useEffect(() => {
    if (!thread.indicatorValue) return;
    const match = flows.find((f) => f.indicator === thread.indicatorValue);
    if (match) {
      setSelectedFlowId(match.id);
    }
  }, [flows, thread.indicatorValue]);

  const activeFlow = useMemo(
    () => flows.find((f) => f.id === selectedFlowId) ?? null,
    [flows, selectedFlowId],
  );

  const highlightedNodeSet = useMemo(() => new Set(activeFlow?.matchedNodeIds ?? []), [activeFlow]);

  const handleSelectNode = useCallback((id: string) => {
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  }, []);

  const handleSelectEdge = useCallback((id: string) => {
    setSelectedEdgeId(id);
    setSelectedNodeId(null);
  }, []);

  const buildNodes = useCallback((): IntelFlowNode[] => {
    const bands: IntelFlowNode[] = tierBands.map((band) => ({
      id: band.id,
      type: "tierBand",
      position: { x: TIER_BAND_X, y: band.y },
      draggable: false,
      selectable: false,
      zIndex: 0,
      style: { width: TIER_BAND_WIDTH, height: band.height },
      data: {
        tier: band.tier,
        caption: band.caption,
        ...(band.disabled ? { disabled: true } : {}),
      },
    }));

    const units: IntelFlowNode[] = intelNodes.map((unit) => ({
      id: unit.id,
      type: "jurisdiction",
      position: jurisdictionPositions[unit.id] ?? { x: 415, y: 646 },
      draggable: !unit.disabled,
      selected: unit.id === selectedNodeId,
      zIndex: 10,
      data: {
        ...unit,
        highlightedByFlow: highlightedNodeSet.has(unit.id),
        onSelect: handleSelectNode,
      },
    }));

    return [...bands, ...units];
  }, [handleSelectNode, highlightedNodeSet, intelNodes, selectedNodeId]);

  const buildEdges = useCallback((): PsiFlowEdge[] => {
    return intelEdges.map((edge) => {
      const highlightedByFlow =
        !edge.disabled &&
        highlightedNodeSet.has(edge.source) &&
        highlightedNodeSet.has(edge.target);
      const color = edge.disabled ? "#94A3B8" : highlightedByFlow ? "#16A34A" : "#4F46E5";
      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: "s-top",
        targetHandle: "t-bottom",
        type: "psi",
        data: {
          ...edge,
          showLabel: showPsiLabels,
          isSelected: edge.id === selectedEdgeId,
          highlightedByFlow,
          onSelectEdge: handleSelectEdge,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
          width: 14,
          height: 14,
        },
        style: {
          stroke: color,
          strokeWidth: edge.disabled ? 1.5 : highlightedByFlow ? 3 : 2.2,
          strokeDasharray: edge.disabled ? "4 5" : "7 3",
        },
      };
    });
  }, [handleSelectEdge, highlightedNodeSet, intelEdges, selectedEdgeId, showPsiLabels]);

  const [nodes, setNodes, onNodesChange] = useNodesState<IntelFlowNode>(buildNodes());
  const [edges, setEdges, onEdgesChange] = useEdgesState<PsiFlowEdge>(buildEdges());
  const { fitView, zoomIn, zoomOut } = useReactFlow<IntelFlowNode, PsiFlowEdge>();

  // Sync live jurisdiction counts when complaints/indicators are ingested
  useEffect(() => {
    setNodes((curr) =>
      curr.map((n) => {
        if (n.type !== "jurisdiction") return n;
        const latest = intelNodes.find((item) => item.id === n.id);
        return {
          ...n,
          selected: n.id === selectedNodeId,
          data: {
            ...(latest ?? n.data),
            highlightedByFlow: highlightedNodeSet.has(n.id),
            onSelect: handleSelectNode,
          },
        };
      }),
    );
  }, [handleSelectNode, highlightedNodeSet, intelNodes, selectedNodeId, setNodes]);

  useEffect(() => {
    setNodes((curr) =>
      curr.map((n) =>
        n.type === "jurisdiction"
          ? {
              ...n,
              selected: n.id === selectedNodeId,
              data: {
                ...n.data,
                highlightedByFlow: highlightedNodeSet.has(n.id),
                onSelect: handleSelectNode,
              },
            }
          : n,
      ),
    );
  }, [handleSelectNode, highlightedNodeSet, selectedNodeId, setNodes]);

  useEffect(() => {
    setEdges(buildEdges());
  }, [buildEdges, setEdges]);

  useEffect(() => {
    const runFit = () => {
      void fitView({ ...INTEL_FIT_VIEW_OPTIONS, duration: 0 });
    };
    const timerA = window.setTimeout(runFit, 80);
    const timerB = window.setTimeout(runFit, 260);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined" && canvasRef.current) {
      observer = new ResizeObserver(() => {
        window.requestAnimationFrame(runFit);
      });
      observer.observe(canvasRef.current);
    }
    return () => {
      window.clearTimeout(timerA);
      window.clearTimeout(timerB);
      observer?.disconnect();
    };
  }, [fitView]);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === canvasRef.current);
      window.setTimeout(() => {
        void fitView({ ...INTEL_FIT_VIEW_OPTIONS, duration: 180 });
      }, 120);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, [fitView]);

  const activeSearch = search.trim().toLowerCase();

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => {
        if (node.type !== "jurisdiction") return node;
        const matchesTier = tierFilter === "all" || node.data.tier === tierFilter;
        const matchesSearch =
          !activeSearch ||
          node.data.name.toLowerCase().includes(activeSearch) ||
          node.data.tier.toLowerCase().includes(activeSearch) ||
          node.data.matchedIndicatorValues.some((v) => v.toLowerCase().includes(activeSearch));
        return {
          ...node,
          style: {
            ...node.style,
            opacity: matchesTier && matchesSearch ? 1 : 0.2,
            transition: "opacity 160ms ease",
          },
        };
      }),
    [activeSearch, nodes, tierFilter],
  );

  const filteredFlows = useMemo(() => {
    return flows.filter((row) => {
      const matchesTier =
        tierFilter === "all" ||
        row.highestLevelReached === tierFilter ||
        (tierFilter === "Local" && row.localCount > 0) ||
        (tierFilter === "District" && row.districtCount > 0) ||
        (tierFilter === "State" && row.stateCount > 0) ||
        (tierFilter === "Inter-State" && row.interStateCount > 0);
      const matchesSearch =
        !activeSearch ||
        row.indicator.toLowerCase().includes(activeSearch) ||
        row.type.toLowerCase().includes(activeSearch) ||
        row.highestLevelReached.toLowerCase().includes(activeSearch) ||
        row.campaignIds.some((c) => c.toLowerCase().includes(activeSearch));
      return matchesTier && matchesSearch;
    });
  }, [activeSearch, flows, tierFilter]);

  const toggleOfficerVerification = (flowId: string) => {
    const target = flows.find((item) => item.id === flowId);
    if (!target) return;
    const nextStatus =
      target.officerVerifiedStatus === "Officer Verified" ? "Pending Review" : "Officer Verified";
    toggleIndicatorVerification(target.indicator);
    toast.success(`${target.indicator}: marked as ${nextStatus} (demo session).`);
  };

  const resetNetwork = () => {
    setSearch("");
    setTierFilter("all");
    setShowPsiLabels(true);
    setSelectedFlowId("flow-upi-01");
    setSelectedNodeId("node-tamil-nadu");
    setSelectedEdgeId(null);
    setNodes(buildNodes());
    setEdges(buildEdges());
    window.requestAnimationFrame(() => void fitView({ ...INTEL_FIT_VIEW_OPTIONS, duration: 220 }));
  };

  const exportCsv = () => {
    const header = [
      "Indicator",
      "Type",
      "Local",
      "District",
      "State",
      "Inter-State",
      "Highest Level Reached",
      "Officer-Verified Status",
    ];
    const rows = filteredFlows.map((r) => [
      r.indicator,
      r.type,
      String(r.localCount),
      String(r.districtCount),
      String(r.stateCount),
      String(r.interStateCount),
      r.highestLevelReached,
      r.officerVerifiedStatus,
    ]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "intelligence-network-cross-level-flow-demo.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported cross-level indicator flow table (CSV).");
  };

  const toggleFullscreen = async () => {
    const el = canvasRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
      window.setTimeout(() => void fitView({ padding: 0.08, duration: 200 }), 120);
    } catch {
      toast.info("Fullscreen mode is unavailable in this embedded preview.");
    }
  };

  const selectedNode = useMemo(
    () => (selectedNodeId ? (intelNodes.find((n) => n.id === selectedNodeId) ?? null) : null),
    [intelNodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => (selectedEdgeId ? (intelEdges.find((e) => e.id === selectedEdgeId) ?? null) : null),
    [intelEdges, selectedEdgeId],
  );

  const interStateMatchedCount = flows.filter(
    (f) => f.highestLevelReached === "Inter-State",
  ).length;
  const officerVerifiedCount = flows.filter(
    (f) => f.officerVerifiedStatus === "Officer Verified",
  ).length;

  return (
    <div className="space-y-3">
      {/* THREE GRAPHS, ONE INVESTIGATION BREADCRUMB */}
      <InvestigationBreadcrumb currentStage="intelligence-sharing" />

      {/* PAGE HEADER + SYNTHETIC DEMO / NO LIVE POLICE NETWORK BANNER */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center text-[#1552B8]">
            <Globe2 className="size-8" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[23px] font-bold leading-tight tracking-[-0.015em] text-[#0D234A]">
              Intelligence Network Graph
            </h1>
            <p className="mt-0.5 text-[13px] text-[#3B4E6B]">
              Local ↔ District ↔ State ↔ Inter-State ↔ National (Future) — privacy-preserving PSI
              indicator matching across tiers.
            </p>
          </div>
        </div>

        <div
          role="note"
          className="flex max-w-[520px] items-start gap-2.5 rounded-lg border border-[#F8D0D0] bg-[#FFF5F5] px-3.5 py-2 text-[12px] leading-[1.45] text-[#7F1D1D]"
        >
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
          <span>
            <strong>Synthetic demo data — no live police network connection.</strong> All PSI links
            are authorised simulations only. {demoNotice}
          </span>
        </div>
      </div>

      {/* KPI ROW */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile
          title="Active Demo Tiers"
          value="4 / 5"
          subtext="National tier disabled (Future)"
          icon={Building2}
          tone="blue"
        />
        <SummaryTile
          title="Simulated PSI Peers"
          value={intelNodes.filter((n) => !n.disabled).length}
          subtext="No live police network connection"
          icon={Network}
          tone="purple"
        />
        <SummaryTile
          title="Inter-State Matches"
          value={interStateMatchedCount}
          subtext="Karnataka & Kerala (Simulated)"
          icon={Globe2}
          tone="green"
        />
        <SummaryTile
          title="Officer Verified Flows"
          value={`${officerVerifiedCount} / ${flows.length}`}
          subtext="Cross-level indicator checks"
          icon={BadgeCheck}
          tone="slate"
        />
      </div>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <div className="grid min-w-0 grid-cols-1 items-stretch gap-3.5 xl:grid-cols-[minmax(0,3fr)_minmax(310px,1fr)]">
        {/* LEFT COLUMN: TOOLBAR + LAYERED REACT FLOW GRAPH */}
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[190px] flex-1 sm:max-w-[260px]">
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
                placeholder="Search Erode, Karnataka, UPI…"
                aria-label="Search intelligence network"
                className="h-9 rounded-lg border-[#CBD5E1] bg-white pl-8 pr-7 text-[12.5px]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <Select value={tierFilter} onValueChange={setTierFilter}>
              <SelectTrigger
                aria-label="Filter by regional tier"
                className="h-9 w-[165px] rounded-lg border-[#CBD5E1] bg-white text-[12.5px] font-medium"
              >
                <SelectValue placeholder="All Levels" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All 5 Tiers</SelectItem>
                <SelectItem value="Local">Local</SelectItem>
                <SelectItem value="District">District</SelectItem>
                <SelectItem value="State">State</SelectItem>
                <SelectItem value="Inter-State">Inter-State</SelectItem>
                <SelectItem value="National">National (Future)</SelectItem>
              </SelectContent>
            </Select>

            <label className="flex h-9 cursor-pointer items-center gap-1.5 select-none">
              <Switch
                checked={showPsiLabels}
                onCheckedChange={setShowPsiLabels}
                aria-label="Show PSI edge status"
                className="data-[state=checked]:bg-[#1D63D5]"
              />
              <span className="whitespace-nowrap text-[12px] font-medium text-[#0F1E3A]">
                PSI Link Badges
              </span>
            </label>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold text-[#0F2447] hover:bg-[#F1F5F9]"
              >
                <Download className="size-3.5 text-[#1D5AC7]" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={resetNetwork}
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

          {/* ACTIVE INDICATOR TRACE NOTICE */}
          {activeFlow && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-[12px] text-[#14532D]">
              <span>
                Tracing regional match for <strong>{activeFlow.indicator}</strong> (
                {activeFlow.type}) — Highest level reached:{" "}
                <strong className="underline">{activeFlow.highestLevelReached}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedFlowId(null)}
                className="text-[11px] font-semibold text-[#15803D] hover:underline"
              >
                Clear highlight
              </button>
            </div>
          )}

          {/* LAYERED 5-BAND REACT FLOW CANVAS */}
          <div
            ref={canvasRef}
            aria-label="Intelligence Network layered graph canvas"
            className={`relative mt-2.5 w-full min-w-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#FCFDFE] shadow-[0_1px_4px_rgba(15,36,71,0.05)] ${
              isFullscreen ? "h-screen rounded-none border-0" : "h-[640px] min-h-[640px]"
            }`}
          >
            <ReactFlow
              nodes={displayNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onInit={(instance) => {
                window.requestAnimationFrame(() => {
                  void instance.fitView({ ...INTEL_FIT_VIEW_OPTIONS, duration: 0 });
                });
              }}
              onNodeClick={(_, node) => {
                if (node.type === "jurisdiction") handleSelectNode(node.id);
              }}
              onEdgeClick={(_, edge) => {
                if (!edge.data?.disabled) handleSelectEdge(edge.id);
              }}
              fitView
              fitViewOptions={INTEL_FIT_VIEW_OPTIONS}
              minZoom={0.2}
              maxZoom={1.6}
              panOnDrag
              zoomOnScroll
              proOptions={{ hideAttribution: true }}
              className="h-full w-full bg-[#FCFDFE]"
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1.1} color="#CBD5E1" />
            </ReactFlow>

            {/* Bottom-left zoom controls */}
            <div
              role="toolbar"
              aria-label="Intelligence graph zoom controls"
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
                onClick={() => void fitView({ ...INTEL_FIT_VIEW_OPTIONS, duration: 220 })}
                className="grid size-8 place-items-center text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <Scan className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT DETAILS PANEL */}
        <aside
          aria-label="Intelligence network details"
          className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-[0_1px_4px_rgba(15,36,71,0.05)]"
        >
          <div className="flex h-[44px] shrink-0 items-center justify-between bg-[#102A5C] px-4 text-white">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-[#BFDBFE]" aria-hidden="true" />
              <h2 className="text-[14px] font-semibold">
                {selectedEdge ? "PSI Connection Details" : "Jurisdiction Node Details"}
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
              {selectedEdge ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-[#C4B5FD] bg-[#F5F3FF] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#3730A3]">{selectedEdge.psiStatus}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${confidenceClass(selectedEdge.confidence)}`}
                      >
                        {selectedEdge.confidence}
                      </span>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-[#334155]">
                      {selectedEdge.evidenceNote}
                    </p>
                    <p className="mt-2 text-[11px] font-semibold text-[#4338CA] tabular-nums">
                      Matched indicator hashes (demo): {selectedEdge.matchedCount}
                    </p>
                  </div>
                </div>
              ) : selectedNode ? (
                <>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[15px] font-bold text-[#0F1E3A]">{selectedNode.name}</p>
                        <p className="text-[11px] text-[#5B6B82]">{selectedNode.subtitle}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold ${tierBadgeStyle(selectedNode.tier)}`}
                      >
                        {selectedNode.disabled ? "Future · Disabled" : selectedNode.tier}
                      </span>
                    </div>
                  </div>

                  <dl className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-3 text-[11.5px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Connection status:</dt>
                      <dd className="text-right font-bold text-[#1D5AC7]">
                        {selectedNode.connectionStatus}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="flex items-center gap-1 text-[#475569]">
                        <Clock3 className="size-3" aria-hidden="true" />
                        <span>Last synchronisation:</span>
                      </dt>
                      <dd className="text-right font-medium text-[#1E293B] tabular-nums">
                        {selectedNode.lastSynchronisation}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Total indicators:</dt>
                      <dd className="font-bold text-[#0F1E3A] tabular-nums">
                        {selectedNode.totalIndicators}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Matched indicators:</dt>
                      <dd className="font-bold text-[#15803D] tabular-nums">
                        {selectedNode.matchedIndicators}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Security status:</dt>
                      <dd className="text-right font-semibold text-[#0F2447]">
                        {selectedNode.securityStatus}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">PSI mode:</dt>
                      <dd className="text-right font-medium text-[#475569]">
                        {selectedNode.psiMode}
                      </dd>
                    </div>
                  </dl>

                  <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-3">
                    <p className="text-[11.5px] font-bold text-[#0F2447]">
                      Matched Indicators at {selectedNode.name}
                    </p>
                    {selectedNode.matchedIndicatorValues.length > 0 ? (
                      <ul className="mt-2 space-y-1.5">
                        {selectedNode.matchedIndicatorValues.map((val) => {
                          const flowRow = flows.find((f) => f.indicator === val);
                          return (
                            <li key={val}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (flowRow) {
                                    setSelectedFlowId(flowRow.id);
                                    setActiveIndicator(
                                      flowRow.indicator,
                                      flowRow.highestLevelReached,
                                    );
                                  }
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                                  activeFlow?.indicator === val
                                    ? "border-[#16A34A] bg-[#ECFDF5] font-bold text-[#14532D]"
                                    : "border-[#E2E8F0] bg-white text-[#1E293B] hover:border-[#93C5FD]"
                                }`}
                              >
                                <span className="truncate">{val}</span>
                                <span className="shrink-0 text-[10px] text-[#64748B]">
                                  {flowRow?.highestLevelReached ?? selectedNode.tier}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-[#64748B]">
                        National tier is disabled in this prototype (Future integration roadmap).
                      </p>
                    )}
                  </div>
                </>
              ) : null}

              <div className="mt-auto rounded-lg border border-[#F8D0D0] bg-[#FFF5F5] p-3 text-[11px] leading-relaxed text-[#7F1D1D]">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck className="size-3.5 text-[#DC2626]" aria-hidden="true" />
                  <span>PSI Simulation Notice</span>
                </p>
                <p className="mt-1">
                  All nodes represent synthetic demo data with{" "}
                  <strong>no live police network connection</strong>. PSI matches indicate hash
                  overlap only and require formal officer verification.
                </p>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* CROSS-LEVEL INDICATOR FLOW TABLE BELOW CANVAS */}
      <section
        aria-label="Cross-level indicator flow table"
        className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-[0_1px_4px_rgba(15,36,71,0.05)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
          <div className="flex items-center gap-2">
            <TableProperties className="size-4 text-[#1D5AC7]" aria-hidden="true" />
            <h2 className="text-[14px] font-bold text-[#0F2447]">
              Cross-Level Indicator Flow Table
            </h2>
            <span className="text-[11.5px] text-[#64748B]">
              · Click any row to trace its regional matches on the layered graph above
            </span>
          </div>
          <span className="rounded-md border border-[#F8D0D0] bg-[#FFF5F5] px-2 py-0.5 text-[10.5px] font-bold text-[#B91C1C]">
            Synthetic demo data · no live police network connection
          </span>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#F4F7FC]">
                <TableHead className="font-bold text-[#0F2447]">Indicator</TableHead>
                <TableHead className="font-bold text-[#0F2447]">Type</TableHead>
                <TableHead className="text-right font-bold text-[#0F2447]">Local</TableHead>
                <TableHead className="text-right font-bold text-[#0F2447]">District</TableHead>
                <TableHead className="text-right font-bold text-[#0F2447]">State</TableHead>
                <TableHead className="text-right font-bold text-[#0F2447]">Inter-State</TableHead>
                <TableHead className="font-bold text-[#0F2447]">Highest Level Reached</TableHead>
                <TableHead className="font-bold text-[#0F2447]">Officer-Verified Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredFlows.map((row) => {
                const isSelectedRow = row.id === selectedFlowId;
                return (
                  <TableRow
                    key={row.id}
                    onClick={() => {
                      setSelectedFlowId(row.id);
                      setActiveIndicator(row.indicator, row.highestLevelReached);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelectedRow ? "bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <TableCell className="whitespace-nowrap font-semibold text-[#0F1E3A]">
                      {row.indicator}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[12px] text-[#475569]">
                      {row.type}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.localCount}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.districtCount}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.stateCount}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.interStateCount}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${tierBadgeStyle(row.highestLevelReached)}`}
                      >
                        {row.highestLevelReached}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleOfficerVerification(row.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                          row.officerVerifiedStatus === "Officer Verified"
                            ? "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]"
                            : row.officerVerifiedStatus === "Pending Review"
                              ? "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309] hover:bg-[#FDE68A]"
                              : "border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
                        }`}
                      >
                        <span>{row.officerVerifiedStatus}</span>
                      </button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* FOOTER DISCLAIMER */}
      <p className="pt-0.5 text-[11.5px] text-[#64748B]">
        All nodes are synthetic demo data — no live police network connection. · {demoNotice}
      </p>
    </div>
  );
}

export function IntelligenceNetworkGraph() {
  return (
    <ReactFlowProvider>
      <IntelligenceNetworkInner />
    </ReactFlowProvider>
  );
}
