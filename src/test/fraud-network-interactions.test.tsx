import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { InteractiveNetwork } from "@/components/cyber-sentinel/interactive-network";
import { BehaviouralSimilarityGraph } from "@/components/cyber-sentinel/behavioural-similarity-graph";
import { IntelligenceNetworkGraph } from "@/components/cyber-sentinel/intelligence-network-graph";
import { InvestigationProvider } from "@/components/cyber-sentinel/investigation-context";
import {
  behaviouralCampaignNodes,
  behaviouralSimilarityEdges,
  crossLevelIndicatorFlows,
  fraudGraphEdges,
  fraudGraphNodes,
  intelligenceLevelNodes,
  type FraudGraphEdgeType,
  type FraudGraphNodeType,
} from "@/lib/graph-intelligence-data";

beforeAll(() => {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  globalThis.ResizeObserver = ResizeObserverMock;

  if (!globalThis.DOMMatrixReadOnly) {
    class DOMMatrixReadOnlyMock {
      m22 = 1;
      constructor() {}
    }
    globalThis.DOMMatrixReadOnly = DOMMatrixReadOnlyMock as unknown as typeof DOMMatrixReadOnly;
  }
});

describe("Three-graph intelligence datasets", () => {
  it("covers all 10 node types, 6 edge types, and multi-complaint shared hubs for Page 1", () => {
    const expectedNodeTypes: FraudGraphNodeType[] = [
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
    const presentNodeTypes = new Set(fraudGraphNodes.map((node) => node.nodeType));
    for (const nodeType of expectedNodeTypes) {
      expect(presentNodeTypes.has(nodeType)).toBe(true);
    }

    const expectedEdgeTypes: FraudGraphEdgeType[] = [
      "SHARED_UPI",
      "SHARED_PHONE",
      "SHARED_IP",
      "SHARED_HOSTING",
      "SHARED_GATEWAY",
      "SAME_SSL_CERT",
    ];
    const presentEdgeTypes = new Set(fraudGraphEdges.map((edge) => edge.relationType));
    for (const edgeType of expectedEdgeTypes) {
      expect(presentEdgeTypes.has(edgeType)).toBe(true);
    }

    // One UPI ID -> 5 complaints; One Phone -> 3 complaints
    const upiComplaintEdges = fraudGraphEdges.filter(
      (edge) => edge.source === "ind-upi-01" && edge.relationType === "SHARED_UPI",
    );
    expect(upiComplaintEdges).toHaveLength(5);

    const phoneComplaintEdges = fraudGraphEdges.filter(
      (edge) => edge.source === "ind-phone-01" && edge.relationType === "SHARED_PHONE",
    );
    expect(phoneComplaintEdges).toHaveLength(3);
  });

  it("models Page 2 campaign-only behavioural similarity with honest timing evidence", () => {
    const campaignIds = new Set(behaviouralCampaignNodes.map((c) => c.id));
    expect(campaignIds.has("CL-103")).toBe(true);
    expect(campaignIds.has("CL-117")).toBe(true);
    expect(campaignIds.has("CL-125")).toBe(true);

    for (const edge of behaviouralSimilarityEdges) {
      expect(campaignIds.has(edge.source)).toBe(true);
      expect(campaignIds.has(edge.target)).toBe(true);
    }

    const primaryPair = behaviouralSimilarityEdges.find(
      (edge) => edge.source === "CL-103" && edge.target === "CL-117",
    );
    expect(primaryPair).toBeDefined();
    expect(primaryPair?.similarityScore).toBe(87);
    expect(primaryPair?.languageSimilarity).toBe(90);
    expect(primaryPair?.urgencyPhrases).toBe(92);
    expect(primaryPair?.messageStructure).toBe(88);
    expect(primaryPair?.timingEvidence).toBe("Available");

    const unavailablePair = behaviouralSimilarityEdges.find(
      (edge) => edge.timingEvidence === "Unavailable",
    );
    expect(unavailablePair).toBeDefined();
  });

  it("models Page 3 layered jurisdictions with National disabled and cross-level flows", () => {
    const names = intelligenceLevelNodes.map((n) => n.name);
    expect(names).toEqual([
      "Erode",
      "Salem",
      "Coimbatore",
      "Tamil Nadu",
      "Karnataka",
      "Kerala",
      "National",
    ]);
    const national = intelligenceLevelNodes.find((n) => n.name === "National");
    expect(national?.disabled).toBe(true);
    expect(crossLevelIndicatorFlows.length).toBeGreaterThanOrEqual(5);
  });
});

describe("Page 1 — Fraud Network Graph", () => {
  it("renders multi-complaint UPI hub, 10-type legend, disclaimer, and switches views", () => {
    render(
      <InvestigationProvider>
        <InteractiveNetwork />
      </InvestigationProvider>,
    );

    expect(screen.getByRole("heading", { name: "Fraud Network Graph" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Observed relationships — not proof of common ownership or of the same criminal.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Demonstration environment — all records are fictional/i).length,
    ).toBeGreaterThanOrEqual(1);

    const details = screen.getByLabelText("Fraud network details panel");
    expect(within(details).getByText("demo.sender@upi.invalid")).toBeInTheDocument();
    expect(within(details).getByText("5 complaints")).toBeInTheDocument();

    // Switch to Cluster View
    fireEvent.click(screen.getByRole("button", { name: /Cluster View/i }));
    expect(screen.getByText(/CL-103 · Investment Scam Syndicate/i)).toBeInTheDocument();

    // Switch to Focus View
    fireEvent.click(screen.getByRole("button", { name: /^Focus View$/i }));
    expect(screen.getByLabelText("Select focus indicator")).toBeInTheDocument();

    // Search and reset
    const searchInput = screen.getByLabelText("Search fraud network nodes");
    fireEvent.change(searchInput, { target: { value: "90000 00142" } });
    expect(searchInput).toHaveValue("90000 00142");

    fireEvent.click(screen.getByRole("button", { name: "Reset graph" }));
    expect(searchInput).toHaveValue("");
  });
});

describe("Page 2 — Behavioural Similarity Graph", () => {
  it("renders campaign-only similarity scores, highlighted message excerpts, and honest timing status", () => {
    render(
      <InvestigationProvider>
        <BehaviouralSimilarityGraph />
      </InvestigationProvider>,
    );

    expect(
      screen.getByRole("heading", { name: "Behavioural Similarity Graph" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Potentially related patterns only — officer verification required. Never attributes campaigns to one actor.",
      ),
    ).toBeInTheDocument();

    // Default selected edge CL-103 <-> CL-117 shows exact required metrics
    const details = screen.getByLabelText("Behavioural similarity details");
    expect(within(details).getAllByText("87").length).toBeGreaterThanOrEqual(1);
    expect(within(details).getByText("90%")).toBeInTheDocument();
    expect(within(details).getByText("92%")).toBeInTheDocument();
    expect(within(details).getByText("88%")).toBeInTheDocument();
    expect(
      within(details).getAllByText("Timing evidence: Available").length,
    ).toBeGreaterThanOrEqual(1);

    // Side-by-side message excerpts with highlighted phrases
    const excerptPanel = screen.getByLabelText("Side-by-side message excerpt evidence");
    const highlights = excerptPanel.querySelectorAll("mark");
    expect(highlights.length).toBeGreaterThan(0);

    // Selecting CL-103 <-> CL-125 pair explicitly shows Timing evidence: Unavailable
    const unavailableRow = screen.getByRole("button", { name: /CL-103 ↔ CL-125/i });
    fireEvent.click(unavailableRow);
    expect(
      within(details).getAllByText("Timing evidence: Unavailable").length,
    ).toBeGreaterThanOrEqual(1);
  });
});

describe("Page 3 — Intelligence Network Graph", () => {
  it("renders layered hierarchy notice, disabled National band, and interactive flow table", () => {
    render(
      <InvestigationProvider>
        <IntelligenceNetworkGraph />
      </InvestigationProvider>,
    );

    expect(screen.getByRole("heading", { name: "Intelligence Network Graph" })).toBeInTheDocument();
    expect(screen.getAllByText(/no live police network connection/i).length).toBeGreaterThanOrEqual(
      2,
    );

    // Cross-level indicator flow table below canvas
    const flowSection = screen.getByLabelText("Cross-level indicator flow table");
    expect(within(flowSection).getByText("demo.sender@upi.invalid")).toBeInTheDocument();
    expect(within(flowSection).getByText("+91 90000 00142")).toBeInTheDocument();

    // Toggle officer verification on a pending indicator row
    const verifyButtons = within(flowSection).getAllByRole("button", {
      name: /Officer Verified|Pending Review|Unverified Lead/i,
    });
    expect(verifyButtons.length).toBeGreaterThan(0);
    const pendingButton = verifyButtons.find((btn) => btn.textContent?.includes("Pending Review"));
    expect(pendingButton).toBeDefined();
    fireEvent.click(pendingButton!);
    expect(pendingButton?.textContent).toContain("Officer Verified");
  });
});
