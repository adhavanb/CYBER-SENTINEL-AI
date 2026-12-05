import { useMemo, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Clock3,
  CreditCard,
  FileClock,
  FileOutput,
  FileSearch,
  FileText,
  Fingerprint,
  FolderCheck,
  Globe,
  Home,
  LogOut,
  Menu,
  Network,
  RotateCcw,
  ScanSearch,
  Search,
  Server,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserRound,
  Users,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getScreenDefinition, screenDefinitions, type ScreenId } from "@/lib/cyber-sentinel-data";
import { SYNTHETIC_DEMO_BANNER } from "@/lib/investigation-model";
import {
  InvestigationProvider,
  useInvestigation,
} from "@/components/cyber-sentinel/investigation-context";
import { shouldBlockProtectedRoute, useAuth } from "@/components/cyber-sentinel/auth-context";
import { BackendConnectionIndicator } from "@/components/cyber-sentinel/api-status-ui";
import { OfficerLoginScreen } from "@/components/cyber-sentinel/officer-login-screen";

const icons: Record<ScreenId, LucideIcon> = {
  dashboard: Home,
  complaints: ClipboardList,
  "complaint-details": FileText,
  "upload-complaints": Upload,
  "investigation-workspace": BriefcaseBusiness,
  "extracted-indicators": ScanSearch,
  "indicator-details": Fingerprint,
  "website-investigation": Globe,
  "domain-intelligence": Globe,
  "payment-analysis": CreditCard,
  "fraud-network": Network,
  "campaign-similarity": Waypoints,
  "risk-analysis": ShieldAlert,
  "evidence-management": FolderCheck,
  "monitoring-alerts": Bell,
  "intelligence-sharing": Share2,
  reports: FileText,
  "audit-logs": Clock3,
  "district-analytics": ChartNoAxesCombined,
  "user-management": Users,
  "officer-profile": UserRound,
  "system-settings": Settings,
  "system-health": Server,
  notifications: Bell,
  help: CircleHelp,
  login: UserRound,
  "forgot-password": FileClock,
  "reset-password": ShieldCheck,
  "access-denied": ShieldAlert,
  "not-found": FileSearch,
  "server-error": Server,
};

type SidebarItem = {
  id: ScreenId;
  label: string;
};

type SidebarSection = {
  heading?: string;
  items: SidebarItem[];
};

const primarySidebarSections: SidebarSection[] = [
  {
    items: [{ id: "dashboard", label: "Dashboard" }],
  },
  {
    heading: "INVESTIGATION",
    items: [
      { id: "complaints", label: "Complaint Management" },
      { id: "upload-complaints", label: "Upload Complaints" },
      { id: "investigation-workspace", label: "Investigation Workspace" },
      { id: "extracted-indicators", label: "Extracted Indicators" },
      { id: "website-investigation", label: "Website Investigation" },
      { id: "domain-intelligence", label: "Domain Intelligence" },
      { id: "payment-analysis", label: "Payment Analysis" },
      { id: "fraud-network", label: "Fraud Network Graph" },
      { id: "campaign-similarity", label: "Behavioural Similarity" },
    ],
  },
  {
    heading: "INTELLIGENCE",
    items: [
      { id: "risk-analysis", label: "Risk Analysis" },
      { id: "evidence-management", label: "Evidence Management" },
      { id: "monitoring-alerts", label: "Monitoring & Alerts" },
      { id: "intelligence-sharing", label: "Intelligence Network" },
    ],
  },
  {
    heading: "REPORTS",
    items: [
      { id: "reports", label: "Reports & Notice Generation" },
      { id: "audit-logs", label: "Audit Logs & History" },
    ],
  },
];

const secondarySidebarItems: SidebarItem[] = [
  { id: "district-analytics", label: "District Analytics" },
  { id: "user-management", label: "User Management" },
  { id: "system-settings", label: "System Settings" },
  { id: "system-health", label: "System Health" },
  { id: "help", label: "Help & User Guide" },
];

function TamilNaduPoliceCrest() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="size-10 shrink-0"
      role="img"
      aria-label="Tamil Nadu Police Emblem"
    >
      <circle cx="24" cy="24" r="22" fill="#9E1B24" stroke="#EAB308" strokeWidth="2.2" />
      <circle cx="24" cy="24" r="17.5" fill="#13294B" stroke="#FACC15" strokeWidth="1.2" />
      {/* Stylized temple gopuram silhouette */}
      <path
        d="M17 34h14v-2.5H17V34zm1.4-3.5h11.2l-.7-3H19.1l-.7 3zm1.3-4h8.6l-.7-3h-7.2l-.7 3zm1.3-4h6l-.6-2.8h-4.8L21 22.5zm1.3-3.8h3.4l-.6-2.5h-2.2l-.6 2.5zm1.1-3.4h1.2l-.6-2.3-.6 2.3z"
        fill="#FACC15"
      />
      {/* Bottom scroll band */}
      <path
        d="M12.5 34.5c3.5 3.6 8.2 5.2 11.5 5.2s8-1.6 11.5-5.2"
        fill="none"
        stroke="#FDE047"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="9.2" r="1.3" fill="#FACC15" />
    </svg>
  );
}

function OfficerAvatar({ label = "Officer" }: { label?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className="size-9 shrink-0 rounded-full border border-[#CBD5E1] bg-[#E2EBF8]"
      role="img"
      aria-label={label}
    >
      <rect width="40" height="40" fill="#DDE7F4" />
      {/* Khaki uniform shoulders */}
      <path d="M6 40c1.4-7.4 6.7-11 14-11s12.6 3.6 14 11H6z" fill="#B59365" />
      <path d="M16.5 29.2L20 34l3.5-4.8" fill="#8C6D46" />
      <path d="M20 31.5V40" stroke="#7A5C38" strokeWidth="1.2" />
      {/* Neck & face */}
      <rect x="17.2" y="24" width="5.6" height="5.5" rx="2" fill="#D59A73" />
      <ellipse cx="20" cy="19.8" rx="5.8" ry="6.4" fill="#DFA57E" />
      {/* Mustache & features */}
      <path
        d="M17.3 21.8c1-.6 4.4-.6 5.4 0"
        stroke="#2D221B"
        strokeWidth="1.25"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="17.8" cy="18.8" r="0.7" fill="#1E293B" />
      <circle cx="22.2" cy="18.8" r="0.7" fill="#1E293B" />
      {/* Police peaked cap */}
      <path d="M12.5 15.2c1.2-4.2 3.8-6 7.5-6s6.3 1.8 7.5 6H12.5z" fill="#8E704A" />
      <rect x="13.2" y="14.5" width="13.6" height="2" rx="0.8" fill="#1E293B" />
      <path
        d="M12.2 16.3c2.4-1 13.2-1 15.6 0-.7 1.3-3.5 1.8-7.8 1.8s-7.1-.5-7.8-1.8z"
        fill="#141C2B"
      />
      <circle cx="20" cy="12.2" r="1.2" fill="#FACC15" />
    </svg>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const [showMore, setShowMore] = useState(false);
  const currentPath = useRouterState({ select: (router) => router.location.pathname });
  const currentId = currentPath === "/" ? "dashboard" : (currentPath.split("/")[1] ?? "");

  const renderItem = (item: SidebarItem) => {
    const Icon = icons[item.id];
    const selected =
      currentId === item.id ||
      (currentId === "complaint-details" && item.id === "complaints") ||
      (currentId === "indicator-details" && item.id === "extracted-indicators");

    const className = `group flex h-[34px] items-center gap-2.5 rounded-md px-3 text-[13px] font-medium transition-colors ${
      selected
        ? "bg-[#1D63D5] text-white shadow-[0_2px_6px_rgba(29,99,213,0.45)]"
        : "text-[#D4E2F8] hover:bg-[#143062] hover:text-white"
    }`;

    const content = (
      <>
        <Icon
          className={`size-4 shrink-0 ${selected ? "text-white" : "text-[#9AB5DE] group-hover:text-white"}`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
        <span className="truncate">{item.label}</span>
      </>
    );

    return item.id === "dashboard" ? (
      <Link
        key={item.id}
        to="/"
        onClick={onNavigate}
        className={className}
        aria-current={selected ? "page" : undefined}
      >
        {content}
      </Link>
    ) : (
      <Link
        key={item.id}
        to="/$screen"
        params={{ screen: item.id }}
        onClick={onNavigate}
        className={className}
        aria-current={selected ? "page" : undefined}
      >
        {content}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Main navigation"
      className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-2.5 py-3"
    >
      {primarySidebarSections.map((section, idx) => (
        <section
          key={section.heading ?? `section-${idx}`}
          aria-label={section.heading ?? "Overview"}
        >
          {section.heading && (
            <p className="mb-1.5 px-3 text-[10.5px] font-semibold tracking-[0.06em] text-[#7E99C4]">
              {section.heading}
            </p>
          )}
          <div className="space-y-0.5">{section.items.map(renderItem)}</div>
        </section>
      ))}

      <div className="mt-auto border-t border-[#18315F] pt-2">
        <button
          type="button"
          onClick={() => setShowMore((value) => !value)}
          aria-expanded={showMore}
          className="flex w-full items-center justify-between rounded-md px-3 py-1.5 text-[11px] font-medium text-[#7E99C4] transition-colors hover:bg-[#143062] hover:text-[#D4E2F8]"
        >
          <span>Administration &amp; Support</span>
          <ChevronDown
            className={`size-3.5 transition-transform ${showMore ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
        {showMore && (
          <div className="mt-1 space-y-0.5">{secondarySidebarItems.map(renderItem)}</div>
        )}
      </div>
    </nav>
  );
}

type SearchResult =
  | { kind: "complaint"; id: string; title: string; subtitle: string }
  | { kind: "indicator"; id: string; title: string; subtitle: string }
  | { kind: "entity"; id: string; title: string; subtitle: string; targetScreen: ScreenId }
  | { kind: "screen"; id: ScreenId; title: string; subtitle: string };

function GlobalSearch() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { dataset, setActiveComplaintId, setActiveIndicatorId } = useInvestigation();

  const results = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];

    const matches: SearchResult[] = [];

    for (const complaint of dataset.complaints) {
      if (
        complaint.id.toLowerCase().includes(term) ||
        complaint.district.toLowerCase().includes(term) ||
        complaint.category.toLowerCase().includes(term) ||
        complaint.narrative.toLowerCase().includes(term)
      ) {
        matches.push({
          kind: "complaint",
          id: complaint.id,
          title: complaint.id,
          subtitle: `${complaint.district} · ${complaint.category} (${complaint.verificationStatus})`,
        });
      }
    }

    for (const indicator of dataset.indicators) {
      if (
        indicator.value.toLowerCase().includes(term) ||
        indicator.nodeType.toLowerCase().includes(term) ||
        indicator.sourceComplaintIds.some((cid) => cid.toLowerCase().includes(term))
      ) {
        matches.push({
          kind: "indicator",
          id: indicator.id,
          title: indicator.value,
          subtitle: `${indicator.nodeType} · ${indicator.sourceComplaintIds.length} complaint(s) · ${indicator.evidenceIds.length} evidence`,
        });
      }
    }

    for (const entity of dataset.fraudNodes) {
      if (
        entity.label.toLowerCase().includes(term) ||
        entity.nodeType.toLowerCase().includes(term) ||
        entity.campaignId.toLowerCase().includes(term)
      ) {
        matches.push({
          kind: "entity",
          id: `fg-${entity.id}`,
          title: entity.label,
          subtitle: `${entity.nodeType} · Fraud Network Graph`,
          targetScreen: "fraud-network",
        });
      }
    }

    for (const campaign of dataset.behaviouralCampaigns) {
      if (
        campaign.id.toLowerCase().includes(term) ||
        campaign.name.toLowerCase().includes(term) ||
        campaign.category.toLowerCase().includes(term)
      ) {
        matches.push({
          kind: "entity",
          id: `camp-${campaign.id}`,
          title: `${campaign.id} · ${campaign.name}`,
          subtitle: "Behavioural Similarity Graph",
          targetScreen: "campaign-similarity",
        });
      }
    }

    for (const node of dataset.intelligenceNodes) {
      if (node.name.toLowerCase().includes(term) || node.tier.toLowerCase().includes(term)) {
        matches.push({
          kind: "entity",
          id: `psi-${node.id}`,
          title: node.name,
          subtitle: `${node.tier} · Intelligence Network Graph`,
          targetScreen: "intelligence-sharing",
        });
      }
    }

    for (const screen of screenDefinitions) {
      if (screen.title.toLowerCase().includes(term)) {
        matches.push({
          kind: "screen",
          id: screen.id,
          title: screen.title,
          subtitle: screen.group,
        });
      }
    }

    return matches.slice(0, 7);
  }, [dataset, query]);

  const openResult = (result: SearchResult) => {
    setQuery("");
    if (result.kind === "complaint") {
      setActiveComplaintId(result.id);
      void navigate({ to: "/complaint-details/$id", params: { id: result.id } });
    } else if (result.kind === "indicator") {
      setActiveIndicatorId(result.id);
      void navigate({ to: "/$screen", params: { screen: "extracted-indicators" } });
    } else if (result.kind === "entity") {
      void navigate({ to: "/$screen", params: { screen: result.targetScreen } });
    } else if (result.id === "dashboard") {
      void navigate({ to: "/" });
    } else {
      void navigate({ to: "/$screen", params: { screen: result.id } });
    }
  };

  return (
    <div className="relative hidden w-full max-w-[330px] sm:block">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#475569]"
          aria-hidden="true"
        />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
            if (event.key === "Enter" && results[0]) {
              openResult(results[0]);
            }
          }}
          placeholder="Search complaints, domains, UPI, indicators..."
          aria-label="Global search"
          className="h-9 rounded-lg border-[#CBD5E1] bg-[#F8FAFC] pl-9 text-[13px] text-[#0F172A] placeholder:text-[#64748B] focus-visible:bg-white focus-visible:ring-[#1D63D5]/30"
        />
      </div>
      {results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-lg border border-[#DCE4F0] bg-white p-1 shadow-lg">
          {results.map((result) => (
            <button
              key={`${result.kind}-${result.id}`}
              type="button"
              onClick={() => openResult(result)}
              className="flex w-full flex-col rounded-md px-3 py-2 text-left transition-colors hover:bg-[#EFF6FF]"
            >
              <span className="truncate text-xs font-semibold text-[#0F2447]">{result.title}</span>
              <span className="truncate text-[11px] text-[#5B6B82]">{result.subtitle}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BrandLockup() {
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5 focus-visible:outline-none">
      <TamilNaduPoliceCrest />
      <div className="min-w-0">
        <p className="truncate text-[13px] font-bold tracking-[0.03em] text-white">
          TAMIL NADU POLICE
        </p>
        <p className="truncate text-[11px] font-normal text-[#B9CEEE]">Cyber Crime Wing</p>
      </div>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { runtime, officer, isAuthenticated, signOut } = useAuth();
  const currentPath = useRouterState({ select: (router) => router.location.pathname });
  const currentId = currentPath === "/" ? "dashboard" : (currentPath.split("/")[1] ?? "");
  const screen = getScreenDefinition(currentId);
  const isStandalone =
    !screen ||
    [
      "login",
      "forgot-password",
      "reset-password",
      "access-denied",
      "not-found",
      "server-error",
    ].includes(currentId);

  if (isStandalone) return <div className="min-h-screen bg-[#F4F7FC]">{children}</div>;

  if (
    shouldBlockProtectedRoute({
      runtimeMode: runtime.mode,
      isAuthenticated,
      screenId: currentId,
    })
  ) {
    return (
      <OfficerLoginScreen
        gateReason={
          runtime.isLiveBackend
            ? `Authentication with FastAPI (${runtime.apiBaseUrl}) is required before accessing "${screen.title}".`
            : `You signed out of the demonstration session. Select an officer profile to reopen "${screen.title}".`
        }
      />
    );
  }

  const isGraphPage = ["fraud-network", "campaign-similarity", "intelligence-sharing"].includes(
    currentId,
  );
  const activeOfficerName = officer?.name ?? "SI. Karthik R";
  const activeOfficerRole = officer?.role ?? "Investigating Officer";

  return (
    <InvestigationProvider>
      <div className="flex min-h-screen w-full flex-col bg-[#F4F7FC]">
        {/* Unified full-width top bar: navy brand corner + crisp white top navigation */}
        <header className="sticky top-0 z-30 flex h-[64px] w-full shrink-0 items-stretch border-b border-[#DCE4F0] bg-white shadow-[0_1px_2px_rgba(15,36,71,0.04)]">
          <div className="hidden w-[236px] shrink-0 items-center border-b border-[#18315F] bg-[#091D42] px-4 md:flex">
            <BrandLockup />
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-3 px-3 sm:px-5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation"
                >
                  <Menu className="size-5 text-[#0F2447]" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="flex w-[260px] flex-col border-[#18315F] bg-[#0B2046] p-0 text-white"
              >
                <SheetTitle className="sr-only">Cyber Sentinel navigation</SheetTitle>
                <div className="flex h-[64px] shrink-0 items-center border-b border-[#18315F] bg-[#091D42] px-4">
                  <BrandLockup />
                </div>
                <SidebarNav onNavigate={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>

            <span className="hidden h-7 w-px bg-[#CBD5E1] md:block" aria-hidden="true" />

            <div className="min-w-0">
              <p className="truncate text-[17px] font-bold leading-tight tracking-[-0.01em] text-[#0D234A]">
                CYBER SENTINEL AI
              </p>
              <p className="hidden truncate text-[11.5px] leading-tight text-[#475569] sm:block">
                Agentic AI for Cybercrime Intelligence &amp; Early Warning Platform
              </p>
            </div>

            <div className="flex-1" />

            <BackendConnectionIndicator compact />

            <GlobalSearch />

            <Link
              to="/$screen"
              params={{ screen: "notifications" }}
              aria-label="Notifications (3 unread)"
              title="Notifications"
              className="relative grid size-9 shrink-0 place-items-center rounded-lg text-[#0F2447] transition-colors hover:bg-[#EFF6FF]"
            >
              <Bell className="size-[19px]" strokeWidth={2} aria-hidden="true" />
              <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-[#DC2626] text-[10px] font-bold leading-none text-white tabular-nums">
                3
              </span>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open officer profile menu"
                  className="flex shrink-0 items-center gap-2.5 rounded-lg px-2 py-1 text-left transition-colors hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63D5]/40"
                >
                  <OfficerAvatar label={activeOfficerName} />
                  <span className="hidden sm:block">
                    <span className="block text-[13px] font-bold leading-tight text-[#0F2447]">
                      {activeOfficerName}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-tight text-[#5B6B82]">
                      {activeOfficerRole}
                    </span>
                  </span>
                  <ChevronDown
                    className="hidden size-4 text-[#475569] sm:block"
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <span className="block text-xs font-semibold text-[#0F2447]">
                    {activeOfficerName}
                  </span>
                  <span className="block text-[11px] font-normal text-muted-foreground">
                    {officer?.unit ?? "Tamil Nadu Police · Cyber Crime Wing"}
                  </span>
                  {officer?.badgeNumber && (
                    <span className="mt-0.5 block font-mono text-[10px] font-normal text-muted-foreground">
                      {officer.badgeNumber} · {officer.district}
                    </span>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/$screen" params={{ screen: "officer-profile" }}>
                    <UserRound /> Officer Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/$screen" params={{ screen: "district-analytics" }}>
                    <ChartNoAxesCombined /> District Analytics
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/$screen" params={{ screen: "system-settings" }}>
                    <Settings /> System Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/$screen" params={{ screen: "help" }}>
                    <CircleHelp /> Help &amp; User Guide
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <ResetDemoMenuItem />
                <DropdownMenuItem asChild>
                  <Link to="/$screen" params={{ screen: "login" }}>
                    <ShieldCheck /> Switch Officer / Login
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    void signOut().then(() => {
                      toast.info("Signed out. Officer authentication required to continue.");
                      void navigate({ to: "/$screen", params: { screen: "login" } });
                    });
                  }}
                >
                  <LogOut /> Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* Dark navy-blue left sidebar */}
          <aside className="sticky top-[64px] hidden h-[calc(100vh-64px)] w-[236px] shrink-0 flex-col border-r border-[#18315F] bg-[#0B2046] md:flex">
            <SidebarNav />
          </aside>

          {/* Main light content viewport */}
          <div className="flex min-w-0 flex-1 flex-col">
            <main className="min-w-0 flex-1 px-4 py-4 sm:px-5 lg:px-6 lg:py-4">
              <div className="mx-auto w-full max-w-[1440px]">{children}</div>
            </main>
            {!isGraphPage && (
              <footer className="border-t border-[#DCE4F0] bg-white px-4 py-2.5 text-center text-[11px] text-[#475569]">
                {runtime.isLiveBackend ? (
                  <>
                    <strong className="font-semibold text-[#0F2447]">
                      FASTAPI BACKEND MODE ({runtime.apiBaseUrl})
                    </strong>{" "}
                    · Evidence hashes and report IDs reflect configured backend responses when
                    connected
                  </>
                ) : (
                  <>
                    <strong className="font-semibold text-[#0F2447]">
                      {SYNTHETIC_DEMO_BANNER}
                    </strong>{" "}
                    · Local browser demo storage only (no live NCRP or police database connectivity)
                  </>
                )}
              </footer>
            )}
          </div>
        </div>
      </div>
    </InvestigationProvider>
  );
}

function ResetDemoMenuItem() {
  const { runtime } = useAuth();
  const { resetDemoDataset } = useInvestigation();
  if (runtime.isLiveBackend) return null;
  return (
    <DropdownMenuItem
      onSelect={() => {
        resetDemoDataset();
        toast.success("Cleared local demo storage and restored default synthetic dataset.");
      }}
    >
      <RotateCcw /> Clear &amp; Reset Demo Data
    </DropdownMenuItem>
  );
}
