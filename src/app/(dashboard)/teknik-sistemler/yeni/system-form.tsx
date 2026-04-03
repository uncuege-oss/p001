"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface DictItem { id: string; label: string }
interface FacilityOption { id: string; name: string }

export function SystemForm({
  facilities,
  systemTypes,
}: {
  facilities: FacilityOption[];
  systemTypes: DictItem[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputCls =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";
  const labelCls = "block text-xs font-medium text-zinc-500 mb-1";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);

    const res = await fetch("/api/technical-systems", {
      method: "POST",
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
        notes: fd.get("notes") || null,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Kaydedilemedi");
      setLoading(false);
      return;
    }

    setLoading(false);
    router.push("/teknik-sistemler");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold">Sistem Bilgileri</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Sistem Adi *</label>
            <input name="name" required className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Tesis *</label>
            <select name="facility_id" required className={inputCls}>
              <option value="">Seciniz</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Sistem Turu *</label>
            <select name="system_type_id" required className={inputCls}>
              <option value="">Seciniz</option>
              {systemTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Marka</label>
            <input name="brand" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Model</label>
            <input name="model" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Seri No</label>
            <input name="serial_no" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kapasite</label>
            <input name="capacity" className={inputCls} placeholder="ornek: 50 kW" />
          </div>

          <div>
            <label className={labelCls}>Konum Detayi</label>
            <input name="location_detail" className={inputCls} placeholder="Kat, oda..." />
          </div>

          <div>
            <label className={labelCls}>Tedarikci</label>
            <input name="supplier" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kurulum Tarihi</label>
            <input name="installation_date" type="date" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Garanti Baslangic</label>
            <input name="warranty_start_date" type="date" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Garanti Bitis</label>
            <input name="warranty_end_date" type="date" className={inputCls} />
          </div>
        </div>

        <div>
          <label className={labelCls}>Notlar</label>
          <textarea name="notes" rows={3} className={inputCls} />
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Kaydediliyor..." : "Kaydet"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-zinc-300 px-6 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          Vazgec
        </button>
      </div>
    </form>
  );
}
