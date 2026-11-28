import { useState } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from "@xyflow/react";

type DemoNodeData = { label: string; kind: string; note: string };
type GraphTone = "primary" | "warning" | "info" | "destructive" | "success" | "muted-foreground";

function makeNode(id: string, position: { x: number; y: number }, data: DemoNodeData, tone: GraphTone): Node<DemoNodeData> {
  return {
    id,
    position,
    data,
    style: {
      width: 220,
      minHeight: 64,
      padding: "12px 14px",
      borderWidth: 1,
      borderStyle: "solid",
      borderRadius: 6,
      borderColor: `color-mix(in oklab, var(--${tone}) 55%, var(--border))`,
      backgroundColor: `color-mix(in oklab, var(--${tone}) 11%, var(--card))`,
      color: "var(--foreground)",
      fontSize: 12,
      fontWeight: 600,
      lineHeight: 1.35,
      overflowWrap: "anywhere",
    },
  };
}

const startingNodes: Node<DemoNodeData>[] = [
  makeNode("complaint", { x: 310, y: 170 }, { label: "DEMO-CC-0481", kind: "Complaint", note: "Fictional investment approach report" }, "primary"),
  makeNode("domain", { x: 80, y: 55 }, { label: "portal-review.example.net", kind: "Domain", note: "Demo domain reference; registration not verified" }, "warning"),
  makeNode("url", { x: 65, y: 280 }, { label: "signin-check.example.invalid", kind: "Website", note: "Reserved example address used only for this prototype" }, "info"),
  makeNode("payment", { x: 560, y: 45 }, { label: "demo.sender@upi.invalid", kind: "Payment reference", note: "Unverified fictional payment string" }, "destructive"),
  makeNode("email", { x: 520, y: 285 }, { label: "analyst@example.invalid", kind: "Email", note: "Reserved example address; no real person" }, "success"),
  makeNode("ip", { x: 310, y: 370 }, { label: "192.0.2.41", kind: "IP address", note: "Documentation-only address range" }, "muted-foreground"),
];

const startingEdges: Edge[] = [
  { id: "e-domain-case", source: "domain", target: "complaint", label: "mentioned in report", type: "smoothstep" },
  { id: "e-url-case", source: "url", target: "complaint", label: "submitted link", type: "smoothstep" },
  { id: "e-payment-case", source: "complaint", target: "payment", label: "unverified reference", type: "smoothstep" },
  { id: "e-email-case", source: "complaint", target: "email", label: "reported contact", type: "smoothstep" },
  { id: "e-ip-domain", source: "domain", target: "ip", label: "sample DNS record", type: "smoothstep" },
];

export function InteractiveNetwork() {
  const [nodes, , onNodesChange] = useNodesState(startingNodes);
  const [edges, , onEdgesChange] = useEdgesState(startingEdges);
  const [selectedNode, setSelectedNode] = useState<DemoNodeData | null>(null);

  return (
    <div className="space-y-3">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_250px]">
        <div className="h-[520px] overflow-hidden rounded-md border bg-background" aria-label="Interactive demo fraud network graph">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => setSelectedNode(node.data)}
            fitView
            fitViewOptions={{ padding: 0.3 }}
            minZoom={0.25}
            maxZoom={1.6}
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>
        <aside className="space-y-3">
          <div className="rounded-md border bg-card p-4">
            <h3 className="text-sm font-semibold">Selected record</h3>
            {selectedNode ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-medium text-primary">{selectedNode.kind}</p>
                <p className="break-all text-sm font-semibold">{selectedNode.label}</p>
                <p className="text-xs leading-5 text-muted-foreground">{selectedNode.note}</p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Choose a node to review its demo context.</p>
            )}
          </div>
          <div className="rounded-md border bg-muted/50 p-4">
            <h3 className="text-sm font-semibold">Relationship note</h3>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              A technical link is an investigative lead only. It does not establish common ownership or criminal identity.
            </p>
          </div>
          <div className="rounded-md border bg-card p-4">
            <h3 className="text-sm font-semibold">Graph contents</h3>
            <ul className="mt-2 space-y-2 text-xs text-muted-foreground">
              <li>6 fictional entity records</li>
              <li>5 contextual relationships</li>
              <li>All identifiers are demonstration-only</li>
            </ul>
          </div>
        </aside>
      </div>
      <p className="text-xs text-muted-foreground">Fictional relationship map for demonstration. No relationship shown is proof of ownership or wrongdoing.</p>
    </div>
  );
}