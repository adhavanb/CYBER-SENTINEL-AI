import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Compass, Globe2, Network, RotateCcw, Waypoints } from "lucide-react";

export type InvestigationStage = "fraud-network" | "campaign-similarity" | "intelligence-sharing";

export type InvestigationThread = {
  campaignId: string | null;
  campaignName: string | null;
  relatedCampaignId: string | null;
  indicatorValue: string | null;
  matchedLevel: string | null;
  startedFrom: InvestigationStage | null;
};

type InvestigationContextValue = {
  thread: InvestigationThread;
  focusCampaignInSimilarity: (
    campaignId: string,
    campaignName: string,
    indicatorValue?: string,
  ) => void;
  focusCampaignInIntelligence: (
    campaignId: string,
    campaignName: string,
    indicatorValue: string,
    relatedCampaignId?: string,
  ) => void;
  setActiveIndicator: (indicatorValue: string, matchedLevel?: string) => void;
  clearThread: () => void;
};

const emptyThread: InvestigationThread = {
  campaignId: null,
  campaignName: null,
  relatedCampaignId: null,
  indicatorValue: null,
  matchedLevel: null,
  startedFrom: null,
};

const InvestigationContext = createContext<InvestigationContextValue | null>(null);

export function InvestigationProvider({ children }: { children: ReactNode }) {
  const [thread, setThread] = useState<InvestigationThread>(emptyThread);

  const focusCampaignInSimilarity = useCallback(
    (campaignId: string, campaignName: string, indicatorValue?: string) => {
      setThread((prev) => ({
        ...prev,
        campaignId,
        campaignName,
        indicatorValue: indicatorValue ?? prev.indicatorValue,
        startedFrom: prev.startedFrom ?? "fraud-network",
      }));
    },
    [],
  );

  const focusCampaignInIntelligence = useCallback(
    (
      campaignId: string,
      campaignName: string,
      indicatorValue: string,
      relatedCampaignId?: string,
    ) => {
      setThread((prev) => ({
        ...prev,
        campaignId,
        campaignName,
        relatedCampaignId: relatedCampaignId ?? prev.relatedCampaignId,
        indicatorValue,
        startedFrom: prev.startedFrom ?? "campaign-similarity",
      }));
    },
    [],
  );

  const setActiveIndicator = useCallback((indicatorValue: string, matchedLevel?: string) => {
    setThread((prev) => ({
      ...prev,
      indicatorValue,
      matchedLevel: matchedLevel ?? prev.matchedLevel,
    }));
  }, []);

  const clearThread = useCallback(() => {
    setThread(emptyThread);
  }, []);

  const value = useMemo(
    () => ({
      thread,
      focusCampaignInSimilarity,
      focusCampaignInIntelligence,
      setActiveIndicator,
      clearThread,
    }),
    [
      clearThread,
      focusCampaignInIntelligence,
      focusCampaignInSimilarity,
      setActiveIndicator,
      thread,
    ],
  );

  return <InvestigationContext.Provider value={value}>{children}</InvestigationContext.Provider>;
}

const noopFallback: InvestigationContextValue = {
  thread: emptyThread,
  focusCampaignInSimilarity: () => {},
  focusCampaignInIntelligence: () => {},
  setActiveIndicator: () => {},
  clearThread: () => {},
};

export function useInvestigation(): InvestigationContextValue {
  return useContext(InvestigationContext) ?? noopFallback;
}

function useSafeNavigate() {
  try {
    return useNavigate();
  } catch {
    return null;
  }
}

export function InvestigationBreadcrumb({ currentStage }: { currentStage: InvestigationStage }) {
  const { thread, clearThread } = useInvestigation();
  const navigate = useSafeNavigate();

  const goTo = (screen: InvestigationStage) => {
    if (navigate) {
      void navigate({ to: "/$screen", params: { screen } });
    }
  };

  const hasContext = Boolean(thread.campaignId || thread.indicatorValue);

  const steps: ReadonlyArray<{
    id: InvestigationStage;
    stepNum: string;
    label: string;
    contextDetail: string | null;
    icon: typeof Network;
  }> = [
    {
      id: "fraud-network",
      stepNum: "1",
      label: "Fraud Network",
      contextDetail: thread.campaignId ? `${thread.campaignId}` : "Indicators ↔ Complaints",
      icon: Network,
    },
    {
      id: "campaign-similarity",
      stepNum: "2",
      label: "Behavioural Similarity",
      contextDetail:
        thread.campaignId && thread.relatedCampaignId
          ? `${thread.campaignId} ↔ ${thread.relatedCampaignId}`
          : thread.campaignId
            ? `Focused: ${thread.campaignId}`
            : "Campaign ↔ Campaign",
      icon: Waypoints,
    },
    {
      id: "intelligence-sharing",
      stepNum: "3",
      label: "Intelligence Network",
      contextDetail: thread.indicatorValue ? thread.indicatorValue : "Local → Inter-State PSI",
      icon: Globe2,
    },
  ];

  return (
    <nav
      aria-label="Three graphs, one investigation breadcrumb"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D3E3FA] bg-white px-3.5 py-2 shadow-[0_1px_2px_rgba(15,36,71,0.03)]"
    >
      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
        <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#1D4073]">
          <Compass className="size-3.5 text-[#1D63D5]" aria-hidden="true" />
          <span>Three Graphs · One Investigation</span>
        </span>

        {steps.map((step, index) => {
          const Icon = step.icon;
          const isCurrent = step.id === currentStage;
          return (
            <div key={step.id} className="flex items-center gap-1.5">
              {index > 0 && (
                <ChevronRight className="size-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => goTo(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-left transition-colors ${
                  isCurrent
                    ? "bg-[#102A5C] font-semibold text-white shadow-sm"
                    : "bg-[#F4F7FC] font-medium text-[#334155] hover:bg-[#E5F0FF] hover:text-[#102A5C]"
                }`}
              >
                <Icon
                  className={`size-3.5 shrink-0 ${isCurrent ? "text-[#93C5FD]" : "text-[#1D5AC7]"}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">
                  {step.stepNum}. {step.label}
                </span>
                {step.contextDetail && (
                  <span
                    className={`hidden max-w-[165px] truncate text-[11px] sm:inline ${
                      isCurrent ? "text-[#BFDBFE]" : "text-[#64748B]"
                    }`}
                  >
                    · {step.contextDetail}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {hasContext && (
        <button
          type="button"
          onClick={clearThread}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F2447]"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          <span>Clear thread</span>
        </button>
      )}
    </nav>
  );
}
