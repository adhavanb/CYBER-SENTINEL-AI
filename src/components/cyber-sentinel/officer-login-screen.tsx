import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  BadgeCheck,
  Eye,
  EyeOff,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ApiStateBanner,
  BackendConnectionIndicator,
} from "@/components/cyber-sentinel/api-status-ui";
import { useAuth } from "@/components/cyber-sentinel/auth-context";
import {
  DEMO_OFFICER_PROFILES,
  mapApiErrorToUiState,
  type ApiUiState,
  type OfficerProfile,
} from "@/lib/investigation-api";

function OfficerLoginHeader() {
  return (
    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 rounded-t-lg border-b border-[#18315F] bg-[#0B2046] px-5 py-4 text-white">
      <div className="flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-md border border-white/25 bg-[#13294B]">
          <ShieldCheck className="size-5 text-[#FACC15]" />
        </div>
        <div>
          <p className="text-xs font-bold tracking-[0.04em]">TAMIL NADU POLICE</p>
          <p className="text-[11px] text-[#B9CEEE]">Cyber Crime Wing</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <BackendConnectionIndicator compact={false} />
        <div className="text-right">
          <p className="text-sm font-bold tracking-tight">CYBER SENTINEL AI</p>
          <p className="text-[10.5px] text-[#B9CEEE]">Investigation &amp; Intelligence Portal</p>
        </div>
      </div>
    </div>
  );
}

export function OfficerLoginScreen({ gateReason }: { gateReason?: string | undefined }) {
  const navigate = useNavigate();
  const { runtime, officer: activeOfficer, signIn } = useAuth();

  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    activeOfficer?.id ?? DEMO_OFFICER_PROFILES[0]!.id,
  );
  const selectedProfile: OfficerProfile =
    DEMO_OFFICER_PROFILES.find((p) => p.id === selectedProfileId) ?? DEMO_OFFICER_PROFILES[0]!;

  const [identifier, setIdentifier] = useState<string>(selectedProfile.email);
  const [password, setPassword] = useState<string>("");
  const [visible, setVisible] = useState(false);
  const [uiState, setUiState] = useState<ApiUiState>("idle");
  const [uiMessage, setUiMessage] = useState<string>("");

  const handleChooseProfile = (profile: OfficerProfile) => {
    setSelectedProfileId(profile.id);
    setIdentifier(profile.email);
    setUiState("idle");
    setUiMessage("");
  };

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const trimmedIdentifier = identifier.trim() || selectedProfile.email;

    if (runtime.isLiveBackend && (!trimmedIdentifier || password.length < 6)) {
      setUiState("error");
      setUiMessage("Enter your official officer ID/email and password (minimum 6 characters).");
      return;
    }

    setUiState("loading");
    setUiMessage(
      runtime.isLiveBackend
        ? `Authenticating ${trimmedIdentifier} with FastAPI backend…`
        : `Starting synthetic demonstration session as ${selectedProfile.name}…`,
    );

    const res = await signIn({
      identifier: trimmedIdentifier,
      password,
      profileId: selectedProfile.id,
    });

    if (!res.ok) {
      setUiState(mapApiErrorToUiState(res.errorKind));
      setUiMessage(res.error);
      toast.error(res.error);
      return;
    }

    setUiState("success");
    setUiMessage(
      runtime.isLiveBackend
        ? `Signed in as ${res.data.officer.name} via FastAPI backend.`
        : `Demo officer session active: ${res.data.officer.name} (${res.data.officer.role}).`,
    );
    toast.success(`Signed in as ${res.data.officer.name}.`);
    if (!gateReason) {
      void navigate({ to: "/" });
    }
  };

  const handleQuickDemoSelect = async (profile: OfficerProfile) => {
    handleChooseProfile(profile);
    if (runtime.isLiveBackend) return;
    setUiState("loading");
    setUiMessage(`Switching synthetic demo session to ${profile.name}…`);
    const res = await signIn({
      identifier: profile.email,
      password: "",
      profileId: profile.id,
    });
    if (!res.ok) {
      setUiState(mapApiErrorToUiState(res.errorKind));
      setUiMessage(res.error);
      return;
    }
    setUiState("success");
    setUiMessage(`Signed in as ${profile.name} (Synthetic Demo Mode).`);
    toast.success(`Active officer: ${profile.name}`);
    if (!gateReason) {
      void navigate({ to: "/" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] px-4 py-6 sm:px-8 sm:py-8">
      <OfficerLoginHeader />

      <div className="mx-auto max-w-5xl rounded-b-lg border border-t-0 border-[#DCE4F0] bg-white p-5 shadow-sm sm:p-8">
        {gateReason && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]"
          >
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#78350F]">Protected Investigation Route</p>
              <p className="mt-0.5">{gateReason}</p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
          {/* Left column: Officer profiles & portal overview */}
          <div className="flex flex-col justify-between space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="border-[#93C5FD] bg-[#EFF6FF] text-[11px] font-semibold text-[#1D4073]"
                >
                  OFFICER PORTAL
                </Badge>
                <Badge
                  variant="outline"
                  className={
                    runtime.isLiveBackend
                      ? "border-[#86EFAC] bg-[#F0FDF4] text-[11px] font-semibold text-[#15803D]"
                      : "border-[#CBD5E1] bg-[#F8FAFC] text-[11px] font-medium text-[#475569]"
                  }
                >
                  {runtime.mode === "FASTAPI_BACKEND" ? "FastAPI Auth Mode" : "Synthetic Demo Mode"}
                </Badge>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#0F2447] sm:text-3xl">
                Officer Authentication
              </h1>
              <p className="mt-2 max-w-lg text-sm leading-6 text-[#475569]">
                Sign in to access cybercrime complaint triage, extracted indicators, graph
                intelligence, evidence integrity records, and official report drafting.
              </p>
            </div>

            {/* Demo officer profile selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                  {runtime.isLiveBackend
                    ? "Officer Directory Profiles (Prefill ID)"
                    : "Demonstration Officer Profiles"}
                </p>
                <span className="text-[11px] text-[#64748B]">4 profiles available</span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {DEMO_OFFICER_PROFILES.map((profile) => {
                  const isSelected = profile.id === selectedProfile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => handleChooseProfile(profile)}
                      className={`flex flex-col rounded-lg border p-3 text-left transition-colors ${
                        isSelected
                          ? "border-[#1D63D5] bg-[#EFF6FF]/70 ring-1 ring-[#1D63D5]/30"
                          : "border-[#DCE4F0] bg-white hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-bold text-[#0F2447]">{profile.name}</span>
                        {isSelected && (
                          <BadgeCheck
                            className="size-4 shrink-0 text-[#1D63D5]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <span className="mt-0.5 text-[11.5px] font-medium text-[#1D4073]">
                        {profile.role}
                      </span>
                      <span className="mt-1 text-[10.5px] text-[#64748B]">
                        {profile.badgeNumber} · {profile.district}
                      </span>
                      <span className="mt-0.5 truncate text-[10.5px] text-[#64748B]">
                        {profile.unit}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-2 border-t border-[#E2E8F0] pt-4 text-xs text-[#475569] sm:grid-cols-3">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="size-4 shrink-0 text-[#1D63D5]" />
                <span>FastAPI Bearer auth ready</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="size-4 shrink-0 text-[#1D63D5]" />
                <span>13-step case workflow</span>
              </div>
              <div className="flex items-center gap-1.5">
                <FileCheck2 className="size-4 shrink-0 text-[#1D63D5]" />
                <span>Evidence hash provenance</span>
              </div>
            </div>
          </div>

          {/* Right column: Sign-in form */}
          <div className="rounded-lg border border-[#DCE4F0] bg-[#FAFBFD] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#0F2447]">Officer Sign-In</h2>
              <span className="rounded bg-[#E2E8F0] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#334155]">
                {selectedProfile.badgeNumber}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              {runtime.isLiveBackend
                ? `Authenticates via POST ${runtime.apiBaseUrl}/api/v1/auth/login (in-memory session token).`
                : "Select a demonstration officer profile and sign in. No production credentials are verified."}
            </p>

            <div className="mt-4">
              <ApiStateBanner
                state={uiState}
                message={uiMessage}
                onRetry={() => void handleSubmit()}
              />
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-user" className="text-xs font-semibold text-[#0F2447]">
                  Officer ID or Official Email
                </Label>
                <Input
                  id="login-user"
                  required
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  placeholder="karthik.r@tnpolice.example.invalid"
                  className="bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password" className="text-xs font-semibold text-[#0F2447]">
                  Password {runtime.isLiveBackend ? "" : "(Optional in Demo Mode)"}
                </Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    required={runtime.isLiveBackend}
                    minLength={runtime.isLiveBackend ? 6 : undefined}
                    type={visible ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    placeholder={
                      runtime.isLiveBackend
                        ? "Enter FastAPI officer password"
                        : "Leave blank or enter demo passphrase"
                    }
                    className="bg-white pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0"
                    onClick={() => setVisible((value) => !value)}
                    aria-label={visible ? "Hide password" : "Show password"}
                  >
                    {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569]">
                  Selected: <strong className="text-[#0F2447]">{selectedProfile.name}</strong>
                </span>
                <Link
                  to="/$screen"
                  params={{ screen: "forgot-password" }}
                  className="font-medium text-[#1D63D5] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                disabled={uiState === "loading"}
                className="w-full bg-[#1D63D5] hover:bg-[#1751B3]"
              >
                <UserCheck className="mr-1.5 size-4" />
                {runtime.isLiveBackend
                  ? "Sign In via FastAPI Backend"
                  : `Continue as ${selectedProfile.name}`}
              </Button>

              {!runtime.isLiveBackend && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={uiState === "loading"}
                  onClick={() => void handleQuickDemoSelect(selectedProfile)}
                  className="w-full text-xs"
                >
                  Quick Switch to {selectedProfile.name} (Synthetic Demo)
                </Button>
              )}
            </form>

            <div className="mt-4 rounded-md border border-[#FCD34D] bg-[#FFFBEB] p-3 text-[11px] leading-5 text-[#78350F]">
              {runtime.isLiveBackend ? (
                <>
                  <span className="font-semibold">FastAPI Backend Authentication Active.</span>{" "}
                  Protected investigation screens require a valid backend session. Backend errors
                  are never replaced with synthetic mock data.
                </>
              ) : (
                <>
                  <span className="font-semibold">Synthetic Demonstration Mode.</span> This
                  environment does not perform production authentication or store credentials.
                  Configure{" "}
                  <code className="rounded bg-[#FEF3C7] px-1 font-mono text-[10px]">
                    VITE_API_BASE_URL
                  </code>{" "}
                  to activate FastAPI JWT authentication.
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-4 flex max-w-5xl flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
        <span>Tamil Nadu Police · Cyber Crime Wing</span>
        <span>
          {runtime.isLiveBackend
            ? `FastAPI Target: ${runtime.apiBaseUrl}`
            : "Synthetic demonstration environment · Fictional data only"}
        </span>
      </div>
    </div>
  );
}
