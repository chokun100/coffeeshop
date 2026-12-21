"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Clock,
  MoreHorizontal,
  RefreshCw,
  Printer,
  CheckCircle2,
  XCircle,
  Search,
  CreditCard,
  ChefHat,
  Bell,
} from "lucide-react";
import { useStoreSettings } from "@/store/store-settings";

type Status = "pending" | "preparing" | "ready" | "completed" | "cancelled";
type FilterTab = "active" | Status;

type OrderSummary = {
  id: number;
  queueNumber: string | null;
  customerName: string;
  tableName: string | null;
  orderType: string;
  status: Status;
  totalCents: number;
  isPaid: boolean;
  paymentMethod: string | null;
  notes: string | null;
  createdAt: string;
  items: Array<{
    id: number;
    itemName: string;
    quantity: number;
    size?: string;
    milkType?: string;
    sugarLevel?: string;
    notes?: string | null;
  }>;
};

const STATUS_STYLE: Record<Status, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  preparing: "bg-sky-50 text-sky-800 border-sky-200",
  ready: "bg-emerald-50 text-emerald-800 border-emerald-200",
  completed: "bg-neutral-100 text-neutral-700 border-neutral-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

function formatTime(d: string) {
  const dt = new Date(d);
  return dt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export default function OrdersPage() {
  const { settings, formatCurrency } = useStoreSettings();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [tab, setTab] = useState<FilterTab>("active");
  const [query, setQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    orderId: number;
    action: "cancel" | "complete";
  } | null>(null);
  const [payingOrder, setPayingOrder] = useState<OrderSummary | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<string>("Cash");

  useEffect(() => {
    if (
      settings.paymentMethods.length > 0 &&
      !settings.paymentMethods.includes(selectedPayment)
    ) {
      setSelectedPayment(settings.paymentMethods[0]!);
    }
  }, [settings.paymentMethods, selectedPayment]);

  const loadOrders = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch("/api/shop/orders?limit=200", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load orders");
      const body = await res.json();
      const rows: OrderSummary[] = (body?.data?.orders || []).map((o: any) => ({
        id: o.id,
        queueNumber: o.queueNumber || null,
        customerName: o.customerName || "Walk-in",
        tableName: o.tableName || null,
        orderType: o.orderType,
        status: (o.status || "pending") as Status,
        totalCents: o.totalCents ?? 0,
        isPaid: Boolean(o.isPaid ?? o.paid),
        paymentMethod: o.paymentMethod || null,
        notes: o.notes || null,
        createdAt: o.createdAt,
        items: (o.items || []).map((it: any) => ({
          id: it.id,
          itemName: it.itemName,
          quantity: it.quantity,
          size: it.size,
          milkType: it.milkType,
          sugarLevel: it.sugarLevel,
          notes: it.notes,
        })),
      }));
      setOrders(rows);
    } catch (err) {
      console.error(err);
      if (!silent) toast.error("Failed to load orders");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders(false);
  }, [loadOrders]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      void loadOrders(true);
    }, 10000);
    return () => clearInterval(id);
  }, [autoRefresh, loadOrders]);

  async function updateStatus(id: number, next: Status) {
    try {
      const res = await fetch(`/api/shop/orders/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: next } : o)));
      toast.success(`Order #${id} marked as ${next}`);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update order status");
    }
  }

  async function markOrderPaid(id: number, isPaid: boolean, paymentMethod?: string) {
    try {
      const res = await fetch(`/api/shop/orders/${id}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPaid, paymentMethod: isPaid ? paymentMethod : null }),
      });
      if (!res.ok) throw new Error("Failed to update payment");
      const body = await res.json();
      const updated = body?.data?.order;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...o,
                isPaid: Boolean(updated?.isPaid ?? isPaid),
                paymentMethod: updated?.paymentMethod ?? (isPaid ? paymentMethod ?? "Cash" : null),
              }
            : o,
        ),
      );
      toast.success(isPaid ? `Order #${id} marked as Paid (${paymentMethod})` : `Order #${id} marked Unpaid`);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update payment status");
    }
  }

  const counts = useMemo(() => {
    const c: Record<FilterTab, number> = {
      active: 0,
      pending: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      c[o.status] += 1;
      if (o.status !== "completed" && o.status !== "cancelled") c.active += 1;
    }
    return c;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const inTab =
        tab === "active"
          ? o.status !== "completed" && o.status !== "cancelled"
          : o.status === tab;
      if (!inTab) return false;
      if (!q) return true;
      return (
        String(o.id).includes(q) ||
        (o.queueNumber?.toLowerCase().includes(q) ?? false) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.tableName?.toLowerCase().includes(q) ?? false) ||
        o.items.some((it) => it.itemName.toLowerCase().includes(q))
      );
    });
  }, [orders, tab, query]);

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted-foreground">
        Loading orders…
      </div>
    );
  }

  const tabs: Array<{ key: FilterTab; label: string }> = [
    { key: "active", label: "Active" },
    { key: "pending", label: "Pending" },
    { key: "preparing", label: "Preparing" },
    { key: "ready", label: "Ready" },
    { key: "completed", label: "Completed" },
    { key: "cancelled", label: "Cancelled" },
  ];

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 py-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
            <p className="text-sm text-neutral-500">
              Track kitchen queue, update statuses, and collect payments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-neutral-400" />
              <Input
                placeholder="Search order, table, item..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9 w-56 bg-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-neutral-600 px-3 py-2 rounded-lg border border-neutral-200 bg-white cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-xs checkbox-warning"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Auto-refresh
            </label>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadOrders(true)}
              disabled={refreshing}
              className="flex items-center gap-2 bg-white"
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === t.key
                  ? "bg-amber-900 text-white border-amber-900"
                  : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {counts[t.key]}
              </span>
            </button>
          ))}
        </div>

        {visibleOrders.length === 0 && (
          <div className="rounded-xl border border-dashed border-neutral-200 bg-white py-16 text-center text-sm text-muted-foreground">
            No orders in this view.
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleOrders.map((o) => (
            <Card key={o.id} className="bg-white relative flex flex-col">
              <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-900">
                      {o.queueNumber || `#${o.id}`}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize ${STATUS_STYLE[o.status]}`}
                    >
                      {o.status}
                    </span>
                  </div>
                  <div className="text-xs text-neutral-500 flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-neutral-700">
                      {o.orderType === "dine_in" ? "Dine In" : "Takeaway"}
                    </span>
                    {o.tableName && <span>• {o.tableName}</span>}
                    {!o.tableName && o.customerName && <span>• {o.customerName}</span>}
                    <span className="flex items-center gap-1">
                      • <Clock className="size-3" /> {formatTime(o.createdAt)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center justify-center rounded-full border border-neutral-200 bg-white p-1.5 text-neutral-600 hover:bg-neutral-50"
                  onClick={() => setOpenMenuId((prev) => (prev === o.id ? null : o.id))}
                  aria-label="Actions"
                >
                  <MoreHorizontal className="size-4" />
                </button>
              </CardHeader>

              <CardContent className="space-y-3 flex-1 flex flex-col">
                <div className="space-y-1.5 text-sm flex-1 border-t border-neutral-100 pt-3">
                  {o.items.map((it) => (
                    <div key={it.id} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-neutral-800">
                          {it.itemName}
                          {it.size && it.size !== "M" ? ` (${it.size})` : ""}
                        </span>
                        <span className="text-xs font-semibold text-neutral-600">
                          × {it.quantity}
                        </span>
                      </div>
                      {(it.milkType && it.milkType !== "none") ||
                      (it.sugarLevel && it.sugarLevel !== "normal") ||
                      it.notes ? (
                        <div className="text-[11px] text-neutral-400">
                          {[
                            it.milkType && it.milkType !== "none" ? `${it.milkType} milk` : null,
                            it.sugarLevel && it.sugarLevel !== "normal"
                              ? `${it.sugarLevel} sugar`
                              : null,
                            it.notes || null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      ) : null}
                    </div>
                  ))}
                  {o.items.length === 0 && (
                    <div className="text-xs text-neutral-400">No item details.</div>
                  )}
                  {o.notes && (
                    <div className="mt-2 rounded-lg bg-amber-50 border border-amber-100 px-2.5 py-1.5 text-xs text-amber-900">
                      Note: {o.notes}
                    </div>
                  )}
                </div>

                <div className="border-t border-neutral-100 pt-3 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-900">
                      {formatCurrency(o.totalCents / 100)}
                    </span>
                    {o.isPaid ? (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Paid{o.paymentMethod ? ` • ${o.paymentMethod}` : ""}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPayingOrder(o)}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                      >
                        Unpaid • Mark Paid
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick status transitions */}
                {o.status !== "completed" && o.status !== "cancelled" && (
                  <div className="flex gap-2 pt-1">
                    {o.status === "pending" && (
                      <Button
                        size="sm"
                        className="flex-1 bg-sky-600 hover:bg-sky-700 text-white"
                        onClick={() => void updateStatus(o.id, "preparing")}
                      >
                        <ChefHat className="size-3.5 mr-1.5" /> Start Preparing
                      </Button>
                    )}
                    {o.status === "preparing" && (
                      <Button
                        size="sm"
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => void updateStatus(o.id, "ready")}
                      >
                        <Bell className="size-3.5 mr-1.5" /> Mark Ready
                      </Button>
                    )}
                    {o.status === "ready" && (
                      <Button
                        size="sm"
                        className="flex-1 bg-amber-900 hover:bg-amber-800 text-white"
                        onClick={() => void updateStatus(o.id, "completed")}
                      >
                        <CheckCircle2 className="size-3.5 mr-1.5" /> Complete
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>

              {openMenuId === o.id && (
                <div className="absolute right-3 top-12 z-20 rounded-xl border border-neutral-200 bg-white shadow-lg p-1.5 text-sm w-48">
                  <Link
                    href={`/receipt/${o.id}`}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-neutral-50"
                  >
                    <Printer className="size-4" />
                    <span>View / Print Receipt</span>
                  </Link>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-neutral-50"
                    onClick={() => {
                      setOpenMenuId(null);
                      if (o.isPaid) {
                        void markOrderPaid(o.id, false);
                      } else {
                        setPayingOrder(o);
                      }
                    }}
                  >
                    <CreditCard className="size-4" />
                    <span>{o.isPaid ? "Mark Unpaid" : "Mark Paid"}</span>
                  </button>
                  {o.status !== "completed" && (
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-2.5 py-1.5 rounded-md text-emerald-600 hover:bg-emerald-50"
                      onClick={() => {
                        setOpenMenuId(null);
                        setConfirmAction({ orderId: o.id, action: "complete" });
                      }}
                    >
                      <CheckCircle2 className="size-4" />
                      <span>Complete Order</span>
                    </button>
                  )}
                  {o.status !== "cancelled" && (
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-2.5 py-1.5 rounded-md text-rose-600 hover:bg-rose-50"
                      onClick={() => {
                        setOpenMenuId(null);
                        setConfirmAction({ orderId: o.id, action: "cancel" });
                      }}
                    >
                      <XCircle className="size-4" />
                      <span>Cancel Order</span>
                    </button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>

      {/* Mark Paid Modal */}
      {payingOrder && (
        <dialog open className="modal">
          <div className="modal-box max-w-sm rounded-2xl bg-white border border-neutral-200">
            <h3 className="font-semibold text-base">
              Collect Payment • {payingOrder.queueNumber || `#${payingOrder.id}`}
            </h3>
            <p className="text-sm text-neutral-500 mt-1">
              Total due: <strong className="text-neutral-900">{formatCurrency(payingOrder.totalCents / 100)}</strong>
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {settings.paymentMethods.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setSelectedPayment(method)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
                    selectedPayment === method
                      ? "bg-amber-900 text-white border-amber-900"
                      : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
            <div className="modal-action mt-6 flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setPayingOrder(null)}>
                Cancel
              </Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={async () => {
                  const id = payingOrder.id;
                  setPayingOrder(null);
                  await markOrderPaid(id, true, selectedPayment);
                }}
              >
                Confirm Paid
              </Button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setPayingOrder(null)}>
            <button>close</button>
          </form>
        </dialog>
      )}

      {/* Confirm Status Action Modal */}
      {confirmAction && (
        <dialog open className="modal">
          <div className="modal-box max-w-sm rounded-2xl bg-white border border-neutral-200">
            <div className="flex items-start gap-3">
              <div
                className={`inline-flex items-center justify-center rounded-full p-2 text-white ${
                  confirmAction.action === "cancel" ? "bg-rose-500" : "bg-emerald-500"
                }`}
              >
                {confirmAction.action === "cancel" ? (
                  <XCircle className="size-5" />
                ) : (
                  <CheckCircle2 className="size-5" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-base">
                  {confirmAction.action === "cancel"
                    ? "Cancel this order?"
                    : "Mark order as completed?"}
                </h3>
                <p className="text-sm text-neutral-500">
                  {confirmAction.action === "cancel"
                    ? "The order status will change to Cancelled. Order history is preserved."
                    : "The order will move to Completed and leave the active kitchen queue."}
                </p>
              </div>
            </div>

            <div className="modal-action mt-5 flex gap-3 justify-end">
              <Button variant="ghost" onClick={() => setConfirmAction(null)}>
                Keep Current
              </Button>
              <Button
                className={
                  confirmAction.action === "cancel"
                    ? "bg-rose-600 hover:bg-rose-700 text-white"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }
                onClick={() => {
                  const { orderId, action } = confirmAction;
                  setConfirmAction(null);
                  void updateStatus(orderId, action === "cancel" ? "cancelled" : "completed");
                }}
              >
                {confirmAction.action === "cancel" ? "Confirm Cancel" : "Confirm Complete"}
              </Button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setConfirmAction(null)}>
            <button>close</button>
          </form>
        </dialog>
      )}
    </>
  );
}
