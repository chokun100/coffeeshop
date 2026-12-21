"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Plus } from "lucide-react";

type Table = {
  id?: number;
  tempId: number;
  name: string;
  maxSeats: number;
};

const MAX_SEATS = 20;

export default function TablesSettings() {
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadTables = () => {
    setLoading(true);
    fetch("/api/shop/tables", { cache: "no-store" })
      .then((r) => r.json())
      .then((body) => {
        const rows: Table[] = (body?.data?.tables || []).map((t: any) => ({
          id: t.id,
          tempId: t.id,
          name: t.name || `Table ${t.id}`,
          maxSeats: Math.max(1, Math.min(MAX_SEATS, t.maxSeats ?? 2)),
        }));
        setTables(rows);
      })
      .catch(() => {
        setTables([]);
        toast.error("Failed to load tables");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTables();
  }, []);

  const updateName = (tempId: number, name: string) => {
    setTables((prev) => prev.map((t) => (t.tempId === tempId ? { ...t, name } : t)));
  };

  const updateMaxSeats = (tempId: number, value: number) => {
    const v = Math.max(1, Math.min(MAX_SEATS, value || 1));
    setTables((prev) => prev.map((t) => (t.tempId === tempId ? { ...t, maxSeats: v } : t)));
  };

  const addTable = () => {
    setTables((prev) => {
      const nextNum = prev.length + 1;
      const tempId = -Date.now() - Math.floor(Math.random() * 1000);
      return [...prev, { tempId, name: `Table ${nextNum}`, maxSeats: 2 }];
    });
  };

  const removeTable = (tempId: number) => {
    setTables((prev) => prev.filter((t) => t.tempId !== tempId));
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/shop/tables", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tables: tables.map((t) => ({
            ...(t.id !== undefined ? { id: t.id } : {}),
            name: t.name.trim() || "Table",
            maxSeats: t.maxSeats,
          })),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error || "Failed to save tables");
      const savedRows: Table[] = (body?.data?.tables || []).map((t: any) => ({
        id: t.id,
        tempId: t.id,
        name: t.name,
        maxSeats: t.maxSeats,
      }));
      setTables(savedRows);
      toast.success("Tables saved successfully");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save tables");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-8 text-sm text-neutral-500">Loading tables…</div>;
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-neutral-900">Tables</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Configure table names and seating capacity (max {MAX_SEATS}).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={addTable} className="bg-white">
            <Plus className="size-4 mr-1" /> Add Table
          </Button>
          <Button
            size="sm"
            className="bg-amber-700 hover:bg-amber-800 text-white"
            onClick={() => void save()}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>

      {tables.length === 0 && (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-white py-10 text-center text-sm text-neutral-400">
          No tables configured. Click &ldquo;Add Table&rdquo; to create one.
        </div>
      )}

      <div className="space-y-3">
        {tables.map((t) => (
          <div
            key={t.tempId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3"
          >
            <Input
              value={t.name}
              onChange={(e) => updateName(t.tempId, e.target.value)}
              className="max-w-xs h-9 bg-neutral-50 focus:bg-white"
              placeholder="Table name"
            />
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-neutral-500 text-xs">Max seats</span>
                <Input
                  type="number"
                  min={1}
                  max={MAX_SEATS}
                  value={t.maxSeats}
                  onChange={(e) => updateMaxSeats(t.tempId, Number(e.target.value))}
                  className="w-20 h-9 px-2 text-sm bg-neutral-50 focus:bg-white"
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 size-9"
                onClick={() => removeTable(t.tempId)}
                aria-label="Delete table"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
