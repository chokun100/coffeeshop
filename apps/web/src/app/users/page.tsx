"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Search, Pencil, Trash2, Shield, UserCheck, UserX } from "lucide-react";

type UserRole = "admin" | "staff" | "customer";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

const ROLE_STYLE: Record<UserRole, string> = {
  admin: "bg-amber-100 text-amber-900 border-amber-200",
  staff: "bg-sky-50 text-sky-800 border-sky-200",
  customer: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");

  // Add / Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "staff" as UserRole,
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<UserRow | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/shop/users", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load users");
      const body = await res.json();
      setUsers(body?.data?.users || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [users, query, roleFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", email: "", password: "", role: "staff", isActive: true });
    setShowModal(true);
  };

  const openEdit = (u: UserRow) => {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: "",
      role: u.role,
      isActive: u.isActive,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }
    if (!editing && form.password && form.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const payload: Record<string, any> = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          isActive: form.isActive,
        };
        if (form.password.trim()) payload.password = form.password.trim();
        const res = await fetch(`/api/shop/users/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error || "Failed to update user");
        toast.success("User updated");
      } else {
        const payload: Record<string, any> = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          isActive: form.isActive,
        };
        if (form.password.trim()) payload.password = form.password.trim();
        const res = await fetch("/api/shop/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error || "Failed to create user");
        toast.success("User created");
      }
      setShowModal(false);
      await loadUsers();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save user");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: UserRow) => {
    try {
      const res = await fetch(`/api/shop/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      if (!res.ok) throw new Error("Failed to update user");
      setUsers((prev) =>
        prev.map((x) => (x.id === u.id ? { ...x, isActive: !u.isActive } : x)),
      );
      toast.success(u.isActive ? `Deactivated ${u.name}` : `Activated ${u.name}`);
    } catch {
      toast.error("Failed to update user status");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      const res = await fetch(`/api/shop/users/${deleting.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete user");
      setUsers((prev) => prev.filter((x) => x.id !== deleting.id));
      toast.success(`Deleted ${deleting.name}`);
      setDeleting(null);
    } catch {
      toast.error("Failed to delete user");
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center text-muted-foreground">
        Loading users…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Users & Staff</h1>
          <p className="text-sm text-neutral-500">
            Manage admin, barista/staff, and customer accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-neutral-400" />
            <Input
              placeholder="Search name or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 w-56 bg-white"
            />
          </div>
          <select
            className="select select-bordered select-sm h-9 bg-white"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "all" | UserRole)}
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
            <option value="customer">Customer</option>
          </select>
          <Button
            size="sm"
            className="bg-amber-800 hover:bg-amber-900 text-white h-9"
            onClick={openCreate}
          >
            <Plus className="size-4 mr-1" /> Add User
          </Button>
        </div>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Shield className="size-4 text-amber-800" />
            Accounts ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full table-auto text-sm">
              <thead>
                <tr className="border-b text-neutral-600">
                  <th className="px-3 py-2 text-left font-medium">Name</th>
                  <th className="px-3 py-2 text-left font-medium">Email</th>
                  <th className="px-3 py-2 text-left font-medium">Role</th>
                  <th className="px-3 py-2 text-left font-medium">Status</th>
                  <th className="px-3 py-2 text-left font-medium">Created</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b hover:bg-neutral-50">
                    <td className="px-3 py-2.5 font-medium text-neutral-900">{u.name}</td>
                    <td className="px-3 py-2.5 text-neutral-600">{u.email}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${ROLE_STYLE[u.role]}`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(u)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-neutral-100 text-neutral-500 border-neutral-200"
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <UserCheck className="size-3" /> Active
                          </>
                        ) : (
                          <>
                            <UserX className="size-3" /> Inactive
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-neutral-500 whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString("en-GB")}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-neutral-500 hover:text-amber-700"
                          onClick={() => openEdit(u)}
                          title="Edit user"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-neutral-500 hover:text-rose-600"
                          onClick={() => setDeleting(u)}
                          title="Delete user"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-neutral-400">
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {showModal && (
        <dialog open className="modal">
          <div className="modal-box max-w-md rounded-2xl bg-white border border-neutral-200">
            <h3 className="text-lg font-bold text-neutral-900">
              {editing ? "Edit User" : "Add New User"}
            </h3>
            <div className="space-y-4 mt-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-neutral-700">Name</label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-neutral-700">Email</label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="staff@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-neutral-700">
                  Password {editing ? "(leave blank to keep current)" : "(optional)"}
                </label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-neutral-700">Role</label>
                <select
                  className="select select-bordered w-full bg-neutral-50"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                >
                  <option value="admin">Admin</option>
                  <option value="staff">Staff</option>
                  <option value="customer">Customer</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-success"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Account active
              </label>
            </div>
            <div className="modal-action mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button
                className="bg-amber-800 hover:bg-amber-900 text-white"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving ? "Saving..." : editing ? "Save Changes" : "Create User"}
              </Button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setShowModal(false)}>
            <button>close</button>
          </form>
        </dialog>
      )}

      {deleting && (
        <dialog open className="modal">
          <div className="modal-box max-w-sm rounded-2xl bg-white border border-neutral-200">
            <h3 className="font-semibold text-base">Delete &ldquo;{deleting.name}&rdquo;?</h3>
            <p className="text-sm text-neutral-500 mt-1">
              This permanently removes the user account ({deleting.email}).
            </p>
            <div className="modal-action mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button
                className="bg-rose-600 hover:bg-rose-700 text-white"
                onClick={() => void handleDelete()}
              >
                Delete
              </Button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop" onClick={() => setDeleting(null)}>
            <button>close</button>
          </form>
        </dialog>
      )}
    </div>
  );
}
