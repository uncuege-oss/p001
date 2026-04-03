"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, X, Check } from "lucide-react";
import { useAuth, hasMinRole } from "@/components/auth-provider";

interface DictItem { id: string; label: string }
interface FacilityOption { id: string; name: string }

interface TechSystem {
  id: string;
  name: string;
  code: string | null;
  facility_id: string;
  system_type_id: string;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
  capacity: string | null;
  location_detail: string | null;
  installation_date: string | null;
  warranty_start_date: string | null;
  warranty_end_date: string | null;
  supplier: string | null;
  is_active: boolean;
  notes: string | null;
  facility: { id: string; name: string } | null;
  system_type: { id: string; label: string } | null;
}

export function SystemDetailClient({
  system: initial,
  facilities,
  systemTypes,
}: {
  system: TechSystem;
  facilities: FacilityOption[];
  systemTypes: DictItem[];
}) {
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

    const res = await fetch(`/api/technical-systems/${initial.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        facility_id: fd.get("facility_id"),
        system_type_id: fd.get("system_type_id"),
        name: fd.get("name"),
        brand: fd.get("brand") || null,
        model: fd.get("model") || null,
        serial_no: fd.get("serial_no") || null,
        capacity: fd.get("capacity") || null,
        location_detail: fd.get("location_detail") || null,
        installation_date: fd.get("installation_date") || null,
        warranty_start_date: fd.get("warranty_start_date") || null,
        warranty_end_date: fd.get("warranty_end_date") || null,
        supplier: fd.get("supplier") || null,
        is_active: fd.get("is_active") === "on",
        notes: fd.get("notes") || null,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Guncellenemedi");
      setLoading(false);
      return;
    }

    setLoading(false);
    setEditing(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Bu sistemi silmek istediginizden emin misiniz?")) return;
    setDeleting(true);

    const res = await fetch(`/api/technical-systems/${initial.id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Silinemedi");
      setDeleting(false);
      return;
    }

    router.push("/teknik-sistemler");
    router.refresh();
  }

  // ── Goruntuleme ──
  if (!editing) {
    const info = [
      { label: "Kod", value: initial.code ?? "—" },
      { label: "Tesis", value: initial.facility?.name ?? "—" },
      { label: "Sistem Turu", value: initial.system_type?.label ?? "—" },
      { label: "Marka", value: initial.brand ?? "—" },
      { label: "Model", value: initial.model ?? "—" },
      { label: "Seri No", value: initial.serial_no ?? "—" },
      { label: "Kapasite", value: initial.capacity ?? "—" },
      { label: "Konum", value: initial.location_detail ?? "—" },
      { label: "Tedarikci", value: initial.supplier ?? "—" },
      { label: "Kurulum", value: initial.installation_date ?? "—" },
      { label: "Garanti Baslangic", value: initial.warranty_start_date ?? "—" },
      { label: "Garanti Bitis", value: initial.warranty_end_date ?? "—" },
    ];

    return (
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{initial.name}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {initial.facility?.name ?? ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                initial.is_active
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-zinc-100 text-zinc-500"
              }`}
            >
              {initial.is_active ? "Aktif" : "Pasif"}
            </span>
            {isAdmin && (
              <>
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
                  <Trash2 className="h-4 w-4" /> {deleting ? "..." : "Sil"}
                </button>
              </>
            )}
          </div>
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

  // ── Duzenleme ──
  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Sistem Duzenle</h1>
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
            <label className={labelCls}>Sistem Adi *</label>
            <input name="name" required defaultValue={initial.name} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Tesis *</label>
            <select name="facility_id" required defaultValue={initial.facility_id} className={inputCls}>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Sistem Turu *</label>
            <select name="system_type_id" required defaultValue={initial.system_type_id} className={inputCls}>
              {systemTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Marka</label>
            <input name="brand" defaultValue={initial.brand ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Model</label>
            <input name="model" defaultValue={initial.model ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Seri No</label>
            <input name="serial_no" defaultValue={initial.serial_no ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kapasite</label>
            <input name="capacity" defaultValue={initial.capacity ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Konum Detayi</label>
            <input name="location_detail" defaultValue={initial.location_detail ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Tedarikci</label>
            <input name="supplier" defaultValue={initial.supplier ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kurulum Tarihi</label>
            <input name="installation_date" type="date" defaultValue={initial.installation_date ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Garanti Baslangic</label>
            <input name="warranty_start_date" type="date" defaultValue={initial.warranty_start_date ?? ""} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Garanti Bitis</label>
            <input name="warranty_end_date" type="date" defaultValue={initial.warranty_end_date ?? ""} className={inputCls} />
          </div>

          <div className="flex items-center gap-2">
            <input name="is_active" type="checkbox" defaultChecked={initial.is_active} className="h-4 w-4 rounded border-zinc-300 text-blue-600" />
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
