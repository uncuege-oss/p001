"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Lock, Plus, Trash2, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth, hasMinRole } from "@/components/auth-provider";

interface DictItem {
  id: string;
  label: string;
  value: string | null;
  metadata: Record<string, unknown>;
}

interface FacilityOption {
  id: string;
  name: string;
}

interface StockItemOption {
  id: string;
  name: string;
  code: string | null;
  current_quantity: number;
  unit: { label: string } | null;
}

interface MaterialLine {
  stock_item_id: string;
  quantity: number;
}

interface FileEntry {
  file: File;
  preview?: string;
}

export function FaultForm({
  facilities,
  faultTypes,
  priorities,
  defaultStatusId,
  stockItems,
  /** Düzenleme modunda mevcut kaydın status value'su */
  currentStatusValue,
}: {
  facilities: FacilityOption[];
  faultTypes: DictItem[];
  priorities: DictItem[];
  defaultStatusId: string;
  stockItems: StockItemOption[];
  currentStatusValue?: string | null;
}) {
  const { role } = useAuth();

  const isCompleted = currentStatusValue === "completed" || currentStatusValue === "cancelled";
  const canEdit = !isCompleted && hasMinRole(role, "technician");
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Material lines
  const [materials, setMaterials] = useState<MaterialLine[]>([]);

  // Files
  const [photos, setPhotos] = useState<FileEntry[]>([]);
  const [pdfs, setPdfs] = useState<FileEntry[]>([]);
  const photoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  function addMaterial() {
    setMaterials((prev) => [...prev, { stock_item_id: "", quantity: 1 }]);
  }

  function removeMaterial(idx: number) {
    setMaterials((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateMaterial(idx: number, field: keyof MaterialLine, val: string | number) {
    setMaterials((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  }

  function handlePhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const entries: FileEntry[] = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setPhotos((prev) => [...prev, ...entries]);
    e.target.value = "";
  }

  function handlePdfs(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const entries: FileEntry[] = files.map((file) => ({ file }));
    setPdfs((prev) => [...prev, ...entries]);
    e.target.value = "";
  }

  function removePhoto(idx: number) {
    setPhotos((prev) => {
      const removed = prev[idx];
      if (removed.preview) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function removePdf(idx: number) {
    setPdfs((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const facilityId = fd.get("facility_id") as string;
    const faultTypeId = fd.get("fault_type_id") as string;
    const priorityId = fd.get("priority_id") as string;
    const notes = (fd.get("notes") as string) || null;
    const locationDetail = (fd.get("location_detail") as string) || null;

    // Auto-generate title from facility + type
    const facilityName = facilities.find((f) => f.id === facilityId)?.name ?? "";
    const typeName = faultTypes.find((t) => t.id === faultTypeId)?.label ?? "";
    const title = `${facilityName} — ${typeName}`;

    // 1. Create fault report
    const res = await fetch("/api/faults", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        facility_id: facilityId,
        fault_type_id: faultTypeId,
        priority_id: priorityId,
        status_id: defaultStatusId,
        title,
        description: notes,
        location_detail: locationDetail,
        notes,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Arıza kaydedilemedi");
      setLoading(false);
      return;
    }

    const fault = await res.json();
    const faultId: string = fault.id;

    // 2. Upload files to Supabase Storage
    const supabase = createClient();
    const allFiles = [
      ...photos.map((p) => ({ file: p.file, folder: "photos" })),
      ...pdfs.map((p) => ({ file: p.file, folder: "pdfs" })),
    ];

    for (const { file, folder } of allFiles) {
      const ext = file.name.split(".").pop();
      const path = `${faultId}/${folder}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("fault-attachments")
        .upload(path, file);

      if (uploadErr) {
        console.error("Upload hatasi:", uploadErr.message);
      }
    }

    // 3. Create stock movements for materials
    const validMaterials = materials.filter((m) => m.stock_item_id && m.quantity > 0);
    const stockErrors: string[] = [];

    for (const mat of validMaterials) {
      const itemName =
        stockItems.find((s) => s.id === mat.stock_item_id)?.name ?? mat.stock_item_id;

      const movRes = await fetch(`/api/stock/${mat.stock_item_id}/movements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movement_type: "out",
          quantity: mat.quantity,
          facility_id: facilityId,
          fault_report_id: faultId,
          reference_note: `Ariza: ${title}`,
        }),
      });

      if (!movRes.ok) {
        const movData = await movRes.json();
        stockErrors.push(`${itemName}: ${movData.error}`);
      }
    }

    setLoading(false);

    if (stockErrors.length > 0) {
      setError(
        `Ariza olusturuldu ancak bazi malzeme cikislari basarisiz:\n${stockErrors.join("\n")}`
      );
      return;
    }

    router.push("/arizalar");
    router.refresh();
  }

  const inputCls =
    "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";
  const labelCls = "block text-xs font-medium text-zinc-500 mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isCompleted && (
        <div className="flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-3 text-sm text-zinc-600">
          <Lock className="h-4 w-4" />
          Bu kayit tamamlandi/iptal edildi, duzenlenemez.
        </div>
      )}

      {!isCompleted && !hasMinRole(role, "technician") && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <Lock className="h-4 w-4" />
          Goruntuleme yetkiniz var, duzenleme yapamazsiniz.
        </div>
      )}

      <fieldset disabled={!canEdit} className="space-y-6">
      {/* Ana alanlar */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> Ariza Bilgileri
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Tesis */}
          <div>
            <label className={labelCls}>Tesis *</label>
            <select name="facility_id" required className={inputCls}>
              <option value="">Seçiniz</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Arıza Türü */}
          <div>
            <label className={labelCls}>Arıza Türü *</label>
            <select name="fault_type_id" required className={inputCls}>
              <option value="">Seçiniz</option>
              {faultTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Öncelik */}
          <div>
            <label className={labelCls}>Öncelik *</label>
            <select name="priority_id" required className={inputCls}>
              <option value="">Seçiniz</option>
              {priorities.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Konum Detayı */}
          <div>
            <label className={labelCls}>Konum Detayı</label>
            <input name="location_detail" type="text" className={inputCls} placeholder="Kat, oda, alan..." />
          </div>
        </div>

        {/* Not */}
        <div>
          <label className={labelCls}>Not</label>
          <textarea
            name="notes"
            rows={3}
            className={inputCls}
            placeholder="Arıza ile ilgili detaylar..."
          />
        </div>
      </div>

      {/* Malzeme Satırları */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Kullanılan Malzemeler</h2>
          <button
            type="button"
            onClick={addMaterial}
            className="flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"
          >
            <Plus className="h-3.5 w-3.5" /> Satır Ekle
          </button>
        </div>

        {materials.length === 0 && (
          <p className="text-sm text-zinc-400">Henüz malzeme eklenmedi.</p>
        )}

        {materials.map((mat, idx) => (
          <div key={idx} className="flex items-end gap-3">
            <div className="flex-1">
              <label className={labelCls}>Malzeme</label>
              <select
                value={mat.stock_item_id}
                onChange={(e) => updateMaterial(idx, "stock_item_id", e.target.value)}
                required
                className={inputCls}
              >
                <option value="">Seçiniz</option>
                {stockItems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.code ? `(${s.code})` : ""} — Stok: {s.current_quantity} {s.unit?.label ?? ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <label className={labelCls}>Miktar</label>
              <input
                type="number"
                min={1}
                value={mat.quantity}
                onChange={(e) => updateMaterial(idx, "quantity", Number(e.target.value))}
                required
                className={inputCls}
              />
            </div>
            <button
              type="button"
              onClick={() => removeMaterial(idx)}
              className="mb-0.5 rounded-lg p-2 text-red-500 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Dosya Yükleme */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Upload className="h-4 w-4" /> Dosyalar
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Fotoğraf */}
          <div>
            <label className={labelCls}>Fotoğraf</label>
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotos}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="w-full rounded-lg border-2 border-dashed border-zinc-300 px-4 py-3 text-sm text-zinc-500 hover:border-blue-400 hover:text-blue-600"
            >
              Fotoğraf Seç
            </button>

            {photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {photos.map((p, idx) => (
                  <div key={idx} className="relative group">
                    <img
                      src={p.preview}
                      alt=""
                      className="h-16 w-16 rounded-lg object-cover border border-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="absolute -top-1.5 -right-1.5 rounded-full bg-red-500 p-0.5 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* PDF */}
          <div>
            <label className={labelCls}>PDF</label>
            <input
              ref={pdfRef}
              type="file"
              accept=".pdf"
              multiple
              onChange={handlePdfs}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => pdfRef.current?.click()}
              className="w-full rounded-lg border-2 border-dashed border-zinc-300 px-4 py-3 text-sm text-zinc-500 hover:border-blue-400 hover:text-blue-600"
            >
              PDF Seç
            </button>

            {pdfs.length > 0 && (
              <div className="mt-2 space-y-1">
                {pdfs.map((p, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs"
                  >
                    <span className="flex-1 truncate">{p.file.name}</span>
                    <button
                      type="button"
                      onClick={() => removePdf(idx)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      </fieldset>

      {/* Hata & Gonder */}
      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        {canEdit && (
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Kaydediliyor..." : "Ariza Bildir"}
          </button>
        )}
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-zinc-300 px-6 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {canEdit ? "Vazgec" : "Geri"}
        </button>
      </div>
    </form>
  );
}
