import { useMemo, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  Bell,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  CreditCard,
  FileClock,
  FileOutput,
  FileSearch,
  FileText,
  Fingerprint,
  Globe,
  History,
  LayoutDashboard,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  ScanSearch,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
  Upload,
  UserRound,
  Users,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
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

const icons: Record<ScreenId, LucideIcon> = {
  dashboard: LayoutDashboard,
  complaints: FileText,
  "complaint-details": FileText,
  "upload-complaints": Upload,
  "investigation-workspace": BriefcaseBusiness,
  "extracted-indicators": ScanSearch,
  "indicator-details": Fingerprint,
  "website-investigation": Globe,
  "domain-intelligence": FileSearch,
  "payment-analysis": CreditCard,
  "fraud-network": Network,
  "campaign-similarity": Waypoints,
  "risk-analysis": ShieldAlert,
  "evidence-management": ShieldCheck,
  "monitoring-alerts": Bell,
  "intelligence-sharing": ShieldEllipsis,
  reports: FileOutput,
  "audit-logs": History,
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

const groupOrder = ["Overview", "Investigation", "Intelligence", "Reports", "Administration", "Support"];

function NavLinks({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: (() => void) | undefined }) {
  const currentPath = useRouterState({ select: (router) => router.location.pathname });
  const currentId = currentPath === "/" ? "dashboard" : currentPath.split("/")[1] ?? "";
  const navigationScreens = screenDefinitions.filter((screen) => groupOrder.includes(screen.group) && screen.id !== "complaint-details");

  return (
    <nav aria-label="Main navigation" className="space-y-5 px-2 py-4">
      {groupOrder.map((group) => {
        const groupScreens = navigationScreens.filter((screen) => screen.group === group);
        if (groupScreens.length === 0) return null;
        return (
          <section key={group} aria-label={group}>
            {!collapsed && <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wide text-sidebar-foreground/60">{group}</p>}
            <div className="space-y-1">
              {groupScreens.map((screen) => {
                const Icon = icons[screen.id];
                const selected = currentId === screen.id || (currentId === "complaint-details" && screen.id === "complaints");
                const className = `group flex min-h-9 items-center gap-3 rounded-sm px-3 text-sm transition-colors ${selected ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"}`;
                const contents = (
                  <>
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    {collapsed ? <span className="sr-only">{screen.title}</span> : <span className="truncate">{screen.title}</span>}
                  </>
                );
                return screen.id === "dashboard" ? (
                  <Link key={screen.id} to="/" onClick={onNavigate} className={className} title={collapsed ? screen.title : undefined} aria-current={selected ? "page" : undefined}>
                    {contents}
                  </Link>
                ) : (
                  <Link key={screen.id} to="/$screen" params={{ screen: screen.id }} onClick={onNavigate} className={className} title={collapsed ? screen.title : undefined} aria-current={selected ? "page" : undefined}>
                    {contents}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </nav>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-sm border border-sidebar-foreground/15 bg-sidebar-primary/20 text-sidebar-foreground">
        <ShieldCheck className="size-6" aria-hidden="true" />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className="truncate text-xs font-bold tracking-wide text-sidebar-foreground">CYBER SENTINEL AI</p>
          <p className="mt-0.5 truncate text-[10px] text-sidebar-foreground/65">TN Police · Cyber Crime Wing</p>
        </div>
      )}
    </div>
  );
}

function ScreenSearch() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? screenDefinitions.filter((screen) => screen.title.toLowerCase().includes(term)).slice(0, 5) : [];
  }, [query]);

  return (
    <div className="relative hidden w-full max-w-[360px] sm:block">
      <div className="relative">
        <FileSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
            if (event.key === "Enter" && results[0]) {
              const screen = results[0];
              setQuery("");
              if (screen.id === "dashboard") void navigate({ to: "/" });
              else void navigate({ to: "/$screen", params: { screen: screen.id } });
            }
          }}
          placeholder="Search screens…"
          aria-label="Search application screens"
          className="h-9 bg-background pl-9"
        />
      </div>
      {results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-md border bg-popover p-1 shadow-md">
          {results.map((screen) => screen.id === "dashboard" ? (
            <Link key={screen.id} to="/" onClick={() => setQuery("")} className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-accent">
              {screen.title}
            </Link>
          ) : (
            <Link key={screen.id} to="/$screen" params={{ screen: screen.id }} onClick={() => setQuery("")} className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-accent">
              {screen.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: (() => void) | undefined }) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className={`flex h-[72px] items-center border-b border-sidebar-border px-4 ${collapsed ? "justify-center" : ""}`}>
        <Brand compact={collapsed} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <NavLinks collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      {!collapsed && (
        <div className="border-t border-sidebar-border p-3">
          <div className="rounded-sm border border-sidebar-foreground/10 bg-sidebar-accent/50 px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-medium"><span className="size-2 rounded-full bg-success" /> Demo environment</div>
            <p className="mt-1 text-[10px] leading-4 text-sidebar-foreground/60">All records are fictional and for demonstration only.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentPath = useRouterState({ select: (router) => router.location.pathname });
  const currentId = currentPath === "/" ? "dashboard" : currentPath.split("/")[1] ?? "";
  const screen = getScreenDefinition(currentId);
  const isStandalone = !screen || ["login", "forgot-password", "reset-password", "access-denied", "not-found", "server-error"].includes(currentId);

  if (isStandalone) return <div className="min-h-screen bg-background">{children}</div>;

  return (
    <div className="flex min-h-screen w-full bg-muted/40">
      <aside className={`sticky top-0 hidden h-screen shrink-0 border-r border-sidebar-border transition-[width] duration-200 md:block ${collapsed ? "w-[68px]" : "w-[248px]"}`}>
        <SidebarContent collapsed={collapsed} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background px-3 sm:px-5">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation"><Menu /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(84vw,300px)] border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
              <SheetTitle className="sr-only">Cyber Sentinel navigation</SheetTitle>
              <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>
          <Button variant="ghost" size="icon" className="hidden md:inline-flex" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <div className="hidden min-w-0 items-center gap-2 text-xs text-muted-foreground lg:flex">
            <Building2 className="size-4" aria-hidden="true" />
            <span className="truncate">Tamil Nadu Police</span>
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium text-foreground">{screen?.title ?? "Dashboard"}</span>
          </div>
          <div className="flex-1" />
          <ScreenSearch />
          <div className="hidden items-center gap-2 rounded-sm border px-2.5 py-1.5 text-xs text-muted-foreground lg:flex">
            <span className="size-2 rounded-full bg-success" /> Services operational
          </div>
          <Button variant="ghost" size="icon" aria-label="Open notifications" title="Open notifications" asChild>
            <Link to="/$screen" params={{ screen: "notifications" }}><Bell /></Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2" aria-label="Open officer menu">
                <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">DO</span>
                <span className="hidden text-left sm:block"><span className="block text-xs font-semibold">Demo Officer A</span><span className="block text-[10px] text-muted-foreground">Investigator</span></span>
                <ChevronDown className="hidden size-3 text-muted-foreground sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Officer workspace</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/$screen" params={{ screen: "officer-profile" }}><UserRound /> Officer profile</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/$screen" params={{ screen: "system-settings" }}><Settings /> System settings</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/$screen" params={{ screen: "login" }}><ShieldCheck /> Open sign-in demo</Link></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="min-w-0 flex-1 px-3 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
        <footer className="border-t bg-background px-4 py-3 text-center text-[11px] text-muted-foreground">
          Cyber Sentinel AI · Demonstration prototype · Fictional data only
        </footer>
      </div>
    </div>
  );
}