import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowDownToLine,
  BarChart3,
  BookOpen,
  Boxes,
  ChevronDown,
  ClipboardList,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { ROLE_LABELS } from "@shared/constants";
import { useAuth, useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { cn, initials } from "@/lib/utils";
import { Button, Field, Input, Modal, RolePill, useToast } from "./ui";

const navSections = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Inventory",
    items: [
      { to: "/items", label: "Items & Stock", icon: Package },
      { to: "/receipts", label: "Receipts (GRN)", icon: ArrowDownToLine },
      { to: "/indents", label: "Indents & Issues", icon: ClipboardList },
      { to: "/transfers", label: "Store Transfers", icon: ArrowLeftRight },
      { to: "/ledger", label: "Stock Ledger", icon: BookOpen },
    ],
  },
  {
    label: "Insights",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3 },
      { to: "/audit", label: "Audit Trail", icon: ShieldCheck, permission: "viewAudit" as const },
    ],
  },
  {
    label: "Administration",
    items: [
      { to: "/master", label: "Master Data", icon: Database },
      { to: "/users", label: "Users & Roles", icon: Users, permission: "manageUsers" as const },
    ],
  },
  {
    label: "Challenge",
    items: [{ to: "/pilot", label: "Pilot & Impact", icon: Sparkles }],
  },
];

const titleMap: Record<string, string> = {
  "/": "Dashboard",
  "/items": "Items & Stock",
  "/receipts": "Receipts (GRN)",
  "/indents": "Indents & Issues",
  "/transfers": "Store Transfers",
  "/ledger": "Stock Ledger",
  "/reports": "Reports",
  "/audit": "Audit Trail",
  "/master": "Master Data",
  "/users": "Users & Roles",
  "/pilot": "Pilot & Impact",
};

export function Layout() {
  const { user, logout } = useAuth();
  const can = useCan();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenu(false);
  }, [location.pathname]);

  const title = titleMap[location.pathname] ?? "PressStock";
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-brand-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[270px] flex-col bg-brand-950 text-white transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 pb-4 pt-5">
          <Link to="/" className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent-500 text-brand-950 shadow-lg shadow-accent-500/20">
              <Boxes className="h-5 w-5" strokeWidth={2.4} />
            </div>
            <div>
              <p className="font-display text-base font-bold leading-none tracking-tight">PressStock</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-300">
                Government of Assam
              </p>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-4 mb-4 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-brand-300">NESFIC 2026 · Stream 1</p>
          <p className="mt-1 text-[11px] font-semibold leading-snug text-brand-100">NESFIC-D-39 · Digital Inventory & Movement Tracking</p>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {navSections.map((section) => {
            const items = section.items.filter((item) => {
              if (!("permission" in item) || !item.permission) return true;
              return can[item.permission];
            });
            if (!items.length) return null;
            return (
              <div key={section.label} className="mb-4">
                <p className="mb-1.5 px-3 text-[9px] font-bold uppercase tracking-[0.16em] text-brand-400">{section.label}</p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={"end" in item ? item.end : undefined}
                        className={({ isActive }) => cn("nav-link", isActive && "nav-link-active")}
                      >
                        <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={2.1} />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-500 text-xs font-extrabold text-brand-950">
              {initials(user?.name ?? "PS")}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{user?.name}</p>
              <p className="truncate text-[10px] font-medium text-brand-300">{user ? ROLE_LABELS[user.role] : ""}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-brand-300 transition hover:bg-white/10 hover:text-white"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <p className="px-2 pb-1 pt-2 text-[9px] leading-relaxed text-brand-500">
            Prototype for NESFIC 2026 · Not an official Government of Assam production system.
          </p>
        </div>
      </aside>

      <div className="lg:pl-[270px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Directorate of Printing & Stationery
                </p>
                <h2 className="truncate font-display text-base font-bold text-slate-900">{title}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 md:flex">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <Link to="/items" className="hover:text-slate-800">
                  Search items
                </Link>
              </div>
              <div className="hidden rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 sm:block">
                {today}
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenu((v) => !v)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 text-left transition hover:bg-slate-50"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-100 text-[10px] font-extrabold text-brand-800">
                    {initials(user?.name ?? "PS")}
                  </span>
                  <span className="hidden min-w-0 sm:block">
                    <span className="block max-w-[130px] truncate text-xs font-bold text-slate-800">{user?.name}</span>
                    <span className="block text-[10px] font-medium text-slate-400">{user ? ROLE_LABELS[user.role] : ""}</span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {userMenu && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setUserMenu(false)}
                      aria-label="Close user menu"
                    />
                    <div className="absolute right-0 top-full z-20 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl animate-rise">
                      <div className="border-b border-slate-100 px-3 py-2.5">
                        <p className="text-sm font-bold text-slate-900">{user?.name}</p>
                        <p className="truncate text-xs text-slate-500">{user?.email}</p>
                        <div className="mt-2">{user && <RolePill role={user.role} />}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenu(false);
                          setPasswordOpen(true);
                        }}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <ShieldCheck className="h-4 w-4" /> Change password
                      </button>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        <footer className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 px-4 py-5 text-[11px] text-slate-400 sm:px-6 lg:px-8">
          <p>PressStock · Digital Store & Movement Register · Prototype for NESFIC 2026</p>
          <p>Challenge NESFIC-D-39 · Government of Assam</p>
        </footer>
      </div>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} toast={toast} />
    </div>
  );
}

function ChangePasswordModal({
  open,
  onClose,
  toast,
}: {
  open: boolean;
  onClose: () => void;
  toast: (message: string, kind?: "success" | "error" | "info") => void;
}) {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (newPassword.length < 8) return setError("New password must be at least 8 characters.");
    if (newPassword !== confirm) return setError("The new passwords do not match.");
    setSaving(true);
    try {
      await api("/auth/change-password", {
        method: "POST",
        json: { currentPassword, newPassword },
      });
      toast("Password updated. You are still signed in.");
      setCurrent("");
      setNew("");
      setConfirm("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change password"
      description="Use at least 8 characters. All other sessions will be signed out."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Update password
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Current password" required>
          <Input type="password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </Field>
        <Field label="New password" required>
          <Input type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" required>
          <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </Field>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
      </div>
    </Modal>
  );
}
