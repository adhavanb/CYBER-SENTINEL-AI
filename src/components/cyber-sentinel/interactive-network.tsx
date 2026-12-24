import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  addEdge,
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
  type Connection,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  FileText,
  Folder,
  Globe,
  Info,
  Layers,
  Link2,
  Lock,
  Mail,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Network,
  Phone,
  Plus,
  RefreshCw,
  Scan,
  Search,
  Server,
  ShieldCheck,
  Target,
  TriangleAlert,
  UsersRound,
  Wallet,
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
  InvestigationBreadcrumb,
  useInvestigation,
} from "@/components/cyber-sentinel/investigation-context";
import { demoNotice } from "@/lib/cyber-sentinel-data";
import {
  type EvidenceConfidence,
  type FraudGraphCampaign,
  type FraudGraphEdgeRecord,
  type FraudGraphEdgeType,
  type FraudGraphNodeRecord,
  type FraudGraphNodeType,
} from "@/lib/graph-intelligence-data";

type ViewMode = "full" | "cluster" | "focus";

type GraphEntityNodeData = FraudGraphNodeRecord & {
  linkedComplaintCount: number;
  onSelect: (id: string) => void;
};

type ClusterBackdropData = {
  campaignId: string;
  name: string;
  complaintCount: number;
  risk: "High" | "Medium";
  onOpenSimilarity: (campaignId: string) => void;
};

type FraudFlowNode =
  Node<GraphEntityNodeData, "entity"> | Node<ClusterBackdropData, "clusterBackdrop">;

type TypedEdgeData = FraudGraphEdgeRecord & {
  showLabel: boolean;
  strokeColor: string;
  selectedEdge: boolean;
  onSelectEdge: (id: string) => void;
};
type FraudFlowEdge = Edge<TypedEdgeData, "typed">;

type NodeShape = "circle" | "diamond" | "hexagon" | "square" | "small-square";

type NodeVisualSpec = {
  shape: NodeShape;
  icon: LucideIcon;
  color: string;
  softBg: string;
  border: string;
  badgeText: string;
  legendShapeHint: string;
};

const nodeVisualSpecs: Record<FraudGraphNodeType, NodeVisualSpec> = {
  "UPI ID": {
    shape: "circle",
    icon: Wallet,
    color: "#16A34A",
    softBg: "#ECFDF5",
    border: "#16A34A",
    badgeText: "text-[#15803D]",
    legendShapeHint: "Green circle",
  },
  Phone: {
    shape: "circle",
    icon: Phone,
    color: "#0284C7",
    softBg: "#F0F9FF",
    border: "#0284C7",
    badgeText: "text-[#0369A1]",
    legendShapeHint: "Sky-blue circle",
  },
  "Domain/URL": {
    shape: "diamond",
    icon: Globe,
    color: "#D97706",
    softBg: "#FFFBEB",
    border: "#D97706",
    badgeText: "text-[#B45309]",
    legendShapeHint: "Amber diamond",
  },
  Email: {
    shape: "circle",
    icon: Mail,
    color: "#EA580C",
    softBg: "#FFF7ED",
    border: "#EA580C",
    badgeText: "text-[#C2410C]",
    legendShapeHint: "Orange-red circle",
  },
  "Social Handle": {
    shape: "circle",
    icon: MessageCircle,
    color: "#DB2777",
    softBg: "#FDF2F8",
    border: "#DB2777",
    badgeText: "text-[#BE185D]",
    legendShapeHint: "Pink circle",
  },
  "IP Address": {
    shape: "circle",
    icon: Server,
    color: "#7C3AED",
    softBg: "#F5F3FF",
    border: "#7C3AED",
    badgeText: "text-[#6D28D9]",
    legendShapeHint: "Violet circle",
  },
  Nameserver: {
    shape: "circle",
    icon: Network,
    color: "#0D9488",
    softBg: "#F0FDFA",
    border: "#0D9488",
    badgeText: "text-[#0F766E]",
    legendShapeHint: "Teal circle",
  },
  "SSL Certificate": {
    shape: "hexagon",
    icon: Lock,
    color: "#E11D48",
    softBg: "#FFF1F2",
    border: "#E11D48",
    badgeText: "text-[#BE123C]",
    legendShapeHint: "Rose hexagon",
  },
  "Payment Gateway": {
    shape: "square",
    icon: CreditCard,
    color: "#4F46E5",
    softBg: "#EEF2FF",
    border: "#4F46E5",
    badgeText: "text-[#4338CA]",
    legendShapeHint: "Indigo square",
  },
  Complaint: {
    shape: "small-square",
    icon: FileText,
    color: "#475569",
    softBg: "#F1F5F9",
    border: "#64748B",
    badgeText: "text-[#334155]",
    legendShapeHint: "Slate small square",
  },
};

const allNodeTypes: FraudGraphNodeType[] = [
  "UPI ID",
  "Phone",
  "Domain/URL",
  "Email",
  "Social Handle",
  "IP Address",
  "Nameserver",
  "SSL Certificate",
  "Payment Gateway",
  "Complaint",
];

function getEdgeColor(edge: FraudGraphEdgeRecord, sourceNode?: FraudGraphNodeRecord): string {
  switch (edge.relationType) {
    case "SHARED_UPI":
      return "#16A34A";
    case "SHARED_PHONE":
      return "#0284C7";
    case "SHARED_EMAIL":
      return "#D97706";
    case "SHARED_IP":
      return "#64748B";
    case "SHARED_HOSTING":
      return "#475569";
    case "SHARED_GATEWAY":
      return "#7C3AED";
    case "SAME_SSL_CERT":
      return "#0D9488";
    default:
      if (edge.strength === "weak") return "#64748B";
      if (sourceNode?.nodeType === "Social Handle") return "#DB2777";
      if (sourceNode?.nodeType === "Email") return "#D97706";
      return "#0284C7";
  }
}

function confidenceBadgeClass(confidence: EvidenceConfidence): string {
  if (confidence === "High") return "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]";
  if (confidence === "Medium") return "bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]";
  return "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]";
}

const fullNetworkPositions: Record<string, { x: number; y: number }> = {
  // Primary hub indicators in upper-middle & center
  "ind-upi-01": { x: 250, y: 170 },
  "ind-phone-01": { x: 560, y: 110 },
  "ind-domain-01": { x: 40, y: 310 },
  "ind-social-01": { x: 260, y: 425 },
  "ind-social-02": { x: 830, y: 120 },
  "ind-email-01": { x: 840, y: 425 },
  // Weak infrastructure nodes along bottom & flanks
  "ind-ip-01": { x: 40, y: 465 },
  "ind-ns-01": { x: 520, y: 470 },
  "ind-ssl-01": { x: 460, y: 320 },
  "ind-gw-01": { x: 675, y: 270 },
  // Multiple complaints radiating around UPI (5 complaints) & Phone (3 complaints)
  "cmp-0481": { x: 390, y: 20 },
  "cmp-0482": { x: 460, y: 195 },
  "cmp-0483": { x: 65, y: 135 },
  "cmp-0484": { x: 125, y: 20 },
  "cmp-0485": { x: 235, y: 310 },
  "cmp-0486": { x: 715, y: 25 },
  "cmp-0487": { x: 670, y: 395 },
  "cmp-0488": { x: 740, y: 505 },
};

const clusterPositions: Record<string, { x: number; y: number }> = {
  // Cluster CL-103 (left/top): Investment Scam Syndicate
  "ind-upi-01": { x: 215, y: 175 },
  "ind-phone-01": { x: 405, y: 175 },
  "ind-domain-01": { x: 50, y: 265 },
  "ind-social-01": { x: 215, y: 345 },
  "ind-ip-01": { x: 50, y: 395 },
  "cmp-0481": { x: 255, y: 65 },
  "cmp-0482": { x: 390, y: 65 },
  "cmp-0483": { x: 55, y: 145 },
  "cmp-0484": { x: 115, y: 65 },
  "cmp-0485": { x: 350, y: 320 },

  // Cluster CL-117 (top-right): Fake Trading Portal Wave
  "ind-social-02": { x: 605, y: 80 },
  "ind-ssl-01": { x: 605, y: 220 },
  "ind-gw-01": { x: 785, y: 220 },
  "cmp-0486": { x: 775, y: 80 },
  "cmp-0487": { x: 700, y: 315 },

  // Cluster CL-125 (bottom-right): Executive Impersonation Alerts
  "ind-email-01": { x: 590, y: 470 },
  "ind-ns-01": { x: 785, y: 470 },
  "cmp-0488": { x: 690, y: 560 },
};

function computeLinkedComplaintCounts(
  nodes: FraudGraphNodeRecord[],
  edges: FraudGraphEdgeRecord[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  const complaintIds = new Set(nodes.filter((n) => n.nodeType === "Complaint").map((n) => n.id));
  for (const node of nodes) {
    const connected = new Set<string>();
    for (const edge of edges) {
      if (edge.source === node.id && complaintIds.has(edge.target)) connected.add(edge.target);
      if (edge.target === node.id && complaintIds.has(edge.source)) connected.add(edge.source);
    }
    counts[node.id] = connected.size;
  }
  return counts;
}

function buildFlowNodes(
  sourceNodes: FraudGraphNodeRecord[],
  sourceEdges: FraudGraphEdgeRecord[],
  sourceCampaigns: FraudGraphCampaign[],
  viewMode: ViewMode,
  focusIndicatorId: string,
  selectedNodeId: string | null,
  onSelect: (id: string) => void,
  onOpenSimilarity: (campaignId: string) => void,
): FraudFlowNode[] {
  const complaintCounts = computeLinkedComplaintCounts(sourceNodes, sourceEdges);

  if (viewMode === "focus") {
    const hub = sourceNodes.find((n) => n.id === focusIndicatorId) ?? sourceNodes[0]!;
    const neighborIds = new Set<string>();
    for (const edge of sourceEdges) {
      if (edge.source === hub.id) neighborIds.add(edge.target);
      if (edge.target === hub.id) neighborIds.add(edge.source);
    }
    const neighbors = sourceNodes.filter((n) => neighborIds.has(n.id));
    const centerX = 400;
    const centerY = 235;
    const radiusX = 280;
    const radiusY = 175;

    const result: FraudFlowNode[] = [
      {
        id: hub.id,
        type: "entity",
        position: { x: centerX, y: centerY },
        selected: hub.id === selectedNodeId,
        data: {
          ...hub,
          linkedComplaintCount: complaintCounts[hub.id] ?? 0,
          onSelect,
        },
      },
    ];

    neighbors.forEach((neighbor, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(1, neighbors.length) - Math.PI / 2;
      result.push({
        id: neighbor.id,
        type: "entity",
        position: {
          x: Math.round(centerX + Math.cos(angle) * radiusX),
          y: Math.round(centerY + Math.sin(angle) * radiusY),
        },
        selected: neighbor.id === selectedNodeId,
        data: {
          ...neighbor,
          linkedComplaintCount: complaintCounts[neighbor.id] ?? 0,
          onSelect,
        },
      });
    });

    return result;
  }

  const layoutMap = viewMode === "cluster" ? clusterPositions : fullNetworkPositions;
  const hasUnknownNodes = sourceNodes.some((n) => !layoutMap[n.id]);

  // Deterministic, collision-free 5-cluster layout when live/30-complaint data is loaded
  const dynamicPositions: Record<string, { x: number; y: number }> = {};
  if (hasUnknownNodes) {
    const clusterDefs = [
      { key: "kyc", match: /kyc|phishing|bank/i, col: 0, row: 0 },
      { key: "job", match: /job|telegram|task/i, col: 1, row: 0 },
      { key: "invest", match: /invest|trading|crypto|stock/i, col: 2, row: 0 },
      { key: "courier", match: /courier|parcel|customs|fedex/i, col: 0, row: 1 },
      { key: "loan", match: /loan|credit|emi/i, col: 1, row: 1 },
      { key: "other", match: /.*/, col: 2, row: 1 },
    ];
    const clusterOrigin = (col: number, row: number) => ({
      x: 40 + col * 880,
      y: 40 + row * 680,
    });
    const complaintClusterMap: Record<string, string> = {};
    const clusterComplaints: Record<string, FraudGraphNodeRecord[]> = {
      kyc: [],
      job: [],
      invest: [],
      courier: [],
      loan: [],
      other: [],
    };
    for (const node of sourceNodes) {
      if (node.nodeType === "Complaint") {
        const text = `${node.label ?? ""} ${node.district ?? ""}`;
        const found = clusterDefs.find((c) => c.match.test(text)) ?? clusterDefs[5]!;
        complaintClusterMap[node.id] = found.key;
        clusterComplaints[found.key]!.push(node);
      }
    }
    for (const def of clusterDefs) {
      const origin = clusterOrigin(def.col, def.row);
      const list = clusterComplaints[def.key] ?? [];
      list.forEach((node, idx) => {
        const c = idx % 3;
        const r = Math.floor(idx / 3);
        dynamicPositions[node.id] = {
          x: origin.x + 24 + c * 260,
          y: origin.y + 60 + r * 125,
        };
      });
    }
    const clusterIndCount: Record<string, number> = {
      kyc: 0,
      job: 0,
      invest: 0,
      courier: 0,
      loan: 0,
      other: 0,
    };
    let bridgeIdx = 0;
    for (const node of sourceNodes) {
      if (node.nodeType !== "Complaint") {
        const connectedClusters = new Set<string>();
        for (const edge of sourceEdges) {
          if (edge.source === node.id && complaintClusterMap[edge.target]) {
            connectedClusters.add(complaintClusterMap[edge.target]!);
          } else if (edge.target === node.id && complaintClusterMap[edge.source]) {
            connectedClusters.add(complaintClusterMap[edge.source]!);
          }
        }
        if (connectedClusters.size > 1) {
          dynamicPositions[node.id] = {
            x: 160 + bridgeIdx * 250,
            y: 615,
          };
          bridgeIdx += 1;
        } else {
          const targetKey = Array.from(connectedClusters)[0] ?? "other";
          const def = clusterDefs.find((d) => d.key === targetKey) ?? clusterDefs[5]!;
          const origin = clusterOrigin(def.col, def.row);
          const idx = clusterIndCount[targetKey] ?? 0;
          clusterIndCount[targetKey] = idx + 1;
          dynamicPositions[node.id] = {
            x: origin.x + 24 + (idx % 3) * 250,
            y: origin.y + 420 + Math.floor(idx / 3) * 95,
          };
        }
      }
    }
  }

  const entityNodes: FraudFlowNode[] = sourceNodes.map((record) => {
    const known = layoutMap[record.id];
    const fallbackPos = known ?? dynamicPositions[record.id] ?? { x: 100, y: 100 };
    return {
      id: record.id,
      type: "entity",
      position: fallbackPos,
      selected: record.id === selectedNodeId,
      zIndex: 10,
      data: {
        ...record,
        linkedComplaintCount: complaintCounts[record.id] ?? 0,
        onSelect,
      },
    };
  });

  if (viewMode === "cluster") {
    const c103 = sourceCampaigns.find((c) => c.id === "CL-103");
    const c117 = sourceCampaigns.find((c) => c.id === "CL-117");
    const c125 = sourceCampaigns.find((c) => c.id === "CL-125");
    const backdrops: FraudFlowNode[] = [
      {
        id: "cluster-CL-103",
        type: "clusterBackdrop",
        position: { x: 16, y: 14 },
        draggable: false,
        selectable: false,
        zIndex: 0,
        style: { width: 515, height: 472 },
        data: {
          campaignId: "CL-103",
          name: c103?.name ?? "Investment Scam Syndicate",
          complaintCount: c103?.complaintCount ?? 5,
          risk: "High",
          onOpenSimilarity,
        },
      },
      {
        id: "cluster-CL-117",
        type: "clusterBackdrop",
        position: { x: 560, y: 14 },
        draggable: false,
        selectable: false,
        zIndex: 0,
        style: { width: 355, height: 392 },
        data: {
          campaignId: "CL-117",
          name: c117?.name ?? "Fake Trading Portal Wave",
          complaintCount: c117?.complaintCount ?? 3,
          risk: "High",
          onOpenSimilarity,
        },
      },
      {
        id: "cluster-CL-125",
        type: "clusterBackdrop",
        position: { x: 560, y: 422 },
        draggable: false,
        selectable: false,
        zIndex: 0,
        style: { width: 355, height: 225 },
        data: {
          campaignId: "CL-125",
          name: c125?.name ?? "Executive Impersonation Alerts",
          complaintCount: c125?.complaintCount ?? 2,
          risk: "Medium",
          onOpenSimilarity,
        },
      },
    ];
    return [...backdrops, ...entityNodes];
  }

  return entityNodes;
}

function buildFlowEdges(
  sourceNodes: FraudGraphNodeRecord[],
  sourceEdges: FraudGraphEdgeRecord[],
  viewMode: ViewMode,
  focusIndicatorId: string,
  showLabels: boolean,
  selectedEdgeId: string | null,
  onSelectEdge: (id: string) => void,
): FraudFlowEdge[] {
  const relevant =
    viewMode === "focus"
      ? sourceEdges.filter(
          (edge) => edge.source === focusIndicatorId || edge.target === focusIndicatorId,
        )
      : sourceEdges;

  return relevant.map((edge) => {
    const sourceNode = sourceNodes.find((n) => n.id === edge.source);
    const color = getEdgeColor(edge, sourceNode);
    const isStrong = edge.strength === "strong";
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: "typed",
      data: {
        ...edge,
        showLabel: showLabels,
        strokeColor: color,
        selectedEdge: edge.id === selectedEdgeId,
        onSelectEdge,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color,
        width: isStrong ? 16 : 13,
        height: isStrong ? 16 : 13,
      },
      style: {
        stroke: color,
        strokeWidth: isStrong ? 3 : 1.5,
        strokeDasharray: isStrong ? undefined : "6 4",
      },
    };
  });
}

function ClusterBackdropNode({ data }: NodeProps<Node<ClusterBackdropData, "clusterBackdrop">>) {
  return (
    <div className="pointer-events-auto flex h-full w-full flex-col rounded-2xl border-2 border-dashed border-[#93B4E8] bg-[#F4F8FF]/75 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#102A5C] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
            {data.campaignId}
          </span>
          <span className="text-[12.5px] font-bold text-[#0F2447]">{data.name}</span>
        </div>
        <button
          type="button"
          onClick={() => data.onOpenSimilarity(data.campaignId)}
          className="nodrag inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1D5AC7] shadow-xs transition-colors hover:bg-[#EFF6FF]"
        >
          <span>Compare</span>
          <ArrowRight className="size-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function ShapedEntityNode({
  id,
  data,
  selected,
  isConnectable,
}: NodeProps<Node<GraphEntityNodeData, "entity">>) {
  const spec = nodeVisualSpecs[data.nodeType];
  const Icon = spec.icon;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      data.onSelect(id);
    }
  };

  const handleCls =
    "!size-2 !border !border-white !bg-[#1D63D5] !opacity-0 group-hover:!opacity-100 transition-opacity";

  const renderShapeGlyph = () => {
    if (spec.shape === "small-square") {
      return (
        <div
          className={`flex size-12 flex-col items-center justify-center rounded-md border-2 shadow-sm transition-transform group-hover:scale-[1.03] ${
            selected ? "ring-4 ring-[#1D63D5]/25" : ""
          }`}
          style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
        >
          <Icon className="size-4" style={{ color: spec.color }} strokeWidth={2.2} />
          <span className="mt-0.5 text-[9.5px] font-bold leading-none text-[#1E293B] tabular-nums">
            {data.shortLabel ?? data.label.replace("DEMO-", "")}
          </span>
        </div>
      );
    }

    if (spec.shape === "diamond") {
      return (
        <div className="relative grid size-[56px] place-items-center">
          <div
            className={`size-11 rotate-45 rounded-[7px] border-2 shadow-sm transition-transform group-hover:scale-[1.04] ${
              selected ? "ring-4 ring-[#D97706]/25" : ""
            }`}
            style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
          />
          <Icon
            className="pointer-events-none absolute size-5"
            style={{ color: spec.color }}
            strokeWidth={2.2}
          />
        </div>
      );
    }

    if (spec.shape === "hexagon") {
      return (
        <div className="relative grid size-[58px] place-items-center transition-transform group-hover:scale-[1.04]">
          <svg viewBox="0 0 60 54" className="size-[56px] drop-shadow-xs" aria-hidden="true">
            <polygon
              points="15,3 45,3 58,27 45,51 15,51 2,27"
              fill={spec.softBg}
              stroke={spec.border}
              strokeWidth={selected ? 3.2 : 2.2}
            />
          </svg>
          <Icon
            className="pointer-events-none absolute size-5"
            style={{ color: spec.color }}
            strokeWidth={2.2}
          />
        </div>
      );
    }

    if (spec.shape === "square") {
      return (
        <div
          className={`grid size-[52px] place-items-center rounded-lg border-2 shadow-sm transition-transform group-hover:scale-[1.04] ${
            selected ? "ring-4 ring-[#4F46E5]/25" : ""
          }`}
          style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
        >
          <Icon className="size-5" style={{ color: spec.color }} strokeWidth={2.2} />
        </div>
      );
    }

    // Circle (UPI ID, Phone, Email, Social Handle, IP Address, Nameserver)
    return (
      <div
        className={`relative grid size-[54px] place-items-center rounded-full border-2 shadow-sm transition-transform group-hover:scale-[1.04] ${
          selected ? "ring-4 ring-[#1D63D5]/25" : ""
        }`}
        style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
      >
        <Icon className="size-5" style={{ color: spec.color }} strokeWidth={2.2} />
        {data.linkedComplaintCount >= 2 && (
          <span
            className="absolute -right-1.5 -top-1 grid size-5 place-items-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-xs tabular-nums"
            style={{ backgroundColor: spec.color }}
            title={`Linked to ${data.linkedComplaintCount} complaints`}
          >
            {data.linkedComplaintCount}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${data.label}, ${data.nodeType}`}
      aria-pressed={selected}
      onKeyDown={handleKeyDown}
      onClick={() => data.onSelect(id)}
      className="group relative flex cursor-pointer flex-col items-center focus-visible:outline-none"
    >
      <Handle
        id="t-top"
        type="target"
        position={Position.Top}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="t-left"
        type="target"
        position={Position.Left}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="t-right"
        type="target"
        position={Position.Right}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="t-bottom"
        type="target"
        position={Position.Bottom}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="s-top"
        type="source"
        position={Position.Top}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="s-left"
        type="source"
        position={Position.Left}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="s-right"
        type="source"
        position={Position.Right}
        isConnectable={isConnectable}
        className={handleCls}
      />
      <Handle
        id="s-bottom"
        type="source"
        position={Position.Bottom}
        isConnectable={isConnectable}
        className={handleCls}
      />

      {renderShapeGlyph()}

      <div
        className={`mt-1.5 max-w-[162px] rounded-md border px-2 py-0.5 text-center shadow-[0_1px_2px_rgba(15,36,71,0.06)] ${
          selected ? "border-[#1D63D5] bg-[#EFF6FF]" : "border-[#E2E8F0] bg-white/95"
        }`}
      >
        <p className="truncate text-[11px] font-bold leading-tight text-[#0F1E3A]">{data.label}</p>
        <p className="truncate text-[9.5px] font-medium leading-tight text-[#64748B]">
          {data.platformTag ? `${data.platformTag} · Social` : data.nodeType}
          {data.nodeType === "Complaint" && data.district ? ` · ${data.district}` : ""}
        </p>
      </div>
    </div>
  );
}

function TypedConfidenceEdge({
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
}: EdgeProps<FraudFlowEdge>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isStrong = data?.strength === "strong";
  const strokeColor = data?.strokeColor ?? "#64748B";
  const selectedEdge = Boolean(data?.selectedEdge);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        {...(markerEnd ? { markerEnd } : {})}
        style={{
          ...style,
          stroke: selectedEdge ? "#102A5C" : strokeColor,
          strokeWidth: selectedEdge ? (isStrong ? 4 : 2.6) : isStrong ? 3 : 1.5,
          strokeDasharray: isStrong ? undefined : "6 4",
        }}
      />
      {data?.showLabel && (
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
              opacity: style?.opacity ?? 1,
            }}
            className={`nodrag nopan inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold shadow-xs transition-all ${
              selectedEdge
                ? "border-[#102A5C] bg-[#102A5C] text-white"
                : "border-[#DCE4F0] bg-white/95 text-[#1E293B] hover:border-[#1D63D5]"
            }`}
          >
            <span>{data.relationType}</span>
            <span
              className={`rounded px-1 py-px text-[9px] font-bold ${
                selectedEdge ? "bg-white/20 text-white" : confidenceBadgeClass(data.confidence)
              }`}
            >
              {data.confidence}
            </span>
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = { entity: ShapedEntityNode, clusterBackdrop: ClusterBackdropNode };
const edgeTypes = { typed: TypedConfidenceEdge };

function LegendShapeGlyph({ type }: { type: FraudGraphNodeType }) {
  const spec = nodeVisualSpecs[type];
  if (spec.shape === "diamond") {
    return (
      <span
        className="inline-block size-3 rotate-45 rounded-[2px] border"
        style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
        aria-hidden="true"
      />
    );
  }
  if (spec.shape === "hexagon") {
    return (
      <svg viewBox="0 0 16 14" className="size-3.5 shrink-0" aria-hidden="true">
        <polygon
          points="4,1 12,1 15,7 12,13 4,13 1,7"
          fill={spec.softBg}
          stroke={spec.border}
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  if (spec.shape === "square" || spec.shape === "small-square") {
    return (
      <span
        className={`inline-block rounded-[3px] border ${spec.shape === "small-square" ? "size-3" : "size-3.5"}`}
        style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="inline-block size-3.5 rounded-full border-2"
      style={{ backgroundColor: spec.softBg, borderColor: spec.border }}
      aria-hidden="true"
    />
  );
}

function SummaryCard({
  title,
  value,
  subtext,
  icon: Icon,
  variant,
}: {
  title: string;
  value: number;
  subtext: string;
  icon: LucideIcon;
  variant: "blue" | "green" | "purple" | "amber";
}) {
  const styles = {
    blue: {
      card: "border-[#D3E3FA] bg-[#F0F6FF]",
      iconBox: "bg-[#DCEBFF] text-[#1D5AC7]",
      label: "text-[#1E3F73]",
    },
    green: {
      card: "border-[#CBEEDB] bg-[#EFFBF4]",
      iconBox: "bg-[#D5F4E2] text-[#17874A]",
      label: "text-[#14432B]",
    },
    purple: {
      card: "border-[#DFD6FB] bg-[#F6F2FF]",
      iconBox: "bg-[#E8DFFF] text-[#6D3BE3]",
      label: "text-[#2E2559]",
    },
    amber: {
      card: "border-[#FDE68A] bg-[#FFFBEB]",
      iconBox: "bg-[#FEF3C7] text-[#B45309]",
      label: "text-[#78350F]",
    },
  }[variant];

  return (
    <div
      className={`flex min-h-[76px] items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,36,71,0.03)] ${styles.card}`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${styles.iconBox}`}>
        <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className={`truncate text-[12px] font-semibold leading-tight ${styles.label}`}>
          {title}
        </p>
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

function FraudNetworkGraphInner() {
  const navigate = useSafeNavigate();
  const { dataset, focusCampaignInSimilarity, getEvidenceForIndicator } = useInvestigation();
  const sourceNodes = dataset.fraudNodes;
  const sourceEdges = dataset.fraudEdges;
  const sourceCampaigns = dataset.campaigns;

  const [viewMode, setViewMode] = useState<ViewMode>("full");
  const [focusIndicatorId, setFocusIndicatorId] = useState<string>("ind-upi-01");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>("ind-upi-01");
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [confidenceFilter, setConfidenceFilter] = useState<string>("all");
  const [showLabels, setShowLabels] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);

  const handleOpenSimilarity = useCallback(
    (campaignId: string, indicatorValue?: string) => {
      const campaign = sourceCampaigns.find((c) => c.id === campaignId) ?? sourceCampaigns[0]!;
      focusCampaignInSimilarity(campaign.id, campaign.name, indicatorValue);
      if (navigate) {
        void navigate({ to: "/$screen", params: { screen: "campaign-similarity" } });
      }
      toast.info(`Opened Behavioural Similarity Graph focused on ${campaign.id}.`);
    },
    [focusCampaignInSimilarity, navigate, sourceCampaigns],
  );

  const handleSelectNode = useCallback((id: string) => {
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  }, []);

  const handleSelectEdge = useCallback((id: string) => {
    setSelectedEdgeId(id);
    setSelectedNodeId(null);
  }, []);

  const [nodes, setNodes, onNodesChange] = useNodesState<FraudFlowNode>(
    buildFlowNodes(
      sourceNodes,
      sourceEdges,
      sourceCampaigns,
      "full",
      "ind-upi-01",
      "ind-upi-01",
      handleSelectNode,
      handleOpenSimilarity,
    ),
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState<FraudFlowEdge>(
    buildFlowEdges(sourceNodes, sourceEdges, "full", "ind-upi-01", true, null, handleSelectEdge),
  );
  const { fitView, zoomIn, zoomOut } = useReactFlow<FraudFlowNode, FraudFlowEdge>();

  // Rebuild layout cleanly when switching views, focus indicator, or centralized workflow updates
  useEffect(() => {
    setNodes(
      buildFlowNodes(
        sourceNodes,
        sourceEdges,
        sourceCampaigns,
        viewMode,
        focusIndicatorId,
        selectedNodeId,
        handleSelectNode,
        handleOpenSimilarity,
      ),
    );
    setEdges(
      buildFlowEdges(
        sourceNodes,
        sourceEdges,
        viewMode,
        focusIndicatorId,
        showLabels,
        selectedEdgeId,
        handleSelectEdge,
      ),
    );
    const timer = window.setTimeout(() => {
      void fitView({ padding: 0.14, duration: 240 });
    }, 50);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, focusIndicatorId, sourceNodes, sourceEdges, sourceCampaigns]);

  // Keep selected state synced without wiping dragged coordinates
  useEffect(() => {
    setNodes((curr) =>
      curr.map((node) =>
        node.type === "entity" ? { ...node, selected: node.id === selectedNodeId } : node,
      ),
    );
  }, [selectedNodeId, setNodes]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === canvasRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const activeSearch = search.trim().toLowerCase();

  const matchingNodeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const node of nodes) {
      if (node.type !== "entity") continue;
      const matchesType = typeFilter === "all" || node.data.nodeType === typeFilter;
      const matchesSearch =
        !activeSearch ||
        node.data.label.toLowerCase().includes(activeSearch) ||
        node.data.nodeType.toLowerCase().includes(activeSearch) ||
        node.data.campaignId.toLowerCase().includes(activeSearch) ||
        (node.data.district?.toLowerCase().includes(activeSearch) ?? false);
      if (matchesType && matchesSearch) ids.add(node.id);
    }
    return ids;
  }, [activeSearch, nodes, typeFilter]);

  const isFiltered = typeFilter !== "all" || activeSearch.length > 0 || confidenceFilter !== "all";

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => {
        if (node.type !== "entity") return node;
        const visible = matchingNodeIds.has(node.id);
        return {
          ...node,
          style: {
            ...node.style,
            opacity: visible ? 1 : 0.18,
            transition: "opacity 160ms ease",
          },
        };
      }),
    [matchingNodeIds, nodes],
  );

  const displayEdges = useMemo<FraudFlowEdge[]>(
    () =>
      edges.map((edge) => {
        const matchesConf =
          confidenceFilter === "all" || edge.data?.confidence === confidenceFilter;
        const matchesNodes =
          (typeFilter === "all" && !activeSearch) ||
          matchingNodeIds.has(edge.source) ||
          matchingNodeIds.has(edge.target);
        const visible = matchesConf && matchesNodes;
        return {
          ...edge,
          ...(edge.data
            ? {
                data: {
                  ...edge.data,
                  showLabel: showLabels,
                  selectedEdge: edge.id === selectedEdgeId,
                  onSelectEdge: handleSelectEdge,
                },
              }
            : {}),
          style: {
            ...edge.style,
            opacity: visible ? 1 : 0.12,
            transition: "opacity 160ms ease",
          },
        };
      }),
    [
      activeSearch,
      confidenceFilter,
      edges,
      handleSelectEdge,
      matchingNodeIds,
      selectedEdgeId,
      showLabels,
      typeFilter,
    ],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target || connection.source === connection.target)
        return;
      const newEdgeRecord: FraudGraphEdgeRecord = {
        id: `edge-user-${Date.now()}`,
        source: connection.source,
        target: connection.target,
        relationType: "SHARED_HOSTING",
        confidence: "Low",
        strength: "weak",
        evidenceSummary:
          "Officer-drawn investigative hypothesis during demo session; requires independent evidence.",
        evidenceIds: ["EVD-DEMO-SESSION"],
      };
      const newEdge: FraudFlowEdge = {
        ...connection,
        id: newEdgeRecord.id,
        source: connection.source,
        target: connection.target,
        type: "typed",
        data: {
          ...newEdgeRecord,
          showLabel: showLabels,
          strokeColor: "#64748B",
          selectedEdge: false,
          onSelectEdge: handleSelectEdge,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#64748B", width: 13, height: 13 },
        style: { stroke: "#64748B", strokeWidth: 1.5, strokeDasharray: "6 4" },
      };
      setEdges((curr) => addEdge(newEdge, curr));
      toast.success("Added session hypothesis edge (Low confidence · unverified).");
    },
    [handleSelectEdge, setEdges, showLabels],
  );

  const resetGraph = useCallback(() => {
    setViewMode("full");
    setFocusIndicatorId("ind-upi-01");
    setSelectedNodeId("ind-upi-01");
    setSelectedEdgeId(null);
    setSearch("");
    setTypeFilter("all");
    setConfidenceFilter("all");
    setShowLabels(false);
    setNodes(
      buildFlowNodes(
        sourceNodes,
        sourceEdges,
        sourceCampaigns,
        "full",
        "ind-upi-01",
        "ind-upi-01",
        handleSelectNode,
        handleOpenSimilarity,
      ),
    );
    setEdges(
      buildFlowEdges(sourceNodes, sourceEdges, "full", "ind-upi-01", true, null, handleSelectEdge),
    );
    window.requestAnimationFrame(() => {
      void fitView({ padding: 0.14, duration: 240 });
    });
  }, [
    fitView,
    handleOpenSimilarity,
    handleSelectEdge,
    handleSelectNode,
    setEdges,
    setNodes,
    sourceCampaigns,
    sourceEdges,
    sourceNodes,
  ]);

  const exportGraphSnapshot = () => {
    const payload = {
      screen: "Fraud Network Graph (Indicators <-> Complaints)",
      disclaimer: "Observed relationships — not proof of common ownership or of the same criminal.",
      demoNotice,
      viewMode,
      exportedAt: new Date().toISOString(),
      nodes: nodes
        .filter((n): n is Node<GraphEntityNodeData, "entity"> => n.type === "entity")
        .map((n) => ({
          id: n.id,
          label: n.data.label,
          nodeType: n.data.nodeType,
          campaignId: n.data.campaignId,
          linkedComplaintCount: n.data.linkedComplaintCount,
        })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        relationType: e.data?.relationType,
        confidence: e.data?.confidence,
        strength: e.data?.strength,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fraud-network-${viewMode}-demo.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Fraud Network Graph snapshot (JSON).");
  };

  const toggleFullscreen = async () => {
    const el = canvasRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
      window.setTimeout(() => void fitView({ padding: 0.14, duration: 200 }), 120);
    } catch {
      toast.info("Fullscreen mode is unavailable in this embedded preview.");
    }
  };

  const indicatorOptions = useMemo(
    () => sourceNodes.filter((n) => n.nodeType !== "Complaint"),
    [sourceNodes],
  );

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    const found = nodes.find((n) => n.id === selectedNodeId);
    return found && found.type === "entity" ? found.data : null;
  }, [nodes, selectedNodeId]);

  const selectedEdge = useMemo(() => {
    if (!selectedEdgeId) return null;
    return edges.find((e) => e.id === selectedEdgeId)?.data ?? null;
  }, [edges, selectedEdgeId]);

  const selectedCampaign = useMemo(() => {
    const cId = selectedNode?.campaignId ?? "CL-103";
    return sourceCampaigns.find((c) => c.id === cId) ?? sourceCampaigns[0]!;
  }, [selectedNode, sourceCampaigns]);

  const liveEvidenceForSelectedNode = useMemo(() => {
    if (!selectedNode) return [];
    if (selectedNode.nodeType === "Complaint") {
      return dataset.evidence.filter((ev) => ev.complaintIds.includes(selectedNode.label));
    }
    return getEvidenceForIndicator(selectedNode.id);
  }, [dataset.evidence, getEvidenceForIndicator, selectedNode]);

  const selectedNodeConnectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id);
  }, [edges, selectedNode]);

  const totalComplaints = useMemo(
    () => nodes.filter((n) => n.type === "entity" && n.data.nodeType === "Complaint").length,
    [nodes],
  );
  const totalIndicators = useMemo(
    () => nodes.filter((n) => n.type === "entity" && n.data.nodeType !== "Complaint").length,
    [nodes],
  );
  const strongLinksCount = useMemo(
    () => edges.filter((e) => e.data?.strength === "strong").length,
    [edges],
  );
  const weakLinksCount = useMemo(
    () => edges.filter((e) => e.data?.strength === "weak").length,
    [edges],
  );

  return (
    <div className="space-y-3">
      {/* THREE GRAPHS, ONE INVESTIGATION BREADCRUMB */}
      <InvestigationBreadcrumb currentStage="fraud-network" />

      {/* PAGE HEADER + LEGAL DISCLAIMER BANNER */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center text-[#1552B8]">
            <Network className="size-8" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[23px] font-bold leading-tight tracking-[-0.015em] text-[#0D234A]">
              Fraud Network Graph
            </h1>
            <p className="mt-0.5 text-[13px] text-[#3B4E6B]">
              Indicators ↔ Complaints — trace how shared UPI IDs, phones, domains, and
              infrastructure link multiple complaints.
            </p>
          </div>
        </div>

        <div
          role="note"
          className="flex max-w-[510px] items-start gap-2.5 rounded-lg border border-[#C3DCFA] bg-[#EAF3FF] px-3.5 py-2 text-[12px] leading-[1.45] text-[#142D52]"
        >
          <Info
            className="mt-0.5 size-4 shrink-0 text-[#1D5AC7]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>
            <strong>
              Observed relationships — not proof of common ownership or of the same criminal.
            </strong>{" "}
            {demoNotice}
          </span>
        </div>
      </div>

      {/* SUMMARY KPI ROW */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          title="Shared Indicators"
          value={totalIndicators}
          subtext="10 distinct types & shapes"
          icon={Target}
          variant="blue"
        />
        <SummaryCard
          title="Linked Complaints"
          value={totalComplaints}
          subtext="1 UPI → 5 cases · 1 Phone → 3 cases"
          icon={UsersRound}
          variant="green"
        />
        <SummaryCard
          title="Strong Indicator Matches"
          value={strongLinksCount}
          subtext="Solid thick lines (UPI / Phone)"
          icon={Link2}
          variant="purple"
        />
        <SummaryCard
          title="Weak Infrastructure Links"
          value={weakLinksCount}
          subtext="Dashed grey (IP / Host / GW / SSL)"
          icon={TriangleAlert}
          variant="amber"
        />
      </div>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <div className="grid min-w-0 grid-cols-1 items-stretch gap-3.5 xl:grid-cols-[minmax(0,3fr)_minmax(310px,1fr)]">
        {/* LEFT COLUMN */}
        <div className="flex min-w-0 flex-col">
          {/* VIEW SWITCHER + SEARCH + FILTERS + EXPORT + RESET */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Three Interactive Views */}
            <div
              role="group"
              aria-label="Graph view mode"
              className="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5 shadow-xs"
            >
              {(
                [
                  { id: "full", label: "Full Network" },
                  { id: "cluster", label: "Cluster View" },
                  { id: "focus", label: "Focus View" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  aria-pressed={viewMode === tab.id}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    viewMode === tab.id
                      ? "bg-[#102A5C] text-white shadow-xs"
                      : "text-[#334155] hover:bg-[#F1F5F9]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {viewMode === "focus" && (
              <Select value={focusIndicatorId} onValueChange={setFocusIndicatorId}>
                <SelectTrigger
                  aria-label="Select focus indicator"
                  className="h-9 w-[215px] rounded-lg border-[#1D63D5]/50 bg-[#EFF6FF] text-[12.5px] font-semibold text-[#102A5C]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {indicatorOptions.map((ind) => (
                    <SelectItem key={ind.id} value={ind.id}>
                      {ind.label} ({ind.nodeType})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <div className="relative min-w-[175px] flex-1 sm:max-w-[230px]">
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
                placeholder="Search indicator, complaint, CL-103…"
                aria-label="Search fraud network nodes"
                className="h-9 rounded-lg border-[#CBD5E1] bg-white pl-8 pr-7 text-[12.5px]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger
                aria-label="Filter by node type"
                className="h-9 w-[142px] rounded-lg border-[#CBD5E1] bg-white text-[12.5px] font-medium"
              >
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Node Types</SelectItem>
                {allNodeTypes.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={confidenceFilter} onValueChange={setConfidenceFilter}>
              <SelectTrigger
                aria-label="Filter by edge confidence"
                className="h-9 w-[132px] rounded-lg border-[#CBD5E1] bg-white text-[12.5px] font-medium"
              >
                <SelectValue placeholder="Confidence" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Confidence</SelectItem>
                <SelectItem value="High">High Confidence</SelectItem>
                <SelectItem value="Medium">Medium Confidence</SelectItem>
                <SelectItem value="Low">Low Confidence</SelectItem>
              </SelectContent>
            </Select>

            <label className="flex h-9 cursor-pointer items-center gap-1.5 select-none">
              <Switch
                checked={showLabels}
                onCheckedChange={setShowLabels}
                aria-label="Show edge labels"
                className="data-[state=checked]:bg-[#1D63D5]"
              />
              <span className="whitespace-nowrap text-[12px] font-medium text-[#0F1E3A]">
                Edge Badges
              </span>
            </label>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={exportGraphSnapshot}
                aria-label="Export graph"
                title="Export JSON"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold text-[#0F2447] transition-colors hover:bg-[#F1F5F9]"
              >
                <Download className="size-3.5 text-[#1D5AC7]" aria-hidden="true" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={resetGraph}
                aria-label="Reset graph"
                title="Reset view & filters"
                className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold text-[#0F2447] transition-colors hover:bg-[#F1F5F9]"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            </div>
          </div>

          {/* REACT FLOW GRAPH CANVAS */}
          <div
            ref={canvasRef}
            aria-label="Fraud Network interactive graph canvas"
            className={`relative mt-2.5 w-full min-w-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#FCFDFE] shadow-[0_1px_4px_rgba(15,36,71,0.05)] ${
              isFullscreen ? "h-screen rounded-none border-0" : "h-[545px] min-h-[545px]"
            }`}
          >
            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => {
                if (node.type === "entity") handleSelectNode(node.id);
              }}
              onEdgeClick={(_, edge) => handleSelectEdge(edge.id)}
              fitView
              fitViewOptions={{ padding: 0.14, minZoom: 0.4, maxZoom: 1.15 }}
              minZoom={0.28}
              maxZoom={1.9}
              nodesDraggable
              nodesConnectable
              panOnDrag
              zoomOnScroll
              proOptions={{ hideAttribution: true }}
              className="h-full w-full bg-[#FCFDFE]"
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1.15} color="#CBD5E1" />
            </ReactFlow>

            {/* Line-style visual key floating top-left */}
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-[#DCE4F0] bg-white/95 px-3 py-1.5 text-[11px] text-[#334155] shadow-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="h-[3px] w-6 rounded-full bg-[#16A34A]" />
                <span>Strong Match (UPI / Phone)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
                <span className="h-0 w-6 border-t-2 border-dashed border-[#64748B]" />
                <span>Weak Infrastructure (IP / Host / GW / SSL)</span>
              </span>
            </div>

            {isFiltered && matchingNodeIds.size === 0 && (
              <div className="absolute left-1/2 top-14 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs text-[#334155] shadow-sm">
                <span>No entities match current filter.</span>
                <button
                  type="button"
                  onClick={resetGraph}
                  className="font-semibold text-[#1D63D5] hover:underline"
                >
                  Reset
                </button>
              </div>
            )}

            {/* BOTTOM-LEFT ZOOM & FIT CONTROLS */}
            <div
              role="toolbar"
              aria-label="Graph zoom controls"
              className="absolute bottom-3.5 left-3.5 z-10 flex flex-col divide-y divide-[#E2E8F0] overflow-hidden rounded-lg border border-[#DCE4F0] bg-white shadow-sm"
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
                onClick={() => void fitView({ padding: 0.14, duration: 240 })}
                className="grid size-8 place-items-center text-[#1E293B] hover:bg-[#F1F5F9]"
              >
                <Scan className="size-4" />
              </button>
            </div>
          </div>

          {/* 10-TYPE SHAPE & COLOUR LEGEND BAR */}
          <div className="mt-2.5 rounded-xl border border-[#DCE4F0] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,36,71,0.03)]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px]">
              <span className="font-bold text-[#0F2447]">Node Shapes &amp; Types:</span>
              {allNodeTypes.map((type) => {
                const active = typeFilter === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setTypeFilter((curr) => (curr === type ? "all" : type))}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 font-medium transition-colors ${
                      active
                        ? "bg-[#EFF6FF] text-[#1D5AC7] ring-1 ring-[#1D63D5]/40"
                        : "text-[#1E293B] hover:bg-[#F1F5F9]"
                    }`}
                    title={`${type} (${nodeVisualSpecs[type].legendShapeHint})`}
                  >
                    <LegendShapeGlyph type={type} />
                    <span>{type}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT DETAILS PANEL */}
        <aside
          aria-label="Fraud network details panel"
          className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-[0_1px_4px_rgba(15,36,71,0.05)]"
        >
          <div className="flex h-[44px] shrink-0 items-center justify-between bg-[#102A5C] px-4 text-white">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-[#BFDBFE]" aria-hidden="true" />
              <h2 className="text-[14px] font-semibold">
                {selectedEdge ? "Relationship Evidence" : "Entity & Campaign Details"}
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
                <>
                  <div className="rounded-lg border border-[#DCE4F0] bg-[#FAFBFD] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-bold text-[#0F2447]">
                        {selectedEdge.relationType}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${confidenceBadgeClass(selectedEdge.confidence)}`}
                      >
                        {selectedEdge.confidence} Confidence
                      </span>
                    </div>
                    <p className="mt-2 text-[11.5px] font-semibold text-[#334155]">
                      {selectedEdge.strength === "strong"
                        ? "Strong Direct Indicator Match (Solid Line)"
                        : "Weak Infrastructure Association (Dashed Grey Line)"}
                    </p>
                    <p className="mt-2 leading-relaxed text-[#475569]">
                      {selectedEdge.evidenceSummary}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {selectedEdge.evidenceIds.map((ev) => (
                        <span
                          key={ev}
                          className="rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4073]"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              ) : selectedNode ? (
                <>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <LegendShapeGlyph type={selectedNode.nodeType} />
                        <div className="min-w-0">
                          <p className="break-all text-[14px] font-bold leading-snug text-[#0F1E3A]">
                            {selectedNode.label}
                          </p>
                          <p className="text-[11.5px] font-medium text-[#5B6B82]">
                            {selectedNode.nodeType}
                            {selectedNode.platformTag ? ` · ${selectedNode.platformTag}` : ""}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                          selectedNode.risk === "High"
                            ? "bg-[#FDE8E8] text-[#C81E1E]"
                            : selectedNode.risk === "Medium"
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {selectedNode.risk} Risk
                      </span>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-[#475569]">
                      {selectedNode.note}
                    </p>
                  </div>

                  <dl className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-3 text-[11.5px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Campaign Cluster:</dt>
                      <dd className="font-bold text-[#0F2447]">{selectedNode.campaignId}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Connected Complaints:</dt>
                      <dd className="font-bold text-[#15803D] tabular-nums">
                        {selectedNode.nodeType === "Complaint"
                          ? "Complaint Node"
                          : `${selectedNode.linkedComplaintCount} complaints`}
                      </dd>
                    </div>
                    {selectedNode.district && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#475569]">District:</dt>
                        <dd className="font-semibold text-[#0F1E3A]">{selectedNode.district}</dd>
                      </div>
                    )}
                    {selectedNode.reportedLoss && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#475569]">Reported Loss (Demo):</dt>
                        <dd className="font-semibold text-[#0F1E3A] tabular-nums">
                          {selectedNode.reportedLoss}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">First Observed:</dt>
                      <dd className="font-medium text-[#1E293B] tabular-nums">
                        {selectedNode.firstObserved}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Last Observed:</dt>
                      <dd className="font-medium text-[#1E293B] tabular-nums">
                        {selectedNode.lastObserved}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#475569]">Status:</dt>
                      <dd className="font-semibold text-[#1D5AC7]">{selectedNode.status}</dd>
                    </div>
                  </dl>

                  {selectedNode.nodeType !== "Complaint" && viewMode !== "focus" && (
                    <button
                      type="button"
                      onClick={() => {
                        setFocusIndicatorId(selectedNode.id);
                        setViewMode("focus");
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[12px] font-semibold text-[#1D5AC7] transition-colors hover:bg-[#DCEBFF]"
                    >
                      <Target className="size-3.5" aria-hidden="true" />
                      <span>Open Focus View for this Indicator</span>
                    </button>
                  )}

                  {/* Linked Typed Relationships */}
                  <div className="rounded-lg border border-[#E2E8F0]">
                    <div className="flex items-center justify-between bg-[#F4F7FC] px-3 py-2 text-[12px] font-bold text-[#0F2447]">
                      <span>Connected Links ({selectedNodeConnectedEdges.length})</span>
                      <ChevronDown className="size-3.5 text-[#64748B]" aria-hidden="true" />
                    </div>
                    <ul className="max-h-[160px] divide-y divide-[#F1F5F9] overflow-y-auto px-2.5 py-1.5">
                      {selectedNodeConnectedEdges.map((edge) => {
                        const peerId = edge.source === selectedNode.id ? edge.target : edge.source;
                        const peer = sourceNodes.find((n) => n.id === peerId);
                        return (
                          <li key={edge.id} className="py-1.5">
                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSelectNode(peerId)}
                                className="truncate text-left text-[11.5px] font-semibold text-[#0F1E3A] hover:text-[#1D63D5]"
                              >
                                {peer?.label ?? peerId}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectEdge(edge.id)}
                                className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${confidenceBadgeClass(edge.data?.confidence ?? "Low")}`}
                              >
                                {edge.data?.relationType} · {edge.data?.confidence}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Evidence References (Centralized live lookup) */}
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] p-2.5">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#0F2447]">
                      <Folder className="size-3.5 text-[#1D5AC7]" aria-hidden="true" />
                      <span>
                        Related Evidence (
                        {liveEvidenceForSelectedNode.length ||
                          selectedNode.evidenceReferences.length}
                        )
                      </span>
                    </p>
                    {liveEvidenceForSelectedNode.length > 0 ? (
                      <ul className="mt-1.5 space-y-1.5 text-[11px] text-[#334155]">
                        {liveEvidenceForSelectedNode.map((ev) => (
                          <li
                            key={ev.id}
                            className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-semibold text-[#0F2447]">
                                {ev.id} · {ev.type}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                                  ev.verificationStatus === "Officer Verified (Demo)"
                                    ? "bg-[#DCFCE7] text-[#15803D]"
                                    : "bg-[#FEF3C7] text-[#B45309]"
                                }`}
                              >
                                {ev.verificationStatus === "Officer Verified (Demo)"
                                  ? "Verified"
                                  : "Simulated"}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10.5px] text-[#5B6B82]">
                              SHA-256: {ev.sha256} · {ev.custodyStatus}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <ul className="mt-1.5 space-y-1 text-[11px] text-[#334155]">
                        {selectedNode.evidenceReferences.map((ref) => (
                          <li key={ref} className="flex items-center gap-1.5">
                            <ShieldCheck className="size-3 shrink-0 text-[#15803D]" />
                            <span>{ref}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              ) : null}

              {/* INTERCONNECTION TO PAGE 2 — BEHAVIOURAL SIMILARITY GRAPH */}
              <div className="mt-auto rounded-lg border border-[#C3DCFA] bg-[#F0F6FF] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#1D4073]">
                  <Layers className="size-3.5 text-[#1D63D5]" aria-hidden="true" />
                  <span>Campaign Cluster Drill-Down</span>
                </div>
                {selectedCampaign ? (
                  <>
                    <p className="mt-1 text-[12.5px] font-bold text-[#0F2447]">
                      {selectedCampaign.id} · {selectedCampaign.name}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#475569]">
                      {selectedCampaign.summary}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {sourceCampaigns.map((camp) => (
                        <button
                          key={camp.id}
                          type="button"
                          onClick={() =>
                            handleOpenSimilarity(
                              camp.id,
                              selectedNode && selectedNode.nodeType !== "Complaint"
                                ? selectedNode.label
                                : undefined,
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
                            camp.id === selectedCampaign.id
                          ? "bg-[#1D63D5] text-white shadow-xs hover:bg-[#1752B5]"
                          : "border border-[#BFDBFE] bg-white text-[#1D5AC7] hover:bg-[#EFF6FF]"
                      }`}
                    >
                      <span>{camp.id} in Similarity Graph</span>
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </button>
                  ))}
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                    No campaign clusters available yet.
                  </p>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* FOOTER DISCLAIMER */}
      <p className="pt-0.5 text-[11.5px] leading-relaxed text-[#64748B]">
        Observed relationships — not proof of common ownership or of the same criminal. ·{" "}
        {demoNotice}
      </p>
    </div>
  );
}

export function InteractiveNetwork() {
  return (
    <ReactFlowProvider>
      <FraudNetworkGraphInner />
    </ReactFlowProvider>
  );
}
