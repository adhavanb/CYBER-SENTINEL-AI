import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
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
    <header className="border-b-2 border-[#1E3A8A] bg-[#0B2046] text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-sm border border-white/20 bg-[#13294B]">
            <Shield className="size-4 text-[#FACC15]" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-wider uppercase">
              Tamil Nadu Police · Cyber Crime Wing
            </p>
            <p className="text-[11px] text-[#CBD5E1]">
              Cyber Sentinel AI — Investigation &amp; Intelligence Portal
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <BackendConnectionIndicator compact={false} />
        </div>
      </div>
    </header>
  );
}

export function OfficerLoginScreen({ gateReason }: { gateReason?: string | undefined }) {
  const navigate = useNavigate();
  const { runtime, officer: activeOfficer, signIn } = useAuth();

  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(
    activeOfficer?.id ?? null,
  );
  const selectedProfile: OfficerProfile | null =
    DEMO_OFFICER_PROFILES.find((p) => p.id === selectedProfileId) ?? null;

  const [identifier, setIdentifier] = useState<string>(activeOfficer?.email ?? "");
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
    const trimmedIdentifier = identifier.trim();

    if (runtime.isLiveBackend && (!trimmedIdentifier || password.length < 6)) {
      setUiState("error");
      setUiMessage("Enter your official officer ID/email and password (minimum 6 characters).");
      return;
    }
    if (!runtime.isLiveBackend && !trimmedIdentifier && !selectedProfile) {
      setUiState("error");
      setUiMessage("Select an officer from the directory or enter an officer ID/email.");
      return;
    }

    setUiState("loading");
    setUiMessage(
      runtime.isLiveBackend
        ? `Authenticating ${trimmedIdentifier} with FastAPI backend…`
        : `Starting synthetic demonstration session as ${selectedProfile?.name ?? trimmedIdentifier}…`,
    );

    const res = await signIn({
      identifier: trimmedIdentifier || selectedProfile?.email || "",
      password,
      ...(selectedProfile ? { profileId: selectedProfile.id } : {}),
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
    <div className="flex min-h-screen flex-col bg-[#EEF1F5] text-[#0F172A]">
      <OfficerLoginHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {gateReason && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-sm border border-[#D97706] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#78350F]"
          >
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-[#B45309]" aria-hidden="true" />
            <div>
              <p className="font-semibold">Authentication Required</p>
              <p className="mt-0.5">{gateReason}</p>
            </div>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left Panel: Practical Officer Directory */}
          <section className="flex flex-col rounded-sm border border-[#CBD5E1] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
              <div>
                <h1 className="text-sm font-bold text-[#0F2447]">
                  Officer Directory
                </h1>
                <p className="text-[11px] text-[#475569]">
                  {runtime.isLiveBackend
                    ? "Select an officer record to prefill official ID"
                    : "Select a demonstration officer profile"}
                </p>
              </div>
              <span className="rounded-sm border border-[#CBD5E1] bg-white px-2 py-0.5 font-mono text-[11px] text-[#334155]">
                {DEMO_OFFICER_PROFILES.length} Records
              </span>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {DEMO_OFFICER_PROFILES.map((profile) => {
                const isSelected = selectedProfile !== null && profile.id === selectedProfile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => handleChooseProfile(profile)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "bg-[#EFF6FF] border-l-2 border-l-[#1D4ED8]"
                        : "bg-white hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold text-[#0F2447]">
                          {profile.name}
                        </span>
                        <span className="font-mono text-[11px] text-[#475569]">
                          {profile.badgeNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-[#334155]">
                        {profile.role} · {profile.district}
                      </p>
                      <p className="truncate text-[11px] text-[#64748B]">
                        {profile.unit}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-[#1D4ED8] bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-medium text-white">
                          <Check className="size-3" aria-hidden="true" />
                          Selected
                        </span>
                      ) : (
                        <span className="inline-block rounded-sm border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-[#475569]">
                          Select
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-auto border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[11px] text-[#475569]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Auth Mode:{" "}
                  <strong className="text-[#0F2447]">
                    {runtime.mode === "FASTAPI_BACKEND"
                      ? "FastAPI JWT"
                      : "Synthetic Demo"}
                  </strong>
                </span>
                <span className="font-mono text-[10.5px] text-[#64748B]">
                  {runtime.isLiveBackend ? runtime.apiBaseUrl : "Local Simulation"}
                </span>
              </div>
            </div>
          </section>

          {/* Right Panel: Compact Officer Sign-In Form */}
          <section className="rounded-sm border border-[#CBD5E1] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
              <h2 className="text-sm font-bold text-[#0F2447]">Officer Sign-In</h2>
              <span className="rounded-sm border border-[#CBD5E1] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#334155]">
                {selectedProfile ? selectedProfile.badgeNumber : "MANUAL"}
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <div className="mb-3">
                <ApiStateBanner
                  state={uiState}
                  message={uiMessage}
                  onRetry={() => void handleSubmit()}
                />
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <div className="space-y-1">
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
                    className="h-9 rounded-sm border-[#CBD5E1] bg-white text-sm"
                  />
                </div>

                <div className="space-y-1">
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
                          ? "Enter officer password"
                          : "Leave blank or enter demo passphrase"
                      }
                      className="h-9 rounded-sm border-[#CBD5E1] bg-white pr-10 text-sm"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-9 w-9 rounded-sm"
                      onClick={() => setVisible((value) => !value)}
                      aria-label={visible ? "Hide password" : "Show password"}
                    >
                      {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#475569]">
                    Selected:{" "}
                    <strong className="text-[#0F2447]">
                      {selectedProfile ? selectedProfile.name : "Manual Entry"}
                    </strong>
                  </span>
                  <Link
                    to="/$screen"
                    params={{ screen: "forgot-password" }}
                    className="font-medium text-[#1D4ED8] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  disabled={uiState === "loading"}
                  className="h-9 w-full rounded-sm bg-[#0B2046] text-xs font-semibold text-white hover:bg-[#132F63]"
                >
                  {runtime.isLiveBackend
                    ? "Sign In"
                    : `Continue as ${selectedProfile ? selectedProfile.name : "Officer"}`}
                </Button>

                {!runtime.isLiveBackend && selectedProfile && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uiState === "loading"}
                    onClick={() => void handleQuickDemoSelect(selectedProfile)}
                    className="h-9 w-full rounded-sm border-[#CBD5E1] text-xs"
                  >
                    Quick Switch to {selectedProfile.name}
                  </Button>
                )}
              </form>

              <p className="mt-4 border-t border-[#E2E8F0] pt-3 text-[11px] leading-4 text-[#64748B]">
                {runtime.isLiveBackend
                  ? "Authorized personnel only. All authentication attempts and investigation actions are logged."
                  : "Synthetic demonstration mode. Configure VITE_API_BASE_URL to enable FastAPI JWT authentication."}
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#CBD5E1] bg-white px-4 py-2.5 text-[11px] text-[#64748B] sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <span>Tamil Nadu Police · Cyber Crime Wing</span>
          <span>
            {runtime.isLiveBackend
              ? `Target: ${runtime.apiBaseUrl}`
              : "Synthetic demonstration environment"}
          </span>
        </div>
      </footer>
    </div>
  );
}
