"use client";

import { useEffect, useRef, useState } from "react";
import type React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Pencil,
  Trash2,
  Image as ImageIcon,
  Plus,
  Search,
  Filter,
  X,
  ExternalLink,
  Copy,
} from "lucide-react";
import TablesSettings from "./tables";
import { useStoreSettings } from "@/store/store-settings";

type MenuItem = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  categoryId: number;
  categoryName: string;
};

type MenuCategory = {
  id: number;
  name: string;
  description: string | null;
  items: MenuItem[];
};

type SettingsSection = "details" | "print" | "tables" | "menu" | "tax" | "payments";

const CURRENCY_OPTIONS = [
  { code: "THB", label: "Thai Baht (฿)" },
  { code: "USD", label: "US Dollar ($)" },
  { code: "EUR", label: "Euro (€)" },
  { code: "JPY", label: "Japanese Yen (¥)" },
];

export default function SettingsPage() {
  const { settings, updateSettingsLocal, refreshSettings, formatCurrency } = useStoreSettings();
  const [section, setSection] = useState<SettingsSection>("details");

  // Store details
  const [storeNameInput, setStoreNameInput] = useState(settings.storeName);
  const [address, setAddress] = useState(settings.address);
  const [email, setEmail] = useState(settings.email);
  const [phone, setPhone] = useState(settings.phone);
  const [currency, setCurrency] = useState(settings.currency);
  const [enableQrMenu, setEnableQrMenu] = useState(settings.enableQrMenu);

  // Print settings
  const [enablePrint, setEnablePrint] = useState(settings.enablePrint);
  const [showStoreDetails, setShowStoreDetails] = useState(settings.showStoreDetails);
  const [showCustomerDetails, setShowCustomerDetails] = useState(settings.showCustomerDetails);
  const [printFormat, setPrintFormat] = useState<"58mm" | "80mm">(settings.printFormat);
  const [printHeader, setPrintHeader] = useState(settings.printHeader);
  const [printFooter, setPrintFooter] = useState(settings.printFooter);
  const [showNotes, setShowNotes] = useState(settings.showNotes);
  const [printToken, setPrintToken] = useState(settings.printToken);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);

  // Tax settings
  const [taxRatePercent, setTaxRatePercent] = useState(settings.taxRatePercent);
  const [taxInclusive, setTaxInclusive] = useState(settings.taxInclusive);

  // Payment methods
  const [paymentMethods, setPaymentMethods] = useState<string[]>(settings.paymentMethods);
  const [newPaymentMethod, setNewPaymentMethod] = useState("");

  const [savingSettings, setSavingSettings] = useState(false);

  // Menu Management State
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"name" | "price">("name");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");

  // Add item modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItem, setNewItem] = useState({
    name: "",
    description: "",
    price: "",
    categoryId: "",
    newCategoryName: "",
    imageUrl: "",
  });
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Edit item modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    price: "",
    categoryId: "",
    imageUrl: "",
  });

  // Delete item confirmation
  const [deletingItem, setDeletingItem] = useState<MenuItem | null>(null);

  const [uploading, setUploading] = useState(false);
  const addFileInputRef = useRef<HTMLInputElement | null>(null);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync form state whenever settings load from context
  useEffect(() => {
    setStoreNameInput(settings.storeName);
    setAddress(settings.address);
    setEmail(settings.email);
    setPhone(settings.phone);
    setCurrency(settings.currency);
    setEnableQrMenu(settings.enableQrMenu);
    setEnablePrint(settings.enablePrint);
    setShowStoreDetails(settings.showStoreDetails);
    setShowCustomerDetails(settings.showCustomerDetails);
    setPrintFormat(settings.printFormat);
    setPrintHeader(settings.printHeader);
    setPrintFooter(settings.printFooter);
    setShowNotes(settings.showNotes);
    setPrintToken(settings.printToken);
    setLogoUrl(settings.logoUrl);
    setTaxRatePercent(settings.taxRatePercent);
    setTaxInclusive(settings.taxInclusive);
    setPaymentMethods(settings.paymentMethods);
  }, [settings]);

  const fetchMenu = () => {
    setLoading(true);
    fetch("/api/shop/menu", { cache: "no-store" })
      .then((res) => res.json())
      .then((body) => {
        const cats: MenuCategory[] = (body?.data?.categories || []).map((c: any) => ({
          id: c.id,
          name: c.name,
          description: c.description || null,
          items: (c.items || []).map((it: any) => ({
            id: it.id,
            name: it.name,
            description: it.description || null,
            imageUrl: it.imageUrl || null,
            price: (it.priceCents ?? 0) / 100,
            categoryId: c.id,
            categoryName: c.name,
          })),
        }));
        setCategories(cats);
      })
      .catch(() => toast.error("Failed to load menu"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const uploadImage = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/image", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Image upload failed");
      }
      const url = json?.data?.url as string | undefined;
      if (url) {
        toast.success("Image uploaded");
        return url;
      }
      return null;
    } catch (err: any) {
      toast.error(err?.message || "Image upload failed");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const saveSettingsPatch = async (patch: Record<string, any>, successMsg = "Settings saved") => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/shop/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to save settings");
      }
      await refreshSettings();
      toast.success(successMsg);
    } catch (err: any) {
      updateSettingsLocal(patch);
      toast.error(err?.message || "Failed to save settings to server");
    } finally {
      setSavingSettings(false);
    }
  };

  const openEdit = (it: MenuItem) => {
    setEditingItem(it);
    setEditForm({
      name: it.name,
      description: it.description || "",
      price: String(it.price),
      categoryId: String(it.categoryId),
      imageUrl: it.imageUrl || "",
    });
  };

  const handleCreateItem = async () => {
    const parsedPrice = parseFloat(newItem.price);
    if (!newItem.name.trim() || isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Enter a valid item name and price");
      return;
    }
    setUploading(true);
    try {
      let categoryId = newItem.categoryId;
      if (isCreatingCategory) {
        if (!newItem.newCategoryName.trim()) {
          toast.error("Enter a new category name");
          return;
        }
        const resCat = await fetch("/api/shop/menu/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: newItem.newCategoryName.trim() }),
        });
        const jsonCat = await resCat.json();
        if (!resCat.ok) throw new Error(jsonCat?.error || "Failed to create category");
        categoryId = String(jsonCat.data.category.id);
      }

      if (!categoryId) {
        toast.error("Select a category");
        return;
      }

      const resItem = await fetch("/api/shop/menu/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newItem.name.trim(),
          description: newItem.description.trim() || null,
          priceCents: Math.round(parsedPrice * 100),
          categoryId: Number(categoryId),
          imageUrl: newItem.imageUrl.trim() || null,
        }),
      });
      const jsonItem = await resItem.json();
      if (!resItem.ok) throw new Error(jsonItem?.error || "Failed to create item");

      toast.success(`Added "${newItem.name.trim()}" to menu`);
      setShowAddModal(false);
      setNewItem({
        name: "",
        description: "",
        price: "",
        categoryId: "",
        newCategoryName: "",
        imageUrl: "",
      });
      fetchMenu();
    } catch (e: any) {
      toast.error(e?.message || "Failed to save item");
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateItem = async () => {
    if (!editingItem) return;
    const parsedPrice = parseFloat(editForm.price);
    if (!editForm.name.trim() || isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Enter a valid item name and price");
      return;
    }
    setUploading(true);
    try {
      const res = await fetch(`/api/shop/menu/items/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          description: editForm.description.trim() || null,
          priceCents: Math.round(parsedPrice * 100),
          categoryId: Number(editForm.categoryId),
          imageUrl: editForm.imageUrl.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to update item");

      toast.success(`Updated "${editForm.name.trim()}"`);
      setEditingItem(null);
      fetchMenu();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update item");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    try {
      const res = await fetch(`/api/shop/menu/items/${deletingItem.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete item");
      toast.success(`Removed "${deletingItem.name}"`);
      setDeletingItem(null);
      fetchMenu();
    } catch {
      toast.error("Failed to remove menu item");
    }
  };

  const navItems: Array<{ key: SettingsSection; label: string }> = [
    { key: "details", label: "Details" },
    { key: "print", label: "Print Settings" },
    { key: "tables", label: "Tables" },
    { key: "menu", label: "Menu Items" },
    { key: "tax", label: "Tax Setup" },
    { key: "payments", label: "Payment Types" },
  ];

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted-foreground">Loading…</div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 flex flex-col md:flex-row gap-6">
      {/* Mobile horizontal tabs */}
      <div className="flex md:hidden gap-2 overflow-x-auto pb-1">
        {navItems.map((it) => (
          <button
            key={it.key}
            type="button"
            className={
              "shrink-0 rounded-full px-3.5 py-1.5 text-sm border " +
              (section === it.key
                ? "bg-amber-900 text-white border-amber-900"
                : "bg-white text-neutral-700 border-neutral-200")
            }
            onClick={() => setSection(it.key)}
          >
            {it.label}
          </button>
        ))}
      </div>

      {/* Left settings nav */}
      <aside className="hidden md:block w-56 shrink-0">
        <nav className="space-y-1 sticky top-6">
          {navItems.map((it) => (
            <button
              key={it.key}
              type="button"
              className={
                "w-full text-left rounded-lg px-3 py-2 text-sm font-medium " +
                (section === it.key
                  ? "bg-amber-50 text-amber-900 border border-amber-200"
                  : "text-neutral-700 hover:bg-neutral-50 border border-transparent")
              }
              onClick={() => setSection(it.key)}
            >
              {it.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        {/* DETAILS */}
        {section === "details" && (
          <div className="max-w-4xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-neutral-900">Store Details</h1>
              <p className="text-sm text-neutral-500 mt-1">
                Manage your store information and preferences.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-neutral-100">
                <h2 className="font-semibold text-neutral-900">General Information</h2>
              </div>
              <div className="p-6 space-y-6">
                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-neutral-700">Store Name</label>
                    <Input
                      placeholder="e.g. Cafe Station"
                      value={storeNameInput}
                      onChange={(e) => setStoreNameInput(e.target.value)}
                      className="bg-neutral-50 focus:bg-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-neutral-700">Email</label>
                    <Input
                      type="email"
                      placeholder="contact@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-neutral-50 focus:bg-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-neutral-700">Phone</label>
                    <Input
                      placeholder="+66 81 234 5678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="bg-neutral-50 focus:bg-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-neutral-700">Currency</label>
                    <select
                      className="select select-bordered w-full bg-neutral-50 focus:bg-white"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-neutral-700">Address</label>
                  <textarea
                    className="flex min-h-[80px] w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    rows={3}
                    placeholder="123 Coffee Street, Bangkok, Thailand"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-neutral-100">
                <h2 className="font-semibold text-neutral-900">Digital Menu & QR</h2>
                <p className="text-sm text-neutral-500 mt-1">
                  Share a read-only digital menu with your customers.
                </p>
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div>
                    <div className="font-medium text-neutral-900">Enable Digital Menu</div>
                    <div className="text-sm text-neutral-500 mt-0.5">
                      Allow customers to browse your menu at /menu.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-success"
                    checked={enableQrMenu}
                    onChange={(e) => setEnableQrMenu(e.target.checked)}
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 bg-white"
                    type="button"
                    onClick={async () => {
                      const url = `${window.location.origin}/menu`;
                      try {
                        await navigator.clipboard.writeText(url);
                        toast.success("Copied digital menu URL to clipboard");
                      } catch {
                        toast.info(url);
                      }
                    }}
                  >
                    <Copy className="size-4 mr-2" /> Copy Menu Link
                  </Button>
                  <Button asChild variant="outline" className="flex-1 bg-white">
                    <Link href={"/menu" as any}>
                      <ExternalLink className="size-4 mr-2" /> View Digital Menu
                    </Link>
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                className="bg-amber-700 hover:bg-amber-800 text-white min-w-32"
                type="button"
                disabled={savingSettings}
                onClick={() =>
                  void saveSettingsPatch(
                    {
                      storeName: storeNameInput.trim() || "Cafe Station",
                      address: address.trim() || null,
                      email: email.trim() || null,
                      phone: phone.trim() || null,
                      currency,
                      enableQrMenu,
                    },
                    "Store details saved",
                  )
                }
              >
                {savingSettings ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}

        {/* PRINT */}
        {section === "print" && (
          <div className="max-w-4xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-neutral-900">Print Settings</h1>
              <p className="text-sm text-neutral-500 mt-1">
                Configure receipt printing and layout.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                <div>
                  <div className="font-medium text-neutral-900">Enable Print</div>
                  <div className="text-sm text-neutral-500 mt-0.5">
                    Show print button on receipt pages.
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="toggle toggle-success"
                  checked={enablePrint}
                  onChange={(e) => setEnablePrint(e.target.checked)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100 cursor-pointer">
                  <div>
                    <div className="font-medium text-neutral-900">Show Store Details</div>
                    <div className="text-xs text-neutral-500">Address & contact info</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-success toggle-sm"
                    checked={showStoreDetails}
                    onChange={(e) => setShowStoreDetails(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100 cursor-pointer">
                  <div>
                    <div className="font-medium text-neutral-900">Show Customer Details</div>
                    <div className="text-xs text-neutral-500">Customer name & table</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-success toggle-sm"
                    checked={showCustomerDetails}
                    onChange={(e) => setShowCustomerDetails(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100 cursor-pointer">
                  <div>
                    <div className="font-medium text-neutral-900">Show Item Notes</div>
                    <div className="text-xs text-neutral-500">Size, milk, sweetness & notes</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-success toggle-sm"
                    checked={showNotes}
                    onChange={(e) => setShowNotes(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100 cursor-pointer">
                  <div>
                    <div className="font-medium text-neutral-900">Print Queue Token</div>
                    <div className="text-xs text-neutral-500">Show queue number (M01)</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle toggle-success toggle-sm"
                    checked={printToken}
                    onChange={(e) => setPrintToken(e.target.checked)}
                  />
                </label>
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-100">
                <label className="text-sm font-medium text-neutral-700">Paper Format</label>
                <select
                  className="select select-bordered w-full bg-neutral-50 focus:bg-white"
                  value={printFormat}
                  onChange={(e) =>
                    setPrintFormat((e.target.value as "58mm" | "80mm") || "80mm")
                  }
                >
                  <option value="80mm">80mm (Standard Thermal)</option>
                  <option value="58mm">58mm (Compact)</option>
                </select>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-neutral-700">Header Text</label>
                  <textarea
                    className="flex min-h-[80px] w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:bg-white"
                    rows={3}
                    placeholder="Welcome to Cafe Station"
                    value={printHeader}
                    onChange={(e) => setPrintHeader(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-neutral-700">Footer Text</label>
                  <textarea
                    className="flex min-h-[80px] w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:bg-white"
                    rows={3}
                    placeholder="Thank you, please come again!"
                    value={printFooter}
                    onChange={(e) => setPrintFooter(e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-start gap-5">
                <div className="size-20 rounded-xl border-2 border-dashed border-neutral-200 flex items-center justify-center bg-neutral-50 overflow-hidden shrink-0">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <ImageIcon className="size-6 text-neutral-300" />
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-sm font-medium text-neutral-700">Receipt Logo URL</label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="https://... or /api/uploads/..."
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      className="bg-neutral-50 focus:bg-white"
                    />
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e: React.ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadImage(file);
                        if (url) setLogoUrl(url);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      variant="outline"
                      type="button"
                      disabled={uploading}
                      onClick={() => logoFileInputRef.current?.click()}
                    >
                      {uploading ? "Uploading..." : "Upload"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                className="bg-amber-700 hover:bg-amber-800 text-white min-w-32"
                type="button"
                disabled={savingSettings}
                onClick={() =>
                  void saveSettingsPatch(
                    {
                      enablePrint,
                      showStoreDetails,
                      showCustomerDetails,
                      printFormat,
                      printHeader: printHeader.trim() || null,
                      printFooter: printFooter.trim() || null,
                      showNotes,
                      printToken,
                      logoUrl: logoUrl.trim() || null,
                    },
                    "Print settings saved",
                  )
                }
              >
                {savingSettings ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}

        {/* TABLES */}
        {section === "tables" && <TablesSettings />}

        {/* TAX SETUP */}
        {section === "tax" && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-neutral-900">Tax Setup</h1>
              <p className="text-sm text-neutral-500 mt-1">
                Configure VAT / sales tax applied to POS orders, invoices, receipts, and reports.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Tax Rate (%)</label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={taxRatePercent}
                  onChange={(e) =>
                    setTaxRatePercent(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="max-w-xs bg-neutral-50 focus:bg-white"
                />
              </div>

              <label className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 border border-neutral-100 cursor-pointer">
                <div>
                  <div className="font-medium text-neutral-900">Prices Include Tax</div>
                  <div className="text-xs text-neutral-500 mt-0.5">
                    When enabled, menu prices already include tax (e.g., VAT-inclusive Thailand pricing).
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="toggle toggle-success"
                  checked={taxInclusive}
                  onChange={(e) => setTaxInclusive(e.target.checked)}
                />
              </label>

              <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4 text-sm text-amber-900 space-y-1">
                <div className="font-semibold">Preview on a {formatCurrency(100)} item</div>
                {(() => {
                  const rate = taxRatePercent / 100;
                  const sub = taxInclusive ? 100 / (1 + rate) : 100;
                  const tax = taxInclusive ? 100 - sub : 100 * rate;
                  const tot = taxInclusive ? 100 : 100 + tax;
                  return (
                    <div className="text-xs space-y-0.5">
                      <div>Subtotal: {formatCurrency(sub)}</div>
                      <div>Tax ({taxRatePercent}%): {formatCurrency(tax)}</div>
                      <div className="font-bold">Total: {formatCurrency(tot)}</div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                className="bg-amber-700 hover:bg-amber-800 text-white min-w-32"
                disabled={savingSettings}
                onClick={() =>
                  void saveSettingsPatch(
                    { taxRatePercent, taxInclusive },
                    "Tax settings saved",
                  )
                }
              >
                {savingSettings ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}

        {/* PAYMENT TYPES */}
        {section === "payments" && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-neutral-900">Payment Types</h1>
              <p className="text-sm text-neutral-500 mt-1">
                Manage accepted payment methods shown during checkout and order settlement.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-6 space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Add method (e.g. LinePay, TrueMoney)"
                  value={newPaymentMethod}
                  onChange={(e) => setNewPaymentMethod(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const v = newPaymentMethod.trim();
                      if (v && !paymentMethods.includes(v)) {
                        setPaymentMethods((prev) => [...prev, v]);
                        setNewPaymentMethod("");
                      }
                    }
                  }}
                  className="bg-neutral-50 focus:bg-white"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const v = newPaymentMethod.trim();
                    if (!v) return;
                    if (paymentMethods.includes(v)) {
                      toast.info("Method already exists");
                      return;
                    }
                    setPaymentMethods((prev) => [...prev, v]);
                    setNewPaymentMethod("");
                  }}
                >
                  <Plus className="size-4 mr-1" /> Add
                </Button>
              </div>

              <div className="space-y-2">
                {paymentMethods.map((m) => (
                  <div
                    key={m}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5"
                  >
                    <span className="font-medium text-sm text-neutral-800">{m}</span>
                    <button
                      type="button"
                      className="text-rose-500 hover:text-rose-700 p-1"
                      onClick={() => {
                        if (paymentMethods.length <= 1) {
                          toast.error("Keep at least one payment method");
                          return;
                        }
                        setPaymentMethods((prev) => prev.filter((x) => x !== m));
                      }}
                      aria-label={`Remove ${m}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                className="bg-amber-700 hover:bg-amber-800 text-white min-w-32"
                disabled={savingSettings}
                onClick={() =>
                  void saveSettingsPatch(
                    { paymentMethods: paymentMethods.join(",") },
                    "Payment types saved",
                  )
                }
              >
                {savingSettings ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        )}

        {/* MENU MANAGEMENT */}
        {section === "menu" && (
          <div className="max-w-5xl">
            <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h1 className="text-xl font-bold text-neutral-900">Menu Management</h1>
                <p className="text-sm text-neutral-500">
                  Add, edit, or remove menu items, categories, prices, and images.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-auto">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-neutral-400" />
                  <input
                    type="text"
                    placeholder="Search items..."
                    className="h-9 w-full sm:w-48 rounded-md border border-neutral-200 bg-white pl-9 pr-8 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-neutral-500 pointer-events-none" />
                  <select
                    className="select select-bordered select-sm h-9 pl-8 bg-white"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  className="select select-bordered select-sm h-9 bg-white"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "name" | "price")}
                >
                  <option value="name">Sort by Name</option>
                  <option value="price">Sort by Price</option>
                </select>

                <Button
                  size="sm"
                  className="bg-amber-700 hover:bg-amber-800 text-white h-9"
                  onClick={() => {
                    setNewItem({
                      name: "",
                      description: "",
                      price: "",
                      categoryId: categories[0] ? String(categories[0].id) : "",
                      newCategoryName: "",
                      imageUrl: "",
                    });
                    setIsCreatingCategory(categories.length === 0);
                    setShowAddModal(true);
                  }}
                >
                  <Plus className="size-4 mr-1" /> Add Item
                </Button>
              </div>
            </div>

            <div className="space-y-8">
              {categories.map((category) => {
                if (filterCategory !== "all" && String(category.id) !== filterCategory) {
                  return null;
                }
                const filteredItems = category.items
                  .filter((it) => it.name.toLowerCase().includes(searchQuery.toLowerCase()))
                  .sort((a, b) =>
                    sortBy === "name" ? a.name.localeCompare(b.name) : a.price - b.price,
                  );

                if (filteredItems.length === 0) return null;

                return (
                  <div key={category.id} className="space-y-4">
                    <div className="flex items-center gap-2 pb-2 border-b border-neutral-200">
                      <h2 className="font-semibold text-neutral-800">{category.name}</h2>
                      <span className="text-xs font-medium px-2 py-0.5 bg-neutral-100 text-neutral-600 rounded-full">
                        {filteredItems.length}
                      </span>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-2">
                      {filteredItems.map((it) => (
                        <div
                          key={it.id}
                          className="group flex items-start gap-4 p-4 rounded-2xl border border-neutral-200 bg-white hover:shadow-md hover:border-amber-200 transition-all"
                        >
                          <div className="relative size-20 shrink-0 rounded-xl bg-neutral-50 border border-neutral-100 overflow-hidden">
                            {it.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="grid place-items-center h-full text-neutral-300">
                                <ImageIcon className="size-7" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0">
                                <h3 className="font-semibold text-neutral-900 truncate">
                                  {it.name}
                                </h3>
                                <p className="text-sm font-medium text-amber-700 mt-0.5">
                                  {formatCurrency(it.price)}
                                </p>
                                {it.description && (
                                  <p className="text-xs text-neutral-500 line-clamp-1 mt-1">
                                    {it.description}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 text-neutral-500 hover:text-amber-700 hover:bg-amber-50"
                                  onClick={() => openEdit(it)}
                                  title="Edit item"
                                >
                                  <Pencil className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 text-neutral-500 hover:text-rose-600 hover:bg-rose-50"
                                  onClick={() => setDeletingItem(it)}
                                  title="Delete item"
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {categories.length === 0 && (
                <div className="text-center py-12 text-neutral-400">
                  No menu items found. Click &ldquo;Add Item&rdquo; to get started.
                </div>
              )}
            </div>

            {/* Add Item Modal */}
            {showAddModal && (
              <dialog open className="modal">
                <div className="modal-box max-w-lg relative rounded-2xl bg-white border border-neutral-200">
                  <button
                    type="button"
                    className="absolute right-4 top-4 inline-grid place-items-center size-8 rounded-full bg-neutral-100 text-neutral-500"
                    onClick={() => setShowAddModal(false)}
                  >
                    ✕
                  </button>
                  <h3 className="text-xl font-bold text-neutral-900">Add New Item</h3>
                  <p className="text-sm text-neutral-500 mt-1 mb-5">
                    Create a new menu item for your shop.
                  </p>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-neutral-700">Item Name</label>
                        <Input
                          placeholder="e.g. Iced Matcha"
                          value={newItem.name}
                          onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-neutral-700">
                          Price ({settings.currency})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="0.00"
                          value={newItem.price}
                          onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-neutral-700">
                        Description (optional)
                      </label>
                      <Input
                        placeholder="Short description..."
                        value={newItem.description}
                        onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-neutral-700">Category</label>
                      <select
                        className="select select-bordered w-full bg-neutral-50"
                        value={isCreatingCategory ? "new" : newItem.categoryId}
                        onChange={(e) => {
                          if (e.target.value === "new") {
                            setIsCreatingCategory(true);
                            setNewItem({ ...newItem, categoryId: "" });
                          } else {
                            setIsCreatingCategory(false);
                            setNewItem({ ...newItem, categoryId: e.target.value });
                          }
                        }}
                      >
                        <option value="" disabled>
                          Select a category
                        </option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                        <option value="new">+ Create New Category</option>
                      </select>
                    </div>

                    {isCreatingCategory && (
                      <div className="space-y-1.5 p-3 bg-amber-50 rounded-xl border border-amber-100">
                        <label className="text-sm font-medium text-amber-900">
                          New Category Name
                        </label>
                        <Input
                          placeholder="e.g. Signature Drinks"
                          value={newItem.newCategoryName}
                          onChange={(e) =>
                            setNewItem({ ...newItem, newCategoryName: e.target.value })
                          }
                          className="bg-white"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-neutral-700">
                        Image (optional)
                      </label>
                      <div className="flex items-center gap-3">
                        <div className="size-14 rounded-lg border border-neutral-200 bg-neutral-50 overflow-hidden shrink-0 flex items-center justify-center">
                          {newItem.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={newItem.imageUrl}
                              alt="Preview"
                              className="size-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="size-5 text-neutral-300" />
                          )}
                        </div>
                        <Input
                          placeholder="https://... or /api/uploads/..."
                          value={newItem.imageUrl}
                          onChange={(e) => setNewItem({ ...newItem, imageUrl: e.target.value })}
                        />
                        <input
                          ref={addFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const url = await uploadImage(file);
                            if (url) setNewItem((prev) => ({ ...prev, imageUrl: url }));
                            e.target.value = "";
                          }}
                        />
                        <Button
                          variant="outline"
                          type="button"
                          disabled={uploading}
                          onClick={() => addFileInputRef.current?.click()}
                        >
                          Upload
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="modal-action mt-6 pt-4 border-t border-neutral-100 flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setShowAddModal(false)}>
                      Cancel
                    </Button>
                    <Button
                      className="bg-amber-700 hover:bg-amber-800 text-white"
                      disabled={uploading}
                      onClick={() => void handleCreateItem()}
                    >
                      {uploading ? "Saving..." : "Create Item"}
                    </Button>
                  </div>
                </div>
                <form
                  method="dialog"
                  className="modal-backdrop"
                  onClick={() => setShowAddModal(false)}
                >
                  <button>close</button>
                </form>
              </dialog>
            )}

            {/* Edit Item Modal */}
            {editingItem && (
              <dialog open className="modal">
                <div className="modal-box max-w-lg relative rounded-2xl bg-white border border-neutral-200">
                  <button
                    type="button"
                    className="absolute right-4 top-4 inline-grid place-items-center size-8 rounded-full bg-neutral-100 text-neutral-500"
                    onClick={() => setEditingItem(null)}
                  >
                    ✕
                  </button>
                  <h3 className="text-xl font-bold text-neutral-900">Edit Item</h3>
                  <p className="text-sm text-neutral-500 mt-1 mb-5">{editingItem.name}</p>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-neutral-700">Name</label>
                        <Input
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-neutral-700">
                          Price ({settings.currency})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={editForm.price}
                          onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-neutral-700">Description</label>
                      <Input
                        value={editForm.description}
                        onChange={(e) =>
                          setEditForm({ ...editForm, description: e.target.value })
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-neutral-700">Category</label>
                      <select
                        className="select select-bordered w-full bg-neutral-50"
                        value={editForm.categoryId}
                        onChange={(e) =>
                          setEditForm({ ...editForm, categoryId: e.target.value })
                        }
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-neutral-700">Image</label>
                      <div className="flex items-center gap-3">
                        <div className="size-14 rounded-lg border border-neutral-200 bg-neutral-50 overflow-hidden shrink-0 flex items-center justify-center">
                          {editForm.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={editForm.imageUrl}
                              alt="Preview"
                              className="size-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="size-5 text-neutral-300" />
                          )}
                        </div>
                        <Input
                          placeholder="https://... or /api/uploads/..."
                          value={editForm.imageUrl}
                          onChange={(e) =>
                            setEditForm({ ...editForm, imageUrl: e.target.value })
                          }
                        />
                        <input
                          ref={editFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const url = await uploadImage(file);
                            if (url) setEditForm((prev) => ({ ...prev, imageUrl: url }));
                            e.target.value = "";
                          }}
                        />
                        <Button
                          variant="outline"
                          type="button"
                          disabled={uploading}
                          onClick={() => editFileInputRef.current?.click()}
                        >
                          Upload
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="modal-action mt-6 pt-4 border-t border-neutral-100 flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setEditingItem(null)}>
                      Cancel
                    </Button>
                    <Button
                      className="bg-amber-700 hover:bg-amber-800 text-white"
                      disabled={uploading}
                      onClick={() => void handleUpdateItem()}
                    >
                      {uploading ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </div>
                <form
                  method="dialog"
                  className="modal-backdrop"
                  onClick={() => setEditingItem(null)}
                >
                  <button>close</button>
                </form>
              </dialog>
            )}

            {/* Delete Item Modal */}
            {deletingItem && (
              <dialog open className="modal">
                <div className="modal-box max-w-sm rounded-2xl bg-white border border-neutral-200">
                  <h3 className="font-semibold text-base text-neutral-900">
                    Delete &ldquo;{deletingItem.name}&rdquo;?
                  </h3>
                  <p className="text-sm text-neutral-500 mt-1">
                    This hides the item from the POS menu while preserving past order records.
                  </p>
                  <div className="modal-action mt-5 flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setDeletingItem(null)}>
                      Cancel
                    </Button>
                    <Button
                      className="bg-rose-600 hover:bg-rose-700 text-white"
                      onClick={() => void handleDeleteItem()}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                <form
                  method="dialog"
                  className="modal-backdrop"
                  onClick={() => setDeletingItem(null)}
                >
                  <button>close</button>
                </form>
              </dialog>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
