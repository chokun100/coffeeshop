"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Filter, Download } from "lucide-react";
import { useStoreSettings } from "@/store/store-settings";

type Status = "pending" | "preparing" | "ready" | "completed" | "cancelled";

type Order = {
  id: number;
  status: Status;
  orderType: "dine_in" | "takeaway";
  createdAt: string;
  totalCents: number;
  isPaid: boolean;
  paymentMethod: string | null;
  items: Array<{
    id: number;
    itemName: string;
    quantity: number;
    unitPriceCents: number;
  }>;
};

type DateFilterPreset = "today" | "yesterday" | "last7" | "last30" | "custom";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function parseLocalDate(yyyyMmDd: string): Date {
  const parts = yyyyMmDd.split("-").map((n) => parseInt(n, 10));
  return new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
}

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function ReportsPage() {
  const { settings, formatCurrency, computeTax } = useStoreSettings();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [paidOnly, setPaidOnly] = useState(false);
  const [preset, setPreset] = useState<DateFilterPreset>("last7");
  const [from, setFrom] = useState<string>(() => toLocalDateStr(new Date()));
  const [to, setTo] = useState<string>(() => toLocalDateStr(new Date()));

  useEffect(() => {
    setLoading(true);
    fetch("/api/shop/orders?limit=1000", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load reports");
        return r.json();
      })
      .then((body) => {
        const rows: Order[] = (body?.data?.orders || []).map((o: any) => ({
          id: o.id,
          status: (o.status || "pending") as Status,
          orderType: o.orderType === "takeaway" ? "takeaway" : "dine_in",
          createdAt: o.createdAt,
          totalCents: o.totalCents ?? 0,
          isPaid: Boolean(o.isPaid ?? o.paid),
          paymentMethod: o.paymentMethod || null,
          items: (o.items || []).map((it: any) => ({
            id: it.id,
            itemName: it.itemName,
            quantity: it.quantity,
            unitPriceCents: it.unitPriceCents,
          })),
        }));
        setOrders(rows);
      })
      .catch((err) => {
        console.error(err);
        toast.error("Failed to load report data");
      })
      .finally(() => setLoading(false));
  }, []);

  const rangeOrders = useMemo(() => {
    if (orders.length === 0) return [] as Order[];
    const now = new Date();
    let fromDate: Date;
    let toDate: Date;

    if (preset === "today") {
      fromDate = startOfDay(now);
      toDate = endOfDay(now);
    } else if (preset === "yesterday") {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      fromDate = startOfDay(y);
      toDate = endOfDay(y);
    } else if (preset === "last7") {
      const s = new Date(now);
      s.setDate(s.getDate() - 6);
      fromDate = startOfDay(s);
      toDate = endOfDay(now);
    } else if (preset === "last30") {
      const s = new Date(now);
      s.setDate(s.getDate() - 29);
      fromDate = startOfDay(s);
      toDate = endOfDay(now);
    } else {
      fromDate = startOfDay(parseLocalDate(from));
      toDate = endOfDay(parseLocalDate(to));
    }

    return orders.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= fromDate && d <= toDate;
    });
  }, [orders, preset, from, to]);

  const metrics = useMemo(() => {
    const cancelledCount = rangeOrders.filter((o) => o.status === "cancelled").length;
    const unpaidCount = rangeOrders.filter((o) => o.status !== "cancelled" && !o.isPaid).length;

    const validOrders = rangeOrders.filter((o) => {
      if (o.status === "cancelled") return false;
      if (paidOnly && !o.isPaid) return false;
      return true;
    });

    const totalOrders = validOrders.length;
    const grossRevenue = validOrders.reduce((s, o) => s + (o.totalCents || 0), 0) / 100;
    const taxInfo = computeTax(grossRevenue);
    const avgOrderValue = totalOrders === 0 ? 0 : taxInfo.total / totalOrders;

    const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
    const paymentMap = new Map<string, { method: string; count: number; total: number }>();
    const dayMap = new Map<string, { day: string; total: number; orders: number }>();
    let dineInRevenue = 0;
    let takeawayRevenue = 0;

    for (const o of validOrders) {
      const orderAmt = (o.totalCents || 0) / 100;
      if (o.orderType === "dine_in") dineInRevenue += orderAmt;
      else takeawayRevenue += orderAmt;

      const payKey = o.isPaid ? o.paymentMethod || "Paid (Unspecified)" : "Unpaid";
      const payPrev = paymentMap.get(payKey) || { method: payKey, count: 0, total: 0 };
      payPrev.count += 1;
      payPrev.total += orderAmt;
      paymentMap.set(payKey, payPrev);

      const dayKey = toLocalDateStr(new Date(o.createdAt));
      const dayPrev = dayMap.get(dayKey) || { day: dayKey, total: 0, orders: 0 };
      dayPrev.total += orderAmt;
      dayPrev.orders += 1;
      dayMap.set(dayKey, dayPrev);

      for (const it of o.items) {
        const key = it.itemName;
        const prev = itemMap.get(key) || { name: it.itemName, qty: 0, revenue: 0 };
        prev.qty += it.quantity;
        prev.revenue += (it.unitPriceCents * it.quantity) / 100;
        itemMap.set(key, prev);
      }
    }

    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
    const payments = Array.from(paymentMap.values()).sort((a, b) => b.total - a.total);
    const daily = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));
    const maxDaily = daily.reduce((m, d) => Math.max(m, d.total), 0);

    return {
      totalOrders,
      grossRevenue: taxInfo.total,
      netSales: taxInfo.subtotal,
      tax: taxInfo.tax,
      avgOrderValue,
      cancelledCount,
      unpaidCount,
      dineInRevenue,
      takeawayRevenue,
      topItems,
      payments,
      daily,
      maxDaily,
    };
  }, [rangeOrders, paidOnly, computeTax]);

  const exportCsv = () => {
    const lines = [
      "Item,Quantity,Revenue",
      ...metrics.topItems.map(
        (it) => `"${it.name.replace(/"/g, '""')}",${it.qty},${it.revenue.toFixed(2)}`,
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${preset}-${toLocalDateStr(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted-foreground">
        Loading reports…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <div className="text-sm text-neutral-500">
            Showing data for{" "}
            <strong className="text-neutral-700">
              {preset === "today"
                ? "Today"
                : preset === "yesterday"
                ? "Yesterday"
                : preset === "last7"
                ? "Last 7 days"
                : preset === "last30"
                ? "Last 30 days"
                : `${from} — ${to}`}
            </strong>
            {paidOnly ? " (Paid orders only)" : " (All non-cancelled orders)"}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-neutral-600 px-3 py-2 rounded-lg border border-neutral-200 bg-white cursor-pointer">
            <input
              type="checkbox"
              className="checkbox checkbox-xs checkbox-success"
              checked={paidOnly}
              onChange={(e) => setPaidOnly(e.target.checked)}
            />
            Paid only
          </label>
          <Button variant="outline" size="sm" onClick={exportCsv} className="bg-white">
            <Download className="size-4 mr-1.5" /> Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-2 bg-white"
            onClick={() => setFilterOpen(true)}
          >
            <Filter className="size-4" />
            Filters
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="bg-white">
          <CardContent className="py-4">
            <div className="text-xs text-neutral-500 mb-1">Orders</div>
            <div className="text-2xl font-bold">{metrics.totalOrders}</div>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="py-4">
            <div className="text-xs text-neutral-500 mb-1">Revenue</div>
            <div className="text-xl font-bold text-amber-800">
              {formatCurrency(metrics.grossRevenue)}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="py-4">
            <div className="text-xs text-neutral-500 mb-1">Net Sales</div>
            <div className="text-xl font-bold">{formatCurrency(metrics.netSales)}</div>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="py-4">
            <div className="text-xs text-neutral-500 mb-1">
              Tax ({settings.taxRatePercent}%)
            </div>
            <div className="text-xl font-bold">{formatCurrency(metrics.tax)}</div>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="py-4">
            <div className="text-xs text-neutral-500 mb-1">Avg. Order</div>
            <div className="text-xl font-bold">{formatCurrency(metrics.avgOrderValue)}</div>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="py-4">
            <div className="text-xs text-neutral-500 mb-1">Unpaid / Cancelled</div>
            <div className="text-xl font-bold">
              <span className="text-amber-700">{metrics.unpaidCount}</span>
              <span className="text-neutral-300 mx-1">/</span>
              <span className="text-rose-600">{metrics.cancelledCount}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Sales Trend */}
      {metrics.daily.length > 0 && (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Daily Sales</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-3 h-40 overflow-x-auto pb-2">
              {metrics.daily.map((d) => {
                const pct = metrics.maxDaily > 0 ? Math.max(6, (d.total / metrics.maxDaily) * 100) : 6;
                return (
                  <div key={d.day} className="flex flex-col items-center justify-end h-full min-w-14 flex-1">
                    <span className="text-[10px] text-neutral-500 mb-1 tabular-nums">
                      {formatCurrency(d.total)}
                    </span>
                    <div
                      className="w-full max-w-12 rounded-t-md bg-amber-800/85 hover:bg-amber-900 transition-colors"
                      style={{ height: `${pct}%` }}
                      title={`${d.day}: ${d.orders} orders, ${formatCurrency(d.total)}`}
                    />
                    <span className="text-[11px] text-neutral-600 mt-1.5 whitespace-nowrap">
                      {d.day.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-12 gap-4">
        {/* Top Selling Items */}
        <div className="col-span-12 md:col-span-5">
          <Card className="bg-white h-full">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Top Selling Items</CardTitle>
            </CardHeader>
            <CardContent>
              {metrics.topItems.length === 0 ? (
                <div className="text-sm text-neutral-400 py-6 text-center">No sales data yet.</div>
              ) : (
                <div className="space-y-3">
                  {metrics.topItems.map((it) => (
                    <div key={it.name} className="flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-neutral-900">{it.name}</div>
                        <div className="text-xs text-neutral-500">
                          {formatCurrency(it.revenue)}
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 font-semibold text-xs">
                        {it.qty} sold
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Breakdown cards */}
        <div className="col-span-12 md:col-span-7 grid gap-4">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">By Payment Method</CardTitle>
            </CardHeader>
            <CardContent>
              {metrics.payments.length === 0 ? (
                <div className="text-sm text-neutral-400">No data.</div>
              ) : (
                <div className="space-y-2.5">
                  {metrics.payments.map((p) => (
                    <div key={p.method} className="flex items-center justify-between text-sm">
                      <div>
                        <span className="font-medium text-neutral-800">{p.method}</span>
                        <span className="text-xs text-neutral-400 ml-2">({p.count} orders)</span>
                      </div>
                      <span className="font-semibold tabular-nums">{formatCurrency(p.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">By Order Type</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-neutral-50 border border-neutral-100 p-4">
                <div className="text-xs text-neutral-500">Dine In</div>
                <div className="text-lg font-bold text-neutral-900 mt-1">
                  {formatCurrency(metrics.dineInRevenue)}
                </div>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-100 p-4">
                <div className="text-xs text-neutral-500">Takeaway</div>
                <div className="text-lg font-bold text-neutral-900 mt-1">
                  {formatCurrency(metrics.takeawayRevenue)}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {filterOpen && (
        <dialog open className="modal">
          <div className="modal-box max-w-md relative rounded-2xl bg-white border border-neutral-200">
            <button
              type="button"
              className="absolute right-3 top-3 inline-grid place-items-center size-8 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50"
              onClick={() => setFilterOpen(false)}
              aria-label="Close"
            >
              ✕
            </button>
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Filter className="size-4" />
              <span>Filter Reports</span>
            </div>
            <div className="space-y-4">
              <div>
                <div className="text-xs text-neutral-600 mb-1">Preset</div>
                <select
                  className="select select-bordered w-full"
                  value={preset}
                  onChange={(e) => setPreset(e.target.value as DateFilterPreset)}
                >
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="last7">Last 7 days</option>
                  <option value="last30">Last 30 days</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-neutral-600 mb-1">From</div>
                  <input
                    type="date"
                    className="w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    disabled={preset !== "custom"}
                  />
                </div>
                <div>
                  <div className="text-xs text-neutral-600 mb-1">To</div>
                  <input
                    type="date"
                    className="w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    disabled={preset !== "custom"}
                  />
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFilterOpen(false)}>
                Close
              </Button>
              <Button
                className="bg-[#855439] hover:bg-[#74452d] text-white"
                onClick={() => setFilterOpen(false)}
              >
                Apply
              </Button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setFilterOpen(false)}>
            <button>close</button>
          </form>
        </dialog>
      )}
    </div>
  );
}
