import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearAuthTokens,
  registerUnauthorizedHandler,
  setAuthTokens,
} from '../../services/apiClient';
import { authService } from '../../services/authService';
import type { AuthUser } from '../../types/auth';
import { hasAnyPermission, hasPermission } from '../../utils/rbac';

interface AuthContextValue {
  user: AuthUser | null;
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  wasExplicitLogout: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  can: (permission?: string) => boolean;
  canAny: (permissionList?: readonly string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [wasExplicitLogout, setWasExplicitLogout] = useState(false);

  const resetSession = useCallback(() => {
    clearAuthTokens();
    setUser(null);
    setPermissions([]);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(resetSession);
    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [resetSession]);

  const login = useCallback(async (identifier: string, password: string) => {
    const payload = await authService.login(identifier, password);
    setAuthTokens(payload.access_token, payload.csrf_token);
    setWasExplicitLogout(false);
    setUser(payload.user);
    setPermissions(payload.permissions);
  }, []);

  const logout = useCallback(async () => {
    setWasExplicitLogout(true);
    try {
      await authService.logout();
    } catch {
      // Tetap bersihkan sesi klien meskipun token sudah kedaluwarsa
    } finally {
      resetSession();
    }
  }, [resetSession]);

  const refreshProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await authService.me();
      setUser(data.user);
      setPermissions(data.permissions);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const can = useCallback(
    (permission?: string) => hasPermission(permissions, permission),
    [permissions]
  );

  const canAny = useCallback(
    (permissionList?: readonly string[]) => hasAnyPermission(permissions, permissionList),
    [permissions]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      permissions,
      isAuthenticated: user !== null,
      isLoading,
      wasExplicitLogout,
      login,
      logout,
      refreshProfile,
      can,
      canAny,
    }),
    [user, permissions, isLoading, wasExplicitLogout, login, logout, refreshProfile, can, canAny]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
