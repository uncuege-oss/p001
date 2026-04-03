"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, X, Check } from "lucide-react";
import { useAuth, hasMinRole } from "@/components/auth-provider";

interface DictItem {
  id: string;
  label: string;
}

interface UserOption {
  id: string;
  name: string;
}

interface Facility {
  id: string;
  name: string;
  code: string | null;
  facility_type_id: string;
  address: string | null;
  neighborhood: string | null;
  district: string;
  city: string;
  phone: string | null;
  email: string | null;
  capacity: number | null;
  area_sqm: number | null;
  year_built: number | null;
  is_active: boolean;
  notes: string | null;
  facility_type: { label: string } | null;
}

interface Props {
  facility: Facility;
  facilityTypes: DictItem[];
  neighborhoods: DictItem[];
  users: UserOption[];
  assignedUserIds: string[];
}

export function FacilityDetailClient({
  facility: initial,
  facilityTypes,
  neighborhoods,
  users,
  assignedUserIds,
}: Props) {
  const router = useRouter();
  const { role } = useAuth();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = hasMinRole(role, "admin");

  const inputCls =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";
  const labelCls = "block text-xs font-medium text-zinc-500 mb-1";

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = {
      name: fd.get("name"),
      code: fd.get("code") || null,
      facility_type_id: fd.get("facility_type_id"),
      address: fd.get("address") || null,
      neighborhood: fd.get("neighborhood") || null,
      district: fd.get("district") || "Sehitkamil",
      city: fd.get("city") || "Gaziantep",
      phone: fd.get("phone") || null,
      email: fd.get("email") || null,
      capacity: fd.get("capacity") ? Number(fd.get("capacity")) : null,
      area_sqm: fd.get("area_sqm") ? Number(fd.get("area_sqm")) : null,
      year_built: fd.get("year_built") ? Number(fd.get("year_built")) : null,
      is_active: fd.get("is_active") === "on",
      notes: fd.get("notes") || null,
    };

    const res = await fetch(`/api/facilities/${initial.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Guncellenemedi");
      setLoading(false);
      return;
    }

    // Sorumlu kisi guncelle
    const responsibleUserId = (fd.get("responsible_user_id") as string) || null;
    if (responsibleUserId) {
      await fetch("/api/facilities/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: responsibleUserId,
          facility_id: initial.id,
        }),
      });
    }

    setLoading(false);
    setEditing(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Bu tesisi silmek istediginizden emin misiniz?")) return;
    setDeleting(true);

    const res = await fetch(`/api/facilities/${initial.id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Silinemedi");
      setDeleting(false);
      return;
    }

    router.push("/tesisler");
    router.refresh();
  }

  // ── Goruntuleme modu ──
  if (!editing) {
    const info = [
      { label: "Kod", value: initial.code ?? "—" },
      { label: "Tesis Turu", value: initial.facility_type?.label ?? "—" },
      { label: "Adres", value: initial.address ?? "—" },
      { label: "Mahalle", value: initial.neighborhood ?? "—" },
      { label: "Ilce / Il", value: `${initial.district}, ${initial.city}` },
      { label: "Telefon", value: initial.phone ?? "—" },
      { label: "E-posta", value: initial.email ?? "—" },
      { label: "Kapasite", value: initial.capacity ? `${initial.capacity} kisi` : "—" },
      { label: "Alan", value: initial.area_sqm ? `${initial.area_sqm} m2` : "—" },
      { label: "Yapim Yili", value: initial.year_built?.toString() ?? "—" },
      {
        label: "Sorumlu",
        value:
          users
            .filter((u) => assignedUserIds.includes(u.id))
            .map((u) => u.name)
            .join(", ") || "—",
      },
    ];

    return (
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{initial.name}</h1>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-sm text-zinc-500">
                {initial.district}, {initial.city}
              </span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                  initial.is_active
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-zinc-100 text-zinc-500"
                }`}
              >
                {initial.is_active ? "Aktif" : "Pasif"}
              </span>
            </div>
          </div>

          {isAdmin && (
            <div className="flex gap-2">
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <Pencil className="h-4 w-4" /> Duzenle
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" /> {deleting ? "Siliniyor..." : "Sil"}
              </button>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {info.map((item) => (
            <div key={item.label} className="rounded-xl border border-zinc-200 bg-white p-4">
              <p className="text-xs font-medium text-zinc-400">{item.label}</p>
              <p className="mt-1 text-sm font-medium text-zinc-900">{item.value}</p>
            </div>
          ))}
        </div>

        {initial.notes && (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium text-zinc-400">Notlar</p>
            <p className="mt-1 text-sm text-zinc-700">{initial.notes}</p>
          </div>
        )}
      </div>
    );
  }

  // ── Duzenleme modu ──
  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Tesis Duzenle</h1>
        <button
          type="button"
          onClick={() => { setEditing(false); setError(null); }}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          <X className="h-4 w-4" /> Vazgec
        </button>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Tesis Adi *</label>
            <input name="name" required defaultValue={initial.name} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kod (otomatik)</label>
            <input defaultValue={initial.code ?? ""} disabled className={`${inputCls} bg-zinc-100 text-zinc-500 cursor-not-allowed`} />
          </div>

          <div>
            <label className={labelCls}>Tesis Turu *</label>
            <select name="facility_type_id" required defaultValue={initial.facility_type_id} className={inputCls}>
              <option value="">Seciniz</option>
              {facilityTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Adres</label>
            <input name="address" defaultValue={initial.address ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Mahalle</label>
            <select name="neighborhood" required defaultValue={initial.neighborhood ?? ""} className={inputCls}>
              <option value="">Seciniz</option>
              {neighborhoods.map((n) => (
                <option key={n.id} value={n.label}>{n.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Ilce</label>
            <input name="district" defaultValue={initial.district} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Il</label>
            <input name="city" defaultValue={initial.city} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Sorumlu Kisi</label>
            <select name="responsible_user_id" defaultValue={assignedUserIds[0] ?? ""} className={inputCls}>
              <option value="">Seciniz</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Telefon</label>
            <input name="phone" type="tel" defaultValue={initial.phone ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>E-posta</label>
            <input name="email" type="email" defaultValue={initial.email ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kapasite (kisi)</label>
            <input name="capacity" type="number" min={0} defaultValue={initial.capacity ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Alan (m2)</label>
            <input name="area_sqm" type="number" min={0} defaultValue={initial.area_sqm ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Yapim Yili</label>
            <input name="year_built" type="number" min={1900} max={2100} defaultValue={initial.year_built ?? ""} className={inputCls} />
          </div>

          <div className="flex items-center gap-2">
            <input
              name="is_active"
              type="checkbox"
              defaultChecked={initial.is_active}
              className="h-4 w-4 rounded border-zinc-300 text-blue-600"
            />
            <label className="text-sm text-zinc-700">Aktif</label>
          </div>
        </div>

        <div>
          <label className={labelCls}>Notlar</label>
          <textarea name="notes" rows={3} defaultValue={initial.notes ?? ""} className={inputCls} />
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        <Check className="h-4 w-4" /> {loading ? "Kaydediliyor..." : "Kaydet"}
      </button>
    </form>
  );
}
