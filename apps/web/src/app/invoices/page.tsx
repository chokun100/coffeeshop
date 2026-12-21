"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Search as SearchIcon, Eye, Printer, Download, CheckCircle2 } from "lucide-react";
import { useStoreSettings } from "@/store/store-settings";

type OrderRow = {
  id: number;
  queueNumber: string | null;
  customerName: string;
  tableName: string | null;
  orderType: string;
  status: string;
  totalCents: number;
  isPaid: boolean;
  paymentMethod: string | null;
  createdAt: string;
  itemCount: number;
};

type DateRange = "today" | "yesterday" | "last7" | "all";
type PaymentFilter = "all" | "paid" | "unpaid";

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

export default function InvoicesPage() {
  const { settings, formatCurrency, computeTax } = useStoreSettings();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [range, setRange] = useState<DateRange>("today");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/shop/orders?limit=500", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load invoices");
      const body = await res.json();
      const rows: OrderRow[] = (body?.data?.orders || []).map((o: any) => ({
        id: o.id,
        queueNumber: o.queueNumber || null,
        customerName: o.customerName || "Walk-in",
        tableName: o.tableName || null,
        orderType: o.orderType,
        status: o.status,
        totalCents: o.totalCents ?? 0,
        isPaid: Boolean(o.isPaid ?? o.paid),
        paymentMethod: o.paymentMethod || null,
        createdAt: o.createdAt,
        itemCount: o.itemCount ?? 0,
      }));
      setOrders(rows);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const markPaid = async (id: number) => {
    const defaultMethod = settings.paymentMethods[0] || "Cash";
    try {
      const res = await fetch(`/api/shop/orders/${id}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPaid: true, paymentMethod: defaultMethod }),
      });
      if (!res.ok) throw new Error("Failed to update payment");
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id ? { ...o, isPaid: true, paymentMethod: defaultMethod } : o,
        ),
      );
      toast.success(`Invoice #${id} marked Paid (${defaultMethod})`);
    } catch {
      toast.error("Failed to mark invoice as paid");
    }
  };

  const filtered = useMemo(() => {
    const now = new Date();
    const q = query.trim().toLowerCase();

    return orders.filter((o) => {
      const dt = new Date(o.createdAt);
      if (range === "today") {
        if (dt < startOfDay(now) || dt > endOfDay(now)) return false;
      } else if (range === "yesterday") {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        if (dt < startOfDay(y) || dt > endOfDay(y)) return false;
      } else if (range === "last7") {
        const s = new Date(now);
        s.setDate(s.getDate() - 6);
        if (dt < startOfDay(s) || dt > endOfDay(now)) return false;
      }

      if (paymentFilter === "paid" && !o.isPaid) return false;
      if (paymentFilter === "unpaid" && o.isPaid) return false;

      if (!q) return true;
      return (
        String(o.id).includes(q) ||
        (o.queueNumber?.toLowerCase().includes(q) ?? false) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.tableName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [orders, query, range, paymentFilter]);

  const totals = useMemo(() => {
    const valid = filtered.filter((o) => o.status !== "cancelled");
    const revenue = valid.reduce((sum, o) => sum + o.totalCents / 100, 0);
    const paidCount = valid.filter((o) => o.isPaid).length;
    return { count: valid.length, revenue, paidCount };
  }, [filtered]);

  const exportCsv = () => {
    const headers = [
      "Invoice ID",
      "Token",
      "Date",
      "Items",
      "Subtotal",
      "Tax",
      "Total",
      "Type",
      "Customer",
      "Table",
      "Status",
      "Paid",
      "Payment Method",
    ];
    const rows = filtered.map((o) => {
      const amount = o.totalCents / 100;
      const t = computeTax(amount);
      return [
        o.id,
        o.queueNumber || "",
        new Date(o.createdAt).toISOString(),
        o.itemCount,
        t.subtotal.toFixed(2),
        t.tax.toFixed(2),
        t.total.toFixed(2),
        o.orderType,
        `"${o.customerName.replace(/"/g, '""')}"`,
        `"${(o.tableName || "").replace(/"/g, '""')}"`,
        o.status,
        o.isPaid ? "Yes" : "No",
        `"${(o.paymentMethod || "").replace(/"/g, '""')}"`,
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoices-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted-foreground">
        Loading invoices…
      </div>
    );
  }

  const rangeLabel =
    range === "today"
      ? "Today"
      : range === "yesterday"
      ? "Yesterday"
      : range === "last7"
      ? "Last 7 Days"
      : "All Dates";

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
          <p className="text-sm text-neutral-500">
            {totals.count} orders • {totals.paidCount} paid • Total{" "}
            <strong className="text-neutral-900">{formatCurrency(totals.revenue)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search invoices..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 w-56 bg-white"
            />
          </div>
          <select
            className="select select-bordered select-sm h-9 bg-white"
            value={range}
            onChange={(e) => setRange(e.target.value as DateRange)}
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last7">Last 7 Days</option>
            <option value="all">All Dates</option>
          </select>
          <select
            className="select select-bordered select-sm h-9 bg-white"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as PaymentFilter)}
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
          </select>
          <Button variant="outline" size="sm" onClick={exportCsv} className="bg-white h-9">
            <Download className="size-4 mr-1.5" /> Export CSV
          </Button>
        </div>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Showing Invoices for {rangeLabel}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full table-auto text-sm">
              <thead>
                <tr className="border-b text-neutral-600">
                  <th className="px-3 py-2 text-left font-medium">ID</th>
                  <th className="px-3 py-2 text-left font-medium">Token</th>
                  <th className="px-3 py-2 text-left font-medium">Date</th>
                  <th className="px-3 py-2 text-center font-medium">Items</th>
                  <th className="px-3 py-2 text-right font-medium">Subtotal</th>
                  <th className="px-3 py-2 text-right font-medium">Tax</th>
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                  <th className="px-3 py-2 text-left font-medium">Type</th>
                  <th className="px-3 py-2 text-left font-medium">Customer / Table</th>
                  <th className="px-3 py-2 text-left font-medium">Status</th>
                  <th className="px-3 py-2 text-left font-medium">Payment</th>
                  <th className="px-3 py-2 text-left font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const amount = (o.totalCents || 0) / 100;
                  const t = computeTax(amount);
                  const dt = new Date(o.createdAt);
                  return (
                    <tr key={o.id} className="border-b hover:bg-neutral-50">
                      <td className="px-3 py-2 font-medium">#{o.id}</td>
                      <td className="px-3 py-2 text-neutral-600">{o.queueNumber || "-"}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-neutral-600">
                        {dt.toLocaleString("en-GB", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </td>
                      <td className="px-3 py-2 text-center">{o.itemCount}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrency(t.subtotal)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrency(t.tax)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatCurrency(t.total)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs font-medium">
                        {o.orderType === "dine_in" ? "DINE IN" : "TAKEAWAY"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-neutral-800">{o.customerName}</div>
                        {o.tableName && (
                          <div className="text-xs text-neutral-500">{o.tableName}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 capitalize">
                        <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium bg-neutral-100 text-neutral-700">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {o.isPaid ? (
                          <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                            Paid{o.paymentMethod ? ` • ${o.paymentMethod}` : ""}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void markPaid(o.id)}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 whitespace-nowrap"
                          >
                            <CheckCircle2 className="size-3" /> Mark Paid
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <Button asChild variant="outline" size="icon" className="size-8" aria-label="View">
                            <Link href={`/receipt/${o.id}`}>
                              <Eye className="size-4" />
                            </Link>
                          </Button>
                          <Button asChild variant="outline" size="icon" className="size-8" aria-label="Print">
                            <a href={`/receipt/${o.id}`} target="_blank" rel="noreferrer">
                              <Printer className="size-4" />
                            </a>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td className="px-3 py-10 text-center text-neutral-500" colSpan={12}>
                      No invoices match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
