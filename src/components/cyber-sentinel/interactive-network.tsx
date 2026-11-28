import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  addEdge,
  Background,
  BackgroundVariant,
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
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  Clock3,
  FileText,
  FolderOpen,
  Globe2,
  Info,
  Link2,
  Maximize,
  Minimize,
  Network,
  RotateCcw,
  ScanSearch,
  Search,
  Server,
  TriangleAlert,
  UserRound,
  UsersRound,
  WalletCards,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  fraudNetworkEntities,
  fraudNetworkEvidenceReferences,
  fraudNetworkRelationships,
  type FraudNetworkEntity,
  type FraudNetworkEntityType,
  type FraudNetworkRelationship,
} from "@/lib/cyber-sentinel-data";

type EntityNodeData = FraudNetworkEntity & { onSelect: (id: string) => void };
type FraudFlowNode = Node<EntityNodeData, "entity">;

const entityIcons: Record<FraudNetworkEntityType, LucideIcon> = {
  Complaint: FileText,
  Domain: Globe2,
  Website: Globe2,
  "UPI ID": WalletCards,
  Email: UserRound,
  "IP Address": Server,
};

const entityColors: Record<FraudNetworkEntityType, { card: string; icon: string }> = {
  Complaint: { card: "border-primary/55 bg-primary/5", icon: "bg-primary/10 text-primary" },
  Domain: { card: "border-warning/60 bg-warning/10", icon: "bg-warning/15 text-warning" },
  Website: { card: "border-info/60 bg-info/10", icon: "bg-info/15 text-info" },
  "UPI ID": { card: "border-destructive/60 bg-destructive/10", icon: "bg-destructive/10 text-destructive" },
  Email: { card: "border-success/60 bg-success/10", icon: "bg-success/10 text-success" },
  "IP Address": { card: "border-muted-foreground/35 bg-muted/70", icon: "bg-muted text-muted-foreground" },
};

const relationshipColors: Record<FraudNetworkRelationship["tone"], string> = {
  warning: "var(--warning)",
  destructive: "var(--destructive)",
  info: "var(--info)",
  success: "var(--success)",
  primary: "var(--primary)",
};

function nodePosition(id: string, width: number) {
  if (width < 460) {
    const x = Math.max(12, (width - 244) / 2);
    const verticalPositions: Record<string, number> = {
      domain: 24,
      upi: 122,
      complaint: 220,
      website: 318,
      email: 416,
      ip: 514,
    };
    return { x, y: verticalPositions[id] ?? 24 };
  }

  const left = 20;
  const right = Math.max(left + 260, width - 264);
  const center = Math.max(left + 24, (width - 244) / 2);
  const positions: Record<string, { x: number; y: number }> = {
    domain: { x: left, y: 30 },
    upi: { x: right, y: 30 },
    complaint: { x: center, y: 180 },
    website: { x: left - 12, y: 340 },
    email: { x: right + 8, y: 340 },
    ip: { x: center, y: 468 },
  };
  return positions[id] ?? { x: left, y: 30 };
}

function makeNodes(width: number, selectedId: string, onSelect: (id: string) => void): FraudFlowNode[] {
  return fraudNetworkEntities.map((entity) => ({
    id: entity.id,
    type: "entity",
    position: nodePosition(entity.id, width),
    data: { ...entity, onSelect },
    selected: entity.id === selectedId,
    style: { width: 244 },
    ariaLabel: `${entity.label}, ${entity.entityType}`,
  }));
}

function makeEdges(showLabels = true): Edge[] {
  return fraudNetworkRelationships.map((relationship) => {
    const color = relationshipColors[relationship.tone];
    const handles = relationship.id === "relationship-complaint-website"
      ? { sourceHandle: "source-left", targetHandle: "target-right" }
      : relationship.id === "relationship-complaint-email"
        ? { sourceHandle: "source-right", targetHandle: "target-left" }
        : { sourceHandle: "source-bottom", targetHandle: "target-top" };

    return {
      ...relationship,
      ...handles,
      type: "smoothstep",
      label: showLabels ? relationship.label : "",
      labelStyle: { fontSize: 11, fontWeight: 600, fill: "var(--foreground)" },
      labelBgStyle: { fill: "var(--card)", fillOpacity: 0.96, stroke: "var(--border)", strokeWidth: 1 },
      labelBgPadding: [8, 4] as [number, number],
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: 1.8 },
    };
  });
}

function EntityNode({ id, data, selected, isConnectable }: NodeProps<FraudFlowNode>) {
  const Icon = entityIcons[data.entityType];
  const colors = entityColors[data.entityType];
  const selectWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      data.onSelect(id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${data.label}, ${data.entityType}`}
      onKeyDown={selectWithKeyboard}
      onClick={() => data.onSelect(id)}
      className={`relative flex min-h-[76px] w-full items-center gap-3 rounded-sm border px-3 py-2 shadow-sm transition-shadow hover:shadow-md ${colors.card} ${selected ? "ring-2 ring-ring shadow-md" : ""}`}
    >
      <Handle id="target-top" type="target" position={Position.Top} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="target-left" type="target" position={Position.Left} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="target-right" type="target" position={Position.Right} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="target-bottom" type="target" position={Position.Bottom} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="source-top" type="source" position={Position.Top} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="source-left" type="source" position={Position.Left} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="source-right" type="source" position={Position.Right} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <Handle id="source-bottom" type="source" position={Position.Bottom} isConnectable={isConnectable} className="!size-2 !border-0 !bg-muted-foreground/60 !opacity-0" />
      <span className={`grid size-10 shrink-0 place-items-center rounded-sm ${colors.icon}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-all text-[12px] font-semibold leading-4 text-foreground">{data.label}</span>
        <span className="mt-1 block text-[11px] leading-4 text-muted-foreground">{data.entityType}</span>
      </span>
      {data.entityType === "Complaint" && data.risk === "High" && (
        <span className="absolute -right-1.5 -top-2 rounded-sm border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
          High Risk
        </span>
      )}
    </div>
  );
}

const nodeTypes = { entity: EntityNode };

function MetricTile({
  title,
  value,
  icon: Icon,
  tone,
}: {
  title: string;
  value: number;
  icon: LucideIcon;
  tone: "info" | "primary" | "success" | "destructive";
}) {
  const toneStyles = {
    info: "border-info/20 bg-info/5 text-info",
    primary: "border-primary/20 bg-primary/5 text-primary",
    success: "border-success/20 bg-success/5 text-success",
    destructive: "border-destructive/20 bg-destructive/5 text-destructive",
  };
  const iconStyles = {
    info: "bg-info/10 text-info",
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    destructive: "bg-destructive/10 text-destructive",
  };
  return (
    <div className={`flex min-h-[82px] items-center gap-3 rounded-sm border px-4 py-3 ${toneStyles[tone]}`}>
      <span className={`grid size-11 shrink-0 place-items-center rounded-sm ${iconStyles[tone]}`}><Icon className="size-5" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-foreground">{title}</p>
        <p className="mt-1 text-2xl font-bold leading-none text-foreground">{value}</p>
      </div>
    </div>
  );
}

function Disclosure({
  title,
  icon: Icon,
  open = false,
  children,
}: {
  title: string;
  icon: LucideIcon;
  open?: boolean;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(open);
  return (
    <section className="border-t">
      <Button
        type="button"
        variant="ghost"
        aria-expanded={expanded}
        className="h-auto min-h-10 w-full justify-between gap-2 rounded-none px-3 py-2 text-left text-xs font-semibold hover:bg-muted/70"
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="flex min-w-0 items-center gap-2"><Icon className="size-4 shrink-0 text-primary" aria-hidden="true" /><span className="truncate">{title}</span></span>
        <ChevronDown className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
      </Button>
      {expanded && <div className="px-3 pb-3">{children}</div>}
    </section>
  );
}

function FraudNetworkContent() {
  const [selectedId, setSelectedId] = useState("complaint");
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [showLabels, setShowLabels] = useState(true);
  const [canvasWidth, setCanvasWidth] = useState(760);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const handleNodeSelect = useCallback((id: string) => setSelectedId(id), []);
  const [nodes, setNodes, onNodesChange] = useNodesState<FraudFlowNode>(makeNodes(canvasWidth, "complaint", handleNodeSelect));
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(makeEdges());
  const { fitView, zoomIn, zoomOut } = useReactFlow<FraudFlowNode>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width && width > 0) setCanvasWidth(width);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (canvasWidth <= 0) return;
    setNodes(makeNodes(canvasWidth, selectedId, handleNodeSelect));
    const frame = window.requestAnimationFrame(() => {
      void fitView({ padding: 0.16, duration: 260 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [canvasWidth, fitView, handleNodeSelect, selectedId, setNodes]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === canvasRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const selectedNode = nodes.find((node) => node.id === selectedId);
  const selectedEntity = selectedNode?.data ?? fraudNetworkEntities.find((entity) => entity.id === selectedId);
  const activeSearch = search.trim().toLocaleLowerCase();
  const matchingSearchNode = activeSearch
    ? nodes.find((node) => node.data.label.toLocaleLowerCase().includes(activeSearch) || node.data.entityType.toLocaleLowerCase().includes(activeSearch))
    : undefined;

  useEffect(() => {
    if (!matchingSearchNode) return;
    setSelectedId(matchingSearchNode.id);
    void fitView({ nodes: [matchingSearchNode], padding: 0.4, duration: 280 });
  }, [fitView, matchingSearchNode]);

  const displayNodes = useMemo(() => nodes.map((node) => {
    const matchesType = entityFilter === "all" || node.data.entityType === entityFilter;
    const matchesSearch = !activeSearch || node.data.label.toLocaleLowerCase().includes(activeSearch) || node.data.entityType.toLocaleLowerCase().includes(activeSearch);
    return {
      ...node,
      style: { ...node.style, opacity: matchesType && matchesSearch ? 1 : 0.16, transition: "opacity 140ms ease" },
    };
  }), [activeSearch, entityFilter, nodes]);

  const displayEdges = useMemo(() => edges.map((edge) => ({
    ...edge,
    label: showLabels ? edge.label : "",
    style: { ...edge.style, opacity: entityFilter === "all" && !activeSearch ? 1 : 0.58 },
  })), [activeSearch, edges, entityFilter, showLabels]);

  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) return;
    setEdges((current) => addEdge({
      ...connection,
      id: `relationship-user-${Date.now()}-${connection.source}-${connection.target}`,
      type: "smoothstep",
      label: "New relationship",
      markerEnd: { type: MarkerType.ArrowClosed, color: "var(--primary)" },
      style: { stroke: "var(--primary)", strokeWidth: 1.8 },
    }, current));
  }, [setEdges]);

  const connectedComplaints = new Set(
    nodes
      .filter((node) => node.data.entityType === "Complaint" && edges.some((edge) => edge.source === node.id || edge.target === node.id))
      .map((node) => node.id),
  ).size;
  const highRiskIndicators = fraudNetworkEntities.filter((entity) => entity.entityType !== "Complaint" && entity.risk === "High").length;
  const linkedEdges = edges.filter((edge) => edge.source === selectedId || edge.target === selectedId);
  const linkedIds = new Set(linkedEdges.flatMap((edge) => [edge.source, edge.target]).filter((id) => id !== selectedId));
  const associatedIndicators = nodes.filter((node) => linkedIds.has(node.id) && node.data.entityType !== "Complaint" && node.data.entityType !== "IP Address");

  if (!selectedEntity) return null;

  const SelectedIcon = entityIcons[selectedEntity.entityType];
  const isComplaint = selectedEntity.entityType === "Complaint";
  const selectedRisk = selectedEntity.risk === "High" ? "High" : selectedEntity.risk === "Medium" ? "Medium" : "Unverified";

  const resetGraph = () => {
    setSelectedId("complaint");
    setSearch("");
    setEntityFilter("all");
    setShowLabels(true);
    setNodes(makeNodes(canvasWidth, "complaint", handleNodeSelect));
    setEdges(makeEdges());
    void fitView({ padding: 0.16, duration: 260 });
  };

  const toggleFullscreen = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await canvas.requestFullscreen();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 grid size-10 shrink-0 place-items-center rounded-sm bg-primary/10 text-primary"><Network className="size-6" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold leading-tight">Fraud Network Analysis</h1>
            <p className="mt-1 text-sm text-muted-foreground">Explore relationships between complaints and digital indicators.</p>
          </div>
        </div>
        <div role="note" className="flex max-w-[540px] items-start gap-2 rounded-sm border border-info/30 bg-info/5 px-3 py-2.5 text-xs leading-5 text-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
          <span>Technical relationships are investigative leads only. They do not establish common ownership or criminal identity.</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        <MetricTile title="Total Entities" value={nodes.length} icon={UsersRound} tone="info" />
        <MetricTile title="Total Relationships" value={edges.length} icon={Link2} tone="primary" />
        <MetricTile title="Connected Complaints" value={connectedComplaints} icon={FileText} tone="success" />
        <MetricTile title="High-Risk Indicators" value={highRiskIndicators} icon={TriangleAlert} tone="destructive" />
      </div>

      <div className="flex flex-col gap-2 border-y py-2.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1 lg:max-w-[350px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Escape") setSearch(""); }}
            placeholder="Search node (domain, UPI, complaint ID)…"
            aria-label="Search graph nodes"
            className="h-10 bg-background pl-9 text-sm"
          />
        </div>
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger aria-label="Filter by entity type" className="h-10 w-full bg-background lg:w-[190px]">
            <SelectValue placeholder="All Entity Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entity Types</SelectItem>
            {fraudNetworkEntities.reduce<FraudNetworkEntityType[]>((types, entity) => (
              types.includes(entity.entityType) ? types : [...types, entity.entityType]
            ), []).map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="hidden h-7 w-px bg-border lg:block" aria-hidden="true" />
        <div className="flex min-h-10 items-center gap-2 px-1 text-xs font-medium">
          <Switch checked={showLabels} onCheckedChange={setShowLabels} aria-label="Show relationship labels" />
          <span>Show Relationship Labels</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 lg:ml-auto">
          <Button type="button" variant="outline" size="icon" aria-label="Fit graph to screen" title="Fit to screen" onClick={() => void fitView({ padding: 0.16, duration: 260 })}><ScanSearch /></Button>
          <Button type="button" variant="outline" size="icon" aria-label="Reset graph layout" title="Reset layout" onClick={resetGraph}><RotateCcw /></Button>
          <Button type="button" variant="outline" size="icon" aria-label={isFullscreen ? "Exit fullscreen" : "Open fullscreen"} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize /> : <Maximize />}</Button>
        </div>
      </div>

      <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div
            id="fraud-network-canvas"
            ref={canvasRef}
            aria-label="Interactive fraud network graph"
            className="relative h-[560px] min-w-0 overflow-hidden rounded-sm border bg-card xl:h-[520px]"
          >
            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => setSelectedId(node.id)}
              fitView
              fitViewOptions={{ padding: 0.16, minZoom: 0.38, maxZoom: 1 }}
              minZoom={0.25}
              maxZoom={1.6}
              nodesConnectable
              nodesDraggable
              edgesReconnectable
              proOptions={{ hideAttribution: true }}
              className="bg-card"
            >
              <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="var(--border)" />
            </ReactFlow>
            <div className="absolute bottom-3 left-3 z-10 flex flex-col gap-1 rounded-sm border bg-card/95 p-1 shadow-sm">
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Zoom in" title="Zoom in" onClick={() => void zoomIn({ duration: 180 })}><ZoomIn /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Zoom out" title="Zoom out" onClick={() => void zoomOut({ duration: 180 })}><ZoomOut /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Fit view" title="Fit view" onClick={() => void fitView({ padding: 0.16, duration: 260 })}><ScanSearch /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Reset graph" title="Reset graph" onClick={resetGraph}><RotateCcw /></Button>
            </div>
          </div>
          <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 rounded-sm border bg-card px-3 py-2 text-[11px]">
            <span className="font-semibold text-foreground">Entity Types:</span>
            {([
              ["Complaint", "Complaint"],
              ["Domain", "Domain"],
              ["Website", "Website"],
              ["UPI ID", "Payment Reference"],
              ["Email", "Contact / Email"],
              ["IP Address", "IP Address"],
            ] as const).map(([type, label]) => {
              const Icon = entityIcons[type];
              const colors = entityColors[type];
              return <span key={type} className="inline-flex items-center gap-1.5 whitespace-nowrap"><span className={`grid size-6 place-items-center rounded-sm ${colors.icon}`}><Icon className="size-3.5" aria-hidden="true" /></span><span>{label}</span></span>;
            })}
          </div>
        </div>

        <aside aria-label="Entity details" className="min-w-0 overflow-hidden rounded-sm border bg-card xl:max-h-[563px] xl:overflow-y-auto">
          <div className="flex min-h-10 items-center gap-2 bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
            <Info className="size-4" aria-hidden="true" />
            <span>Entity Details</span>
          </div>
          <div className="border-b bg-muted/25 p-3">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className={`grid size-10 shrink-0 place-items-center rounded-sm ${entityColors[selectedEntity.entityType].icon}`}><SelectedIcon className="size-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="break-all text-sm font-bold leading-5">{selectedEntity.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{selectedEntity.entityType}</p>
                </div>
              </div>
              <span className={`shrink-0 rounded-sm border px-2 py-1 text-[10px] font-semibold ${selectedRisk === "High" ? "border-destructive/25 bg-destructive/10 text-destructive" : selectedRisk === "Medium" ? "border-warning/25 bg-warning/10 text-warning" : "border-border bg-muted text-muted-foreground"}`}>
                {selectedRisk === "High" ? "High Risk" : selectedRisk}
              </span>
            </div>
          </div>
          <dl className="space-y-2.5 px-3 py-3 text-[11px]">
            <div className="flex items-start gap-2"><FileText className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /><dt className="shrink-0 font-medium">Related Complaint ID:</dt><dd className="min-w-0 break-all text-right text-muted-foreground">{isComplaint ? selectedEntity.label : "DEMO-CC-0481"}</dd></div>
            <div className="flex items-start gap-2"><CalendarDays className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /><dt className="shrink-0 font-medium">First Observed:</dt><dd className="ml-auto text-right text-muted-foreground">12 Apr 2026, 10:24 AM</dd></div>
            <div className="flex items-start gap-2"><CalendarDays className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /><dt className="shrink-0 font-medium">Last Observed:</dt><dd className="ml-auto text-right text-muted-foreground">14 Apr 2026, 06:40 PM</dd></div>
            <div className="flex items-start gap-2"><Clock3 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /><dt className="shrink-0 font-medium">Investigation Status:</dt><dd className="ml-auto text-right text-info">{isComplaint ? "Under Investigation" : "Unverified lead"}</dd></div>
            <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /><dt className="shrink-0 font-medium">Risk Level:</dt><dd className="ml-auto text-right">{selectedRisk}</dd></div>
          </dl>

          <Disclosure title={`Associated Indicators (${associatedIndicators.length})`} icon={Link2} open>
            {associatedIndicators.length > 0 ? (
              <ul className="space-y-2">
                {associatedIndicators.map((node) => {
                  const Icon = entityIcons[node.data.entityType];
                  const colors = entityColors[node.data.entityType];
                  return (
                    <li key={node.id}>
                      <button type="button" onClick={() => setSelectedId(node.id)} className="flex w-full min-w-0 items-center gap-2 rounded-sm px-1 py-1 text-left hover:bg-muted/70">
                        <span className={`grid size-6 shrink-0 place-items-center rounded-sm ${colors.icon}`}><Icon className="size-3.5" aria-hidden="true" /></span>
                        <span className="min-w-0 flex-1 break-all text-[11px] font-medium">{node.data.label}</span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">{node.data.entityType}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-1 text-xs text-muted-foreground">No linked indicators are shown for this entity.</p>}
          </Disclosure>

          <Disclosure title={`Relationship Details (${linkedEdges.length})`} icon={Network}>
            {linkedEdges.length > 0 ? (
              <ul className="space-y-2 text-[11px]">
                {linkedEdges.map((edge) => {
                  const source = nodes.find((node) => node.id === edge.source);
                  const target = nodes.find((node) => node.id === edge.target);
                  return <li key={edge.id} className="rounded-sm border bg-background px-2 py-2"><p className="font-semibold">{edge.label || "New relationship"}</p><p className="mt-1 break-words text-muted-foreground">{source?.data.label ?? edge.source} → {target?.data.label ?? edge.target}</p></li>;
                })}
              </ul>
            ) : <p className="px-1 text-xs text-muted-foreground">No relationships are currently connected.</p>}
          </Disclosure>

          <Disclosure title={`Evidence References (${fraudNetworkEvidenceReferences.length})`} icon={FolderOpen}>
            <ul className="space-y-2 text-[11px]">
              {fraudNetworkEvidenceReferences.map((reference) => <li key={reference} className="flex items-start gap-2"><FileText className="mt-0.5 size-3.5 shrink-0 text-primary" /><span>{reference}</span></li>)}
            </ul>
          </Disclosure>
        </aside>
      </div>

      <p className="text-[11px] leading-5 text-muted-foreground">Demonstration graph for investigation purposes. No relationship shown is proof of ownership or wrongdoing.</p>
    </div>
  );
}

export function InteractiveNetwork() {
  return (
    <ReactFlowProvider>
      <FraudNetworkContent />
    </ReactFlowProvider>
  );
}