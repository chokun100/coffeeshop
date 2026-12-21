"use client";

import { useEffect, useMemo, useState } from "react";
import { Coffee, MapPin, Phone, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useStoreSettings } from "@/store/store-settings";

type MenuCategory = {
  id: number;
  name: string;
  description: string | null;
  items: Array<{
    id: number;
    name: string;
    description: string | null;
    priceCents: number;
    imageUrl: string | null;
  }>;
};

export default function DigitalMenuPage() {
  const { settings, formatCurrency } = useStoreSettings();
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [activeCat, setActiveCat] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/shop/menu", { cache: "no-store" })
      .then((r) => r.json())
      .then((body) => {
        setCategories(body?.data?.categories || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const visibleCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .filter((c) => activeCat === "all" || c.id === activeCat)
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (it) =>
            !q ||
            it.name.toLowerCase().includes(q) ||
            (it.description?.toLowerCase().includes(q) ?? false),
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, activeCat, query]);

  if (!settings.enableQrMenu) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 text-center">
        <div className="max-w-sm space-y-2">
          <Coffee className="size-10 mx-auto text-neutral-300" />
          <h1 className="text-lg font-semibold text-neutral-800">Digital Menu Unavailable</h1>
          <p className="text-sm text-neutral-500">
            The digital menu is currently disabled in Store Settings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div className="rounded-2xl bg-amber-900 text-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="size-14 rounded-xl bg-white/15 flex items-center justify-center overflow-hidden shrink-0">
            {settings.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={settings.logoUrl} alt="Logo" className="size-full object-cover" />
            ) : (
              <Coffee className="size-7 text-white" />
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{settings.storeName}</h1>
            <div className="text-xs text-amber-100 mt-1 flex flex-wrap gap-3">
              {settings.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" /> {settings.address}
                </span>
              )}
              {settings.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="size-3" /> {settings.phone}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-amber-200" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search drinks..."
            className="pl-9 bg-white/15 border-white/25 text-white placeholder:text-amber-100/80"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCat("all")}
          className={`rounded-full px-4 py-1.5 text-sm font-medium border ${
            activeCat === "all"
              ? "bg-amber-900 text-white border-amber-900"
              : "bg-white text-neutral-700 border-neutral-200"
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveCat(c.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium border ${
              activeCat === c.id
                ? "bg-amber-900 text-white border-amber-900"
                : "bg-white text-neutral-700 border-neutral-200"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-neutral-500">Loading menu…</div>
      ) : visibleCategories.length === 0 ? (
        <div className="py-12 text-center text-neutral-400">No items match your search.</div>
      ) : (
        <div className="space-y-8">
          {visibleCategories.map((cat) => (
            <section key={cat.id} className="space-y-4">
              <div className="border-b border-neutral-200 pb-2">
                <h2 className="text-lg font-bold text-neutral-900">{cat.name}</h2>
                {cat.description && (
                  <p className="text-xs text-neutral-500 mt-0.5">{cat.description}</p>
                )}
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {cat.items.map((it) => (
                  <div
                    key={it.id}
                    className="rounded-xl border border-neutral-200 bg-white overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-neutral-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={it.imageUrl || "/images/default-menu.svg"}
                        alt={it.name}
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-4 flex flex-col flex-1">
                      <div className="font-semibold text-neutral-900">{it.name}</div>
                      {it.description && (
                        <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                          {it.description}
                        </p>
                      )}
                      <div className="mt-auto pt-3 text-base font-bold text-amber-800">
                        {formatCurrency(it.priceCents / 100)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
