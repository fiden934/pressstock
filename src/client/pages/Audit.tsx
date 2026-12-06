import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileDown, ShieldCheck } from "lucide-react";
import type { AuditEntry, Paginated } from "@shared/types";
import { DATE_TIME_FORMAT } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { exportCsv } from "@/lib/export";
import { qs } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyRow,
  ErrorNotice,
  Input,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Spinner,
  TableShell,
  useToast,
} from "@/components/ui";

function actionTone(action: string): "green" | "red" | "blue" | "amber" | "teal" | "slate" {
  if (action.includes("delete") || action.includes("reject") || action.includes("cancel") || action.includes("adjust")) return "red";
  if (action.includes("approve") || action.includes("receive") || action.startsWith("auth.login")) return "green";
  if (action.includes("issue") || action.includes("dispatch")) return "amber";
  if (action.includes("create")) return "teal";
  if (action.includes("update") || action.includes("change")) return "blue";
  return "slate";
}

export default function Audit() {
  const can = useCan();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const actions = useQuery({
    queryKey: ["audit-actions"],
    queryFn: () => api<{ data: { action: string; c: number }[] }>("/audit/actions"),
    enabled: can.viewAudit,
  });
  const query = useQuery({
    queryKey: ["audit", page, search, action, from, to],
    queryFn: () => api<Paginated<AuditEntry>>(`/audit${qs({ page, pageSize: 25, search, action, from, to })}`),
    enabled: can.viewAudit,
  });

  if (!can.viewAudit) {
    return (
      <div className="space-y-5">
        <PageHeader title="Audit trail" description="Immutable record of every action in PressStock." />
        <Card className="flex flex-col items-center justify-center gap-2 py-20 text-center">
          <div className="rounded-2xl bg-rose-50 p-3 text-rose-600"><ShieldCheck className="h-6 w-6" /></div>
          <p className="text-sm font-bold text-slate-700">Auditor or administrator access required</p>
          <p className="max-w-sm text-xs text-slate-500">The audit trail is restricted to auditors and administrators.</p>
        </Card>
      </div>
    );
  }

  const rows = query.data?.data ?? [];

  async function csv() {
    try {
      const all = await api<Paginated<AuditEntry>>(`/audit${qs({ pageSize: 100, search, action, from, to })}`);
      exportCsv(
        `pressstock-audit-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Timestamp", "Actor", "Action", "Entity", "Entity ID", "Details", "IP"],
        all.data.map((r) => [DATE_TIME_FORMAT(r.createdAt), r.actorName ?? "", r.action, r.entity, r.entityId ?? "", r.details ?? "", r.ip ?? ""]),
      );
      toast("Audit trail exported.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not export audit trail.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Governance"
        title="Audit trail"
        description="Every sign-in, receipt, approval, issue, transfer, adjustment and master-data change is recorded with actor, time and IP."
        actions={<Button variant="secondary" onClick={csv}><FileDown className="h-4 w-4" /> Export CSV</Button>}
      />

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_220px_160px_160px]">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search actor, action, entity or details…" />
          <Select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            <option value="">All actions</option>
            {actions.data?.data.map((a) => <option key={a.action} value={a.action}>{a.action} ({a.c})</option>)}
          </Select>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
        </div>
        <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] font-medium text-slate-500">
          Audit entries are append-only. They cannot be edited or deleted from the application.
        </div>
      </Card>

      {query.error && <ErrorNotice message="Could not load the audit trail." onRetry={() => void query.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[980px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
              <th className="px-4 py-3">IP</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading && <tr><td colSpan={6} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={6} title="No audit entries" message="Actions will appear here as users work in the system." />}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className="table-cell whitespace-nowrap px-4 text-[11px] text-slate-500">{DATE_TIME_FORMAT(r.createdAt)}</td>
                <td className="table-cell px-4 text-xs font-semibold text-slate-700">{r.actorName ?? "System"}</td>
                <td className="table-cell px-4"><Badge tone={actionTone(r.action)}>{r.action}</Badge></td>
                <td className="table-cell px-4 text-xs text-slate-500">
                  <span className="capitalize">{r.entity}</span>
                  {r.entityId && <span className="block font-mono text-[9px] text-slate-300">{r.entityId.slice(0, 12)}…</span>}
                </td>
                <td className="table-cell px-4"><p className="max-w-[420px] truncate text-[11px] text-slate-600">{r.details ?? "—"}</p></td>
                <td className="table-cell px-4 font-mono text-[10px] text-slate-400">{r.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.data && <Pagination page={query.data.page} pages={query.data.pages} total={query.data.total} pageSize={query.data.pageSize} onChange={setPage} />}
      </TableShell>
    </div>
  );
}
