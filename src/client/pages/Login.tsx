import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  ClipboardList,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";

const demoAccounts = [
  { role: "Administrator", name: "Pranab Sharma", email: "admin@pressstock.local", password: "Admin@123", tone: "bg-brand-500/15 text-brand-200 ring-brand-400/30" },
  { role: "Store Manager", name: "Ritu Das", email: "manager@pressstock.local", password: "Manager@123", tone: "bg-sky-500/15 text-sky-200 ring-sky-400/30" },
  { role: "Approving Officer", name: "A. K. Baruah", email: "approver@pressstock.local", password: "Approver@123", tone: "bg-indigo-500/15 text-indigo-200 ring-indigo-400/30" },
  { role: "Issuing Officer", name: "M. Hazarika", email: "issuer@pressstock.local", password: "Issuer@123", tone: "bg-amber-500/15 text-amber-200 ring-amber-400/30" },
  { role: "Auditor", name: "S. Choudhury", email: "auditor@pressstock.local", password: "Auditor@123", tone: "bg-slate-500/15 text-slate-200 ring-slate-400/30" },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");

  if (user) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== "/login" ? from : "/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function useDemo(account: (typeof demoAccounts)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setSelected(account.email);
    setError("");
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* Brand panel */}
      <div
        className="relative hidden overflow-hidden bg-brand-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14"
        style={{
          backgroundImage:
            "radial-gradient(900px 500px at 85% -10%, rgba(217,144,37,0.18), transparent 60%), radial-gradient(700px 600px at 0% 100%, rgba(45,132,116,0.30), transparent 55%)",
        }}
      >
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)", backgroundSize: "42px 42px" }} />

        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent-500 text-brand-950 shadow-lg shadow-accent-500/20">
              <Boxes className="h-6 w-6" strokeWidth={2.4} />
            </div>
            <div>
              <p className="font-display text-lg font-bold leading-none">PressStock</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-300">Government of Assam</p>
            </div>
          </div>

          <div className="mt-16 max-w-xl xl:mt-20">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-200">
              <Sparkles className="h-3.5 w-3.5 text-accent-400" />
              NESFIC 2026 · NESFIC-D-39
            </div>
            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight xl:text-[46px]">
              Every ream accounted for.
              <span className="mt-2 block text-accent-400">Every movement traceable.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-brand-100/80">
              A digital store and movement register for the Directorate of Printing & Stationery — built to replace
              manual stock registers with real-time balances, approvals, alerts and an audit trail.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                { icon: ClipboardList, title: "Receipts & issues", text: "Item-wise GRN, indents and issue notes" },
                { icon: ArrowLeftRight, title: "Store transfers", text: "Dispatch and receipt between stores" },
                { icon: ShieldCheck, title: "Approvals & audit", text: "Role-based controls and full history" },
                { icon: Boxes, title: "Live stock", text: "Balances, low-stock alerts and reports" },
              ].map((f) => (
                <div key={f.title} className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm">
                  <f.icon className="h-4 w-4 text-accent-400" />
                  <p className="mt-2 text-xs font-bold text-white">{f.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-brand-200/80">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[10px] font-semibold text-brand-400">
          <span>Directorate of Printing & Stationery · Guwahati</span>
          <span>Prototype · Not an official production system</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex min-h-screen items-center justify-center p-5 sm:p-8 lg:min-h-0">
        <div className="w-full max-w-md">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-800 text-accent-400">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-slate-900">PressStock</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Government of Assam</p>
            </div>
          </div>

          <div className="mb-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">Digital Store & Movement Register</p>
            <h2 className="mt-1.5 font-display text-[28px] font-bold tracking-tight text-slate-900">Welcome back</h2>
            <p className="mt-1.5 text-sm text-slate-500">Sign in to manage receipts, indents, transfers and stock.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="field-label" htmlFor="login-email">Email address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  className="field pl-9"
                  type="email"
                  autoComplete="username"
                  placeholder="name@assam.gov.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="login-password">Password</label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  className="field px-9"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full">
              {loading ? "Signing in…" : "Sign in to PressStock"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <div className="mt-7">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-slate-200" />
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Demo accounts · click to fill</p>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
            <div className="mt-3 grid gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => useDemo(account)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2.5 text-left transition hover:border-brand-300 hover:shadow-sm",
                    selected === account.email ? "border-brand-400 ring-2 ring-brand-500/10" : "border-slate-200",
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800">{account.role}</p>
                    <p className="truncate text-[10px] text-slate-400">
                      {account.email} · {account.password}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1",
                      selected === account.email ? "bg-brand-700 text-white ring-brand-700" : "bg-slate-50 text-slate-500 ring-slate-200",
                    )}
                  >
                    {selected === account.email ? "Selected" : "Use"}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
              Demo data is seeded automatically on first run with realistic Government Press items and workflows.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
