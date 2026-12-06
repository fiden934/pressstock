import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Database, Landmark, Pencil, Plus, Truck, Tags } from "lucide-react";
import type { Category, Department, Store, Supplier } from "@shared/types";
import { MONEY, NUM } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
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
  Select,
  Spinner,
  TableShell,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";

type Tab = "stores" | "categories" | "departments" | "suppliers";

interface StoreRow extends Store {
  itemCount: number;
  stockValue: number;
}
interface CategoryRow extends Category {
  itemCount: number;
}
interface DepartmentRow extends Department {
  indentCount: number;
}
interface SupplierRow extends Supplier {
  receiptCount: number;
  totalSupplied: number;
}

const tabs: { value: Tab; label: string; icon: typeof Database }[] = [
  { value: "stores", label: "Stores", icon: Building2 },
  { value: "categories", label: "Categories", icon: Tags },
  { value: "departments", label: "Departments", icon: Landmark },
  { value: "suppliers", label: "Suppliers", icon: Truck },
];

const emptyForms = {
  stores: { code: "", name: "", location: "", active: 1 },
  categories: { name: "", description: "" },
  departments: { code: "", name: "", contact: "" },
  suppliers: { name: "", contact: "", address: "", active: 1 },
};

export default function MasterData() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("stores");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string | number>>(emptyForms.stores);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["master", tab],
    queryFn: () =>
      api<{
        data: StoreRow[] | CategoryRow[] | DepartmentRow[] | SupplierRow[];
      }>(`/${tab}`),
  });

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyForms[tab] });
    setOpen(true);
  }

  function openEdit(row: StoreRow | CategoryRow | DepartmentRow | SupplierRow) {
    setEditingId(row.id);
    if (tab === "stores") {
      const r = row as StoreRow;
      setForm({ code: r.code, name: r.name, location: r.location ?? "", active: r.active });
    } else if (tab === "categories") {
      const r = row as CategoryRow;
      setForm({ name: r.name, description: r.description ?? "" });
    } else if (tab === "departments") {
      const r = row as DepartmentRow;
      setForm({ code: r.code ?? "", name: r.name, contact: r.contact ?? "" });
    } else {
      const r = row as SupplierRow;
      setForm({ name: r.name, contact: r.contact ?? "", address: r.address ?? "", active: r.active });
    }
    setOpen(true);
  }

  async function submit() {
    if (!String(form.name ?? "").trim()) return toast("Enter a name.", "error");
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      if ("active" in payload) payload.active = Number(payload.active);
      if (editingId) {
        await api(`/${tab}/${editingId}`, { method: "PATCH", json: payload });
        toast("Record updated.");
      } else {
        await api(`/${tab}`, { method: "POST", json: payload });
        toast("Record added.");
      }
      setOpen(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["master"] }),
        qc.invalidateQueries({ queryKey: ["meta"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the record.", "error");
    } finally {
      setSaving(false);
    }
  }

  const rows = query.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Master data"
        description="Stores, item categories, recipient departments and suppliers used across the store register."
        actions={
          can.manageMaster ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add {tab === "categories" ? "category" : tab.slice(0, -1)}
            </Button>
          ) : undefined
        }
      />

      <Tabs value={tab} onChange={(t) => setTab(t)} options={tabs.map((t) => ({ value: t.value, label: t.label }))} />

      {!can.manageMaster && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-medium text-sky-800">
          You have read-only access to master data. Only an administrator can add or edit these records.
        </div>
      )}

      {query.error && <ErrorNotice message="Could not load master data." onRetry={() => void query.refetch()} />}

      <TableShell>
        {tab === "stores" && (
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="table-head">
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3 text-right">Items</th>
                <th className="px-4 py-3 text-right">Stock value</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && <tr><td colSpan={7} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
              {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={7} title="No stores" message="Add a store to begin." />}
              {(rows as StoreRow[]).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="table-cell px-4 text-xs font-bold text-slate-800">{r.name}</td>
                  <td className="table-cell px-4 font-mono text-[11px] text-slate-500">{r.code}</td>
                  <td className="table-cell px-4 text-xs text-slate-500">{r.location ?? "—"}</td>
                  <td className="table-cell px-4 text-right text-xs">{NUM(r.itemCount)}</td>
                  <td className="table-cell px-4 text-right text-xs font-semibold">{MONEY(r.stockValue)}</td>
                  <td className="table-cell px-4"><Badge tone={r.active ? "green" : "slate"}>{r.active ? "Active" : "Inactive"}</Badge></td>
                  <td className="table-cell px-4 text-right">
                    {can.manageMaster && <Button size="sm" variant="secondary" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "categories" && (
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="table-head">
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Items</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && <tr><td colSpan={4} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
              {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={4} title="No categories" message="Add a category to group items." />}
              {(rows as CategoryRow[]).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="table-cell px-4 text-xs font-bold text-slate-800">{r.name}</td>
                  <td className="table-cell px-4 text-xs text-slate-500">{r.description ?? "—"}</td>
                  <td className="table-cell px-4 text-right text-xs">{NUM(r.itemCount)}</td>
                  <td className="table-cell px-4 text-right">
                    {can.manageMaster && <Button size="sm" variant="secondary" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "departments" && (
          <table className="w-full min-w-[680px]">
            <thead>
              <tr className="table-head">
                <th className="px-4 py-3">Department / office</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3 text-right">Indents</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && <tr><td colSpan={5} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
              {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={5} title="No departments" message="Add a recipient department." />}
              {(rows as DepartmentRow[]).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="table-cell px-4 text-xs font-bold text-slate-800">{r.name}</td>
                  <td className="table-cell px-4 font-mono text-[11px] text-slate-500">{r.code ?? "—"}</td>
                  <td className="table-cell px-4 text-xs text-slate-500">{r.contact ?? "—"}</td>
                  <td className="table-cell px-4 text-right text-xs">{NUM(r.indentCount)}</td>
                  <td className="table-cell px-4 text-right">
                    {can.manageMaster && <Button size="sm" variant="secondary" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "suppliers" && (
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="table-head">
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-right">Receipts</th>
                <th className="px-4 py-3 text-right">Total supplied</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && <tr><td colSpan={7} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
              {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={7} title="No suppliers" message="Add a supplier to record receipts." />}
              {(rows as SupplierRow[]).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="table-cell px-4 text-xs font-bold text-slate-800">{r.name}</td>
                  <td className="table-cell px-4 text-xs text-slate-500">{r.contact ?? "—"}</td>
                  <td className="table-cell px-4 text-xs text-slate-500">{r.address ?? "—"}</td>
                  <td className="table-cell px-4 text-right text-xs">{NUM(r.receiptCount)}</td>
                  <td className="table-cell px-4 text-right text-xs font-semibold">{MONEY(r.totalSupplied)}</td>
                  <td className="table-cell px-4"><Badge tone={r.active ? "green" : "slate"}>{r.active ? "Active" : "Inactive"}</Badge></td>
                  <td className="table-cell px-4 text-right">
                    {can.manageMaster && <Button size="sm" variant="secondary" onClick={() => openEdit(r)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableShell>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`${editingId ? "Edit" : "Add"} ${tab === "categories" ? "category" : tab.slice(0, -1)}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submit} loading={saving}>{editingId ? "Save changes" : "Add record"}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {tab === "stores" && (
            <>
              <Field label="Store code" required><Input value={String(form.code ?? "")} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="e.g. CEN" /></Field>
              <Field label="Store name" required><Input value={String(form.name ?? "")} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Central Store — Guwahati" /></Field>
              <Field label="Location"><Textarea value={String(form.location ?? "")} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
              <Field label="Status"><Select value={String(form.active ?? 1)} onChange={(e) => setForm({ ...form, active: Number(e.target.value) })}><option value="1">Active</option><option value="0">Inactive</option></Select></Field>
            </>
          )}
          {tab === "categories" && (
            <>
              <Field label="Category name" required><Input value={String(form.name ?? "")} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Paper & Boards" /></Field>
              <Field label="Description"><Textarea value={String(form.description ?? "")} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            </>
          )}
          {tab === "departments" && (
            <>
              <Field label="Department code"><Input value={String(form.code ?? "")} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="e.g. FIN" /></Field>
              <Field label="Department name" required><Input value={String(form.name ?? "")} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Finance Department" /></Field>
              <Field label="Contact"><Input value={String(form.contact ?? "")} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="email or phone" /></Field>
            </>
          )}
          {tab === "suppliers" && (
            <>
              <Field label="Supplier name" required><Input value={String(form.name ?? "")} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Contact"><Input value={String(form.contact ?? "")} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
              <Field label="Address"><Textarea value={String(form.address ?? "")} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
              <Field label="Status"><Select value={String(form.active ?? 1)} onChange={(e) => setForm({ ...form, active: Number(e.target.value) })}><option value="1">Active</option><option value="0">Inactive</option></Select></Field>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
