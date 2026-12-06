import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, FileDown, Plus, Trash2, Truck } from "lucide-react";
import type { Item, Paginated, StockReportRow, Store, Transfer, TransferDetail } from "@shared/types";
import { DATE_FORMAT, MONEY, NUM, TRANSFER_STATUS_LABELS } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { exportPdf } from "@/lib/export";
import { qs } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyRow,
  ErrorNotice,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  Spinner,
  TableShell,
  Tabs,
  Textarea,
  TransferStatusPill,
  useToast,
} from "@/components/ui";

interface Meta {
  stores: Store[];
  items: (Pick<Item, "id" | "code" | "name" | "unit" | "unitPrice"> & { categoryName: string | null })[];
}

interface Line {
  key: string;
  itemId: string;
  qty: string;
}

const newLine = (): Line => ({ key: crypto.randomUUID(), itemId: "", qty: "" });
const tabs = ["all", "pending", "dispatched", "received"] as const;
type Tab = (typeof tabs)[number];

export default function Transfers() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Tab>("all");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fromStoreId: "", toStoreId: "", remarks: "" });
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [action, setAction] = useState<"dispatch" | "receive" | "cancel" | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta") });
  const list = useQuery({
    queryKey: ["transfers", page, status],
    queryFn: () => api<Paginated<Transfer>>(`/transfers${qs({ page, pageSize: 15, status })}`),
  });
  const detail = useQuery({
    queryKey: ["transfer", detailId],
    queryFn: () => api<{ transfer: TransferDetail }>(`/transfers/${detailId}`),
    enabled: Boolean(detailId),
  });
  const stock = useQuery({
    queryKey: ["stock-for-store", form.fromStoreId],
    queryFn: () => api<{ data: StockReportRow[] }>(`/reports/stock${qs({ storeId: form.fromStoreId })}`),
    enabled: Boolean(form.fromStoreId),
  });

  useEffect(() => {
    if (params.get("new") === "1" && can.createTransfer) {
      openCreate();
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const itemMap = useMemo(() => new Map((meta.data?.items ?? []).map((i) => [i.id, i])), [meta.data]);
  const stockMap = useMemo(() => new Map((stock.data?.data ?? []).map((r) => [r.itemId, r])), [stock.data]);

  function openCreate() {
    const stores = meta.data?.stores ?? [];
    setForm({ fromStoreId: stores[0]?.id ?? "", toStoreId: stores[1]?.id ?? "", remarks: "" });
    setLines([newLine()]);
    setOpen(true);
  }

  async function refreshAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["transfers"] }),
      qc.invalidateQueries({ queryKey: ["transfer"] }),
      qc.invalidateQueries({ queryKey: ["dashboard"] }),
      qc.invalidateQueries({ queryKey: ["items"] }),
      qc.invalidateQueries({ queryKey: ["item"] }),
      qc.invalidateQueries({ queryKey: ["ledger"] }),
      qc.invalidateQueries({ queryKey: ["reports"] }),
    ]);
  }

  async function submitCreate() {
    if (!form.fromStoreId || !form.toStoreId) return toast("Select source and destination stores.", "error");
    if (form.fromStoreId === form.toStoreId) return toast("Source and destination must be different.", "error");
    const clean = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (!clean.length) return toast("Add at least one item with a quantity.", "error");
    setSaving(true);
    try {
      const res = await api<{ id: string; refNo: string }>("/transfers", {
        method: "POST",
        json: {
          fromStoreId: form.fromStoreId,
          toStoreId: form.toStoreId,
          remarks: form.remarks.trim() || null,
          lines: clean.map((l) => ({ itemId: l.itemId, qty: Number(l.qty) })),
        },
      });
      toast(`${res.refNo} created. Dispatch it when the stock leaves the source store.`);
      setOpen(false);
      await refreshAll();
      setDetailId(res.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not create the transfer.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function runAction() {
    const transfer = detail.data?.transfer;
    if (!transfer || !action) return;
    setActionLoading(true);
    try {
      await api(`/transfers/${transfer.id}/${action}`, { method: "POST" });
      toast(
        action === "dispatch"
          ? "Transfer dispatched. Stock has left the source store."
          : action === "receive"
            ? "Transfer received. Stock is now available at the destination store."
            : "Transfer cancelled.",
      );
      setAction(null);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not complete the action.", "error");
    } finally {
      setActionLoading(false);
    }
  }

  function downloadPdf() {
    const transfer = detail.data?.transfer;
    if (!transfer) return;
    exportPdf({
      title: `Inter-Store Transfer · ${transfer.refNo}`,
      subtitle: `${transfer.fromStoreName} → ${transfer.toStoreName}`,
      meta: [
        `Status: ${TRANSFER_STATUS_LABELS[transfer.status]}    Created: ${DATE_FORMAT(transfer.createdAt)}`,
        `Dispatched: ${transfer.dispatchedAt ? DATE_FORMAT(transfer.dispatchedAt) : "—"}    Received: ${transfer.receivedAt ? DATE_FORMAT(transfer.receivedAt) : "—"}`,
        `Remarks: ${transfer.remarks ?? "—"}`,
      ],
      columns: ["#", "Item code", "Item", "Unit", "Qty"],
      rows: transfer.lines.map((l, i) => [i + 1, l.itemCode, l.itemName, l.unit, NUM(l.qty)]),
      filename: `${transfer.refNo.replace(/\//g, "-")}.pdf`,
      orientation: "portrait",
      columnStyles: { 0: { halign: "center", cellWidth: 24 }, 4: { halign: "right" } },
    });
  }

  const rows = list.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Inventory"
        title="Store transfers"
        description="Move stock between the Central Store, Press Store and district stores with dispatch and receipt confirmation."
        actions={
          can.createTransfer ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> New transfer
            </Button>
          ) : undefined
        }
      />

      <Tabs
        value={status}
        onChange={(v) => { setStatus(v); setPage(1); }}
        options={tabs.map((t) => ({ value: t, label: t === "all" ? "All transfers" : TRANSFER_STATUS_LABELS[t] }))}
      />

      {list.error && <ErrorNotice message="Could not load transfers." onRetry={() => void list.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">From</th>
              <th className="px-4 py-3">To</th>
              <th className="px-4 py-3 text-right">Items</th>
              <th className="px-4 py-3 text-right">Qty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={8} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!list.isLoading && rows.length === 0 && <EmptyRow colSpan={8} title="No transfers found" message="Create a transfer to move stock between stores." />}
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-slate-50/70">
                <td className="table-cell px-4">
                  <button type="button" onClick={() => setDetailId(r.id)} className="text-left font-mono text-[11px] font-bold text-brand-700 hover:underline">
                    {r.refNo}
                  </button>
                </td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.fromStoreName}</td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.toStoreName}</td>
                <td className="table-cell px-4 text-right text-xs font-semibold">{NUM(r.lineCount ?? 0)}</td>
                <td className="table-cell px-4 text-right text-xs font-semibold">{NUM(r.totalQty ?? 0)}</td>
                <td className="table-cell px-4"><TransferStatusPill status={r.status} /></td>
                <td className="table-cell px-4 text-xs text-slate-500">{DATE_FORMAT(r.createdAt)}</td>
                <td className="table-cell px-4 text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="secondary" onClick={() => setDetailId(r.id)}>View</Button>
                    {r.status === "pending" && can.dispatchTransfer && (
                      <Button size="sm" onClick={() => { setDetailId(r.id); setAction("dispatch"); }}>Dispatch</Button>
                    )}
                    {r.status === "dispatched" && can.receiveTransfer && (
                      <Button size="sm" onClick={() => { setDetailId(r.id); setAction("receive"); }}>Receive</Button>
                    )}
                  </div>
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
        title="New store transfer"
        description="The transfer starts as pending. Stock moves out only after dispatch."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submitCreate} loading={saving}>
              <ArrowLeftRight className="h-4 w-4" /> Create transfer
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From store" required>
              <Select value={form.fromStoreId} onChange={(e) => setForm({ ...form, fromStoreId: e.target.value })}>
                <option value="">Select source</option>
                {meta.data?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="To store" required>
              <Select value={form.toStoreId} onChange={(e) => setForm({ ...form, toStoreId: e.target.value })}>
                <option value="">Select destination</option>
                {meta.data?.stores.filter((s) => s.id !== form.fromStoreId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Remarks" className="sm:col-span-2">
              <Input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Reason for transfer or vehicle details" />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Items to transfer</h4>
              <Button size="sm" variant="secondary" onClick={() => setLines((prev) => [...prev, newLine()])}>
                <Plus className="h-3.5 w-3.5" /> Add line
              </Button>
            </div>
            <div className="space-y-2">
              {lines.map((line, index) => {
                const available = form.fromStoreId ? stockMap.get(line.itemId)?.stores?.[form.fromStoreId] ?? 0 : null;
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
                        {available === null ? "Select a source store" : (
                          <>Available at source: <span className={available <= 0 ? "font-bold text-rose-600" : "font-bold text-emerald-700"}>{NUM(available)} {item?.unit}</span></>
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
        title={detail.data?.transfer.refNo ?? "Transfer"}
        description={detail.data ? `${detail.data.transfer.fromStoreName} → ${detail.data.transfer.toStoreName}` : undefined}
        size="lg"
        footer={
          detail.data ? (
            <>
              <Button variant="secondary" onClick={downloadPdf}>
                <FileDown className="h-4 w-4" /> Transfer PDF
              </Button>
              {detail.data.transfer.status === "pending" && can.dispatchTransfer && (
                <Button onClick={() => setAction("dispatch")}>
                  <Truck className="h-4 w-4" /> Dispatch
                </Button>
              )}
              {detail.data.transfer.status === "dispatched" && can.receiveTransfer && (
                <Button onClick={() => setAction("receive")}>
                  <ArrowLeftRight className="h-4 w-4" /> Receive
                </Button>
              )}
              {detail.data.transfer.status === "pending" && can.createTransfer && (
                <Button variant="secondary" className="text-rose-600" onClick={() => setAction("cancel")}>
                  Cancel
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {detail.isLoading && <div className="py-12 text-center"><Spinner className="mx-auto" /></div>}
        {detail.data && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <TransferStatusPill status={detail.data.transfer.status} />
              <span className="text-[10px] text-slate-400">Created {DATE_FORMAT(detail.data.transfer.createdAt)}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <Info label="From" value={detail.data.transfer.fromStoreName} />
              <Info label="To" value={detail.data.transfer.toStoreName} />
              <Info label="Dispatched" value={detail.data.transfer.dispatchedAt ? DATE_FORMAT(detail.data.transfer.dispatchedAt) : "—"} />
              <Info label="Received" value={detail.data.transfer.receivedAt ? DATE_FORMAT(detail.data.transfer.receivedAt) : "—"} />
            </div>
            {detail.data.transfer.remarks && <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">{detail.data.transfer.remarks}</p>}
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full">
                <thead>
                  <tr className="table-head">
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Available at source</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.data.transfer.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="table-cell px-3">
                        <p className="text-xs font-bold text-slate-800">{l.itemName}</p>
                        <p className="text-[10px] text-slate-400">{l.itemCode}</p>
                      </td>
                      <td className="table-cell px-3 text-xs">{l.unit}</td>
                      <td className="table-cell px-3 text-right text-xs font-bold">{NUM(l.qty)}</td>
                      <td className={`table-cell px-3 text-right text-xs ${Number(l.available) < Number(l.qty) ? "font-bold text-rose-600" : "text-slate-500"}`}>{NUM(l.available)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(action)}
        onClose={() => setAction(null)}
        onConfirm={runAction}
        title={action === "dispatch" ? "Dispatch transfer?" : action === "receive" ? "Receive transfer?" : "Cancel transfer?"}
        message={
          action === "dispatch"
            ? "Stock will be reduced at the source store and the transfer marked in transit."
            : action === "receive"
              ? "Stock will be added to the destination store."
              : "The pending transfer will be cancelled. No stock has moved yet."
        }
        confirmLabel={action === "dispatch" ? "Dispatch" : action === "receive" ? "Receive" : "Cancel transfer"}
        tone={action === "cancel" ? "danger" : "primary"}
        loading={actionLoading}
      />

      <div className="hidden">{MONEY(0)}</div>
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
