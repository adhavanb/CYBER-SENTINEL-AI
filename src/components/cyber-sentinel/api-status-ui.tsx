import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ServerOff,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/cyber-sentinel/auth-context";
import type { ApiUiState, BackendConnectionStatus } from "@/lib/investigation-api";
import type { DataProvenanceOrigin, ReportGenerationStatus } from "@/lib/investigation-model";

const CONNECTION_STYLES: Record<
  BackendConnectionStatus,
  { badgeClass: string; dotClass: string; icon: typeof Wifi }
> = {
  "Backend Connected": {
    badgeClass: "border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]",
    dotClass: "bg-[#16A34A]",
    icon: Wifi,
  },
  "Backend Disconnected": {
    badgeClass: "border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]",
    dotClass: "bg-[#94A3B8]",
    icon: WifiOff,
  },
  Connecting: {
    badgeClass: "border-[#93C5FD] bg-[#EFF6FF] text-[#1D4073]",
    dotClass: "bg-[#2563EB]",
    icon: Loader2,
  },
  "Authentication Required": {
    badgeClass: "border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]",
    dotClass: "bg-[#D97706]",
    icon: LockKeyhole,
  },
};

export function BackendConnectionIndicator({ compact = true }: { compact?: boolean }) {
  const { connectionStatus, connectionDetail, runtime, retryConnection } = useAuth();
  const cfg = CONNECTION_STYLES[connectionStatus];
  const Icon = cfg.icon;
  const isConnecting = connectionStatus === "Connecting";

  return (
    <div
      role="status"
      aria-label="Backend connection status"
      title={connectionDetail}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${cfg.badgeClass}`}
    >
      <Icon
        className={`size-3.5 shrink-0 ${isConnecting ? "animate-spin" : ""}`}
        aria-hidden="true"
      />
      <span className="whitespace-nowrap">{connectionStatus}</span>
      {!compact && (
        <span className="hidden text-[10px] opacity-80 sm:inline">
          · {runtime.mode === "FASTAPI_BACKEND" ? "FastAPI" : "Demo Mode"}
        </span>
      )}
      <button
        type="button"
        onClick={() => void retryConnection()}
        disabled={isConnecting}
        aria-label="Retry backend connection"
        title="Retry connection"
        className="ml-0.5 inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10.5px] font-semibold hover:bg-black/5 disabled:opacity-50"
      >
        <RefreshCw className={`size-3 ${isConnecting ? "animate-spin" : ""}`} aria-hidden="true" />
        <span className={compact ? "hidden lg:inline" : ""}>Retry</span>
      </button>
    </div>
  );
}

/**
 * Reusable API state feedback banner supporting all 8 backend-ready UI states:
 * Loading, Success, Empty, Error, Retry, Timeout, Unauthorized, Server Unavailable.
 */
export function ApiStateBanner({
  state,
  message,
  onRetry,
  loginPath = "/login",
}: {
  state: ApiUiState;
  message?: string;
  onRetry?: () => void;
  loginPath?: string;
}) {
  if (state === "idle") return null;

  if (state === "loading" || state === "retry") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 rounded-lg border border-[#C7DCF8] bg-[#F0F7FF] px-3 py-2 text-xs font-medium text-[#1D4073]"
      >
        <Loader2 className="size-4 shrink-0 animate-spin text-[#1D63D5]" aria-hidden="true" />
        <span>
          {message ||
            (state === "retry"
              ? "Retrying request against configured service…"
              : "Loading investigation data…")}
        </span>
      </div>
    );
  }

  if (state === "success") {
    if (!message) return null;
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#166534]"
      >
        <CheckCircle2 className="size-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
        <span>{message}</span>
      </div>
    );
  }

  if (state === "empty") {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#475569]"
      >
        <Inbox className="size-4 shrink-0 text-[#64748B]" aria-hidden="true" />
        <span>{message || "No records available for the selected investigation criteria."}</span>
      </div>
    );
  }

  if (state === "unauthorized") {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]"
      >
        <span className="flex items-center gap-2 font-medium">
          <LockKeyhole className="size-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <span>
            <strong>Unauthorized:</strong>{" "}
            {message || "Officer authentication is required to complete this request."}
          </span>
        </span>
        <Button asChild size="sm" variant="outline" className="h-7 text-xs">
          <Link to={loginPath as "/$screen"} params={{ screen: "login" }}>
            Officer Sign-In
          </Link>
        </Button>
      </div>
    );
  }

  if (state === "timeout") {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDBA74] bg-[#FFF7ED] px-3 py-2 text-xs text-[#9A3412]"
      >
        <span className="flex items-center gap-2 font-medium">
          <Clock className="size-4 shrink-0 text-[#EA580C]" aria-hidden="true" />
          <span>
            <strong>Request Timeout:</strong>{" "}
            {message ||
              "The FastAPI service did not respond in time. No mock data was substituted."}
          </span>
        </span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} className="h-7 text-xs">
            <RefreshCw className="mr-1 size-3" /> Retry
          </Button>
        )}
      </div>
    );
  }

  if (state === "server_unavailable") {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
      >
        <span className="flex items-center gap-2 font-medium">
          <ServerOff className="size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Server Unavailable:</strong>{" "}
            {message ||
              "Unable to reach the configured FastAPI server. Check backend availability and retry."}
          </span>
        </span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} className="h-7 text-xs">
            <RefreshCw className="mr-1 size-3" /> Retry
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
    >
      <span className="flex items-center gap-2 font-medium">
        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
        <span>{message || "An error occurred while processing the request."}</span>
      </span>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="h-7 text-xs">
          <RefreshCw className="mr-1 size-3" /> Retry
        </Button>
      )}
    </div>
  );
}

/** Clearly distinguishes server-generated hashes/IDs from synthetic demonstration values. */
export function ProvenanceBadge({
  origin = "SYNTHETIC_DEMO",
  serverLabel = "Server-Generated",
  demoLabel = "Demo Value",
}: {
  origin?: DataProvenanceOrigin | undefined;
  serverLabel?: string;
  demoLabel?: string;
}) {
  if (origin === "SERVER_GENERATED") {
    return (
      <Badge
        variant="outline"
        className="h-4 border-[#86EFAC] bg-[#F0FDF4] px-1.5 text-[10px] font-semibold text-[#15803D]"
      >
        {serverLabel}
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="h-4 border-[#CBD5E1] bg-[#F8FAFC] px-1.5 text-[10px] font-medium text-[#475569]"
    >
      {demoLabel}
    </Badge>
  );
}

export function ReportStatusBadge({
  status,
}: {
  status: ReportGenerationStatus | "Not Generated";
}) {
  const cls =
    status === "Generated"
      ? "border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]"
      : status === "Draft"
        ? "border-[#93C5FD] bg-[#EFF6FF] text-[#1D4073]"
        : status === "Queued"
          ? "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]"
          : status === "Failed"
            ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
            : "border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]";

  return (
    <Badge variant="outline" className={`h-5 px-2 text-[10.5px] font-semibold ${cls}`}>
      {status}
    </Badge>
  );
}
