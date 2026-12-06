import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, FileDown, Plus, Send, Trash2, XCircle } from "lucide-react";
import type {
  Department,
  Indent,
  IndentDetail,
  Item,
  Paginated,
  StockReportRow,
  Store,
} from "@shared/types";
import { DATE_FORMAT, INDENT_STATUS_LABELS, MONEY, NUM } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { exportPdf } from "@/lib/export";
import { qs, todayInput } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyRow,
  ErrorNotice,
  Field,
  IndentStatusPill,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Spinner,
  TableShell,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";

interface Meta {
  stores: Store[];
  departments: Department[];
  items: (Pick<Item, "id" | "code" | "name" | "unit" | "unitPrice"> & { categoryName: string | null })[];
}

interface Line {
  key: string;
  itemId: string;
  qty: string;
}

const newLine = (): Line => ({ key: crypto.randomUUID(), itemId: "", qty: "" });
const statusTabs = ["all", "pending", "approved", "issued", "rejected"] as const;
type StatusTab = (typeof statusTabs)[number];

export default function Indents() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusTab>("all");
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    departmentId: "",
    storeId: "",
    requestedByName: "Section Officer",
    purpose: "",
    priority: "normal",
  });
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [approveOpen, setApproveOpen] = useState(false);
  const [approvals, setApprovals] = useState<Record<string, string>>({});
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueForm, setIssueForm] = useState({ issuedTo: "", issueDate: todayInput(), remarks: "" });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta") });
  const list = useQuery({
    queryKey: ["indents", page, status, search, departmentId],
    queryFn: () => api<Paginated<Indent>>(`/indents${qs({ page, pageSize: 15, status, search, departmentId })}`),
  });
  const detail = useQuery({
    queryKey: ["indent", detailId],
    queryFn: () => api<{ indent: IndentDetail }>(`/indents/${detailId}`),
    enabled: Boolean(detailId),
  });
  const stock = useQuery({
    queryKey: ["stock-for-store", form.storeId],
    queryFn: () => api<{ data: StockReportRow[] }>(`/reports/stock${qs({ storeId: form.storeId })}`),
    enabled: Boolean(form.storeId),
  });

  useEffect(() => {
    const s = params.get("status");
    if (s && (statusTabs as readonly string[]).includes(s)) setStatus(s as StatusTab);
    const focus = params.get("focus");
    if (focus) setDetailId(focus);
    if (params.get("new") === "1" && can.createIndent) {
      openCreate();
    }
    if (s || focus || params.get("new")) {
      const next = new URLSearchParams(params);
      next.delete("status");
      next.delete("focus");
      next.delete("new");
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const itemMap = useMemo(() => new Map((meta.data?.items ?? []).map((i) => [i.id, i])), [meta.data]);
  const stockMap = useMemo(() => new Map((stock.data?.data ?? []).map((r) => [r.itemId, r])), [stock.data]);

  function openCreate() {
    setForm({
      departmentId: meta.data?.departments[0]?.id ?? "",
      storeId: meta.data?.stores[0]?.id ?? "",
      requestedByName: "Section Officer",
      purpose: "",
      priority: "normal",
    });
    setLines([newLine()]);
    setOpen(true);
  }

  async function refreshAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["indents"] }),
      qc.invalidateQueries({ queryKey: ["indent"] }),
      qc.invalidateQueries({ queryKey: ["dashboard"] }),
      qc.invalidateQueries({ queryKey: ["items"] }),
      qc.invalidateQueries({ queryKey: ["item"] }),
      qc.invalidateQueries({ queryKey: ["ledger"] }),
      qc.invalidateQueries({ queryKey: ["reports"] }),
    ]);
  }

  async function submitCreate() {
    if (!form.departmentId || !form.storeId) return toast("Select a department and store.", "error");
    const clean = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (!clean.length) return toast("Add at least one item with a quantity.", "error");
    setSaving(true);
    try {
      const res = await api<{ id: string; refNo: string }>("/indents", {
        method: "POST",
        json: {
          departmentId: form.departmentId,
          storeId: form.storeId,
          requestedByName: form.requestedByName.trim() || "Section Officer",
          purpose: form.purpose.trim() || null,
          priority: form.priority,
          lines: clean.map((l) => ({ itemId: l.itemId, qtyRequested: Number(l.qty) })),
        },
      });
      toast(`${res.refNo} raised and sent for approval.`);
      setOpen(false);
      await refreshAll();
      setDetailId(res.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not raise the indent.", "error");
    } finally {
      setSaving(false);
    }
  }

  function openApprove() {
    const indent = detail.data?.indent;
    if (!indent) return;
    const map: Record<string, string> = {};
    for (const line of indent.lines) map[line.id] = String(line.qtyApproved || line.qtyRequested);
    setApprovals(map);
    setApproveOpen(true);
  }

  async function submitApprove() {
    const indent = detail.data?.indent;
    if (!indent) return;
    setActionLoading(true);
    try {
      await api(`/indents/${indent.id}/approve`, {
        method: "POST",
        json: {
          lines: indent.lines.map((l) => ({ id: l.id, qtyApproved: Number(approvals[l.id] ?? 0) })),
        },
      });
      toast("Indent approved. It is now ready for issue.");
      setApproveOpen(false);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not approve the indent.", "error");
    } finally {
      setActionLoading(false);
    }
  }

  async function submitReject() {
    const indent = detail.data?.indent;
    if (!indent) return;
    if (rejectReason.trim().length < 3) return toast("Enter a rejection reason.", "error");
    setActionLoading(true);
    try {
      await api(`/indents/${indent.id}/reject`, { method: "POST", json: { reason: rejectReason.trim() } });
      toast("Indent rejected and the reason recorded.");
      setRejectOpen(false);
      setRejectReason("");
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not reject the indent.", "error");
    } finally {
      setActionLoading(false);
    }
  }

  function openIssue() {
    const indent = detail.data?.indent;
    setIssueForm({
      issuedTo: indent?.departmentName ?? "",
      issueDate: todayInput(),
      remarks: "",
    });
    setIssueOpen(true);
  }

  async function submitIssue() {
    const indent = detail.data?.indent;
    if (!indent) return;
    setActionLoading(true);
    try {
      const res = await api<{ issueRefNo: string }>(`/indents/${indent.id}/issue`, {
        method: "POST",
        json: {
          issuedTo: issueForm.issuedTo.trim() || indent.departmentName,
          issueDate: issueForm.issueDate,
          remarks: issueForm.remarks.trim() || null,
        },
      });
      toast(`${res.issueRefNo} issued. Store balances updated.`);
      setIssueOpen(false);
      setDetailId(null);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not issue stock.", "error");
    } finally {
      setActionLoading(false);
    }
  }

  async function cancelIndent() {
    const indent = detail.data?.indent;
    if (!indent) return;
    setActionLoading(true);
    try {
      await api(`/indents/${indent.id}/cancel`, { method: "POST" });
      toast("Indent cancelled.");
      setCancelOpen(false);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not cancel the indent.", "error");
    } finally {
      setActionLoading(false);
    }
  }

  function downloadIndentPdf(issue = false) {
    const indent = detail.data?.indent;
    if (!indent) return;
    const issued = indent.lines.filter((l) => Number(l.qtyIssued) > 0);
    const useIssue = issue && issued.length > 0;
    exportPdf({
      title: useIssue ? `Issue Note · ${indent.issueRefNo ?? indent.refNo}` : `Indent · ${indent.refNo}`,
      subtitle: `${indent.departmentName} · ${indent.storeName}`,
      meta: [
        `Status: ${INDENT_STATUS_LABELS[indent.status]}    Priority: ${indent.priority}    Raised: ${DATE_FORMAT(indent.createdAt)}`,
        `Purpose: ${indent.purpose ?? "—"}`,
        `Requested by: ${indent.requestedByUserName ?? indent.requestedByName ?? "—"}    Approved by: ${indent.approvedByName ?? "—"}`,
      ],
      columns: useIssue
        ? ["#", "Item code", "Item", "Unit", "Qty issued"]
        : ["#", "Item code", "Item", "Unit", "Requested", "Approved", "Available"],
      rows: (useIssue ? issued : indent.lines).map((l, i) =>
        useIssue
          ? [i + 1, l.itemCode, l.itemName, l.unit, NUM(l.qtyIssued)]
          : [i + 1, l.itemCode, l.itemName, l.unit, NUM(l.qtyRequested), NUM(l.qtyApproved), NUM(l.available)],
      ),
      filename: `${(useIssue ? indent.issueRefNo ?? indent.refNo : indent.refNo).replace(/\//g, "-")}.pdf`,
      orientation: "portrait",
      columnStyles: { 0: { halign: "center", cellWidth: 24 }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
    });
  }

  const metrics = detail.data?.indent.lines.reduce(
    (acc, l) => {
      acc.requested += Number(l.qtyRequested);
      acc.approved += Number(l.qtyApproved);
      acc.issued += Number(l.qtyIssued);
      return acc;
    },
    { requested: 0, approved: 0, issued: 0 },
  ) ?? { requested: 0, approved: 0, issued: 0 };

  const shortages = (detail.data?.indent.lines ?? []).filter(
    (l) => Number(l.qtyApproved) > Number(l.available),
  );
  const tabOptions = statusTabs.map((s) => ({
    value: s,
    label: s === "all" ? "All" : INDENT_STATUS_LABELS[s],
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Inventory"
        title="Indents & issues"
        description="Departmental indents with approval controls, stock availability checks and item-wise issue notes."
        actions={
          can.createIndent ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Raise indent
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={tabOptions} />
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_260px]">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search reference, department or purpose…" />
          <Select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}>
            <option value="">All departments</option>
            {meta.data?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </div>
      </Card>

      {list.error && <ErrorNotice message="Could not load indents." onRetry={() => void list.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[1000px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Store</th>
              <th className="px-4 py-3">Purpose</th>
              <th className="px-4 py-3 text-right">Items</th>
              <th className="px-4 py-3 text-right">Qty</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={9} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!list.isLoading && (list.data?.data.length ?? 0) === 0 && <EmptyRow colSpan={9} title="No indents found" message="Raise an indent or change the filters." />}
            {list.data?.data.map((r) => (
              <tr key={r.id} className="transition hover:bg-slate-50/70">
                <td className="table-cell px-4">
                  <button type="button" onClick={() => setDetailId(r.id)} className="text-left font-mono text-[11px] font-bold text-brand-700 hover:underline">
                    {r.refNo}
                  </button>
                  <p className="text-[10px] text-slate-400">{DATE_FORMAT(r.createdAt)}</p>
                </td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.departmentName}</td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.storeName}</td>
                <td className="table-cell px-4"><p className="max-w-[230px] truncate text-xs text-slate-500">{r.purpose ?? "—"}</p></td>
                <td className="table-cell px-4 text-right text-xs font-semibold">{NUM(r.lineCount ?? 0)}</td>
                <td className="table-cell px-4 text-right text-xs font-semibold">{NUM(r.totalRequested ?? 0)}</td>
                <td className="table-cell px-4"><Badge tone={r.priority === "urgent" ? "red" : "slate"}>{r.priority === "urgent" ? "Urgent" : "Normal"}</Badge></td>
                <td className="table-cell px-4"><IndentStatusPill status={r.status} /></td>
                <td className="table-cell px-4 text-right">
                  <Button size="sm" variant="secondary" onClick={() => setDetailId(r.id)}>View</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data && <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onChange={setPage} />}
      </TableShell>

      {/* Create */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Raise indent"
        description="Request stock from a store. An approving officer must approve it before issue."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submitCreate} loading={saving}>
              <Send className="h-4 w-4" /> Submit for approval
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Department / office" required>
              <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                <option value="">Select department</option>
                {meta.data?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Issuing store" required>
              <Select value={form.storeId} onChange={(e) => setForm({ ...form, storeId: e.target.value })}>
                <option value="">Select store</option>
                {meta.data?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Requested by">
              <Input value={form.requestedByName} onChange={(e) => setForm({ ...form, requestedByName: e.target.value })} placeholder="Section Officer" />
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Purpose" className="sm:col-span-2">
              <Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="e.g. Quarterly stationery for district offices" />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Items requested</h4>
              <Button size="sm" variant="secondary" onClick={() => setLines((prev) => [...prev, newLine()])}>
                <Plus className="h-3.5 w-3.5" /> Add line
              </Button>
            </div>
            <div className="space-y-2">
              {lines.map((line, index) => {
                const available = form.storeId ? stockMap.get(line.itemId)?.stores?.[form.storeId] ?? 0 : null;
                const item = itemMap.get(line.itemId);
                return (
                  <div key={line.key} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-[1fr_110px_1fr_36px]">
                    <div>
                      <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">Item {index + 1}</label>
                      <Select value={line.itemId} onChange={(e) => setLines((prev) => prev.map((l) => l.key === line.key ? { ...l, itemId: e.target.value } : l))}>
                        <option value="">Select item</option>
                        {meta.data?.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.code})</option>)}
                      </Select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">Qty</label>
                      <Input type="number" min="0" step="0.01" value={line.qty} onChange={(e) => setLines((prev) => prev.map((l) => l.key === line.key ? { ...l, qty: e.target.value } : l))} placeholder="0" />
                    </div>
                    <div className="flex items-end pb-2">
                      <p className="text-[11px] text-slate-500">
                        {available === null ? "Select a store to see availability" : (
                          <>Available at store: <span className={available <= 0 ? "font-bold text-rose-600" : "font-bold text-emerald-700"}>{NUM(available)} {item?.unit}</span></>
                        )}
                      </p>
                    </div>
                    <div className="flex items-end">
                      <Button size="icon" variant="ghost" className="text-rose-500 hover:bg-rose-50" onClick={() => setLines((prev) => (prev.length === 1 ? [newLine()] : prev.filter((l) => l.key !== line.key)))} title="Remove line">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>

      {/* Detail */}
      <Modal
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={detail.data?.indent.refNo ?? "Indent"}
        description={detail.data ? `${detail.data.indent.departmentName} · ${detail.data.indent.storeName}` : undefined}
        size="lg"
        footer={
          detail.data ? (
            <>
              <Button variant="secondary" onClick={() => downloadIndentPdf(false)}>
                <FileDown className="h-4 w-4" /> Indent PDF
              </Button>
              {detail.data.indent.status === "issued" && (
                <Button variant="secondary" onClick={() => downloadIndentPdf(true)}>
                  <FileDown className="h-4 w-4" /> Issue note
                </Button>
              )}
              {detail.data.indent.status === "pending" && can.approveIndent && (
                <>
                  <Button variant="secondary" className="text-rose-600" onClick={() => setRejectOpen(true)}>
                    <XCircle className="h-4 w-4" /> Reject
                  </Button>
                  <Button onClick={openApprove}>
                    <CheckCircle2 className="h-4 w-4" /> Approve
                  </Button>
                </>
              )}
              {detail.data.indent.status === "approved" && can.issueIndent && (
                <Button onClick={openIssue}>
                  <Send className="h-4 w-4" /> Issue stock
                </Button>
              )}
              {["pending", "approved"].includes(detail.data.indent.status) && can.createIndent && (
                <Button variant="secondary" className="text-rose-600" onClick={() => setCancelOpen(true)}>
                  Cancel indent
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {detail.isLoading && <div className="py-12 text-center"><Spinner className="mx-auto" /></div>}
        {detail.error && <ErrorNotice message="Could not load the indent." />}
        {detail.data && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <IndentStatusPill status={detail.data.indent.status} />
              <Badge tone={detail.data.indent.priority === "urgent" ? "red" : "slate"}>
                {detail.data.indent.priority === "urgent" ? "Urgent" : "Normal"}
              </Badge>
              <span className="text-[10px] text-slate-400">Raised {DATE_FORMAT(detail.data.indent.createdAt)}</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <Info label="Requested qty" value={NUM(metrics.requested)} />
              <Info label="Approved qty" value={NUM(metrics.approved)} />
              <Info label="Issued qty" value={NUM(metrics.issued)} />
              <Info label="Approved by" value={detail.data.indent.approvedByName ?? "Pending"} />
            </div>

            <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Purpose</p>
              <p className="mt-0.5 text-xs text-slate-600">{detail.data.indent.purpose ?? "—"}</p>
            </div>

            {detail.data.indent.rejectionReason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                Rejected: {detail.data.indent.rejectionReason}
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full">
                <thead>
                  <tr className="table-head">
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2 text-right">Requested</th>
                    <th className="px-3 py-2 text-right">Approved</th>
                    <th className="px-3 py-2 text-right">Issued</th>
                    <th className="px-3 py-2 text-right">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.data.indent.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="table-cell px-3">
                        <p className="text-xs font-bold text-slate-800">{l.itemName}</p>
                        <p className="text-[10px] text-slate-400">{l.itemCode}</p>
                      </td>
                      <td className="table-cell px-3 text-xs">{l.unit}</td>
                      <td className="table-cell px-3 text-right text-xs font-semibold">{NUM(l.qtyRequested)}</td>
                      <td className="table-cell px-3 text-right text-xs font-semibold text-emerald-700">{NUM(l.qtyApproved)}</td>
                      <td className="table-cell px-3 text-right text-xs font-semibold text-brand-700">{NUM(l.qtyIssued)}</td>
                      <td className={`table-cell px-3 text-right text-xs font-semibold ${Number(l.available) < Number(l.qtyApproved) ? "text-rose-600" : "text-slate-500"}`}>{NUM(l.available)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detail.data.indent.status === "issued" && detail.data.indent.issueRefNo && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-emerald-800">Stock issued</p>
                  <p className="text-[10px] text-emerald-700">Issue note {detail.data.indent.issueRefNo}</p>
                </div>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Approve */}
      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve indent"
        description="Adjust approved quantities where required. Partial approval is supported."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveOpen(false)} disabled={actionLoading}>Cancel</Button>
            <Button onClick={submitApprove} loading={actionLoading}>
              <CheckCircle2 className="h-4 w-4" /> Approve indent
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {detail.data?.indent.lines.map((l) => (
            <div key={l.id} className="grid items-center gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_110px_120px]">
              <div>
                <p className="text-xs font-bold text-slate-800">{l.itemName}</p>
                <p className="text-[10px] text-slate-400">{l.itemCode} · requested {NUM(l.qtyRequested)} {l.unit} · available {NUM(l.available)}</p>
              </div>
              <Input type="number" min="0" step="0.01" value={approvals[l.id] ?? ""} onChange={(e) => setApprovals({ ...approvals, [l.id]: e.target.value })} />
              <p className="text-[10px] text-slate-400">{l.unit}</p>
            </div>
          ))}
        </div>
      </Modal>

      {/* Reject */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject indent"
        description="The reason is recorded in the audit trail and shown to the requesting section."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)} disabled={actionLoading}>Cancel</Button>
            <Button variant="danger" onClick={submitReject} loading={actionLoading}>
              <XCircle className="h-4 w-4" /> Reject indent
            </Button>
          </>
        }
      >
        <Field label="Rejection reason" required>
          <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Explain why this indent cannot be approved" />
        </Field>
      </Modal>

      {/* Issue */}
      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Issue stock"
        description="Confirm the recipient and date. Store balances are reduced immediately."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIssueOpen(false)} disabled={actionLoading}>Cancel</Button>
            <Button onClick={submitIssue} loading={actionLoading} disabled={shortages.length > 0}>
              <Send className="h-4 w-4" /> Confirm issue
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {shortages.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <p className="font-bold">Insufficient stock at this store</p>
              <ul className="mt-1 list-disc pl-4">
                {shortages.map((l) => <li key={l.id}>{l.itemName}: approved {NUM(l.qtyApproved)}, available {NUM(l.available)}</li>)}
              </ul>
              <p className="mt-1">Transfer stock into this store or amend the approved quantity.</p>
            </div>
          )}
          <Field label="Issued to">
            <Input value={issueForm.issuedTo} onChange={(e) => setIssueForm({ ...issueForm, issuedTo: e.target.value })} />
          </Field>
          <Field label="Issue date" required>
            <Input type="date" value={issueForm.issueDate} onChange={(e) => setIssueForm({ ...issueForm, issueDate: e.target.value })} />
          </Field>
          <Field label="Remarks">
            <Textarea value={issueForm.remarks} onChange={(e) => setIssueForm({ ...issueForm, remarks: e.target.value })} placeholder="Optional issue remarks" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancelIndent}
        title="Cancel indent?"
        message="The indent will be marked cancelled. This action is recorded in the audit trail and cannot be undone."
        confirmLabel="Cancel indent"
        tone="danger"
        loading={actionLoading}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className="mt-1 text-xs font-bold text-slate-800">{value}</p>
    </div>
  );
}
