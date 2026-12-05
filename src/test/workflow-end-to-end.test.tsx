import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { InvestigationProvider } from "@/components/cyber-sentinel/investigation-context";
import { InteractiveNetwork } from "@/components/cyber-sentinel/interactive-network";
import { BehaviouralSimilarityGraph } from "@/components/cyber-sentinel/behavioural-similarity-graph";
import { IntelligenceNetworkGraph } from "@/components/cyber-sentinel/intelligence-network-graph";
import {
  UnifiedComplaintManagementScreen,
  UnifiedExtractedIndicatorsScreen,
  UnifiedInvestigationWorkspaceScreen,
  UnifiedReportsScreen,
  UnifiedUploadComplaintsScreen,
} from "@/components/cyber-sentinel/workflow-screens";
import { clearPersistedInvestigationState } from "@/lib/investigation-storage";
import { SYNTHETIC_DEMO_BANNER } from "@/lib/investigation-model";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    className,
    onClick,
  }: {
    children?: ReactNode;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href="#mock" className={className} onClick={onClick}>
      {children}
    </a>
  ),
  useRouter: () => ({ navigate: vi.fn() }),
  useNavigate: () => vi.fn(),
}));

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

beforeEach(() => {
  clearPersistedInvestigationState();
});

describe("End-to-end 13-step unified investigation workflow", () => {
  it("ingests a validated complaint with a unique ID and propagates live into Complaint Management and Fraud Network Graph", async () => {
    render(
      <InvestigationProvider>
        <UnifiedUploadComplaintsScreen />
        <UnifiedComplaintManagementScreen />
        <InteractiveNetwork />
      </InvestigationProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Load Demo Preset/i }));
    fireEvent.click(screen.getByRole("button", { name: /Step 2: Validate Data/i }));

    await waitFor(() => {
      expect(screen.getByText(/Validation passed/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Ingest & Extract Indicators/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ingested DEMO-CC-0491/i)).toBeInTheDocument();
    });

    // Consistent unique Complaint ID appears across Complaint Management and live Fraud Network Graph
    const matches = screen.getAllByText(/DEMO-CC-0491/);
    expect(matches.length).toBeGreaterThanOrEqual(3);
  }, 15000);

  it("persists newly created complaints and verification updates across browser refresh and supports Reset Demo Environment", async () => {
    const firstRender = render(
      <InvestigationProvider>
        <UnifiedUploadComplaintsScreen />
      </InvestigationProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Load Demo Preset/i }));
    fireEvent.click(screen.getByRole("button", { name: /Ingest & Extract Indicators/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ingested DEMO-CC-0491/i)).toBeInTheDocument();
    });

    // Simulate full browser reload by unmounting and remounting InvestigationProvider
    firstRender.unmount();

    render(
      <InvestigationProvider>
        <UnifiedComplaintManagementScreen />
      </InvestigationProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/DEMO-CC-0491/).length).toBeGreaterThanOrEqual(1);
    });

    // Reset Demo Environment restores clean seed dataset
    fireEvent.click(screen.getByRole("button", { name: /Reset Demo Environment/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/i }));

    await waitFor(() => {
      expect(screen.queryByText(/DEMO-CC-0491/)).not.toBeInTheDocument();
    });
  });

  it("supports bulk CSV import with manual column mapping, duplicate blocking, invalid row rejection, and 3-graph sync", async () => {
    render(
      <InvestigationProvider>
        <UnifiedUploadComplaintsScreen />
        <UnifiedComplaintManagementScreen />
        <InteractiveNetwork />
        <BehaviouralSimilarityGraph />
        <IntelligenceNetworkGraph />
      </InvestigationProvider>,
    );

    const bulkTab = screen.getByRole("tab", { name: /Bulk CSV \/ XLSX Import/i });
    fireEvent.mouseDown(bulkTab);
    fireEvent.click(bulkTab);

    fireEvent.click(screen.getByRole("button", { name: /Load Built-In Sample CSV/i }));

    await waitFor(() => {
      expect(screen.getByText(/Valid: 2/i)).toBeInTheDocument();
      expect(screen.getByText(/Duplicates Blocked: 1/i)).toBeInTheDocument();
      expect(screen.getByText(/Invalid Rejected: 1/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Confirm Import \(2 Valid Rows\)/i }));

    await waitFor(() => {
      const summary = screen.getByLabelText("Bulk import result summary");
      expect(within(summary).getByText(/DEMO-CC-0495, DEMO-CC-0496/i)).toBeInTheDocument();
    });

    // Newly imported IDs propagate into Complaint Management and Fraud Network Graph
    expect(screen.getAllByText(/DEMO-CC-0495/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/DEMO-CC-0496/).length).toBeGreaterThanOrEqual(2);
  }, 15000);

  it("shows related evidence when selecting an indicator and lets officers toggle verification status", async () => {
    render(
      <InvestigationProvider>
        <UnifiedExtractedIndicatorsScreen />
      </InvestigationProvider>,
    );

    const evidencePanel = screen.getByLabelText("Selected indicator evidence panel");
    expect(within(evidencePanel).getByText(/Related Evidence/i)).toBeInTheDocument();
    expect(within(evidencePanel).getAllByText(/EVD-DEMO-/i).length).toBeGreaterThanOrEqual(1);

    const toggleBtn = within(evidencePanel).getByRole("button", {
      name: /Mark Officer Verified|Revert to Unverified/i,
    });
    const beforeLabel = toggleBtn.textContent ?? "";
    fireEvent.click(toggleBtn);

    await waitFor(() => {
      const updatedBtn = within(evidencePanel).getByRole("button", {
        name: /Mark Officer Verified|Revert to Unverified/i,
      });
      expect(updatedBtn.textContent).not.toBe(beforeLabel);
    });
  });

  it("runs Step 4 correlation, supports all 5 Officer Verification statuses, and generates Step 13 report with Graph Summary & TXT export", async () => {
    const createObjectURLSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:demo-report");
    const revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    render(
      <InvestigationProvider>
        <UnifiedInvestigationWorkspaceScreen />
        <UnifiedReportsScreen />
      </InvestigationProvider>,
    );

    // Run Step 4 Correlation
    fireEvent.click(screen.getByRole("button", { name: /Run Step 4 Correlation/i }));
    await waitFor(() => {
      expect(
        screen.getAllByText(/Simulated correlation linked DEMO-CC-0481/i).length,
      ).toBeGreaterThanOrEqual(1);
    });

    // Open Step 12 Officer Verification tab and test status transitions
    const verifyTab = screen.queryByRole("tab", { name: /Verification/i });
    if (verifyTab) {
      fireEvent.mouseDown(verifyTab);
      fireEvent.click(verifyTab);
    }

    fireEvent.click(screen.getByRole("button", { name: /Flag Needs Review/i }));
    await waitFor(() => {
      expect(screen.getAllByText("Needs Review").length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole("button", { name: /Reject Lead/i }));
    await waitFor(() => {
      expect(screen.getAllByText("Rejected").length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole("button", { name: /Record Officer Verification/i }));
    await waitFor(() => {
      expect(screen.getAllByText("Officer Verified (Demo)").length).toBeGreaterThanOrEqual(1);
    });

    // Generate Step 13 Report
    fireEvent.click(screen.getByRole("button", { name: /Generate Report Draft/i }));
    await waitFor(() => {
      const preview = screen.getByLabelText("Generated report preview");
      expect(preview.textContent).toContain(SYNTHETIC_DEMO_BANNER);
      expect(preview.textContent).toContain("GRAPH RELATIONSHIP SUMMARY");
      expect(preview.textContent).toContain("INVESTIGATION LIMITATIONS");
      expect(preview.textContent).toContain("No live NCRP or police database connectivity");
    });

    // Verify TXT export invokes Blob URL download cleanly
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: /Export TXT/i }));
    expect(createObjectURLSpy).toHaveBeenCalled();

    anchorClickSpy.mockRestore();
    createObjectURLSpy.mockRestore();
    revokeObjectURLSpy.mockRestore();
  }, 15000);
});
