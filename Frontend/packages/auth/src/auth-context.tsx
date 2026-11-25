"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ApiError, clearSessionExpired, finishViewAs, markSessionExpired, type FusionNavigationViewer } from "@repo/api";
import { FusionViewerProvider, type FusionViewerState } from "@repo/api/react";
import { getSidebarAccountLabel } from "./account-label";
import { resolveFusionAttentionModules } from "./customer-workspace-access";
import { reportModuleVisit } from "./module-visits";
import { canAccessOwnCoreProfile } from "./roles";
import type { AuthState, AuthUser, LoginFailure, LoginRequest, RegisterRequest } from "./types";
import {
  AUTH_STORAGE_EVENT,
  login as apiLogin,
  register as apiRegister,
  logout as apiLogout,
  refreshToken as apiRefresh,
  persistAuth,
  loadAuth,
  clearAuth,
} from "./auth-service";

// ── Context types ────────────────────────────────────────────────────

export interface AuthContextValue extends AuthState {
  /** Null once signed in; otherwise why not, with the HTTP status when the server answered. */
  login: (req: LoginRequest) => Promise<LoginFailure | null>;
  register: (req: RegisterRequest) => Promise<string[] | null>;
  logout: () => Promise<void>;
}

/** The account's own sign-in address from an `other_company` refusal (B-545); only an http(s) URL is followed. */
function otherAddress(code: string | null, details: unknown): string | null {
  if (code !== "other_company" || details === null || typeof details !== "object") return null;
  const address = (details as { address?: unknown }).address;
  return typeof address === "string" && /^https?:\/\//.test(address) ? address : null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// ── Provider ─────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshTokenValue, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const applyStoredAuth = useCallback((stored: ReturnType<typeof loadAuth>) => {
    if (!stored) {
      setUser(null);
      setAccessToken(null);
      setRefreshToken(null);
      return;
    }

    setUser(stored.user);
    setAccessToken(stored.accessToken);
    setRefreshToken(stored.refreshToken);
  }, []);

  // Hydrate from localStorage on mount
  useEffect(() => {
    const stored = loadAuth();
    if (stored) {
      const expiry = new Date(stored.accessTokenExpiration);
      if (expiry > new Date()) {
        applyStoredAuth(stored);
        setIsLoading(false);
      } else if (stored.refreshToken) {
        apiRefresh({ refreshToken: stored.refreshToken })
          .then((d) => {
            const nextStored = {
              accessToken: d.accessToken,
              refreshToken: d.refreshToken,
              accessTokenExpiration: d.accessTokenExpiration,
              user: {
                userId: d.userId,
                tenantId: d.tenantId ?? null,
                tenantMembershipId: d.tenantMembershipId ?? null,
                moduleEntitlements: d.moduleEntitlements ?? [],
                email: d.email,
                fullName: d.fullName,
                roles: d.roles,
                employeeId: d.employeeId ?? null,
                accessProfiles: d.accessProfiles ?? [],
                effectivePermissions: d.effectivePermissions ?? [],
                language: d.language,
                notificationPopups: d.notificationPopups,
                notificationSound: d.notificationSound,
              },
            };

            applyStoredAuth(nextStored);
            persistAuth(nextStored);
          })
          .catch(() => {
            markSessionExpired();
            clearAuth();
            applyStoredAuth(null);
          })
          .finally(() => setIsLoading(false));
      } else {
        clearAuth();
        applyStoredAuth(null);
        setIsLoading(false);
      }
    } else {
      // No stored session: expire a leftover sign-in hint too, or the shell's
      // middleware keeps sending sign-in back to Home.
      clearAuth();
      setIsLoading(false);
    }
  }, [applyStoredAuth]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const syncFromStorage = () => {
      applyStoredAuth(loadAuth());
    };

    window.addEventListener(AUTH_STORAGE_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);

    return () => {
      window.removeEventListener(AUTH_STORAGE_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [applyStoredAuth]);

  // Each module is its own app, so this provider mounting signed in is opening the module (B-560): reported once per person.
  const reportedFor = useRef<string | null>(null);
  useEffect(() => {
    if (isLoading || !user?.tenantId || reportedFor.current === user.userId) return;
    reportedFor.current = user.userId;
    reportModuleVisit(user, window.location.pathname);
  }, [isLoading, user]);

  const login = useCallback(
    async (req: LoginRequest): Promise<LoginFailure | null> => {
      try {
        const d = await apiLogin(req);
        const authUser: AuthUser = {
          userId: d.userId,
          tenantId: d.tenantId ?? null,
                tenantMembershipId: d.tenantMembershipId ?? null,
                moduleEntitlements: d.moduleEntitlements ?? [],
          email: d.email,
          fullName: d.fullName,
          roles: d.roles,
          employeeId: d.employeeId ?? null,
          accessProfiles: d.accessProfiles ?? [],
          effectivePermissions: d.effectivePermissions ?? [],
          language: d.language,
                notificationPopups: d.notificationPopups,
                notificationSound: d.notificationSound,
        };
        setUser(authUser);
        setAccessToken(d.accessToken);
        setRefreshToken(d.refreshToken);
        persistAuth({
          accessToken: d.accessToken,
          refreshToken: d.refreshToken,
          accessTokenExpiration: d.accessTokenExpiration,
          user: authUser,
        });
        return null;
      } catch (err) {
        if (err instanceof ApiError) return { status: err.status, messages: err.errors, address: otherAddress(err.code, err.details) };
        return { status: null, messages: [] };
      }
    },
    [],
  );

  const register = useCallback(
    async (req: RegisterRequest): Promise<string[] | null> => {
      try {
        const d = await apiRegister(req);
        const authUser: AuthUser = {
          userId: d.userId,
          tenantId: d.tenantId ?? null,
                tenantMembershipId: d.tenantMembershipId ?? null,
                moduleEntitlements: d.moduleEntitlements ?? [],
          email: d.email,
          fullName: d.fullName,
          roles: d.roles,
          employeeId: d.employeeId ?? null,
          accessProfiles: d.accessProfiles ?? [],
          effectivePermissions: d.effectivePermissions ?? [],
          language: d.language,
                notificationPopups: d.notificationPopups,
                notificationSound: d.notificationSound,
        };
        setUser(authUser);
        setAccessToken(d.accessToken);
        setRefreshToken(d.refreshToken);
        persistAuth({
          accessToken: d.accessToken,
          refreshToken: d.refreshToken,
          accessTokenExpiration: d.accessTokenExpiration,
          user: authUser,
        });
        return null;
      } catch (err) {
        if (err instanceof ApiError) {
          return err.errors.length > 0 ? err.errors : ["Registration failed. Please try again."];
        }
        return ["Registration failed. Please try again."];
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    // Signing out while seeing Fusion as someone signs the administrator out, with their own session.
    const token = finishViewAs() !== null ? loadAuth()?.accessToken ?? null : accessToken;
    if (token) {
      try {
        await apiLogout(token);
      } catch {
        // best-effort server logout
      }
    }
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    clearSessionExpired();
    clearAuth();
  }, [accessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      refreshToken: refreshTokenValue,
      isAuthenticated: !!user,
      isLoading,
      login,
      register,
      logout,
    }),
    [user, accessToken, refreshTokenValue, isLoading, login, register, logout],
  );

  // The Fusion sidebar's renderers read the viewer from here, including
  // `@repo/ui`'s, which can't import this package.
  const viewer = useMemo<FusionViewerState>(
    () => ({ viewer: user ? toNavigationViewer(user) : null, isLoading }),
    [user, isLoading],
  );

  return (
    <AuthContext.Provider value={value}>
      <FusionViewerProvider value={viewer}>{children}</FusionViewerProvider>
    </AuthContext.Provider>
  );
}

function toNavigationViewer(user: AuthUser): FusionNavigationViewer {
  return {
    userId: user.userId,
    tenantId: user.tenantId,
    fullName: user.fullName,
    employeeId: user.employeeId ?? null,
    accountLabel: getSidebarAccountLabel(user),
    moduleEntitlements: user.moduleEntitlements,
    enterableModules: resolveFusionAttentionModules(user),
    canOpenOwnProfile: canAccessOwnCoreProfile(user),
  };
}

// ── Hook ─────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
