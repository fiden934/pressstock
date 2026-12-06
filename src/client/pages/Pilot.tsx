import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  CheckCircle2,
  Cloud,
  Database,
  FileCheck2,
  Fingerprint,
  Gauge,
  Landmark,
  Layers,
  LockKeyhole,
  QrCode,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  Timer,
  Users,
  Wallet,
  Workflow,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, RolePill } from "@/components/ui";

const requirements = [
  { title: "Item-wise receipts, issues, balances", text: "Goods received notes, indents, issue notes, transfers and adjustments all post to one append-only ledger with a live balance per item per store.", icon: Boxes },
  { title: "Role-based access & approval controls", text: "Five least-privilege roles. Store managers raise indents, approving officers approve or reject, issuing officers issue, auditors read, admins govern.", icon: ShieldCheck },
  { title: "Low-stock alerts & inventory reports", text: "Reorder levels trigger dashboard alerts with consumption-based reorder suggestions, plus stock position, consumption, item ledger and pending reports.", icon: BarChart3 },
  { title: "Search, audit trail & downloadable records", text: "Global search and filters, an immutable audit trail with actor/IP/time, CSV exports and print-ready Government-format PDFs.", icon: FileCheck2 },
];

const journey = [
  { step: "1", title: "Goods arrive", text: "Store manager records a GRN with supplier, challan and item-wise quantities. Balances update instantly.", icon: Boxes },
  { step: "2", title: "Department raises indent", text: "Section officer requests items from a chosen store. The system shows available stock before submission.", icon: Workflow },
  { step: "3", title: "Officer approves", text: "Approving officer reviews quantities and approves in full or part, or rejects with a recorded reason.", icon: BadgeCheck },
  { step: "4", title: "Stock is issued", text: "Issuing officer confirms the recipient. Stock is checked, issued and written to the ledger with an issue note.", icon: FileCheck2 },
  { step: "5", title: "Stores rebalance", text: "Transfers move stock between stores with dispatch and receipt confirmation, so in-transit stock is visible.", icon: Layers },
  { step: "6", title: "Audit & report", text: "Auditors see every action. Reports export to CSV or signed-off PDF registers in seconds.", icon: BarChart3 },
];

const roles = [
  { role: "admin" as const, access: "Full access · master data · users · stock adjustments" },
  { role: "manager" as const, access: "Receipts · indents · transfers · reports" },
  { role: "approver" as const, access: "Approve or reject indents · review stock" },
  { role: "issuer" as const, access: "Issue approved indents · receive transfers" },
  { role: "auditor" as const, access: "Read-only records · reports · audit trail" },
];

const pilot = [
  { phase: "Week 1", title: "Baseline & master data", text: "Load items, stores, departments and suppliers. Freeze opening balances with a signed stock-verification adjustment." },
  { phase: "Week 2", title: "Receipts & issues", text: "Run the Central Store on GRNs and issue notes in parallel with the manual register for one week." },
  { phase: "Week 3", title: "Approvals & transfers", text: "Onboard approving and issuing officers. Start Press Store transfers and district dispatch." },
  { phase: "Week 4", title: "Reports & handover", text: "Reconcile balances, run the first monthly stock report, train staff and agree the rollout plan." },
];

const impact = [
  { metric: "Minutes, not hours", text: "Registers, issue notes and monthly reports generated from one source instead of manual consolidation." },
  { metric: "Real-time visibility", text: "Store staff and officers see the same live balance, including stock in transit between stores." },
  { metric: "Leakage prevention", text: "Every issue is tied to an approved indent, a recipient and an auditable actor." },
  { metric: "Zero procurement", text: "Runs on a Cloudflare free tier — no servers, licences or hardware to buy for the pilot." },
];

export default function Pilot() {
  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl bg-brand-950 p-6 text-white sm:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(700px 300px at 90% 0%, rgba(217,144,37,0.45), transparent 60%), radial-gradient(500px 400px at 0% 100%, rgba(45,132,116,0.6), transparent 60%)",
          }}
        />
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-200">
            <Sparkles className="h-3.5 w-3.5 text-accent-400" /> NESFIC 2026 · Stream 1 · NESFIC-D-39
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            A digital store register for the Directorate of Printing & Stationery
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-brand-100/85 sm:text-[15px]">
            PressStock replaces manual stock registers with a role-controlled, audit-ready inventory system for paper,
            stationery, forms and press items moving between stores, the Press and recipient Government offices.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone="green">Working prototype</Badge>
            <Badge tone="amber">Cloudflare free tier</Badge>
            <Badge tone="blue">D1 · Hono · React</Badge>
            <Badge tone="teal">Pilot-ready in 4 weeks</Badge>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/">
              <Button variant="accent">Open dashboard <ArrowRight className="h-4 w-4" /></Button>
            </Link>
            <Link to="/indents">
              <Button variant="secondary" className="border-white/20 bg-white/10 text-white hover:bg-white/15">
                See approval flow
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <section>
        <PageHeader
          eyebrow="Problem fit"
          title="What the challenge asked for — and where it is in the build"
          description="Each requirement from the NESFIC-D-39 statement maps to a working screen and server-side control."
        />
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {requirements.map((r) => (
            <Card key={r.title} className="p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700"><r.icon className="h-5 w-5" /></div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{r.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{r.text}</p>
                  <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Demonstrated in this prototype
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <PageHeader eyebrow="Solution" title="The operational journey" description="One chain of custody from supplier to recipient office." />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {journey.map((j) => (
            <Card key={j.step} className="relative overflow-hidden p-5">
              <span className="absolute right-4 top-3 font-display text-4xl font-bold text-slate-100">{j.step}</span>
              <div className="relative">
                <div className="rounded-xl bg-accent-50 p-2.5 text-accent-700"><j.icon className="h-5 w-5" /></div>
                <h3 className="mt-3 text-sm font-bold text-slate-900">{j.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{j.text}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Architecture" subtitle="Single deployable Worker, zero servers to procure" />
          <div className="space-y-3 p-5">
            <ArchRow icon={<Smartphone className="h-4 w-4" />} title="React 19 SPA" text="Responsive browser UI, no install. Works on office desktops and tablets." tone="blue" />
            <ArchArrow />
            <ArchRow icon={<Cloud className="h-4 w-4" />} title="Cloudflare Worker · Hono API" text="Serves the SPA and /api routes at the edge. Session auth and RBAC enforced server-side." tone="teal" />
            <ArchArrow />
            <ArchRow icon={<Database className="h-4 w-4" />} title="Cloudflare D1 (SQLite)" text="Append-only stock ledger + materialised balances. Atomic batches for document posting." tone="amber" />
            <div className="grid gap-2 pt-1 sm:grid-cols-3">
              <Tiny label="Static assets" value="Free" />
              <Tiny label="D1 storage" value="5 GB free" />
              <Tiny label="Requests" value="100k/day free" />
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400">
              No R2, Queues or paid add-ons are required for the pilot. PDFs are generated in the browser. The same
              code runs locally with <span className="font-mono">wrangler dev</span> and deploys with{" "}
              <span className="font-mono">wrangler deploy</span>.
            </p>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Security & governance" subtitle="Designed for public-sector accountability" />
          <div className="space-y-3 p-5">
            {[
              { icon: ShieldCheck, title: "Least-privilege roles", text: "Five roles with server-side permission checks on every mutation — not just hidden buttons." },
              { icon: Fingerprint, title: "Attributed actions", text: "Audit entries capture actor, action, entity, details, IP and timestamp." },
              { icon: LockKeyhole, title: "Hardened sessions", text: "HttpOnly, SameSite cookies; PBKDF2 password hashing; login throttling; security headers and CSP." },
              { icon: Layers, title: "Append-only ledger", text: "History is never edited. Corrections are reversal or adjustment entries, preserving the paper trail." },
            ].map((s) => (
              <div key={s.title} className="flex items-start gap-3">
                <div className="rounded-lg bg-slate-100 p-2 text-slate-600"><s.icon className="h-4 w-4" /></div>
                <div>
                  <p className="text-xs font-bold text-slate-800">{s.title}</p>
                  <p className="text-[11px] leading-relaxed text-slate-500">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section>
        <PageHeader eyebrow="Controls" title="Role matrix" description="Approval and custody are separated, matching how a government store is expected to operate." />
        <Card className="mt-4 overflow-hidden">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="table-head">
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Access in PressStock</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.role} className="hover:bg-slate-50/60">
                  <td className="table-cell px-5 py-3.5"><RolePill role={r.role} /></td>
                  <td className="table-cell px-5 py-3.5 text-xs text-slate-600">{r.access}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section>
        <PageHeader eyebrow="Pilot" title="Four-week pilot plan" description="Low-risk parallel run, then scale to all stores." />
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {pilot.map((p) => (
            <Card key={p.phase} className="p-5">
              <Badge tone="teal">{p.phase}</Badge>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{p.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{p.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader title="Expected impact" subtitle="What the Directorate gains from day one" />
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            {impact.map((i) => (
              <div key={i.metric} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <p className="font-display text-sm font-bold text-brand-800">{i.metric}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{i.text}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Evaluation alignment" subtitle="How the prototype addresses the NESFIC criteria" />
          <div className="space-y-3 p-5">
            {[
              { icon: Target, title: "Problem fit", text: "Built directly against the D-39 statement, using the exact stores, item types and recipient-office flows described." },
              { icon: Rocket, title: "Innovation & merit", text: "Consumption-aware reorder suggestions, QR shelf labels, an append-only ledger and in-transit visibility in a low-cost edge deployment." },
              { icon: Gauge, title: "Maturity & feasibility", text: "A complete working prototype with seeded data, five roles and end-to-end receipt → indent → approval → issue → report flows." },
              { icon: Users, title: "Impact & team", text: "A clear four-week pilot, measurable reconciliation and turnaround metrics, and a handover plan for directorate staff." },
            ].map((e) => (
              <div key={e.title} className="flex items-start gap-3">
                <div className="rounded-lg bg-brand-50 p-2 text-brand-700"><e.icon className="h-4 w-4" /></div>
                <div>
                  <p className="text-xs font-bold text-slate-800">{e.title}</p>
                  <p className="text-[11px] leading-relaxed text-slate-500">{e.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section>
        <Card className="overflow-hidden">
          <CardHeader title="Judge demo script" subtitle="A five-minute walkthrough of the working prototype" />
          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {[
              { n: "01", t: "Sign in as Store Manager", d: "Open Receipts → record a GRN. Show the balance update on Items.", to: "/receipts" },
              { n: "02", t: "Raise an indent", d: "Indents → raise an indent; availability is checked against the selected store.", to: "/indents" },
              { n: "03", t: "Approve as Officer", d: "Sign out, sign in as Approving Officer. Approve in full or part.", to: "/indents?status=pending" },
              { n: "04", t: "Issue as Issuing Officer", d: "Issue the approved indent. Open the issue note PDF.", to: "/indents?status=approved" },
              { n: "05", t: "Move stock between stores", d: "Transfers → dispatch and receive; watch in-transit stock.", to: "/transfers" },
              { n: "06", t: "Audit & report", d: "Audit Trail → filter actions. Reports → download the stock position PDF.", to: "/audit" },
            ].map((s) => (
              <Link key={s.n} to={s.to} className="group rounded-xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/30">
                <span className="font-mono text-[10px] font-bold text-slate-300 group-hover:text-brand-500">{s.n}</span>
                <p className="mt-1 text-xs font-bold text-slate-800">{s.t}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{s.d}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-brand-700">
                  Open screen <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader title="Cost of the pilot" subtitle="Everything below is on free tiers" />
          <div className="space-y-2 p-5">
            {[
              ["Cloudflare Workers", "Free · 100,000 requests/day"],
              ["Cloudflare D1", "Free · 5 GB storage, 5M reads/day"],
              ["Static assets", "Free · included with Workers"],
              ["PDF / CSV generation", "Free · runs in the browser"],
              ["Domain (optional)", "₹0 on *.workers.dev"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-600">{k}</span>
                <span className="text-[10px] font-bold text-emerald-700">{v}</span>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-lg bg-brand-950 px-3 py-2.5 text-white">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold"><Wallet className="h-3.5 w-3.5 text-accent-400" /> Pilot run-rate</span>
              <span className="font-display text-sm font-bold text-accent-400">₹0 / month</span>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Phase 2 roadmap" subtitle="After a successful pilot" />
          <div className="space-y-3 p-5">
            {[
              { icon: QrCode, title: "Scan-to-issue with QR", text: "Use printed shelf labels and the browser camera to issue against an indent." },
              { icon: Landmark, title: "Assamese / English UI", text: "Bilingual labels for store staff, with a language toggle." },
              { icon: Timer, title: "Automated reorder workflow", text: "Scheduled alerts and draft indents based on consumption and lead time." },
              { icon: Cloud, title: "e-Office & email integration", text: "Push issue notes to e-Office and notify departments when stock is ready." },
            ].map((p) => (
              <div key={p.title} className="flex items-start gap-3">
                <div className="rounded-lg bg-accent-50 p-2 text-accent-700"><p.icon className="h-4 w-4" /></div>
                <div>
                  <p className="text-xs font-bold text-slate-800">{p.title}</p>
                  <p className="text-[11px] leading-relaxed text-slate-500">{p.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-[10px] leading-relaxed text-slate-400">
        Prototype disclaimer: PressStock is an independent NESFIC 2026 submission built against the NESFIC-D-39 problem
        statement. It is not an official production system of the Government of Assam. Demo data is fictional and for
        evaluation only.
      </p>
    </div>
  );
}

function ArchRow({ icon, title, text, tone }: { icon: React.ReactNode; title: string; text: string; tone: "blue" | "teal" | "amber" }) {
  const styles = {
    blue: "bg-sky-50 text-sky-700 border-sky-100",
    teal: "bg-brand-50 text-brand-700 border-brand-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
  };
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-3.5 ${styles[tone]}`}>
      <div className="rounded-lg bg-white/70 p-2">{icon}</div>
      <div>
        <p className="text-xs font-bold">{title}</p>
        <p className="text-[11px] opacity-80">{text}</p>
      </div>
    </div>
  );
}

function ArchArrow() {
  return <div className="ml-8 h-3 w-px bg-slate-200" />;
}

function Tiny({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 text-center">
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="text-[10px] font-bold text-slate-700">{value}</p>
    </div>
  );
}
