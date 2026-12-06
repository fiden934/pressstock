import { useDeferredValue, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Barcode,
  Boxes,
  Pencil,
  Plus,
  Printer,
  SlidersHorizontal,
} from "lucide-react";
import QRCode from "qrcode";
import type { Category, Item, Paginated, StockByStore } from "@shared/types";
import { DATE_FORMAT, MONEY, NUM, UNITS } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { cn, qs } from "@/lib/utils";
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
  SearchInput,
  Select,
  Spinner,
  TableShell,
  Textarea,
  useToast,
} from "@/components/ui";

interface Meta {
  categories: Category[];
}

interface ItemDetail {
  item: Item;
  stockByStore: StockByStore[];
  recent: {
    id: string;
    movementType: string;
    qtyIn: number;
    qtyOut: number;
    referenceNo: string | null;
    remarks: string | null;
    createdAt: string;
    createdByName: string | null;
  }[];
}

const blankForm = {
  code: "",
  name: "",
  categoryId: "",
  unit: "Piece",
  reorderLevel: "0",
  unitPrice: "0",
  description: "",
  active: 1,
};

export default function Items() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("active");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [form, setForm] = useState(blankForm);
  const [saving, setSaving] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjust, setAdjust] = useState({ storeId: "", qty: "", reason: "" });
  const [adjusting, setAdjusting] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrData, setQrData] = useState("");
  const [confirmDeactivate, setConfirmDeactivate] = useState<Item | null>(null);

  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta") });
  const list = useQuery({
    queryKey: ["items", page, deferredSearch, categoryId, status],
    queryFn: () =>
      api<Paginated<Item>>(
        `/items${qs({ page, pageSize: 20, search: deferredSearch, categoryId, status })}`,
      ),
  });
  const detail = useQuery({
    queryKey: ["item", detailId],
    queryFn: () => api<ItemDetail>(`/items/${detailId}`),
    enabled: Boolean(detailId),
  });

  const item = detail.data?.item;
  const stores = useMemo(() => detail.data?.stockByStore ?? [], [detail.data]);

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["items"] }),
      qc.invalidateQueries({ queryKey: ["item"] }),
      qc.invalidateQueries({ queryKey: ["dashboard"] }),
      qc.invalidateQueries({ queryKey: ["reports"] }),
      qc.invalidateQueries({ queryKey: ["ledger"] }),
    ]);
  }

  function openCreate() {
    setEditing(null);
    setForm(blankForm);
    setFormOpen(true);
  }

  function openEdit(item: Item) {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      categoryId: item.categoryId ?? "",
      unit: item.unit,
      reorderLevel: String(item.reorderLevel),
      unitPrice: String(item.unitPrice),
      description: item.description ?? "",
      active: item.active,
    });
    setFormOpen(true);
  }

  async function submitForm() {
    if (!form.name.trim()) return toast("Enter an item name.", "error");
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim() || undefined,
        name: form.name.trim(),
        categoryId: form.categoryId || null,
        unit: form.unit,
        reorderLevel: Number(form.reorderLevel) || 0,
        unitPrice: Number(form.unitPrice) || 0,
        description: form.description.trim() || null,
        active: form.active,
      };
      if (editing) {
        await api(`/items/${editing.id}`, { method: "PATCH", json: payload });
        toast("Item updated.");
      } else {
        await api("/items", { method: "POST", json: payload });
        toast("Item added to the master.");
      }
      setFormOpen(false);
      await refresh();
      if (editing) await qc.invalidateQueries({ queryKey: ["item", editing.id] });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the item.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function submitAdjustment() {
    if (!item) return;
    const qty = Number(adjust.qty);
    if (!qty) return toast("Enter a non-zero quantity. Use a negative value to reduce stock.", "error");
    if (adjust.reason.trim().length < 3) return toast("Enter a reason for the adjustment.", "error");
    setAdjusting(true);
    try {
      await api(`/items/${item.id}/adjust`, {
        method: "POST",
        json: { storeId: adjust.storeId, qty, reason: adjust.reason.trim() },
      });
      toast("Stock adjustment posted to the ledger.");
      setAdjustOpen(false);
      setAdjust({ storeId: "", qty: "", reason: "" });
      await refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not post the adjustment.", "error");
    } finally {
      setAdjusting(false);
    }
  }

  async function toggleActive(target: Item) {
    try {
      await api(`/items/${target.id}`, { method: "PATCH", json: { active: target.active ? 0 : 1 } });
      toast(target.active ? "Item deactivated." : "Item reactivated.");
      setConfirmDeactivate(null);
      await refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update the item.", "error");
    }
  }

  async function showQr(target: Item) {
    const payload = JSON.stringify({ code: target.code, name: target.name, id: target.id });
    const dataUrl = await QRCode.toDataURL(payload, { margin: 1, width: 320, color: { dark: "#123a35", light: "#ffffff" } });
    setQrData(dataUrl);
    setQrOpen(true);
  }

  function printQr() {
    if (!item) return;
    const w = window.open("", "_blank", "width=440,height=560");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>${item.code} label</title>
      <style>
        body{font-family:Arial,sans-serif;margin:0;padding:24px;display:flex;align-items:center;justify-content:center;min-height:90vh}
        .label{border:1px solid #cbd5e1;border-radius:12px;padding:18px;width:300px;text-align:center}
        .gov{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:#64748b;font-weight:700}
        h1{font-size:15px;margin:8px 0 2px;color:#0f172a}
        p{font-size:10px;color:#475569;margin:2px 0}
        img{width:180px;height:180px;margin:10px auto;display:block}
        .code{font-family:monospace;font-size:13px;font-weight:700;color:#123a35;margin-top:6px}
      </style></head><body>
      <div class="label">
        <div class="gov">Government of Assam · PressStock</div>
        <h1>${item.name.replace(/</g, "&lt;")}</h1>
        <p>${item.categoryName ?? "Uncategorised"} · ${item.unit}</p>
        <img src="${qrData}" alt="QR code" />
        <div class="code">${item.code}</div>
        <p>Scan to identify this item in the store</p>
      </div></body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  }

  const rows = list.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Inventory"
        title="Items & stock"
        description="Item master with live balances across stores, reorder levels and full movement history."
        actions={
          can.manageMaster ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add item
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_170px]">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by item name or code…" />
          <Select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {meta.data?.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="active">Active items</option>
            <option value="inactive">Inactive items</option>
            <option value="all">All items</option>
          </Select>
        </div>
      </Card>

      {list.error && <ErrorNotice message={list.error instanceof Error ? list.error.message : "Could not load items."} onRetry={() => void list.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3 text-right">Reorder</th>
              <th className="px-4 py-3 text-right">Unit price</th>
              <th className="px-4 py-3 text-right">Stock value</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && (
              <tr><td colSpan={8} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>
            )}
            {!list.isLoading && rows.length === 0 && (
              <EmptyRow colSpan={8} title="No items found" message="Try a different search, category or status." />
            )}
            {rows.map((row) => {
              const stock = Number(row.totalStock ?? 0);
              const low = stock <= Number(row.reorderLevel);
              const out = stock <= 0;
              return (
                <tr key={row.id} className="transition hover:bg-slate-50/70">
                  <td className="table-cell px-4">
                    <button type="button" onClick={() => setDetailId(row.id)} className="text-left">
                      <p className="font-bold text-slate-800 hover:text-brand-700">{row.name}</p>
                      <p className="text-[11px] text-slate-400">{row.code} · {row.unit}</p>
                    </button>
                  </td>
                  <td className="table-cell px-4 text-xs text-slate-500">{row.categoryName ?? "—"}</td>
                  <td className="table-cell px-4 text-right font-bold text-slate-800">{NUM(stock)}</td>
                  <td className="table-cell px-4 text-right text-xs text-slate-500">{NUM(row.reorderLevel)}</td>
                  <td className="table-cell px-4 text-right text-xs text-slate-600">{MONEY(row.unitPrice)}</td>
                  <td className="table-cell px-4 text-right text-xs font-semibold text-slate-700">{MONEY(stock * Number(row.unitPrice))}</td>
                  <td className="table-cell px-4">
                    {row.active ? (
                      <Badge tone={out ? "red" : low ? "amber" : "green"}>{out ? "Out of stock" : low ? "Low stock" : "In stock"}</Badge>
                    ) : (
                      <Badge tone="slate">Inactive</Badge>
                    )}
                  </td>
                  <td className="table-cell px-4 text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="secondary" onClick={() => setDetailId(row.id)}>
                        View
                      </Button>
                      {can.manageMaster && (
                        <Button size="icon" variant="ghost" onClick={() => openEdit(row)} title="Edit item">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.data && (
          <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onChange={setPage} />
        )}
      </TableShell>

      {/* Item detail */}
      <Modal
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={item?.name ?? "Item"}
        description={item ? `${item.code} · ${item.categoryName ?? "Uncategorised"} · ${item.unit}` : undefined}
        size="lg"
        footer={
          item ? (
            <>
              <Button variant="secondary" onClick={() => void showQr(item)}>
                <Barcode className="h-4 w-4" /> QR label
              </Button>
              {can.adjustStock && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAdjust({ storeId: stores[0]?.storeId ?? "", qty: "", reason: "" });
                    setAdjustOpen(true);
                  }}
                >
                  <SlidersHorizontal className="h-4 w-4" /> Adjust stock
                </Button>
              )}
              {can.manageMaster && (
                <Button
                  variant={item.active ? "danger" : "primary"}
                  onClick={() => setConfirmDeactivate(item)}
                >
                  {item.active ? "Deactivate" : "Reactivate"}
                </Button>
              )}
              {can.manageMaster && (
                <Button onClick={() => openEdit(item)}>
                  <Pencil className="h-4 w-4" /> Edit item
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {detail.isLoading && <div className="py-12 text-center"><Spinner className="mx-auto" /></div>}
        {detail.error && <ErrorNotice message="Could not load item details." />}
        {item && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-4">
              <Metric label="Total stock" value={`${NUM(item.totalStock ?? 0)} ${item.unit}`} />
              <Metric label="Reorder level" value={NUM(item.reorderLevel)} />
              <Metric label="Unit price" value={MONEY(item.unitPrice)} />
              <Metric label="Stock value" value={MONEY(Number(item.totalStock ?? 0) * Number(item.unitPrice))} />
            </div>

            {item.description && <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">{item.description}</p>}

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Balance by store</h4>
              <div className="grid gap-2 sm:grid-cols-3">
                {stores.map((s) => (
                  <div key={s.storeId} className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5">
                    <div>
                      <p className="text-[11px] font-bold text-slate-700">{s.storeName}</p>
                      <p className="text-[10px] text-slate-400">Store balance</p>
                    </div>
                    <span className={cn("font-display text-sm font-bold", Number(s.qty) <= 0 ? "text-rose-600" : "text-slate-900")}>
                      {NUM(s.qty)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Recent movements</h4>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full">
                  <thead>
                    <tr className="table-head">
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2 text-right">In</th>
                      <th className="px-3 py-2 text-right">Out</th>
                      <th className="px-3 py-2">Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data?.recent.length === 0 && <EmptyRow colSpan={5} title="No movements yet" />}
                    {detail.data?.recent.map((r) => (
                      <tr key={r.id}>
                        <td className="table-cell px-3 text-[11px]">{DATE_FORMAT(r.createdAt)}</td>
                        <td className="table-cell px-3 text-[11px] capitalize">{r.movementType.replace(/_/g, " ")}</td>
                        <td className="table-cell px-3 text-right text-[11px] text-emerald-700">{Number(r.qtyIn) ? `+${NUM(r.qtyIn)}` : "—"}</td>
                        <td className="table-cell px-3 text-right text-[11px] text-rose-600">{Number(r.qtyOut) ? `−${NUM(r.qtyOut)}` : "—"}</td>
                        <td className="table-cell px-3 text-[11px] text-slate-500">{r.referenceNo ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / edit */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit item" : "Add item"}
        description="Item master details used across receipts, indents and reports."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submitForm} loading={saving}>{editing ? "Save changes" : "Add item"}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Item code" hint="Leave blank to auto-generate">
            <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. PAP-A4-75" />
          </Field>
          <Field label="Item name" required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="A4 Copier Paper 75 GSM" />
          </Field>
          <Field label="Category">
            <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Uncategorised</option>
              {meta.data?.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Unit">
            <Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
          <Field label="Reorder level" hint="Alert when total stock reaches this level">
            <Input type="number" min="0" step="0.01" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
          </Field>
          <Field label="Unit price (₹)">
            <Input type="number" min="0" step="0.01" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional notes about this item" />
          </Field>
          {editing && (
            <Field label="Status">
              <Select value={String(form.active)} onChange={(e) => setForm({ ...form, active: Number(e.target.value) })}>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </Select>
            </Field>
          )}
        </div>
      </Modal>

      {/* Adjustment */}
      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Post stock adjustment"
        description="Use for stock verification, damage, or opening-balance corrections. This is written to the audit trail."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustOpen(false)} disabled={adjusting}>Cancel</Button>
            <Button onClick={submitAdjustment} loading={adjusting}>Post adjustment</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Store" required>
            <Select value={adjust.storeId} onChange={(e) => setAdjust({ ...adjust, storeId: e.target.value })}>
              {stores.map((s) => <option key={s.storeId} value={s.storeId}>{s.storeName} · {NUM(s.qty)} {item?.unit}</option>)}
            </Select>
          </Field>
          <Field label="Quantity" hint="Positive adds stock, negative reduces stock" required>
            <Input type="number" step="0.01" value={adjust.qty} onChange={(e) => setAdjust({ ...adjust, qty: e.target.value })} placeholder="e.g. -10" />
          </Field>
          <Field label="Reason" required>
            <Textarea value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} placeholder="Stock verification: 10 reams damaged by dampness" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={() => confirmDeactivate && void toggleActive(confirmDeactivate)}
        title={confirmDeactivate?.active ? "Deactivate item?" : "Reactivate item?"}
        message={
          confirmDeactivate?.active
            ? `"${confirmDeactivate.name}" will no longer appear in receipts and indents. Historical ledger entries are preserved.`
            : `"${confirmDeactivate?.name}" will become available for new receipts and indents again.`
        }
        confirmLabel={confirmDeactivate?.active ? "Deactivate" : "Reactivate"}
        tone={confirmDeactivate?.active ? "danger" : "primary"}
      />

      {/* QR label */}
      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Item QR label" description="Print and affix to the shelf or bin for quick identification." size="sm"
        footer={<><Button variant="secondary" onClick={() => setQrOpen(false)}>Close</Button><Button onClick={printQr}><Printer className="h-4 w-4" /> Print label</Button></>}>
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 p-5 text-center">
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Government of Assam · PressStock</p>
          <p className="text-sm font-bold text-slate-900">{item?.name}</p>
          <p className="text-[10px] text-slate-500">{item?.categoryName ?? "Uncategorised"} · {item?.unit}</p>
          {qrData && <img src={qrData} alt="Item QR code" className="h-44 w-44" />}
          <p className="font-mono text-sm font-bold text-brand-800">{item?.code}</p>
        </div>
      </Modal>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className="mt-1 font-display text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}
