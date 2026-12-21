"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { calculateTax, formatMoney, parsePaymentMethods } from "@/lib/shop-utils";

export { calculateTax, formatMoney, parsePaymentMethods };

const STORE_NAME_KEY = "storeName";

export type ShopSettings = {
  id?: number;
  storeName: string;
  address: string;
  email: string;
  phone: string;
  currency: string;
  logoUrl: string;
  enablePrint: boolean;
  showStoreDetails: boolean;
  showCustomerDetails: boolean;
  printFormat: "58mm" | "80mm";
  printHeader: string;
  printFooter: string;
  showNotes: boolean;
  printToken: boolean;
  taxRatePercent: number;
  taxInclusive: boolean;
  enableQrMenu: boolean;
  paymentMethods: string[];
};

const DEFAULT_SETTINGS: ShopSettings = {
  storeName: "Cafe Station",
  address: "",
  email: "",
  phone: "",
  currency: "THB",
  logoUrl: "",
  enablePrint: true,
  showStoreDetails: true,
  showCustomerDetails: false,
  printFormat: "80mm",
  printHeader: "",
  printFooter: "",
  showNotes: true,
  printToken: true,
  taxRatePercent: 7,
  taxInclusive: true,
  enableQrMenu: true,
  paymentMethods: ["Cash", "Card", "PromptPay QR"],
};

export type StoreSettingsContextValue = {
  storeName: string;
  setStoreName: (name: string) => void;
  settings: ShopSettings;
  updateSettingsLocal: (patch: Partial<ShopSettings>) => void;
  refreshSettings: () => Promise<void>;
  formatCurrency: (amount: number) => string;
  computeTax: (amount: number) => { subtotal: number; tax: number; total: number };
};

const StoreSettingsContext = createContext<StoreSettingsContextValue | undefined>(undefined);

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);

  const applyServerSettings = useCallback((raw: any) => {
    const storeName =
      typeof raw?.storeName === "string" && raw.storeName.trim()
        ? raw.storeName.trim()
        : DEFAULT_SETTINGS.storeName;

    const next: ShopSettings = {
      id: raw?.id,
      storeName,
      address: typeof raw?.address === "string" ? raw.address : "",
      email: typeof raw?.email === "string" ? raw.email : "",
      phone: typeof raw?.phone === "string" ? raw.phone : "",
      currency:
        typeof raw?.currency === "string" && raw.currency.trim()
          ? raw.currency.trim()
          : DEFAULT_SETTINGS.currency,
      logoUrl: typeof raw?.logoUrl === "string" ? raw.logoUrl : "",
      enablePrint:
        typeof raw?.enablePrint === "boolean" ? raw.enablePrint : DEFAULT_SETTINGS.enablePrint,
      showStoreDetails:
        typeof raw?.showStoreDetails === "boolean"
          ? raw.showStoreDetails
          : DEFAULT_SETTINGS.showStoreDetails,
      showCustomerDetails:
        typeof raw?.showCustomerDetails === "boolean"
          ? raw.showCustomerDetails
          : DEFAULT_SETTINGS.showCustomerDetails,
      printFormat: raw?.printFormat === "58mm" ? "58mm" : "80mm",
      printHeader: typeof raw?.printHeader === "string" ? raw.printHeader : "",
      printFooter: typeof raw?.printFooter === "string" ? raw.printFooter : "",
      showNotes: typeof raw?.showNotes === "boolean" ? raw.showNotes : DEFAULT_SETTINGS.showNotes,
      printToken:
        typeof raw?.printToken === "boolean" ? raw.printToken : DEFAULT_SETTINGS.printToken,
      taxRatePercent:
        typeof raw?.taxRatePercent === "number"
          ? raw.taxRatePercent
          : DEFAULT_SETTINGS.taxRatePercent,
      taxInclusive:
        typeof raw?.taxInclusive === "boolean" ? raw.taxInclusive : DEFAULT_SETTINGS.taxInclusive,
      enableQrMenu:
        typeof raw?.enableQrMenu === "boolean" ? raw.enableQrMenu : DEFAULT_SETTINGS.enableQrMenu,
      paymentMethods: parsePaymentMethods(raw?.paymentMethods),
    };

    setSettings(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORE_NAME_KEY, next.storeName);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/shop/settings", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load settings");
      const json = await res.json();
      if (json?.data?.settings) {
        applyServerSettings(json.data.settings);
      }
    } catch {
      if (typeof window !== "undefined") {
        const saved = window.localStorage.getItem(STORE_NAME_KEY);
        if (saved && saved.trim()) {
          setSettings((prev) => ({ ...prev, storeName: saved.trim() }));
        }
      }
    }
  }, [applyServerSettings]);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const setStoreName = useCallback((name: string) => {
    const trimmed = name.trim() || "Cafe Station";
    setSettings((prev) => ({ ...prev, storeName: trimmed }));
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORE_NAME_KEY, trimmed);
    }
  }, []);

  const updateSettingsLocal = useCallback((patch: Partial<ShopSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (typeof window !== "undefined" && patch.storeName) {
        window.localStorage.setItem(STORE_NAME_KEY, next.storeName);
      }
      return next;
    });
  }, []);

  const formatCurrency = useCallback(
    (amount: number) => formatMoney(amount, settings.currency),
    [settings.currency],
  );

  const computeTax = useCallback(
    (amount: number) => calculateTax(amount, settings.taxRatePercent, settings.taxInclusive),
    [settings.taxRatePercent, settings.taxInclusive],
  );

  const value = useMemo<StoreSettingsContextValue>(
    () => ({
      storeName: settings.storeName,
      setStoreName,
      settings,
      updateSettingsLocal,
      refreshSettings,
      formatCurrency,
      computeTax,
    }),
    [settings, setStoreName, updateSettingsLocal, refreshSettings, formatCurrency, computeTax],
  );

  return <StoreSettingsContext.Provider value={value}>{children}</StoreSettingsContext.Provider>;
}

export function useStoreSettings() {
  const ctx = useContext(StoreSettingsContext);
  if (!ctx) throw new Error("useStoreSettings must be used within StoreSettingsProvider");
  return ctx;
}
