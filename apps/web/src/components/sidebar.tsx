"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  Coffee,
  ClipboardList,
  FileText,
  Users,
  BarChart3,
  Settings as SettingsIcon,
  Square,
  Menu,
  X,
  BookOpen,
  LogIn,
} from "lucide-react";
import { useStoreSettings } from "@/store/store-settings";

const navSections = [
  {
    title: "Main",
    items: [
      { href: "/", label: "POS", icon: Square },
      { href: "/orders", label: "Orders", icon: ClipboardList },
      { href: "/menu", label: "Digital Menu", icon: BookOpen },
    ],
  },
  {
    title: "Offering",
    items: [{ href: "/invoices", label: "Invoices", icon: FileText }],
  },
  {
    title: "Back Office",
    items: [
      { href: "/users", label: "Users", icon: Users },
      { href: "/reports", label: "Reports", icon: BarChart3 },
      { href: "/settings", label: "Settings", icon: SettingsIcon },
    ],
  },
];

export default function Sidebar() {
  const { storeName, settings } = useStoreSettings();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const brand = (
    <Link href="/" className="flex items-center gap-3 text-xl font-semibold">
      <div className="size-7 rounded-lg bg-amber-800 text-white inline-grid place-items-center overflow-hidden shrink-0">
        {settings.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={settings.logoUrl} alt="Logo" className="size-full object-cover" />
        ) : (
          <Coffee className="size-4" />
        )}
      </div>
      <span className="truncate">{storeName}</span>
    </Link>
  );

  const renderNav = (onSelect?: () => void) => (
    <nav className="space-y-6">
      {navSections.map((section) => (
        <div key={section.title} className="space-y-2">
          <div className="px-3 text-xs font-semibold uppercase tracking-wider text-neutral-400">
            {section.title}
          </div>
          <div className="space-y-1">
            {section.items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== "/" && pathname?.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href as any}
                  onClick={onSelect}
                  className={clsx(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-amber-100 text-amber-900"
                      : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
      <div className="pt-4 border-t border-neutral-200">
        <Link
          href={"/login" as any}
          onClick={onSelect}
          className={clsx(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            pathname?.startsWith("/login") || pathname?.startsWith("/dashboard")
              ? "bg-amber-100 text-amber-900"
              : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
          )}
        >
          <LogIn className="size-4 shrink-0" />
          <span>Account / Login</span>
        </Link>
      </div>
    </nav>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="md:hidden print:hidden sticky top-0 z-30 flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3">
        {brand}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center justify-center rounded-lg border border-neutral-200 p-2 text-neutral-700 hover:bg-neutral-50"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden print:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white h-full border-r border-neutral-200 p-4 flex flex-col shadow-xl">
            <div className="flex items-center justify-between gap-2">
              {brand}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <hr className="my-4 border-neutral-200" />
            <div className="flex-1 overflow-y-auto">{renderNav(() => setMobileOpen(false))}</div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:block print:hidden w-64 shrink-0 border-r border-[--color-sidebar-border] bg-[--color-sidebar] text-[--color-sidebar-foreground]">
        <div className="p-4 sticky top-0 h-dvh overflow-y-auto flex flex-col">
          {brand}
          <hr className="my-4 border-[--color-sidebar-border]" />
          <div className="flex-1">{renderNav()}</div>
        </div>
      </aside>
    </>
  );
}
