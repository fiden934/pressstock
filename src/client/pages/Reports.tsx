import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  FileDown,
  FileText,
  PackageSearch,
  TrendingDown,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  Category,
  ConsumptionReportRow,
  Department,
  Item,
  StockReportRow,
  Store,
} from "@shared/types";
import {
  DATE_FORMAT,
  INDENT_STATUS_LABELS,
  MONEY,
  MOVEMENT_LABELS,
  NUM,
} from "@shared/constants";
import { api } from "@/lib/api";
import { exportCsv, exportPdf } from "@/lib/export";
import { daysAgoInput, qs, todayInput } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyRow,
  ErrorNotice,
  Field,
  Input,
  PageHeader,
  SearchInput,
  Select,
  Spinner,
  StatCard,
  TableShell,
  Tabs,
  useToast,
} from "@/components/ui";

type Tab = "stock" | "consumption" | "item-ledger" | "pending";

interface Meta {
  stores: Store[];
  categories: Category[];
  departments: Department[];
  items: (Pick<Item, "id" | "code" | "name" | "unit" | "unitPrice"> & { categoryName: string | null })[];
}

interface StockResponse {
  data: StockReportRow[];
  stores: { id: string; name: string; code: string }[];
  summary: { items: number; lowStock: number; outOfStock: number; totalValue: number; generatedAt: string };
}

interface ItemLedgerEntry {
  id: string;
  storeName: string;
  movementType: keyof typeof MOVEMENT_LABELS;
  qtyIn: number;
  qtyOut: number;
  balance: number;
  referenceNo: string | null;
  remarks: string | null;
  createdByName: string | null;
  createdAt: string;
}

interface ItemLedgerResponse {
  item: { id: string; code: string; name: string; unit: string; reorderLevel: number; unitPrice: number; categoryName: string | null };
  data: ItemLedgerEntry[];
  generatedAt: string;
}

interface PendingRow {
  id: string;
  refNo: string;
  departmentName: string;
  storeName: string;
  purpose: string | null;
  priority: string;
  createdAt: string;
  ageDays: number;
  lineCount: number;
}

const tabOptions: { value: Tab; label: string }[] = [
  { value: "stock", label: "Stock position" },
  { value: "consumption", label: "Department consumption" },
  { value: "item-ledger", label: "Item ledger" },
  { value: "pending", label: "Pending approvals" },
];

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("stock");
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta") });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Insights"
        title="Reports & registers"
        description="Downloadable, print-ready stock registers and consumption reports for the Directorate and audit review."
      />

      <Tabs value={tab} onChange={setTab} options={tabOptions} />

      {tab === "stock" && <StockReport meta={meta.data} toast={toast} />}
      {tab === "consumption" && <ConsumptionReport meta={meta.data} toast={toast} />}
      {tab === "item-ledger" && <ItemLedgerReport meta={meta.data} toast={toast} />}
      {tab === "pending" && <PendingReport toast={toast} />}
    </div>
  );
}

/* ------------------------------ Stock report ----------------------------- */

function StockReport({ meta, toast }: { meta?: Meta; toast: (m: string, k?: "success" | "error" | "info") => void }) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["reports", "stock", search, categoryId, storeId],
    queryFn: () => api<StockResponse>(`/reports/stock${qs({ search, categoryId, storeId })}`),
  });

  const rows = query.data?.data ?? [];
  const stores = query.data?.stores ?? [];
  const summary = query.data?.summary;

  const exportColumns = useMemo(
    () => ["Item code", "Item", "Category", "Unit", ...stores.map((s) => s.name), "Total stock", "Reorder", "Unit price", "Stock value", "Status"],
    [stores],
  );

  function buildRows() {
    return rows.map((r) => [
      r.code,
      r.name,
      r.categoryName ?? "—",
      r.unit,
      ...stores.map((s) => NUM(r.stores[s.id] ?? 0)),
      NUM(r.totalStock),
      NUM(r.reorderLevel),
      MONEY(r.unitPrice),
      MONEY(r.stockValue),
      r.status === "out" ? "Out of stock" : r.status === "low" ? "Low stock" : "In stock",
    ]);
  }

  async function csv() {
    setExporting(true);
    try {
      exportCsv(
        `pressstock-stock-position-${new Date().toISOString().slice(0, 10)}.csv`,
        exportColumns,
        buildRows(),
      );
      toast("Stock position exported.");
    } finally {
      setExporting(false);
    }
  }

  function pdf() {
    const rightAligned: Record<number, { halign: "right" }> = {};
    stores.forEach((_, index) => {
      rightAligned[4 + index] = { halign: "right" };
    });
    [7, 8, 9, 10].forEach((index) => {
      rightAligned[index] = { halign: "right" };
    });
    exportPdf({
      title: "Stock Position Report",
      subtitle: "Item-wise balances across stores with reorder status and stock value",
      meta: [
        `Stores: ${stores.map((s) => s.name).join(", ") || "—"}`,
        `Items: ${summary?.items ?? rows.length}    Low stock: ${summary?.lowStock ?? 0}    Out of stock: ${summary?.outOfStock ?? 0}    Total value: ${MONEY(summary?.totalValue ?? 0)}`,
      ],
      columns: exportColumns,
      rows: buildRows(),
      filename: `pressstock-stock-position-${new Date().toISOString().slice(0, 10)}.pdf`,
      orientation: "landscape",
      columnStyles: rightAligned,
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Items in report" value={NUM(summary?.items ?? 0)} sub="Active item master records" icon={<Boxes className="h-5 w-5" />} tone="blue" />
        <StatCard label="Total stock value" value={MONEY(summary?.totalValue ?? 0)} sub="At current unit prices" icon={<Wallet className="h-5 w-5" />} tone="teal" />
        <StatCard label="Low stock" value={NUM(summary?.lowStock ?? 0)} sub="At or below reorder level" icon={<TrendingDown className="h-5 w-5" />} tone="amber" />
        <StatCard label="Out of stock" value={NUM(summary?.outOfStock ?? 0)} sub="No quantity in any store" icon={<PackageSearch className="h-5 w-5" />} tone="red" />
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_220px_auto]">
          <SearchInput value={search} onChange={setSearch} placeholder="Search item name or code…" />
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All categories</option>
            {meta?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
            <option value="">All stores</option>
            {meta?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Button variant="secondary" onClick={() => { setSearch(""); setCategoryId(""); setStoreId(""); }}>Clear</Button>
        </div>
      </Card>

      {query.error && <ErrorNotice message="Could not load the stock report." onRetry={() => void query.refetch()} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">
          {rows.length} items · generated {summary ? DATE_FORMAT(summary.generatedAt) : "—"}
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={csv} loading={exporting}><FileDown className="h-3.5 w-3.5" /> CSV</Button>
          <Button size="sm" onClick={pdf}><FileText className="h-3.5 w-3.5" /> PDF</Button>
        </div>
      </div>

      <TableShell>
        <table className="w-full min-w-[1000px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Unit</th>
              {stores.map((s) => <th key={s.id} className="px-4 py-3 text-right">{s.code}</th>)}
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Reorder</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading && <tr><td colSpan={7 + stores.length} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={7 + stores.length} title="No items in this report" message="Change the filters or add items to the master." />}
            {rows.map((r) => (
              <tr key={r.itemId} className="transition hover:bg-slate-50/70">
                <td className="table-cell px-4">
                  <p className="text-xs font-bold text-slate-800">{r.name}</p>
                  <p className="text-[10px] text-slate-400">{r.code}</p>
                </td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.categoryName ?? "—"}</td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.unit}</td>
                {stores.map((s) => (
                  <td key={s.id} className="table-cell px-4 text-right text-xs font-semibold text-slate-700">{NUM(r.stores[s.id] ?? 0)}</td>
                ))}
                <td className="table-cell px-4 text-right text-xs font-bold text-slate-900">{NUM(r.totalStock)}</td>
                <td className="table-cell px-4 text-right text-xs text-slate-500">{NUM(r.reorderLevel)}</td>
                <td className="table-cell px-4 text-right text-xs font-semibold text-slate-700">{MONEY(r.stockValue)}</td>
                <td className="table-cell px-4">
                  <Badge tone={r.status === "out" ? "red" : r.status === "low" ? "amber" : "green"}>
                    {r.status === "out" ? "Out of stock" : r.status === "low" ? "Low stock" : "In stock"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}

/* --------------------------- Consumption report -------------------------- */

function ConsumptionReport({ meta, toast }: { meta?: Meta; toast: (m: string, k?: "success" | "error" | "info") => void }) {
  const [from, setFrom] = useState(daysAgoInput(90));
  const [to, setTo] = useState(todayInput());
  const [departmentId, setDepartmentId] = useState("");

  const query = useQuery({
    queryKey: ["reports", "consumption", from, to, departmentId],
    queryFn: () => api<{ data: ConsumptionReportRow[]; generatedAt: string }>(`/reports/consumption${qs({ from, to, departmentId })}`),
  });
  const rows = query.data?.data ?? [];
  const totalValue = rows.reduce((s, r) => s + Number(r.value), 0);
  const totalQty = rows.reduce((s, r) => s + Number(r.qty), 0);

  const chartRows = rows.slice(0, 10).map((r) => ({
    name: r.departmentName.length > 22 ? `${r.departmentName.slice(0, 22)}…` : r.departmentName,
    value: Math.round(Number(r.value)),
  }));

  function csv() {
    exportCsv(
      `pressstock-consumption-${from}-to-${to}.csv`,
      ["Department", "Issue notes", "Quantity", "Value"],
      rows.map((r) => [r.departmentName, r.indentCount, NUM(r.qty), MONEY(r.value)]),
    );
    toast("Consumption report exported.");
  }

  function pdf() {
    exportPdf({
      title: "Department Consumption Report",
      subtitle: "Quantities and values issued to Government departments and offices",
      meta: [
        `Period: ${DATE_FORMAT(from)} to ${DATE_FORMAT(to)}`,
        `Departments: ${rows.length}    Total quantity: ${NUM(totalQty)}    Total value: ${MONEY(totalValue)}`,
      ],
      columns: ["Department", "Issue notes", "Quantity", "Value"],
      rows: rows.map((r) => [r.departmentName, r.indentCount, NUM(r.qty), MONEY(r.value)]),
      filename: `pressstock-consumption-${from}-to-${to}.pdf`,
      orientation: "portrait",
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    });
  }

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[180px_180px_1fr_auto]">
          <Field label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Department">
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All departments</option>
              {meta?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <div className="flex items-end gap-2">
            <Button variant="secondary" onClick={csv}><FileDown className="h-4 w-4" /> CSV</Button>
            <Button onClick={pdf}><FileText className="h-4 w-4" /> PDF</Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Departments served" value={NUM(rows.length)} sub="With at least one issue" icon={<ClipboardList className="h-5 w-5" />} tone="blue" />
        <StatCard label="Quantity issued" value={NUM(totalQty)} sub="Across all items and units" icon={<Boxes className="h-5 w-5" />} tone="teal" />
        <StatCard label="Value issued" value={MONEY(totalValue)} sub="At issue-note unit prices" icon={<Wallet className="h-5 w-5" />} tone="green" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Top consuming departments" subtitle="By value issued in the selected period" />
          <div className="h-[330px] px-3 pb-4 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#94a3b8" }} tickFormatter={(v) => `₹${(Number(v) / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#64748b" }} />
                <Tooltip
                  formatter={(value) => [MONEY(Number(value)), "Value"]}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
                />
                <Bar dataKey="value" fill="#2d8474" radius={[0, 6, 6, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Consumption by department" subtitle={`${DATE_FORMAT(from)} – ${DATE_FORMAT(to)}`} />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead>
                <tr className="table-head">
                  <th className="px-5 py-2.5">Department</th>
                  <th className="px-3 py-2.5 text-right">Issues</th>
                  <th className="px-3 py-2.5 text-right">Quantity</th>
                  <th className="px-5 py-2.5 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {query.isLoading && <tr><td colSpan={4} className="py-14 text-center"><Spinner className="mx-auto" /></td></tr>}
                {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={4} title="No issues in this period" message="Adjust the date range or department filter." />}
                {rows.map((r) => (
                  <tr key={r.departmentId} className="hover:bg-slate-50/60">
                    <td className="table-cell px-5 text-xs font-bold text-slate-800">{r.departmentName}</td>
                    <td className="table-cell px-3 text-right text-xs">{NUM(r.indentCount)}</td>
                    <td className="table-cell px-3 text-right text-xs">{NUM(r.qty)}</td>
                    <td className="table-cell px-5 text-right text-xs font-bold text-slate-800">{MONEY(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------------------- Item ledger report ------------------------- */

function ItemLedgerReport({ meta, toast }: { meta?: Meta; toast: (m: string, k?: "success" | "error" | "info") => void }) {
  const [itemId, setItemId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const query = useQuery({
    queryKey: ["reports", "item-ledger", itemId, storeId, from, to],
    queryFn: () => api<ItemLedgerResponse>(`/reports/item-ledger${qs({ itemId, storeId, from, to })}`),
    enabled: Boolean(itemId),
  });

  const data = query.data;
  const rows = data?.data ?? [];
  const closing = rows.length ? rows[rows.length - 1].balance : 0;

  function csv() {
    if (!data) return;
    exportCsv(
      `pressstock-item-ledger-${data.item.code}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Date", "Store", "Movement", "In", "Out", "Balance", "Reference", "Remarks", "Recorded by"],
      rows.map((r) => [
        DATE_FORMAT(r.createdAt), r.storeName, MOVEMENT_LABELS[r.movementType] ?? r.movementType,
        Number(r.qtyIn) || "", Number(r.qtyOut) || "", r.balance, r.referenceNo ?? "", r.remarks ?? "", r.createdByName ?? "",
      ]),
    );
    toast("Item ledger exported.");
  }

  function pdf() {
    if (!data) return;
    exportPdf({
      title: `Item Ledger · ${data.item.name}`,
      subtitle: `${data.item.code} · ${data.item.categoryName ?? "Uncategorised"} · ${data.item.unit}`,
      meta: [
        `Period: ${from ? DATE_FORMAT(from) : "Beginning"} to ${to ? DATE_FORMAT(to) : "Today"}    Store: ${storeId ? meta?.stores.find((s) => s.id === storeId)?.name ?? "—" : "All stores"}`,
        `Closing balance: ${NUM(closing)} ${data.item.unit}    Reorder level: ${NUM(data.item.reorderLevel)}`,
      ],
      columns: ["Date", "Store", "Movement", "In", "Out", "Balance", "Reference", "By"],
      rows: rows.map((r) => [
        DATE_FORMAT(r.createdAt), r.storeName, MOVEMENT_LABELS[r.movementType] ?? r.movementType,
        Number(r.qtyIn) ? NUM(r.qtyIn) : "—", Number(r.qtyOut) ? NUM(r.qtyOut) : "—",
        NUM(r.balance), r.referenceNo ?? "—", r.createdByName ?? "—",
      ]),
      filename: `pressstock-item-ledger-${data.item.code}-${new Date().toISOString().slice(0, 10)}.pdf`,
      orientation: "landscape",
      columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
    });
  }

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_160px_160px_auto]">
          <Field label="Item">
            <Select value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">Select an item</option>
              {meta?.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.code})</option>)}
            </Select>
          </Field>
          <Field label="Store">
            <Select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              <option value="">All stores</option>
              {meta?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex items-end gap-2">
            <Button variant="secondary" onClick={csv} disabled={!data}><FileDown className="h-4 w-4" /> CSV</Button>
            <Button onClick={pdf} disabled={!data}><FileText className="h-4 w-4" /> PDF</Button>
          </div>
        </div>
      </Card>

      {!itemId && (
        <Card className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <div className="rounded-2xl bg-brand-50 p-3 text-brand-600"><PackageSearch className="h-6 w-6" /></div>
          <p className="text-sm font-bold text-slate-700">Select an item to view its ledger</p>
          <p className="max-w-sm text-xs text-slate-500">The item ledger shows every movement with a running balance — useful for stock verification and audit.</p>
        </Card>
      )}

      {itemId && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Closing balance" value={`${NUM(closing)} ${data?.item.unit ?? ""}`} sub="As at the last entry" icon={<Boxes className="h-5 w-5" />} tone="teal" />
            <StatCard label="Entries" value={NUM(rows.length)} sub="In the selected period" icon={<ClipboardList className="h-5 w-5" />} tone="blue" />
            <StatCard label="Reorder level" value={NUM(data?.item.reorderLevel ?? 0)} sub={data?.item.categoryName ?? "Item master"} icon={<TrendingDown className="h-5 w-5" />} tone="amber" />
          </div>

          <TableShell>
            <table className="w-full min-w-[900px]">
              <thead>
                <tr className="table-head">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-4 py-3">Movement</th>
                  <th className="px-4 py-3 text-right">In</th>
                  <th className="px-4 py-3 text-right">Out</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Recorded by</th>
                </tr>
              </thead>
              <tbody>
                {query.isLoading && <tr><td colSpan={8} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
                {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={8} title="No movements" message="This item has no ledger entries in the selected period." />}
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="table-cell whitespace-nowrap px-4 text-xs text-slate-500">{DATE_FORMAT(r.createdAt)}</td>
                    <td className="table-cell px-4 text-xs text-slate-600">{r.storeName}</td>
                    <td className="table-cell px-4 text-xs font-semibold text-slate-700">{MOVEMENT_LABELS[r.movementType] ?? r.movementType}</td>
                    <td className="table-cell px-4 text-right text-xs font-bold text-emerald-700">{Number(r.qtyIn) ? `+${NUM(r.qtyIn)}` : "—"}</td>
                    <td className="table-cell px-4 text-right text-xs font-bold text-rose-600">{Number(r.qtyOut) ? `−${NUM(r.qtyOut)}` : "—"}</td>
                    <td className="table-cell px-4 text-right text-xs font-bold text-slate-900">{NUM(r.balance)}</td>
                    <td className="table-cell px-4 font-mono text-[10px] text-brand-700">{r.referenceNo ?? "—"}</td>
                    <td className="table-cell px-4 text-xs text-slate-500">{r.createdByName ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </>
      )}
    </div>
  );
}

/* ----------------------------- Pending report ---------------------------- */

function PendingReport({ toast }: { toast: (m: string, k?: "success" | "error" | "info") => void }) {
  const query = useQuery({
    queryKey: ["reports", "pending"],
    queryFn: () => api<{ data: PendingRow[]; generatedAt: string }>("/reports/pending"),
  });
  const rows = query.data?.data ?? [];

  function csv() {
    exportCsv(
      `pressstock-pending-approvals-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Reference", "Department", "Store", "Purpose", "Priority", "Age (days)", "Items"],
      rows.map((r) => [r.refNo, r.departmentName, r.storeName, r.purpose ?? "", r.priority, r.ageDays, r.lineCount]),
    );
    toast("Pending approvals exported.");
  }

  function pdf() {
    exportPdf({
      title: "Pending Indent Approvals",
      subtitle: "Indents awaiting action by an approving officer — oldest first",
      meta: [`Pending indents: ${rows.length}`, `Generated: ${DATE_FORMAT(query.data?.generatedAt ?? new Date().toISOString())}`],
      columns: ["Reference", "Department", "Store", "Purpose", "Priority", "Age (days)", "Items"],
      rows: rows.map((r) => [r.refNo, r.departmentName, r.storeName, r.purpose ?? "—", r.priority, r.ageDays, r.lineCount]),
      filename: `pressstock-pending-approvals-${new Date().toISOString().slice(0, 10)}.pdf`,
      orientation: "landscape",
      columnStyles: { 5: { halign: "right" }, 6: { halign: "right" } },
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">{rows.length} indents awaiting approval</p>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={csv}><FileDown className="h-3.5 w-3.5" /> CSV</Button>
          <Button size="sm" onClick={pdf}><FileText className="h-3.5 w-3.5" /> PDF</Button>
        </div>
      </div>

      <TableShell>
        <table className="w-full min-w-[850px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Store</th>
              <th className="px-4 py-3">Purpose</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3 text-right">Age</th>
              <th className="px-4 py-3 text-right">Items</th>
              <th className="px-4 py-3 text-right">Open</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading && <tr><td colSpan={8} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={8} title="No pending approvals" message="All indents have been acted upon." />}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className="table-cell px-4 font-mono text-[11px] font-bold text-brand-700">{r.refNo}</td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.departmentName}</td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.storeName}</td>
                <td className="table-cell px-4"><p className="max-w-[260px] truncate text-xs text-slate-600">{r.purpose ?? "—"}</p></td>
                <td className="table-cell px-4"><Badge tone={r.priority === "urgent" ? "red" : "slate"}>{r.priority === "urgent" ? "Urgent" : "Normal"}</Badge></td>
                <td className="table-cell px-4 text-right text-xs font-bold text-slate-700">{NUM(r.ageDays)} d</td>
                <td className="table-cell px-4 text-right text-xs">{NUM(r.lineCount)}</td>
                <td className="table-cell px-4 text-right">
                  <Link to={`/indents?focus=${r.id}`}>
                    <Button size="sm" variant="secondary">Review</Button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
