"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, CheckCircle2, CreditCard } from "lucide-react";

type Status = "pending" | "preparing" | "ready" | "completed" | "cancelled";

export default function Controls({
  orderId,
  status,
  mode = "status",
  isPaid = false,
  paymentMethod = null,
  paymentMethods = ["Cash", "Card", "PromptPay QR"],
}: {
  orderId: number;
  status: Status;
  mode?: "status" | "cancel" | "payment";
  isPaid?: boolean;
  paymentMethod?: string | null;
  paymentMethods?: string[];
}) {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState<Status>(status);
  const [paid, setPaid] = useState<boolean>(isPaid);
  const [method, setMethod] = useState<string>(paymentMethod || paymentMethods[0] || "Cash");
  const router = useRouter();

  async function updateStatus(next: Status) {
    if (pending || next === current) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/shop/orders/${orderId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        });
        if (!res.ok) throw new Error("Failed to update status");
        setCurrent(next);
        toast.success(`Order status updated to ${next}`);
        router.refresh();
      } catch (err) {
        console.error(err);
        toast.error("Failed to update order status");
      }
    });
  }

  async function updatePayment(nextPaid: boolean, nextMethod?: string) {
    if (pending) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/shop/orders/${orderId}/payment`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            isPaid: nextPaid,
            paymentMethod: nextPaid ? nextMethod || method : null,
          }),
        });
        if (!res.ok) throw new Error("Failed to update payment");
        setPaid(nextPaid);
        if (nextMethod) setMethod(nextMethod);
        toast.success(nextPaid ? `Marked paid (${nextMethod || method})` : "Marked unpaid");
        router.refresh();
      } catch (err) {
        console.error(err);
        toast.error("Failed to update payment status");
      }
    });
  }

  if (mode === "cancel") {
    return (
      <button
        type="button"
        disabled={pending || current === "cancelled"}
        className="btn bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 w-full"
        onClick={() => {
          if (!confirm("Cancel this order?")) return;
          void updateStatus("cancelled");
        }}
      >
        <Trash2 className="size-4 mr-1" /> Cancel
      </button>
    );
  }

  if (mode === "payment") {
    return (
      <div className="space-y-3">
        <div
          className={`rounded-md border px-3 py-2 text-sm flex items-center gap-2 ${
            paid
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          {paid ? <CheckCircle2 className="size-4" /> : <CreditCard className="size-4" />}
          <span>{paid ? `Paid via ${method}` : "Payment pending"}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {paymentMethods.map((m) => (
            <button
              key={m}
              type="button"
              disabled={pending}
              onClick={() => void updatePayment(true, m)}
              className={`btn btn-xs rounded-lg ${
                paid && method === m
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {paid && (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updatePayment(false)}
            className="btn btn-xs btn-ghost text-neutral-500"
          >
            Mark as Unpaid
          </button>
        )}
      </div>
    );
  }

  const tabs: Array<{ key: Status; label: string }> = [
    { key: "pending", label: "Pending" },
    { key: "preparing", label: "Preparing" },
    { key: "ready", label: "Ready" },
    { key: "completed", label: "Done" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const selected = current === t.key;
          return (
            <button
              key={t.key}
              type="button"
              className={`btn btn-sm rounded-md border ${
                selected
                  ? "bg-amber-900 border-amber-900 text-white"
                  : "bg-neutral-100 border-neutral-200 text-neutral-700 hover:bg-neutral-50"
              }`}
              disabled={pending}
              onClick={() => void updateStatus(t.key)}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {current === "pending" && (
        <div className="rounded-md border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2 text-sm">
          This order is in the queue. Barista will start preparing it shortly.
        </div>
      )}
      {current === "preparing" && (
        <div className="rounded-md border border-sky-200 bg-sky-50 text-sky-800 px-3 py-2 text-sm">
          The order is being prepared. Please wait.
        </div>
      )}
      {current === "ready" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 px-3 py-2 text-sm">
          The order is ready for pickup or serving.
        </div>
      )}
      {current === "completed" && (
        <div className="rounded-md border border-neutral-200 bg-neutral-50 text-neutral-700 px-3 py-2 text-sm">
          This order has been completed.
        </div>
      )}
      {current === "cancelled" && (
        <div className="rounded-md border border-rose-200 bg-rose-50 text-rose-700 px-3 py-2 text-sm">
          This order has been cancelled.
        </div>
      )}
    </div>
  );
}
