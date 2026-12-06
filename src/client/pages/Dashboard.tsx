import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  Package,
  TrendingDown,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardData } from "@shared/types";
import { DATE_FORMAT, DATE_TIME_FORMAT, MONEY, NUM } from "@shared/constants";
import { useAuth, useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import { Badge, Button, Card, CardHeader, ErrorNotice, IndentStatusPill, MovementPill, PageHeader, Spinner, StatCard } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { user } = useAuth();
  const can = useCan();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("/dashboard"),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }
  if (error || !data) {
    return <ErrorNotice message={error instanceof Error ? error.message : "Could not load the dashboard."} onRetry={() => void refetch()} />;
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user?.name.split(" ")[0] ?? "there";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Directorate of Printing & Stationery"
        title={`${greeting}, ${firstName}`}
        description="Live position of stores, stock movements, approvals and low-stock items across the Directorate."
        actions={
          <>
            {can.recordReceipt && (
              <Link to="/receipts?new=1">
                <Button variant="secondary">
                  <ArrowDownToLine className="h-4 w-4" /> Record receipt
                </Button>
              </Link>
            )}
            {can.createIndent && (
              <Link to="/indents?new=1">
                <Button>
                  <ClipboardList className="h-4 w-4" /> Raise indent
                </Button>
              </Link>
            )}
          </>
        }
      />

      {data.kpis.lowStockCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                {data.kpis.lowStockCount} item{data.kpis.lowStockCount === 1 ? "" : "s"} at or below the reorder level
              </p>
              <p className="text-xs text-amber-700">Review suggested reorder quantities and raise indents before stock runs out.</p>
            </div>
          </div>
          <Link to="/items?status=active">
            <Button size="sm" variant="secondary">
              Review stock <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Stock value"
          value={MONEY(data.kpis.totalStockValue)}
          sub={`Across ${data.kpis.activeStores} active stores`}
          icon={<Wallet className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Items tracked"
          value={NUM(data.kpis.totalItems)}
          sub="Active item master records"
          icon={<Package className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Low stock"
          value={NUM(data.kpis.lowStockCount)}
          sub="At or below reorder level"
          icon={<TrendingDown className="h-5 w-5" />}
          tone={data.kpis.lowStockCount > 0 ? "amber" : "green"}
        />
        <StatCard
          label="Pending approvals"
          value={NUM(data.kpis.pendingApprovals)}
          sub="Indents awaiting an approving officer"
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone={data.kpis.pendingApprovals > 0 ? "red" : "green"}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Stock movement — last 6 months"
            subtitle="Quantities received and issued through the ledger"
            action={
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-brand-500" /> Receipts
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-accent-500" /> Issues
                </span>
              </div>
            }
          />
          <div className="h-[290px] px-3 pb-4 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlySeries} margin={{ top: 12, right: 12, left: -16, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} width={48} />
                <Tooltip
                  cursor={{ fill: "rgba(15,23,42,0.04)" }}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, boxShadow: "0 12px 24px -12px rgba(15,23,42,.25)" }}
                />
                <Legend content={() => null} />
                <Bar dataKey="receipts" name="Receipts" fill="#2d8474" radius={[5, 5, 0, 0]} maxBarSize={30} />
                <Bar dataKey="issues" name="Issues" fill="#e5a93f" radius={[5, 5, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Low-stock watchlist"
            subtitle="Suggested reorder includes consumption trend"
            action={
              <Link to="/reports" className="text-[11px] font-bold text-brand-700 hover:underline">
                Reports
              </Link>
            }
          />
          <div className="divide-y divide-slate-100 px-5 pb-2">
            {data.lowStock.length === 0 && (
              <div className="py-10 text-center">
                <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <Boxes className="h-5 w-5" />
                </div>
                <p className="mt-2 text-sm font-bold text-slate-700">All items are above reorder level</p>
                <p className="text-xs text-slate-400">The store is in a healthy position.</p>
              </div>
            )}
            {data.lowStock.slice(0, 6).map((item) => {
              const ratio = item.reorderLevel > 0 ? Math.min(100, Math.round((item.totalStock / item.reorderLevel) * 100)) : 0;
              return (
                <div key={item.itemId} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{item.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {item.code} · {item.unit}
                      </p>
                    </div>
                    <Badge tone={item.totalStock <= 0 ? "red" : "amber"}>
                      {NUM(item.totalStock)} / {NUM(item.reorderLevel)}
                    </Badge>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn("h-full rounded-full", ratio <= 25 ? "bg-rose-500" : "bg-amber-500")}
                      style={{ width: `${Math.max(4, ratio)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-500">
                    Suggested reorder: <span className="font-bold text-slate-700">{NUM(item.suggestedReorder)} {item.unit}</span>
                    {item.avgMonthlyUse > 0 && <span> · avg use {NUM(item.avgMonthlyUse, 1)}/month</span>}
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Recent stock movements"
            subtitle="Every receipt, issue and transfer is written to the ledger"
            action={
              <Link to="/ledger" className="text-[11px] font-bold text-brand-700 hover:underline">
                Open ledger
              </Link>
            }
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead>
                <tr className="table-head">
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5 text-right">In</th>
                  <th className="px-3 py-2.5 text-right">Out</th>
                  <th className="px-5 py-2.5">Store / party</th>
                </tr>
              </thead>
              <tbody>
                {data.recentMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60">
                    <td className="table-cell whitespace-nowrap px-5 text-xs text-slate-500">{DATE_FORMAT(m.createdAt)}</td>
                    <td className="table-cell px-3">
                      <p className="max-w-[220px] truncate text-xs font-bold text-slate-800">{m.itemName}</p>
                      <p className="text-[10px] text-slate-400">{m.referenceNo ?? m.itemCode}</p>
                    </td>
                    <td className="table-cell px-3">
                      <MovementPill type={m.movementType} />
                    </td>
                    <td className="table-cell px-3 text-right text-xs font-bold text-emerald-700">
                      {Number(m.qtyIn) > 0 ? `+${NUM(m.qtyIn)}` : "—"}
                    </td>
                    <td className="table-cell px-3 text-right text-xs font-bold text-rose-600">
                      {Number(m.qtyOut) > 0 ? `−${NUM(m.qtyOut)}` : "—"}
                    </td>
                    <td className="table-cell px-5">
                      <p className="text-xs text-slate-600">{m.storeName}</p>
                      <p className="text-[10px] text-slate-400">{m.departmentName ?? m.counterpartyStoreName ?? m.createdByName ?? ""}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <CardHeader
              title="Pending approvals"
              subtitle="Oldest first"
              action={
                <Link to="/indents?status=pending" className="text-[11px] font-bold text-brand-700 hover:underline">
                  View all
                </Link>
              }
            />
            <div className="divide-y divide-slate-100 px-5 pb-3">
              {data.pendingApprovals.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-400">No indents are waiting for approval.</p>
              )}
              {data.pendingApprovals.map((indent) => (
                <Link key={indent.id} to={`/indents?status=pending&focus=${indent.id}`} className="block py-3 transition hover:opacity-80">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{indent.departmentName}</p>
                      <p className="truncate text-[10px] text-slate-400">
                        {indent.refNo} · {indent.lineCount} item{indent.lineCount === 1 ? "" : "s"}
                      </p>
                    </div>
                    <IndentStatusPill status={indent.status} />
                  </div>
                  <p className="mt-1.5 line-clamp-1 text-[11px] text-slate-500">{indent.purpose ?? "No purpose recorded"}</p>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Store position" subtitle="Quantity and value held by each store" />
            <div className="space-y-3 px-5 pb-5 pt-3">
              {data.storeSummary.map((store) => {
                const max = Math.max(1, ...data.storeSummary.map((s) => Number(s.value)));
                return (
                  <div key={store.storeId}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-700">{store.storeName}</p>
                      <p className="text-[11px] font-bold text-slate-800">{MONEY(store.value)}</p>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(4, Math.round((Number(store.value) / max) * 100))}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {NUM(store.items)} items · {NUM(store.qty)} units
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="overflow-hidden">
          <CardHeader title="Most consumed — 90 days" subtitle="By quantity issued" />
          <div className="divide-y divide-slate-100 px-5 pb-3">
            {data.topConsumed.map((item, index) => (
              <div key={item.itemId} className="flex items-center gap-3 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-slate-100 text-[10px] font-extrabold text-slate-500">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-800">{item.name}</p>
                  <p className="text-[10px] text-slate-400">{item.code}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-800">{NUM(item.qty)}</p>
                  <p className="text-[10px] text-slate-400">{item.unit}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Stock by category" subtitle="Value held across stores" />
          <div className="space-y-3 px-5 pb-5 pt-3">
            {data.categorySummary.map((cat) => {
              const max = Math.max(1, ...data.categorySummary.map((c) => Number(c.value)));
              return (
                <div key={cat.category}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-slate-700">{cat.category}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{MONEY(cat.value)}</p>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-accent-500" style={{ width: `${Math.max(4, Math.round((Number(cat.value) / max) * 100))}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Today at a glance" subtitle="Quick operational summary" />
          <div className="grid grid-cols-2 gap-3 p-5">
            <MiniStat label="Receipts this month" value={NUM(data.kpis.receiptsThisMonth)} icon={<ArrowDownToLine className="h-4 w-4" />} />
            <MiniStat label="Issues this month" value={NUM(data.kpis.issuesThisMonth)} icon={<ArrowUpFromLine className="h-4 w-4" />} />
            <MiniStat label="Active stores" value={NUM(data.kpis.activeStores)} icon={<Boxes className="h-4 w-4" />} />
            <MiniStat label="Low-stock items" value={NUM(data.kpis.lowStockCount)} icon={<AlertTriangle className="h-4 w-4" />} />
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">
            Last updated {DATE_TIME_FORMAT(data.generatedAt)}
          </div>
        </Card>
      </div>
    </div>
  );
}

function MiniStat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <div className="text-brand-600">{icon}</div>
      <p className="mt-2 font-display text-lg font-bold text-slate-900">{value}</p>
      <p className="text-[10px] font-medium leading-tight text-slate-500">{label}</p>
    </div>
  );
}
