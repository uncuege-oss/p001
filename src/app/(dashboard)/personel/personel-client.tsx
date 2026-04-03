"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  UserPlus,
} from "lucide-react";
import { useAuth, hasMinRole } from "@/components/auth-provider";
import type { UserRole } from "@/lib/supabase/types";

interface User {
  id: string;
  name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  facilityNames: string[];
  facilityIds: string[];
}

interface Facility {
  id: string;
  name: string;
}

const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  supervisor: "Supervisor",
  technician: "Teknisyen",
  viewer: "Izleyici",
};

const ROLE_COLOR: Record<UserRole, string> = {
  admin: "bg-red-50 text-red-700",
  supervisor: "bg-amber-50 text-amber-700",
  technician: "bg-blue-50 text-blue-700",
  viewer: "bg-zinc-100 text-zinc-500",
};

const ALL_ROLES: UserRole[] = ["admin", "supervisor", "technician", "viewer"];

export function PersonelClient({
  users,
  allFacilities,
}: {
  users: User[];
  allFacilities: Facility[];
}) {
  const router = useRouter();
  const { role } = useAuth();
  const isAdmin = hasMinRole(role, "admin");

  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputCls =
    "w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

  // ── Yeni personel ekle ──
  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const facilitySelect = e.currentTarget.querySelector(
      'select[name="facility_ids"]'
    ) as HTMLSelectElement | null;
    const facilityIds = facilitySelect
      ? Array.from(facilitySelect.selectedOptions).map((o) => o.value)
      : [];

    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        phone: fd.get("phone") || null,
        role: fd.get("role"),
        facility_ids: facilityIds,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Personel eklenemedi");
      setLoading(false);
      return;
    }

    setLoading(false);
    setAdding(false);
    router.refresh();
  }

  // ── Rol degistir ──
  async function handleRoleChange(userId: string, newRole: UserRole) {
    setLoading(true);
    setError(null);

    const res = await fetch(`/api/users/${userId}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Rol guncellenemedi");
    }

    setLoading(false);
    setEditingId(null);
    router.refresh();
  }

  // ── Tesis ata ──
  async function handleAddFacility(userId: string, facilityId: string) {
    const res = await fetch(`/api/users/${userId}/facilities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facility_id: facilityId }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Tesis atanamadi");
      return;
    }

    router.refresh();
  }

  // ── Tesis kaldir ──
  async function handleRemoveFacility(userId: string, facilityId: string) {
    const res = await fetch(
      `/api/users/${userId}/facilities?facility_id=${facilityId}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Tesis kaldirilamadi");
      return;
    }

    router.refresh();
  }

  // ── Personel pasife al ──
  async function handleDeactivate(user: User) {
    if (!confirm(`"${user.name}" pasife alinsin mi?`)) return;

    const res = await fetch(`/api/users/${user.id}/deactivate`, {
      method: "PATCH",
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Pasife alinamadi");
      return;
    }

    router.refresh();
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-zinc-400" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Personel</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {users.length} kayitli personel
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={() => {
              setAdding(true);
              setEditingId(null);
              setError(null);
            }}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <UserPlus className="h-4 w-4" /> Yeni Personel
          </button>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {/* Yeni personel formu */}
      {adding && (
        <form
          onSubmit={handleAdd}
          className="mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <UserPlus className="h-4 w-4" /> Yeni Personel Ekle
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                Ad Soyad *
              </label>
              <input name="name" required className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                Telefon
              </label>
              <input name="phone" type="tel" className={inputCls} placeholder="05XX XXX XX XX" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                Rol
              </label>
              <select name="role" defaultValue="technician" className={inputCls}>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                Tesisler (Ctrl+click ile coklu sec)
              </label>
              <select
                name="facility_ids"
                multiple
                className={`${inputCls} h-20`}
              >
                {allFacilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />{" "}
              {loading ? "Kaydediliyor..." : "Kaydet"}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <X className="h-4 w-4" /> Vazgec
            </button>
          </div>
        </form>
      )}

      {/* Personel tablosu */}
      <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
              <th className="px-4 py-3 font-medium text-zinc-500">Ad</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden sm:table-cell">
                Telefon
              </th>
              <th className="px-4 py-3 font-medium text-zinc-500">Rol</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden md:table-cell">
                Tesisler
              </th>
              <th className="px-4 py-3 font-medium text-zinc-500">Durum</th>
              {isAdmin && (
                <th className="px-4 py-3 font-medium text-zinc-500">Islem</th>
              )}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isEditing = editingId === u.id;

              return (
                <tr
                  key={u.id}
                  className={`border-b border-zinc-100 last:border-0 transition-colors ${
                    isEditing ? "bg-amber-50/50" : "hover:bg-zinc-50"
                  }`}
                >
                  {/* Ad */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-700">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-zinc-900">
                        {u.name}
                      </span>
                    </div>
                  </td>

                  {/* Telefon */}
                  <td className="px-4 py-3 text-zinc-500 hidden sm:table-cell">
                    {u.phone ?? "—"}
                  </td>

                  {/* Rol */}
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <select
                        defaultValue={u.role}
                        disabled={loading}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as UserRole)
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900"
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_COLOR[u.role]}`}
                      >
                        {ROLE_LABEL[u.role]}
                      </span>
                    )}
                  </td>

                  {/* Tesisler */}
                  <td className="px-4 py-3 hidden md:table-cell">
                    {isEditing ? (
                      <div className="space-y-1">
                        {/* Mevcut tesisler - cikarilabilir */}
                        <div className="flex flex-wrap gap-1">
                          {u.facilityIds.map((fid, i) => (
                            <span
                              key={fid}
                              className="inline-flex items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600"
                            >
                              {u.facilityNames[i]}
                              <button
                                type="button"
                                onClick={() => handleRemoveFacility(u.id, fid)}
                                className="text-red-400 hover:text-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                        {/* Yeni tesis ekle */}
                        <select
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAddFacility(u.id, e.target.value);
                              e.target.value = "";
                            }
                          }}
                          className="rounded border border-zinc-300 bg-white px-1 py-0.5 text-xs text-zinc-600"
                        >
                          <option value="">+ Tesis ekle</option>
                          {allFacilities
                            .filter((f) => !u.facilityIds.includes(f.id))
                            .map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    ) : u.facilityNames.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {u.facilityNames.map((f, i) => (
                          <span
                            key={i}
                            className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>

                  {/* Durum */}
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        u.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {u.is_active ? "Aktif" : "Pasif"}
                    </span>
                  </td>

                  {/* Islem */}
                  {isAdmin && (
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <button
                          onClick={() => setEditingId(null)}
                          className="flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Tamam
                        </button>
                      ) : (
                        <div className="flex gap-1">
                          <button
                            onClick={() => {
                              setEditingId(u.id);
                              setAdding(false);
                              setError(null);
                            }}
                            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                            title="Duzenle"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeactivate(u)}
                            className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-500"
                            title="Pasife Al"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td
                  colSpan={isAdmin ? 6 : 5}
                  className="px-4 py-8 text-center text-zinc-400"
                >
                  Henuz personel kaydi yok
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
