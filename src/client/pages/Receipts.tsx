import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, FileDown, Plus, Trash2 } from "lucide-react";
import type { Item, Paginated, Receipt, ReceiptDetail, Store, Supplier } from "@shared/types";
import { DATE_FORMAT, MONEY, NUM } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { exportPdf } from "@/lib/export";
import { qs, todayInput } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyRow,
  ErrorNotice,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Spinner,
  TableShell,
  Textarea,
  useToast,
} from "@/components/ui";

interface Meta {
  stores: Store[];
  suppliers: Supplier[];
  items: (Pick<Item, "id" | "code" | "name" | "unit" | "unitPrice"> & { categoryName: string | null })[];
}

interface Line {
  key: string;
  itemId: string;
  qty: string;
  unitPrice: string;
}

const newLine = (): Line => ({ key: crypto.randomUUID(), itemId: "", qty: "", unitPrice: "" });

export default function Receipts() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [storeId, setStoreId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    supplierId: "",
    storeId: "",
    receivedDate: todayInput(),
    challanNo: "",
    invoiceNo: "",
    remarks: "",
  });
  const [lines, setLines] = useState<Line[]>([newLine()]);

  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta") });
  const list = useQuery({
    queryKey: ["receipts", page, search, storeId, from, to],
    queryFn: () => api<Paginated<Receipt>>(`/receipts${qs({ page, pageSize: 15, search, storeId, from, to })}`),
  });
  const detail = useQuery({
    queryKey: ["receipt", detailId],
    queryFn: () => api<{ receipt: ReceiptDetail }>(`/receipts/${detailId}`),
    enabled: Boolean(detailId),
  });

  useEffect(() => {
    if (params.get("new") === "1" && can.recordReceipt) {
      openCreate();
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const itemMap = useMemo(() => new Map((meta.data?.items ?? []).map((i) => [i.id, i])), [meta.data]);
  const total = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.unitPrice) || 0), 0);

  function openCreate() {
    setForm({
      supplierId: "",
      storeId: meta.data?.stores[0]?.id ?? "",
      receivedDate: todayInput(),
      challanNo: "",
      invoiceNo: "",
      remarks: "",
    });
    setLines([newLine()]);
    setOpen(true);
  }

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function selectItem(key: string, itemId: string) {
    const item = itemMap.get(itemId);
    updateLine(key, { itemId, unitPrice: item ? String(item.unitPrice) : "" });
  }

  async function submit() {
    if (!form.storeId) return toast("Select the receiving store.", "error");
    if (!form.receivedDate) return toast("Select the receipt date.", "error");
    const clean = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (!clean.length) return toast("Add at least one item with a quantity.", "error");
    setSaving(true);
    try {
      const res = await api<{ id: string; refNo: string }>("/receipts", {
        method: "POST",
        json: {
          supplierId: form.supplierId || null,
          storeId: form.storeId,
          receivedDate: form.receivedDate,
          challanNo: form.challanNo.trim() || null,
          invoiceNo: form.invoiceNo.trim() || null,
          remarks: form.remarks.trim() || null,
          lines: clean.map((l) => ({
            itemId: l.itemId,
            qty: Number(l.qty),
            unitPrice: Number(l.unitPrice) || 0,
          })),
        },
      });
      toast(`${res.refNo} recorded. Stock balances updated.`);
      setOpen(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["receipts"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
        qc.invalidateQueries({ queryKey: ["items"] }),
        qc.invalidateQueries({ queryKey: ["item"] }),
        qc.invalidateQueries({ queryKey: ["ledger"] }),
        qc.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      setDetailId(res.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not record the receipt.", "error");
    } finally {
      setSaving(false);
    }
  }

  function buildPdf(receipt: ReceiptDetail) {
    exportPdf({
      title: `Goods Received Note · ${receipt.refNo}`,
      subtitle: `${receipt.storeName} · Received ${DATE_FORMAT(receipt.receivedDate)}`,
      meta: [
        `Supplier: ${receipt.supplierName ?? "Not recorded"}`,
        `Challan: ${receipt.challanNo ?? "—"}    Invoice: ${receipt.invoiceNo ?? "—"}`,
        `Recorded by: ${receipt.createdByName ?? "—"}    Total value: ${MONEY(receipt.totalValue)}`,
      ],
      columns: ["#", "Item code", "Item", "Unit", "Qty", "Rate", "Amount"],
      rows: receipt.lines.map((l, i) => [
        i + 1,
        l.itemCode,
        l.itemName,
        l.unit,
        NUM(l.qty),
        MONEY(l.unitPrice),
        MONEY(l.lineTotal),
      ]),
      filename: `${receipt.refNo.replace(/\//g, "-")}.pdf`,
      orientation: "portrait",
      columnStyles: { 0: { halign: "center", cellWidth: 24 }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
    });
  }

  function downloadPdf() {
    const receipt = detail.data?.receipt;
    if (receipt) buildPdf(receipt);
  }

  async function downloadRow(id: string) {
    try {
      const res = await api<{ receipt: ReceiptDetail }>(`/receipts/${id}`);
      buildPdf(res.receipt);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not download the receipt.", "error");
    }
  }

  const rows = list.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Inventory"
        title="Receipts (GRN)"
        description="Item-wise goods received notes. Every posted receipt immediately updates store balances and the stock ledger."
        actions={
          can.recordReceipt ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Record receipt
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_160px_160px]">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search reference, challan, invoice or supplier…" />
          <Select value={storeId} onChange={(e) => { setStoreId(e.target.value); setPage(1); }}>
            <option value="">All stores</option>
            {meta.data?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
        </div>
      </Card>

      {list.error && <ErrorNotice message="Could not load receipts." onRetry={() => void list.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[980px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Store</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3 text-right">Items</th>
              <th className="px-4 py-3 text-right">Qty</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3">Recorded by</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={9} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!list.isLoading && rows.length === 0 && <EmptyRow colSpan={9} title="No receipts found" message="Record a receipt or change the filters." />}
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-slate-50/70">
                <td className="table-cell px-4">
                  <button type="button" onClick={() => setDetailId(r.id)} className="text-left font-mono text-[11px] font-bold text-brand-700 hover:underline">
                    {r.refNo}
                  </button>
                  <p className="text-[10px] text-slate-400">{r.challanNo ? `Challan ${r.challanNo}` : "No challan"}</p>
                </td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.supplierName ?? "—"}</td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.storeName}</td>
                <td className="table-cell px-4 text-xs text-slate-500">{DATE_FORMAT(r.receivedDate)}</td>
                <td className="table-cell px-4 text-right text-xs font-semibold">{NUM(r.lineCount ?? 0)}</td>
                <td className="table-cell px-4 text-right text-xs font-semibold">{NUM(r.totalQty ?? 0)}</td>
                <td className="table-cell px-4 text-right text-xs font-bold text-slate-800">{MONEY(r.totalValue)}</td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.createdByName ?? "—"}</td>
                <td className="table-cell px-4 text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="secondary" onClick={() => setDetailId(r.id)}>View</Button>
                    <Button size="icon" variant="ghost" onClick={() => void downloadRow(r.id)} title="Download PDF">
                      <FileDown className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data && <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onChange={setPage} />}
      </TableShell>

      {/* New receipt */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record goods receipt"
        description="Enter the supplier challan and item-wise quantities received."
        size="xl"
        footer={
          <>
            <div className="mr-auto text-sm">
              <span className="text-xs font-semibold text-slate-500">Total value </span>
              <span className="font-display text-lg font-bold text-slate-900">{MONEY(total)}</span>
            </div>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submit} loading={saving}>
              <ArrowDownToLine className="h-4 w-4" /> Post receipt
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Supplier">
              <Select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">Select supplier</option>
                {meta.data?.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Receiving store" required>
              <Select value={form.storeId} onChange={(e) => setForm({ ...form, storeId: e.target.value })}>
                <option value="">Select store</option>
                {meta.data?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Received date" required>
              <Input type="date" value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} />
            </Field>
            <Field label="Challan number">
              <Input value={form.challanNo} onChange={(e) => setForm({ ...form, challanNo: e.target.value })} placeholder="e.g. APH/CH/1182" />
            </Field>
            <Field label="Invoice number">
              <Input value={form.invoiceNo} onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })} placeholder="e.g. APH/2026/4471" />
            </Field>
            <Field label="Remarks">
              <Input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Condition, vehicle, etc." />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Items received</h4>
              <Button size="sm" variant="secondary" onClick={() => setLines((prev) => [...prev, newLine()])}>
                <Plus className="h-3.5 w-3.5" /> Add line
              </Button>
            </div>
            <div className="space-y-2">
              {lines.map((line, index) => (
                <div key={line.key} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-[1fr_90px_110px_100px_36px]">
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">Item {index + 1}</label>
                    <Select value={line.itemId} onChange={(e) => selectItem(line.key, e.target.value)}>
                      <option value="">Select item</option>
                      {meta.data?.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.code})</option>)}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">Qty</label>
                    <Input type="number" min="0" step="0.01" value={line.qty} onChange={(e) => updateLine(line.key, { qty: e.target.value })} placeholder="0" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">Unit price</label>
                    <Input type="number" min="0" step="0.01" value={line.unitPrice} onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })} placeholder="0" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">Amount</label>
                    <div className="flex h-[42px] items-center justify-end rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700">
                      {MONEY((Number(line.qty) || 0) * (Number(line.unitPrice) || 0))}
                    </div>
                  </div>
                  <div className="flex items-end">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                      onClick={() => setLines((prev) => (prev.length === 1 ? [newLine()] : prev.filter((l) => l.key !== line.key)))}
                      title="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Detail */}
      <Modal
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={detail.data?.receipt.refNo ?? "Receipt"}
        description={detail.data ? `${detail.data.receipt.supplierName ?? "No supplier"} · ${detail.data.receipt.storeName}` : undefined}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDetailId(null)}>Close</Button>
            <Button onClick={downloadPdf} disabled={!detail.data}>
              <FileDown className="h-4 w-4" /> Download PDF
            </Button>
          </>
        }
      >
        {detail.isLoading && <div className="py-12 text-center"><Spinner className="mx-auto" /></div>}
        {detail.data && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-4">
              <Info label="Received date" value={DATE_FORMAT(detail.data.receipt.receivedDate)} />
              <Info label="Challan" value={detail.data.receipt.challanNo ?? "—"} />
              <Info label="Invoice" value={detail.data.receipt.invoiceNo ?? "—"} />
              <Info label="Total value" value={MONEY(detail.data.receipt.totalValue)} />
            </div>
            {detail.data.receipt.remarks && <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">{detail.data.receipt.remarks}</p>}
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full">
                <thead>
                  <tr className="table-head">
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.data.receipt.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="table-cell px-3">
                        <p className="text-xs font-bold text-slate-800">{l.itemName}</p>
                        <p className="text-[10px] text-slate-400">{l.itemCode}</p>
                      </td>
                      <td className="table-cell px-3 text-xs">{l.unit}</td>
                      <td className="table-cell px-3 text-right text-xs font-semibold">{NUM(l.qty)}</td>
                      <td className="table-cell px-3 text-right text-xs">{MONEY(l.unitPrice)}</td>
                      <td className="table-cell px-3 text-right text-xs font-bold">{MONEY(l.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-brand-50 px-4 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-700">Total</span>
              <span className="font-display text-lg font-bold text-brand-900">{MONEY(detail.data.receipt.totalValue)}</span>
            </div>
            <p className="text-[10px] text-slate-400">Recorded by {detail.data.receipt.createdByName ?? "—"} on {DATE_FORMAT(detail.data.receipt.createdAt)}</p>
          </div>
        )}
      </Modal>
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
