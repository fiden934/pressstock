import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { Role, SessionUser } from "@shared/types";
import { can } from "@shared/permissions";
import { api } from "./api";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: SessionUser }>("/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ user: SessionUser }>("/auth/login", {
      method: "POST",
      json: { email, password },
    });
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, refresh }),
    [user, loading, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function useCan(role?: Role) {
  const user = useAuth().user;
  const r = role ?? user?.role;
  return useMemo(
    () => ({
      manageMaster: r ? can.manageMaster(r) : false,
      manageUsers: r ? can.manageUsers(r) : false,
      recordReceipt: r ? can.recordReceipt(r) : false,
      createIndent: r ? can.createIndent(r) : false,
      approveIndent: r ? can.approveIndent(r) : false,
      issueIndent: r ? can.issueIndent(r) : false,
      createTransfer: r ? can.createTransfer(r) : false,
      dispatchTransfer: r ? can.dispatchTransfer(r) : false,
      receiveTransfer: r ? can.receiveTransfer(r) : false,
      adjustStock: r ? can.adjustStock(r) : false,
      viewAudit: r ? can.viewAudit(r) : false,
    }),
    [r],
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
          <p className="text-sm font-semibold text-slate-500">Loading PressStock…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
}
