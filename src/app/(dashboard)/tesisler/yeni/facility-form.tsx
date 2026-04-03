"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface DictItem {
  id: string;
  label: string;
}

interface UserOption {
  id: string;
  name: string;
}

export function FacilityForm({
  facilityTypes,
  neighborhoods,
  users,
}: {
  facilityTypes: DictItem[];
  neighborhoods: DictItem[];
  users: UserOption[];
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

    const payload = {
      name: fd.get("name"),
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
      notes: fd.get("notes") || null,
    };

    const responsibleUserId = (fd.get("responsible_user_id") as string) || null;

    const res = await fetch("/api/facilities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Tesis kaydedilemedi");
      setLoading(false);
      return;
    }

    const facility = await res.json();

    // Sorumlu kisiyi tesise ata
    if (responsibleUserId && facility.id) {
      await fetch("/api/facilities/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: responsibleUserId,
          facility_id: facility.id,
        }),
      });
    }

    setLoading(false);
    router.push("/tesisler");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold">Tesis Bilgileri</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Tesis Adi *</label>
            <input name="name" required className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Tesis Turu *</label>
            <select name="facility_type_id" required className={inputCls}>
              <option value="">Seciniz</option>
              {facilityTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Adres</label>
            <input name="address" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Mahalle</label>
            <select name="neighborhood" required className={inputCls}>
              <option value="">Seciniz</option>
              {neighborhoods.map((n) => (
                <option key={n.id} value={n.label}>{n.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Ilce</label>
            <input name="district" defaultValue="Sehitkamil" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Il</label>
            <input name="city" defaultValue="Gaziantep" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Sorumlu Kisi</label>
            <select name="responsible_user_id" className={inputCls}>
              <option value="">Seciniz</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Telefon</label>
            <input name="phone" type="tel" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>E-posta</label>
            <input name="email" type="email" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Kapasite (kisi)</label>
            <input name="capacity" type="number" min={0} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Alan (m2)</label>
            <input name="area_sqm" type="number" min={0} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Yapim Yili</label>
            <input name="year_built" type="number" min={1900} max={2100} className={inputCls} />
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
