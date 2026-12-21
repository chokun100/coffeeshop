"use client";

import { Suspense, useMemo, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Coffee,
  Search,
  Minus,
  Plus,
  Check,
  X,
  Trash2,
  User,
  CreditCard,
} from "lucide-react";
import { Chip } from "@/components/headless/chip";
import { Quantity } from "@/components/headless/quantity";
import { useStoreSettings } from "@/store/store-settings";

type Item = {
  id: string;
  name: string;
  description: string;
  price: number;
  categoryName: string;
  imageUrl?: string;
};

type OrderType = "dine_in" | "takeaway";
type Sugar = "none" | "less" | "normal" | "extra";
type Size = "S" | "M" | "L";
type Milk = "none" | "whole" | "skim" | "oat" | "soy" | "almond";

type CartItem = {
  key: string;
  itemId: string;
  name: string;
  price: number;
  size: Size;
  milkType: Milk;
  sugar: Sugar;
  sweetPct: SweetPct;
  extraShotQty: number;
  notes?: string;
  quantity: number;
};

const EXTRA_SHOT_PRICE = 10;
const MAX_EXTRA_SHOT = 3;
const SIZE_SURCHARGE: Record<Size, number> = { S: 0, M: 0, L: 15 };
const MILK_SURCHARGE: Record<Milk, number> = {
  none: 0,
  whole: 0,
  skim: 0,
  oat: 15,
  soy: 10,
  almond: 15,
};
const MILK_LABELS: Record<Milk, string> = {
  none: "Default",
  whole: "Whole",
  skim: "Skim",
  oat: "Oat (+15)",
  soy: "Soy (+10)",
  almond: "Almond (+15)",
};

const sugarPercOptions = [0, 25, 50, 75, 100] as const;
type SweetPct = (typeof sugarPercOptions)[number];

const sugarFromPercent = (p: SweetPct): Sugar =>
  p <= 0 ? "none" : p <= 25 ? "less" : p <= 50 ? "normal" : "extra";
const percentFromSugar = (s: Sugar): SweetPct =>
  s === "none" ? 0 : s === "less" ? 25 : s === "normal" ? 50 : 75;

function PosContent() {
  const { settings, formatCurrency, computeTax } = useStoreSettings();
  const [category, setCategory] = useState<string>("All");
  const [categoryList, setCategoryList] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>("dine_in");
  const [customerName, setCustomerName] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [payNow, setPayNow] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<string>("Cash");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [prefilledFromOrderId, setPrefilledFromOrderId] = useState<string | null>(null);

  // customization modal state
  const [customizing, setCustomizing] = useState<Item | null>(null);
  const [customSize, setCustomSize] = useState<Size>("M");
  const [customMilk, setCustomMilk] = useState<Milk>("none");
  const [customSweetPct, setCustomSweetPct] = useState<SweetPct>(50);
  const [customShotQty, setCustomShotQty] = useState(0);
  const [customNotes, setCustomNotes] = useState("");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [pendingRemoveKey, setPendingRemoveKey] = useState<string | null>(null);
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [tables, setTables] = useState<{ id: number; name: string; maxSeats: number }[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [showTableSelectionModal, setShowTableSelectionModal] = useState(false);

  // Keep payment method valid against configured methods
  useEffect(() => {
    if (
      settings.paymentMethods.length > 0 &&
      !settings.paymentMethods.includes(paymentMethod)
    ) {
      setPaymentMethod(settings.paymentMethods[0]!);
    }
  }, [settings.paymentMethods, paymentMethod]);

  const loadMenuAndTables = () => {
    setLoading(true);
    setLoadError(null);

    fetch("/api/shop/tables")
      .then((r) => r.json())
      .then((body) => {
        const t = body?.data?.tables || [];
        setTables(t);
        if (t.length > 0) setSelectedTableId((prev) => prev ?? t[0].id);
      })
      .catch(() => setTables([]));

    fetch("/api/shop/menu")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load menu");
        return res.json();
      })
      .then((body) => {
        const categories = body.data?.categories ?? [];
        const flat: Item[] = [];
        const names: string[] = [];
        for (const cat of categories) {
          if (cat?.name && !names.includes(cat.name)) {
            names.push(cat.name);
          }
          for (const mi of cat.items ?? []) {
            flat.push({
              id: String(mi.id),
              name: mi.name,
              description: mi.description ?? "",
              price: (mi.priceCents ?? 0) / 100,
              categoryName: cat.name,
              imageUrl: mi.imageUrl ?? undefined,
            });
          }
        }
        setCategoryList(names);
        setItems(flat);
      })
      .catch((e) => {
        console.error("Failed to fetch menu", e);
        setLoadError("Unable to load menu. Make sure the API server is running.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMenuAndTables();
  }, []);

  // Preload cart when navigating from /receipt/[id]?fromOrder=ID
  useEffect(() => {
    const fromOrder = searchParams.get("fromOrder");
    if (!fromOrder || prefilledFromOrderId === fromOrder) return;
    if (!items.length) return;

    (async () => {
      try {
        const res = await fetch(`/api/shop/orders/${fromOrder}`);
        if (!res.ok) return;
        const body = await res.json();
        const order = body?.data?.order;
        const orderItems: any[] = order?.items ?? [];
        if (!orderItems.length) return;

        if (order.orderType === "dine_in" || order.orderType === "takeaway") {
          setOrderType(order.orderType);
        }
        if (order.customerName) {
          setCustomerName(order.customerName);
        }
        if (order.notes) {
          setOrderNotes(order.notes);
        }
        if (order.tableName && tables.length > 0) {
          const matchedTable = tables.find((t) => t.name === order.tableName);
          if (matchedTable) setSelectedTableId(matchedTable.id);
        }

        const nextCart: CartItem[] = [];
        for (const it of orderItems) {
          const menu = items.find((m) => m.id === String(it.menuItemId));
          if (!menu) continue;

          const sugar: Sugar = (it.sugarLevel as Sugar) || "normal";
          const sweetPct = percentFromSugar(sugar);
          const size: Size = (["S", "M", "L"].includes(it.size) ? it.size : "M") as Size;
          const milkType: Milk = (
            ["none", "whole", "skim", "oat", "soy", "almond"].includes(it.milkType)
              ? it.milkType
              : "none"
          ) as Milk;

          const rawNotes: string | undefined = it.notes ?? undefined;
          const extraMatch = rawNotes?.match(/extra\s*shot\s*x(\d+)/i);
          const extraShotQty = extraMatch ? parseInt(extraMatch[1] ?? "0", 10) || 0 : 0;
          let otherNotes = rawNotes || "";
          if (extraMatch) {
            otherNotes = otherNotes.replace(extraMatch[0], "").trim();
            otherNotes = otherNotes.replace(/^;\s*|\s*;$/g, "").trim();
          }
          const notes = otherNotes || undefined;

          const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const key = `${menu.id}|sz:${size}|m:${milkType}|s:${sweetPct}|x:${extraShotQty}|n:${notes ?? ""}|u:${uid}`;

          nextCart.push({
            key,
            itemId: String(menu.id),
            name: menu.name,
            price: menu.price,
            size,
            milkType,
            sugar,
            sweetPct,
            extraShotQty,
            notes,
            quantity: typeof it.quantity === "number" ? it.quantity : 1,
          });
        }

        if (nextCart.length > 0) {
          setCartItems(nextCart);
          setPrefilledFromOrderId(fromOrder);
          toast.info(`Loaded items from Order #${fromOrder}`);
        }
      } catch (e) {
        console.error("Failed to preload cart from order", e);
      }
    })();
  }, [searchParams, items, tables, prefilledFromOrderId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      const inCat = category === "All" || i.categoryName === category;
      const inQuery =
        !q ||
        i.name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.categoryName.toLowerCase().includes(q);
      return inCat && inQuery;
    });
  }, [category, query, items]);

  const openCustomize = (itemId: string, preset?: CartItem) => {
    const item = items.find((x) => x.id === itemId) || null;
    if (!item) return;
    setCustomizing(item);
    setCustomSize(preset?.size ?? "M");
    setCustomMilk(preset?.milkType ?? "none");
    setCustomSweetPct(preset?.sweetPct ?? 50);
    setCustomShotQty(preset?.extraShotQty ?? 0);
    setCustomNotes(preset?.notes ?? "");
    setEditingKey(preset?.key ?? null);
  };

  const quickAddToCart = (item: Item) => {
    const defaultSweetPct: SweetPct = 50;
    const sugar = sugarFromPercent(defaultSweetPct);
    const key = `${item.id}|sz:M|m:none|s:${defaultSweetPct}|x:0|n:`;
    setCartItems((prev) => {
      const idx = prev.findIndex((ci) => ci.key === key);
      if (idx === -1) {
        return [
          ...prev,
          {
            key,
            itemId: item.id,
            name: item.name,
            price: item.price,
            size: "M",
            milkType: "none",
            sugar,
            sweetPct: defaultSweetPct,
            extraShotQty: 0,
            notes: undefined,
            quantity: 1,
          },
        ];
      }
      const next = [...prev];
      next[idx] = { ...next[idx]!, quantity: next[idx]!.quantity + 1 };
      return next;
    });
    toast.success(`Added ${item.name}`);
  };

  const lineItems = useMemo(() => {
    return cartItems
      .map((ci) => {
        const unit =
          ci.price +
          (SIZE_SURCHARGE[ci.size] ?? 0) +
          (MILK_SURCHARGE[ci.milkType] ?? 0) +
          ci.extraShotQty * EXTRA_SHOT_PRICE;
        return { ...ci, unit, total: unit * ci.quantity };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [cartItems]);

  const pendingRemoveItem = useMemo(
    () => lineItems.find((li) => li.key === pendingRemoveKey) ?? null,
    [lineItems, pendingRemoveKey],
  );

  const itemsTotal = lineItems.reduce((s, li) => s + li.total, 0);
  const taxBreakdown = computeTax(itemsTotal);

  const submitOrder = async () => {
    if (lineItems.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const selectedTable = tables.find((t) => t.id === selectedTableId);
      const tableName = orderType === "dine_in" ? selectedTable?.name ?? null : null;
      const resolvedCustomerName =
        customerName.trim() || tableName || "Walk-in";

      const payload = {
        customerName: resolvedCustomerName,
        tableName,
        orderType,
        isPaid: payNow,
        paymentMethod: payNow ? paymentMethod : null,
        notes: orderNotes.trim() || undefined,
        items: lineItems.map((li) => ({
          menuItemId: Number(li.itemId),
          itemName: li.name,
          quantity: li.quantity,
          unitPriceCents: Math.round(li.unit * 100),
          size: li.size,
          milkType: li.milkType,
          sugarLevel: li.sugar,
          notes:
            [
              li.extraShotQty > 0 ? `extra shot x${li.extraShotQty}` : null,
              li.notes && li.notes.trim() ? li.notes.trim() : null,
            ]
              .filter(Boolean)
              .join("; ") || undefined,
        })),
      };
      const res = await fetch("/api/shop/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error || "Failed to submit order");
      }
      const id = body?.data?.order?.id as number | undefined;
      if (id) {
        setCartItems([]);
        setCustomerName("");
        setOrderNotes("");
        setShowMobileCart(false);
        toast.success(`Order #${id} created`);
        router.push(`/receipt/${id}` as unknown as Route);
      } else {
        throw new Error("Order created without ID");
      }
    } catch (e: any) {
      console.error("Failed to submit order", e);
      toast.error(e?.message || "Failed to submit order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center text-muted-foreground">
        Loading menu…
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-neutral-600">{loadError}</p>
        <Button onClick={loadMenuAndTables} className="bg-amber-800 hover:bg-amber-900 text-white">
          Retry
        </Button>
      </div>
    );
  }

  const cartItemCount = lineItems.reduce((a, b) => a + b.quantity, 0);

  const renderCartControls = () => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-200/50 rounded-xl">
        <button
          type="button"
          onClick={() => setOrderType("dine_in")}
          className={`py-1.5 text-sm font-medium rounded-lg transition-all ${
            orderType === "dine_in"
              ? "bg-white text-neutral-900 shadow-sm"
              : "text-neutral-500 hover:text-neutral-700"
          }`}
        >
          Dine In
        </button>
        <button
          type="button"
          onClick={() => setOrderType("takeaway")}
          className={`py-1.5 text-sm font-medium rounded-lg transition-all ${
            orderType === "takeaway"
              ? "bg-white text-neutral-900 shadow-sm"
              : "text-neutral-500 hover:text-neutral-700"
          }`}
        >
          Takeaway
        </button>
      </div>

      <div className="relative">
        <User className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-neutral-400" />
        <Input
          placeholder={
            orderType === "dine_in" ? "Customer name (optional)" : "Customer name / Walk-in"
          }
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          className="h-9 pl-8 bg-white text-sm"
        />
      </div>
    </div>
  );

  const renderCartFooter = () => (
    <div className="space-y-3">
      {/* Payment option */}
      <div className="rounded-xl border border-neutral-200 bg-white p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-neutral-700 flex items-center gap-1.5">
            <CreditCard className="size-3.5 text-amber-700" /> Payment
          </span>
          <label className="flex items-center gap-1.5 text-xs text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              className="checkbox checkbox-xs checkbox-success"
              checked={payNow}
              onChange={(e) => setPayNow(e.target.checked)}
            />
            Paid now
          </label>
        </div>
        {payNow && (
          <div className="flex flex-wrap gap-1.5">
            {settings.paymentMethods.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  paymentMethod === method
                    ? "bg-amber-900 text-white border-amber-900"
                    : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        )}
      </div>

      <Input
        placeholder="Order note (optional)"
        value={orderNotes}
        onChange={(e) => setOrderNotes(e.target.value)}
        className="h-8 bg-white text-xs"
      />

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-neutral-600">
          <span>Subtotal</span>
          <span className="font-medium tabular-nums">
            {formatCurrency(taxBreakdown.subtotal)}
          </span>
        </div>
        {settings.taxRatePercent > 0 && (
          <div className="flex justify-between text-xs text-neutral-600">
            <span>
              Tax ({settings.taxRatePercent}%{settings.taxInclusive ? " incl." : ""})
            </span>
            <span className="font-medium tabular-nums">{formatCurrency(taxBreakdown.tax)}</span>
          </div>
        )}
        <div className="flex justify-between text-lg font-bold text-neutral-900 pt-1 border-t border-neutral-200">
          <span>Total</span>
          <span className="tabular-nums">{formatCurrency(taxBreakdown.total)}</span>
        </div>
      </div>

      <Button
        className="w-full h-11 text-base bg-amber-900 hover:bg-amber-800 text-white rounded-xl shadow-amber-900/20 shadow-lg"
        disabled={lineItems.length === 0 || submitting}
        onClick={submitOrder}
      >
        {submitting ? "Processing..." : `Submit Order • ${formatCurrency(taxBreakdown.total)}`}
      </Button>
    </div>
  );

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 py-6 grid grid-cols-12 gap-6">
        <section className="col-span-12 lg:col-span-8">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-2xl font-bold tracking-tight">Menu</h2>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search menu..."
                className="pl-9 pr-8 bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                  aria-label="Clear search"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-2 sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 py-2 -mx-2 px-2 border-b sm:static sm:bg-transparent sm:border-none sm:p-0">
            {["All", ...categoryList].map((c) => (
              <Chip
                key={c}
                selected={category === c}
                onClick={() => setCategory(c)}
                className={
                  "rounded-full border px-4 py-1.5 text-sm font-medium transition-all " +
                  (category === c
                    ? "bg-amber-900 text-white border-amber-900 shadow-sm"
                    : "bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900")
                }
              >
                {c}
              </Chip>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 bg-white py-16 text-center text-neutral-500">
              No menu items match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openCustomize(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCustomize(item.id);
                    }
                  }}
                  className="group relative flex flex-col h-full overflow-hidden rounded-xl border bg-white shadow-sm transition-all hover:shadow-md hover:border-amber-200/50 active:scale-[0.98] cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl || "/images/default-menu.svg"}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/images/default-menu.svg";
                      }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-3 flex flex-col flex-1">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-neutral-900 truncate" title={item.name}>
                        {item.name}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                        {item.description || item.categoryName}
                      </p>
                    </div>
                    <div className="mt-auto pt-3 flex items-center justify-between">
                      <div className="text-sm font-bold text-amber-700">
                        {formatCurrency(item.price)}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          quickAddToCart(item);
                        }}
                        title="Quick add"
                        className="rounded-full bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-900 hover:text-white transition-colors"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="hidden lg:block col-span-12 lg:col-span-4 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 border-b border-neutral-100 bg-neutral-50/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-lg text-neutral-900">Current Order</h3>
                <div className="flex items-center gap-1.5">
                  {orderType === "dine_in" && (
                    <button
                      type="button"
                      onClick={() => setShowTableSelectionModal(true)}
                      className="text-xs font-medium px-2.5 py-1.5 bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-colors flex items-center gap-1.5"
                    >
                      <span>{tables.find((t) => t.id === selectedTableId)?.name || "Table"}</span>
                      <span className="text-amber-600 text-[10px]">▼</span>
                    </button>
                  )}
                  {lineItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCartItems([])}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Clear cart"
                      aria-label="Clear cart"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
              {renderCartControls()}
            </div>

            <div className="max-h-[calc(100vh-480px)] overflow-y-auto p-4 space-y-4 min-h-[160px]">
              {lineItems.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="size-12 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400 mb-3">
                    <Coffee className="size-6" />
                  </div>
                  <p className="text-sm text-neutral-500 font-medium">Your cart is empty</p>
                  <p className="text-xs text-neutral-400 mt-1">Click an item to customize or + to quick add</p>
                </div>
              )}

              {lineItems.map((li) => (
                <div key={li.key} className="flex items-start justify-between group">
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => openCustomize(li.itemId, li)}
                  >
                    <div className="font-medium text-neutral-900 truncate">
                      {li.name}{" "}
                      <span className="text-xs font-normal text-neutral-500">({li.size})</span>
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {li.sweetPct}% sweet
                      {li.milkType !== "none" && ` • ${li.milkType} milk`}
                      {li.extraShotQty > 0 && ` • +${li.extraShotQty} shot`}
                      {li.notes && ` • ${li.notes}`}
                    </div>
                    <div className="text-sm font-semibold text-amber-700 mt-1">
                      {formatCurrency(li.unit)}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pl-4">
                    <Quantity
                      value={li.quantity}
                      onChange={(v) =>
                        setCartItems((prev) => {
                          const next = prev.map((ci) =>
                            ci.key === li.key ? { ...ci, quantity: Math.max(0, v) } : ci,
                          );
                          return next.filter((ci) => ci.quantity > 0);
                        })
                      }
                    >
                      {({ dec, inc }) => (
                        <div className="flex items-center gap-2 bg-neutral-50 rounded-lg border border-neutral-200 p-1">
                          <button
                            type="button"
                            className="size-6 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm transition-all text-neutral-600"
                            onClick={() => {
                              if (li.quantity === 1) {
                                setPendingRemoveKey(li.key);
                                return;
                              }
                              dec();
                            }}
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="text-sm font-medium tabular-nums min-w-[1.25rem] text-center">
                            {li.quantity}
                          </span>
                          <button
                            type="button"
                            className="size-6 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm transition-all text-neutral-600"
                            onClick={inc}
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                      )}
                    </Quantity>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 bg-neutral-50 border-t border-neutral-200">{renderCartFooter()}</div>
          </div>
        </aside>
      </div>

      {/* Mobile Floating Cart Bar */}
      <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
        {lineItems.length > 0 && (
          <button
            type="button"
            onClick={() => setShowMobileCart(true)}
            className="w-full bg-neutral-900 text-white p-4 rounded-2xl shadow-xl flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="bg-white/20 px-3 py-1 rounded-lg text-sm font-medium">
                {cartItemCount} {cartItemCount === 1 ? "item" : "items"}
              </div>
              <div className="flex flex-col items-start">
                <span className="text-xs text-neutral-300">Total</span>
                <span className="font-bold text-sm">{formatCurrency(taxBreakdown.total)}</span>
              </div>
            </div>
            <span className="text-sm font-medium">View Order</span>
          </button>
        )}
      </div>

      {/* Mobile Cart Drawer */}
      {showMobileCart && (
        <dialog open className="modal modal-bottom sm:modal-middle">
          <div className="modal-box bg-[#FBF7F2] p-0 overflow-hidden max-h-[85vh] flex flex-col w-full">
            <div className="p-4 border-b border-neutral-200 bg-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg">Current Order</h3>
                {orderType === "dine_in" && (
                  <button
                    type="button"
                    onClick={() => setShowTableSelectionModal(true)}
                    className="text-xs font-medium px-2.5 py-1 bg-amber-100 text-amber-800 rounded-lg"
                  >
                    {tables.find((t) => t.id === selectedTableId)?.name || "Table"} ▼
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowMobileCart(false)}
                className="btn btn-sm btn-circle btn-ghost"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {renderCartControls()}

              {lineItems.map((li) => (
                <div
                  key={li.key}
                  className="flex items-start justify-between border-b border-neutral-200 pb-3 last:border-0"
                >
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => openCustomize(li.itemId, li)}
                  >
                    <div className="font-medium text-neutral-900 truncate">
                      {li.name} ({li.size})
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {li.sweetPct}% sweet
                      {li.milkType !== "none" && ` • ${li.milkType} milk`}
                      {li.extraShotQty > 0 && ` • +${li.extraShotQty} shot`}
                    </div>
                    <div className="text-sm font-semibold text-amber-700 mt-1">
                      {formatCurrency(li.unit)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-3">
                    <button
                      type="button"
                      className="size-7 flex items-center justify-center rounded-md bg-white border border-neutral-200"
                      onClick={() => {
                        if (li.quantity === 1) {
                          setPendingRemoveKey(li.key);
                          return;
                        }
                        setCartItems((prev) =>
                          prev.map((ci) =>
                            ci.key === li.key ? { ...ci, quantity: ci.quantity - 1 } : ci,
                          ),
                        );
                      }}
                    >
                      <Minus className="size-3" />
                    </button>
                    <span className="text-sm font-medium min-w-[1.25rem] text-center">
                      {li.quantity}
                    </span>
                    <button
                      type="button"
                      className="size-7 flex items-center justify-center rounded-md bg-white border border-neutral-200"
                      onClick={() =>
                        setCartItems((prev) =>
                          prev.map((ci) =>
                            ci.key === li.key ? { ...ci, quantity: ci.quantity + 1 } : ci,
                          ),
                        )
                      }
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-neutral-200 bg-white shrink-0">
              {renderCartFooter()}
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setShowMobileCart(false)}>
            <button>close</button>
          </form>
        </dialog>
      )}

      {/* Table Selection Modal */}
      {showTableSelectionModal && (
        <dialog open className="modal">
          <div className="modal-box max-w-md relative rounded-2xl bg-white border border-neutral-200 p-6">
            <button
              type="button"
              className="absolute right-4 top-4 inline-grid place-items-center size-8 rounded-full bg-neutral-100 text-neutral-500 hover:bg-neutral-200 transition-colors"
              onClick={() => setShowTableSelectionModal(false)}
            >
              <X className="size-4" />
            </button>
            <h3 className="font-bold text-lg text-neutral-900 mb-1">Select Table</h3>
            <p className="text-sm text-neutral-500 mb-6">Choose a table for this dine-in order.</p>
            <div className="grid grid-cols-3 gap-3">
              {tables.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => {
                    setSelectedTableId(t.id);
                    setShowTableSelectionModal(false);
                  }}
                  className={`relative flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                    selectedTableId === t.id
                      ? "border-amber-600 bg-amber-50 text-amber-800 shadow-sm"
                      : "border-neutral-100 bg-white text-neutral-600 hover:border-amber-200 hover:bg-neutral-50"
                  }`}
                >
                  <span className="text-base font-bold">{t.name}</span>
                  <span className="text-[11px] text-neutral-400 mt-0.5">{t.maxSeats} seats</span>
                  {selectedTableId === t.id && (
                    <div className="absolute top-2 right-2 size-2 rounded-full bg-amber-600" />
                  )}
                </button>
              ))}
              {tables.length === 0 && (
                <div className="col-span-3 text-center py-8 text-neutral-400 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
                  No tables configured. Add tables in Settings.
                </div>
              )}
            </div>
          </div>
          <form
            method="dialog"
            className="modal-backdrop"
            onClick={() => setShowTableSelectionModal(false)}
          >
            <button>close</button>
          </form>
        </dialog>
      )}

      {/* Customize Modal */}
      {customizing && (
        <dialog open className="modal">
          <div className="modal-box max-w-lg relative rounded-2xl bg-[#FBF7F2] border border-neutral-200">
            <button
              type="button"
              className="absolute right-3 top-3 inline-grid place-items-center size-8 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50"
              onClick={() => {
                setCustomizing(null);
                setEditingKey(null);
              }}
              aria-label="Close"
            >
              ✕
            </button>
            <div className="border-b border-neutral-200 pb-3 mb-4">
              <h3 className="font-semibold text-lg">Customize {customizing.name}</h3>
              <p className="text-sm text-neutral-500 mt-0.5">
                Base price {formatCurrency(customizing.price)}
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <div className="text-sm font-medium mb-2 text-neutral-700">Size</div>
                <div className="flex gap-2">
                  {(["S", "M", "L"] as Size[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setCustomSize(sz)}
                      className={`btn btn-sm rounded-xl px-5 ${
                        customSize === sz
                          ? "bg-[#855439] hover:bg-[#74452d] text-white border-[#855439]"
                          : "btn-outline bg-white text-neutral-700 border-neutral-200"
                      }`}
                    >
                      {sz}
                      {SIZE_SURCHARGE[sz] > 0 ? ` (+${SIZE_SURCHARGE[sz]})` : ""}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium mb-2 text-neutral-700">Milk</div>
                <div className="flex flex-wrap gap-2">
                  {(["none", "whole", "skim", "oat", "soy", "almond"] as Milk[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCustomMilk(m)}
                      className={`btn btn-sm rounded-xl px-3 ${
                        customMilk === m
                          ? "bg-[#855439] hover:bg-[#74452d] text-white border-[#855439]"
                          : "btn-outline bg-white text-neutral-700 border-neutral-200"
                      }`}
                    >
                      {MILK_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium mb-2 text-neutral-700">Sweetness</div>
                <div className="flex flex-wrap gap-2">
                  {sugarPercOptions.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`btn btn-sm rounded-xl px-4 ${
                        customSweetPct === p
                          ? "bg-[#855439] hover:bg-[#74452d] text-white border-[#855439]"
                          : "btn-outline bg-white text-neutral-600 border-neutral-200"
                      }`}
                      onClick={() => setCustomSweetPct(p)}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium mb-2 text-neutral-700">
                  Extra Shot (+{formatCurrency(EXTRA_SHOT_PRICE)} each)
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-[#F4EAE1] border border-amber-200 px-3 py-2">
                  <Coffee className="size-4 text-amber-700" />
                  <span className="flex-1 text-sm">Additional espresso shot</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="inline-grid place-items-center size-8 rounded-md border border-neutral-200 bg-white shadow-sm text-neutral-700"
                      onClick={() => setCustomShotQty((v) => Math.max(0, v - 1))}
                      disabled={customShotQty <= 0}
                    >
                      −
                    </button>
                    <span className="px-2 tabular-nums text-sm min-w-6 text-center">
                      {customShotQty}
                    </span>
                    <button
                      type="button"
                      className="inline-grid place-items-center size-8 rounded-md border border-neutral-200 bg-white shadow-sm text-neutral-700"
                      onClick={() => setCustomShotQty((v) => Math.min(MAX_EXTRA_SHOT, v + 1))}
                      disabled={customShotQty >= MAX_EXTRA_SHOT}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium mb-2 text-neutral-700">Notes</div>
                <textarea
                  className="textarea textarea-bordered w-full rounded-xl bg-white"
                  placeholder="Add any special instructions..."
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  rows={2}
                />
              </div>
            </div>

            <div className="modal-action mt-6 -mx-6 px-6 py-4 bg-white/80 border-t border-neutral-200 rounded-b-2xl w-auto flex items-center gap-3 justify-between">
              <button
                className="btn btn-outline rounded-xl min-w-24 bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                onClick={() => {
                  setCustomizing(null);
                  setEditingKey(null);
                }}
                type="button"
              >
                Cancel
              </button>
              <button
                className="btn bg-[#855439] border-[#855439] hover:bg-[#74452d] text-white shadow-md rounded-xl flex-1 justify-center h-11"
                type="button"
                onClick={() => {
                  if (!customizing) return;
                  const sugar = sugarFromPercent(customSweetPct);
                  const trimmed = customNotes.trim();
                  const baseKey = `${customizing.id}|sz:${customSize}|m:${customMilk}|s:${customSweetPct}|x:${customShotQty}|n:${trimmed}`;
                  setCartItems((prev) => {
                    if (editingKey) {
                      const uidMatch = editingKey.match(/\|u:([^|]+)$/);
                      const uid = uidMatch
                        ? uidMatch[1]
                        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                      const newKey = `${baseKey}|u:${uid}`;
                      return prev.map((ci) =>
                        ci.key === editingKey
                          ? {
                              ...ci,
                              key: newKey,
                              size: customSize,
                              milkType: customMilk,
                              sugar,
                              sweetPct: customSweetPct,
                              extraShotQty: customShotQty,
                              notes: trimmed || undefined,
                            }
                          : ci,
                      );
                    }
                    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                    const newKey = `${baseKey}|u:${uid}`;
                    return [
                      ...prev,
                      {
                        key: newKey,
                        itemId: customizing.id,
                        name: customizing.name,
                        price: customizing.price,
                        size: customSize,
                        milkType: customMilk,
                        sugar,
                        sweetPct: customSweetPct,
                        extraShotQty: customShotQty,
                        notes: trimmed || undefined,
                        quantity: 1,
                      },
                    ];
                  });
                  setCustomizing(null);
                  setEditingKey(null);
                }}
              >
                <Check className="size-4 mr-1" />
                {editingKey ? "Save Changes" : "Add to Order"} •{" "}
                {formatCurrency(
                  customizing.price +
                    SIZE_SURCHARGE[customSize] +
                    MILK_SURCHARGE[customMilk] +
                    customShotQty * EXTRA_SHOT_PRICE,
                )}
              </button>
            </div>
          </div>
          <form
            method="dialog"
            className="modal-backdrop"
            onClick={() => {
              setCustomizing(null);
              setEditingKey(null);
            }}
          >
            <button>close</button>
          </form>
        </dialog>
      )}

      {/* Remove Item Confirm Modal */}
      {pendingRemoveItem && (
        <dialog open className="modal">
          <div className="modal-box max-w-sm relative rounded-2xl bg-[#FBF7F2] border border-neutral-200">
            <button
              type="button"
              className="absolute right-3 top-3 inline-grid place-items-center size-8 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50"
              onClick={() => setPendingRemoveKey(null)}
              aria-label="Close"
            >
              ✕
            </button>
            <div className="pb-3 mb-4">
              <h3 className="font-semibold text-neutral-900">Remove this item?</h3>
              <p className="text-sm text-neutral-500 mt-1">
                {pendingRemoveItem.name} × {pendingRemoveItem.quantity}
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                className="btn btn-outline rounded-xl min-w-24 bg-white border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                onClick={() => setPendingRemoveKey(null)}
              >
                Keep
              </button>
              <button
                type="button"
                className="btn bg-[#855439] border-[#855439] hover:bg-[#74452d] text-white rounded-xl min-w-24"
                onClick={() => {
                  setCartItems((prev) => prev.filter((ci) => ci.key !== pendingRemoveItem.key));
                  setPendingRemoveKey(null);
                }}
              >
                Remove
              </button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setPendingRemoveKey(null)}>
            <button>close</button>
          </form>
        </dialog>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center text-muted-foreground">
          Loading POS…
        </div>
      }
    >
      <PosContent />
    </Suspense>
  );
}
