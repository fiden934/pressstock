import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, BookOpen, FileDown, FileText } from "lucide-react";
import type { Item, LedgerEntry, Paginated, Store } from "@shared/types";
import { DATE_FORMAT, MOVEMENT_LABELS, NUM } from "@shared/constants";
import { api } from "@/lib/api";
import { exportCsv, exportPdf } from "@/lib/export";
import { qs } from "@/lib/utils";
import {
  Button,
  Card,
  EmptyRow,
  ErrorNotice,
  Input,
  MovementPill,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Spinner,
  TableShell,
  useToast,
} from "@/components/ui";

interface Meta {
  stores: Store[];
  items: (Pick<Item, "id" | "code" | "name" | "unit"> & { categoryName: string | null })[];
}

const movementOptions = Object.entries(MOVEMENT_LABELS).map(([value, label]) => ({ value, label }));

export default function Ledger() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [itemId, setItemId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [movementType, setMovementType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exporting, setExporting] = useState(false);

  const meta = useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta") });
  const filters = useMemo(
    () => ({ search: deferredSearch, itemId, storeId, movementType, from, to }),
    [deferredSearch, itemId, storeId, movementType, from, to],
  );
  const list = useQuery({
    queryKey: ["ledger", page, filters],
    queryFn: () => api<Paginated<LedgerEntry>>(`/ledger${qs({ page, pageSize: 25, ...filters })}`),
  });

  const rows = list.data?.data ?? [];
  const totals = rows.reduce(
    (acc, r) => {
      acc.in += Number(r.qtyIn);
      acc.out += Number(r.qtyOut);
      return acc;
    },
    { in: 0, out: 0 },
  );

  async function fetchAll(): Promise<LedgerEntry[]> {
    const res = await api<Paginated<LedgerEntry>>(`/ledger${qs({ export: 1, ...filters })}`);
    return res.data;
  }

  async function downloadCsv() {
    setExporting(true);
    try {
      const data = await fetchAll();
      exportCsv(
        `pressstock-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Date", "Item code", "Item", "Store", "Movement", "Qty in", "Qty out", "Unit price", "Reference", "Department / party", "Remarks", "Recorded by"],
        data.map((r) => [
          DATE_FORMAT(r.createdAt),
          r.itemCode,
          r.itemName,
          r.storeName,
          MOVEMENT_LABELS[r.movementType] ?? r.movementType,
          Number(r.qtyIn) || "",
          Number(r.qtyOut) || "",
          Number(r.unitPrice) || "",
          r.referenceNo ?? "",
          r.departmentName ?? r.counterpartyStoreName ?? "",
          r.remarks ?? "",
          r.createdByName ?? "",
        ]),
      );
      toast(`${data.length} ledger entries exported.`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not export the ledger.", "error");
    } finally {
      setExporting(false);
    }
  }

  async function downloadPdf() {
    setExporting(true);
    try {
      const data = await fetchAll();
      exportPdf({
        title: "Stock Ledger",
        subtitle: "Append-only record of all receipts, issues, transfers and adjustments",
        meta: [
          `Filters: ${itemId ? meta.data?.items.find((i) => i.id === itemId)?.name ?? "Item" : "All items"} · ${storeId ? meta.data?.stores.find((s) => s.id === storeId)?.name ?? "Store" : "All stores"} · ${movementType ? MOVEMENT_LABELS[movementType as keyof typeof MOVEMENT_LABELS] : "All movements"}`,
          `Period: ${from || "Beginning"} to ${to || "Today"}    Entries: ${data.length}`,
        ],
        columns: ["Date", "Item", "Store", "Movement", "In", "Out", "Reference", "Party", "By"],
        rows: data.map((r) => [
          DATE_FORMAT(r.createdAt),
          `${r.itemName} (${r.itemCode})`,
          r.storeName,
          MOVEMENT_LABELS[r.movementType] ?? r.movementType,
          Number(r.qtyIn) ? NUM(r.qtyIn) : "—",
          Number(r.qtyOut) ? NUM(r.qtyOut) : "—",
          r.referenceNo ?? "—",
          r.departmentName ?? r.counterpartyStoreName ?? "—",
          r.createdByName ?? "—",
        ]),
        filename: `pressstock-ledger-${new Date().toISOString().slice(0, 10)}.pdf`,
        orientation: "landscape",
        columnStyles: { 4: { halign: "right" }, 5: { halign: "right" } },
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not export the ledger.", "error");
    } finally {
      setExporting(false);
    }
  }

  function reset() {
    setSearch("");
    setItemId("");
    setStoreId("");
    setMovementType("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Inventory"
        title="Stock ledger"
        description="Every movement is appended to one immutable ledger. Balances are derived from this register — corrections are posted as adjustments, never by editing history."
        actions={
          <>
            <Button variant="secondary" onClick={downloadCsv} loading={exporting}>
              <FileDown className="h-4 w-4" /> CSV
            </Button>
            <Button onClick={downloadPdf} loading={exporting}>
              <FileText className="h-4 w-4" /> PDF
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-3">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search item, reference or remarks…" />
          <Select value={itemId} onChange={(e) => { setItemId(e.target.value); setPage(1); }}>
            <option value="">All items</option>
            {meta.data?.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.code})</option>)}
          </Select>
          <Select value={storeId} onChange={(e) => { setStoreId(e.target.value); setPage(1); }}>
            <option value="">All stores</option>
            {meta.data?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Select value={movementType} onChange={(e) => { setMovementType(e.target.value); setPage(1); }}>
            <option value="">All movement types</option>
            {movementOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </Select>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <div className="flex gap-2">
            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
            <Button variant="secondary" onClick={reset}>Clear</Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] font-semibold text-slate-500">
          <BookOpen className="h-3.5 w-3.5 text-brand-600" />
          <span>{list.data?.total ?? 0} matching entries</span>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 text-emerald-700"><ArrowDownToLine className="h-3.5 w-3.5" /> In (page): {NUM(totals.in)}</span>
          <span className="inline-flex items-center gap-1 text-rose-600"><ArrowUpFromLine className="h-3.5 w-3.5" /> Out (page): {NUM(totals.out)}</span>
        </div>
      </Card>

      {list.error && <ErrorNotice message="Could not load the stock ledger." onRetry={() => void list.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[1100px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Store</th>
              <th className="px-4 py-3">Movement</th>
              <th className="px-4 py-3 text-right">In</th>
              <th className="px-4 py-3 text-right">Out</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Department / party</th>
              <th className="px-4 py-3">Recorded by</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={9} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!list.isLoading && rows.length === 0 && (
              <EmptyRow colSpan={9} title="No ledger entries found" message="Adjust the filters or record a receipt/issue to create entries." />
            )}
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-slate-50/70">
                <td className="table-cell whitespace-nowrap px-4 text-xs text-slate-500">{DATE_FORMAT(r.createdAt)}</td>
                <td className="table-cell px-4">
                  <p className="max-w-[230px] truncate text-xs font-bold text-slate-800">{r.itemName}</p>
                  <p className="text-[10px] text-slate-400">{r.itemCode} · {r.unit}</p>
                </td>
                <td className="table-cell px-4 text-xs text-slate-600">{r.storeName}</td>
                <td className="table-cell px-4"><MovementPill type={r.movementType} /></td>
                <td className="table-cell px-4 text-right text-xs font-bold text-emerald-700">{Number(r.qtyIn) ? `+${NUM(r.qtyIn)}` : "—"}</td>
                <td className="table-cell px-4 text-right text-xs font-bold text-rose-600">{Number(r.qtyOut) ? `−${NUM(r.qtyOut)}` : "—"}</td>
                <td className="table-cell px-4">
                  <p className="max-w-[170px] truncate font-mono text-[10px] font-semibold text-brand-700">{r.referenceNo ?? "—"}</p>
                  {r.remarks && <p className="max-w-[190px] truncate text-[10px] text-slate-400">{r.remarks}</p>}
                </td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.departmentName ?? r.counterpartyStoreName ?? "—"}</td>
                <td className="table-cell px-4 text-xs text-slate-500">{r.createdByName ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data && <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onChange={setPage} />}
      </TableShell>
    </div>
  );
}
