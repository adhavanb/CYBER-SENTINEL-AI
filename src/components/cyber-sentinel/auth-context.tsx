import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEMO_OFFICER_PROFILES,
  getApiRuntimeInfo,
  investigationApi,
  setApiAccessToken,
  setApiUnauthorizedHandler,
  type ApiResponse,
  type ApiRuntimeInfo,
  type AuthLoginResult,
  type BackendConnectionStatus,
  type OfficerProfile,
} from "@/lib/investigation-api";

export const PUBLIC_AUTH_SCREENS = new Set([
  "login",
  "forgot-password",
  "reset-password",
  "access-denied",
  "not-found",
  "server-error",
]);

/**
 * Determines whether a route should be gated behind Officer Login.
 * - In FASTAPI_BACKEND mode, every non-public investigation route requires authentication.
 * - In SYNTHETIC_DEMO mode, unauthenticated users (e.g. after explicit Sign Out or when
 *   backend auth preview mode is toggled on) are also gated behind Officer Login.
 */
export function shouldBlockProtectedRoute(params: {
  runtimeMode: ApiRuntimeInfo["mode"];
  isAuthenticated: boolean;
  screenId: string;
}): boolean {
  if (PUBLIC_AUTH_SCREENS.has(params.screenId)) return false;
  if (params.runtimeMode === "FASTAPI_BACKEND") {
    return !params.isAuthenticated;
  }
  return !params.isAuthenticated;
}

type AuthContextValue = {
  runtime: ApiRuntimeInfo;
  officer: OfficerProfile | null;
  isAuthenticated: boolean;
  connectionStatus: BackendConnectionStatus;
  connectionDetail: string;
  lastCheckedAt: string | null;
  retryConnection: () => Promise<BackendConnectionStatus>;
  signIn: (params: {
    identifier: string;
    password: string;
    profileId?: string;
  }) => Promise<ApiResponse<AuthLoginResult>>;
  selectDemoOfficer: (profileId: string) => void;
  signOut: () => Promise<void>;
  markAuthenticationRequired: (reason?: string) => void;
};

const defaultRuntime = getApiRuntimeInfo();
const defaultOfficer = defaultRuntime.isLiveBackend ? null : DEMO_OFFICER_PROFILES[0]!;

const fallbackContext: AuthContextValue = {
  runtime: defaultRuntime,
  officer: defaultOfficer,
  isAuthenticated: !defaultRuntime.isLiveBackend,
  connectionStatus: defaultRuntime.isLiveBackend ? "Connecting" : "Backend Disconnected",
  connectionDetail: defaultRuntime.isLiveBackend
    ? `Checking ${defaultRuntime.apiBaseUrl}/api/v1/health`
    : "VITE_API_BASE_URL not configured (Synthetic Demo Mode)",
  lastCheckedAt: null,
  retryConnection: async () => "Backend Disconnected",
  signIn: async (params) => investigationApi.loginOfficer(params),
  selectDemoOfficer: () => undefined,
  signOut: async () => undefined,
  markAuthenticationRequired: () => undefined,
};

const AuthContext = createContext<AuthContextValue>(fallbackContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const runtime = useMemo(() => getApiRuntimeInfo(), []);
  const [officer, setOfficer] = useState<OfficerProfile | null>(() =>
    runtime.isLiveBackend ? null : DEMO_OFFICER_PROFILES[0]!,
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !runtime.isLiveBackend);
  const [connectionStatus, setConnectionStatus] = useState<BackendConnectionStatus>(() =>
    runtime.isLiveBackend ? "Connecting" : "Backend Disconnected",
  );
  const [connectionDetail, setConnectionDetail] = useState<string>(() =>
    runtime.isLiveBackend
      ? `Connecting to ${runtime.apiBaseUrl}…`
      : "VITE_API_BASE_URL not configured — operating in Synthetic Demo Mode.",
  );
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const stampTime = () =>
    new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  const markAuthenticationRequired = useCallback((reason?: string) => {
    setApiAccessToken(null);
    setOfficer(null);
    setIsAuthenticated(false);
    setConnectionStatus("Authentication Required");
    setConnectionDetail(reason ?? "Officer session expired or missing. Sign in to continue.");
  }, []);

  const retryConnection = useCallback(async (): Promise<BackendConnectionStatus> => {
    setConnectionStatus("Connecting");
    setConnectionDetail(
      runtime.isLiveBackend
        ? `Checking ${runtime.apiBaseUrl}/api/v1/health…`
        : "Checking VITE_API_BASE_URL configuration…",
    );

    const health = await investigationApi.checkBackendHealth();
    setLastCheckedAt(stampTime());

    if (!health.ok) {
      if (health.errorKind === "unauthorized") {
        setConnectionStatus("Authentication Required");
        setConnectionDetail(health.error);
        return "Authentication Required";
      }
      setConnectionStatus("Backend Disconnected");
      setConnectionDetail(health.error);
      return "Backend Disconnected";
    }

    if (health.data.authRequired !== false && !isAuthenticated) {
      setConnectionStatus("Authentication Required");
      setConnectionDetail(
        `FastAPI server reachable (${runtime.apiBaseUrl}), officer sign-in required.`,
      );
      return "Authentication Required";
    }

    setConnectionStatus("Backend Connected");
    setConnectionDetail(
      `Connected to ${health.data.service || "FastAPI Backend"} (${runtime.apiBaseUrl})`,
    );
    return "Backend Connected";
  }, [isAuthenticated, runtime.apiBaseUrl, runtime.isLiveBackend]);

  useEffect(() => {
    setApiUnauthorizedHandler(() => {
      markAuthenticationRequired("Session unauthorized (HTTP 401). Please sign in again.");
    });
    return () => setApiUnauthorizedHandler(null);
  }, [markAuthenticationRequired]);

  useEffect(() => {
    if (!runtime.isLiveBackend) return;
    let cancelled = false;
    (async () => {
      const token = (await import("@/lib/investigation-api")).getApiAccessToken();
      if (token && !isAuthenticated) {
        const me = await investigationApi.checkBackendHealth();
        if (!cancelled && me.ok) {
          // Validate stored session token against GET /api/v1/auth/me
          try {
            const resp = await fetch(`${runtime.apiBaseUrl}/api/v1/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (resp.ok) {
              const raw = (await resp.json()) as {
                id: string;
                email: string;
                full_name?: string;
                name?: string;
                role: OfficerProfile["role"];
                badge_number?: string | null;
                badgeNumber?: string;
                district?: string;
                unit?: string;
              };
              if (!cancelled && raw?.id) {
                setOfficer({
                  id: raw.id,
                  email: raw.email,
                  name: raw.name ?? raw.full_name ?? raw.email,
                  role: raw.role,
                  designation: raw.role,
                  badgeNumber: raw.badgeNumber ?? raw.badge_number ?? "TN-CCW",
                  district: raw.district ?? "Chennai",
                  unit: raw.unit ?? "Cyber Crime Wing",
                  sourceMode: "FASTAPI_BACKEND",
                });
                setIsAuthenticated(true);
                setConnectionStatus("Backend Connected");
                setConnectionDetail(
                  `Session restored for ${raw.name ?? raw.full_name ?? raw.email} (${runtime.apiBaseUrl})`,
                );
                return;
              }
            } else if (resp.status === 401) {
              setApiAccessToken(null);
            }
          } catch {
            // Fall through to retryConnection
          }
        }
      }
      if (!cancelled) {
        void retryConnection();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, retryConnection, runtime.apiBaseUrl, runtime.isLiveBackend]);

  const signIn = useCallback(
    async (params: {
      identifier: string;
      password: string;
      profileId?: string;
    }): Promise<ApiResponse<AuthLoginResult>> => {
      const res = await investigationApi.loginOfficer(params);
      if (!res.ok) {
        if (res.errorKind === "unauthorized") {
          setConnectionStatus("Authentication Required");
          setConnectionDetail(res.error);
        } else if (res.errorKind === "server_unavailable" || res.errorKind === "timeout") {
          setConnectionStatus("Backend Disconnected");
          setConnectionDetail(res.error);
        }
        return res;
      }

      setOfficer(res.data.officer);
      setIsAuthenticated(true);
      if (runtime.isLiveBackend) {
        setConnectionStatus("Backend Connected");
        setConnectionDetail(`Authenticated as ${res.data.officer.name} (${runtime.apiBaseUrl})`);
      } else {
        setConnectionStatus("Backend Disconnected");
        setConnectionDetail(
          `Demo officer ${res.data.officer.name} active (Synthetic Demo Mode — no live backend).`,
        );
      }
      return res;
    },
    [runtime.apiBaseUrl, runtime.isLiveBackend],
  );

  const selectDemoOfficer = useCallback(
    (profileId: string) => {
      if (runtime.isLiveBackend) return;
      const found = DEMO_OFFICER_PROFILES.find((p) => p.id === profileId);
      if (!found) return;
      setOfficer(found);
      setIsAuthenticated(true);
      setConnectionStatus("Backend Disconnected");
      setConnectionDetail(`Demo officer ${found.name} active (Synthetic Demo Mode).`);
    },
    [runtime.isLiveBackend],
  );

  const signOut = useCallback(async () => {
    await investigationApi.logoutOfficer();
    setOfficer(null);
    setIsAuthenticated(false);
    setConnectionStatus("Authentication Required");
    setConnectionDetail(
      runtime.isLiveBackend
        ? "Signed out of FastAPI backend session. Sign in to access investigation screens."
        : "Signed out of demonstration session. Select an officer profile to sign back in.",
    );
  }, [runtime.isLiveBackend]);

  const value = useMemo<AuthContextValue>(
    () => ({
      runtime,
      officer,
      isAuthenticated,
      connectionStatus,
      connectionDetail,
      lastCheckedAt,
      retryConnection,
      signIn,
      selectDemoOfficer,
      signOut,
      markAuthenticationRequired,
    }),
    [
      connectionDetail,
      connectionStatus,
      isAuthenticated,
      lastCheckedAt,
      markAuthenticationRequired,
      officer,
      retryConnection,
      runtime,
      selectDemoOfficer,
      signIn,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
