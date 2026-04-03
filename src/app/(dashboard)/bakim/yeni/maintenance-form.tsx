"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Plus, Trash2, Upload, FileText, Image } from "lucide-react";
import { useAuth, hasMinRole } from "@/components/auth-provider";

// ─── Types ───────────────────────────────────────────────

interface DictOption {
  id: string;
  label: string;
}

interface System {
  id: string;
  name: string;
  code: string | null;
  facility: { id: string; name: string } | null;
}

interface StockItem {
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

interface UploadedFile {
  name: string;
  path: string;
  url: string;
  type: "image" | "pdf";
}

interface Props {
  systems: System[];
  types: DictOption[];
  priorities: DictOption[];
  statuses: DictOption[];
  stockItems: StockItem[];
  currentStatusValue?: string | null;
}

// ─── Helpers ─────────────────────────────────────────────

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-zinc-500 mb-1">
      {children}
    </label>
  );
}

// ─── Form ────────────────────────────────────────────────

export function MaintenanceForm({
  systems,
  types,
  priorities,
  statuses,
  stockItems,
  currentStatusValue,
}: Props) {
  const router = useRouter();
  const { role } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCompleted = currentStatusValue === "completed" || currentStatusValue === "cancelled";
  const canEdit = !isCompleted && hasMinRole(role, "technician");

  // materials
  const [materials, setMaterials] = useState<MaterialLine[]>([]);

  // files
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);

  // ── material helpers ──

  function addMaterial() {
    setMaterials((prev) => [...prev, { stock_item_id: "", quantity: 1 }]);
  }

  function updateMaterial(idx: number, field: keyof MaterialLine, value: string | number) {
    setMaterials((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  }

  function removeMaterial(idx: number) {
    setMaterials((prev) => prev.filter((_, i) => i !== idx));
  }

  // ── file upload ──

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList?.length) return;

    setUploading(true);
    for (const file of Array.from(fileList)) {
      const isPdf = file.type === "application/pdf";
      const isImage = file.type.startsWith("image/");
      if (!isPdf && !isImage) continue;

      const fd = new FormData();
      fd.append("file", file);
      fd.append("path", "maintenance/");

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (res.ok) {
        const data = await res.json();
        setFiles((prev) => [
          ...prev,
          {
            name: file.name,
            path: data.path,
            url: data.url,
            type: isPdf ? "pdf" : "image",
          },
        ]);
      }
    }
    setUploading(false);
    e.target.value = "";
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  // ── submit ──

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);

    const payload = {
      technical_system_id: fd.get("technical_system_id"),
      maintenance_type_id: fd.get("maintenance_type_id"),
      priority_id: fd.get("priority_id"),
      status_id: fd.get("status_id"),
      title: fd.get("title"),
      scheduled_date: fd.get("scheduled_date") || null,
      description: fd.get("description") || null,
      notes: fd.get("notes") || null,
    };

    // 1) bakım kaydı oluştur
    const res = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Bir hata oluştu");
      setLoading(false);
      return;
    }

    // 2) malzeme çıkışları
    const record = await res.json();
    const selectedSystem = systems.find(
      (s) => s.id === payload.technical_system_id
    );
    const facilityId = selectedSystem?.facility?.id;

    const stockErrors: string[] = [];

    for (const mat of materials) {
      if (!mat.stock_item_id || mat.quantity <= 0) continue;

      const itemName =
        stockItems.find((s) => s.id === mat.stock_item_id)?.name ??
        mat.stock_item_id;

      const movRes = await fetch(`/api/stock/${mat.stock_item_id}/movements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movement_type: "out",
          quantity: mat.quantity,
          facility_id: facilityId,
          maintenance_record_id: record.id,
          reference_note: `Bakim: ${payload.title}`,
        }),
      });

      if (!movRes.ok) {
        const movData = await movRes.json();
        stockErrors.push(`${itemName}: ${movData.error}`);
      }
    }

    // 3) dosya bilgilerini log olarak kaydet
    if (files.length > 0) {
      await fetch(`/api/maintenance/${record.id}/logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "files_attached",
          new_value: JSON.stringify(files.map((f) => ({ name: f.name, path: f.path, url: f.url }))),
          comment: `${files.length} dosya eklendi`,
        }),
      });
    }

    setLoading(false);

    if (stockErrors.length > 0) {
      setError(
        `Bakim kaydedildi ancak bazi malzeme cikislari basarisiz:\n${stockErrors.join("\n")}`
      );
      return;
    }

    router.push("/bakim");
    router.refresh();
  }

  // ─── Render ──────────────────────────────────────────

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
      {/* Temel bilgiler */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold">Temel Bilgiler</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Başlık</Label>
            <input name="title" required className={inputClass} />
          </div>

          <div>
            <Label>Teknik Sistem</Label>
            <select name="technical_system_id" required className={inputClass}>
              <option value="">Seçiniz</option>
              {systems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.facility ? `(${s.facility.name})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label>Bakım Tarihi</Label>
            <input name="scheduled_date" type="date" required className={inputClass} />
          </div>

          <div>
            <Label>Bakım Tipi</Label>
            <select name="maintenance_type_id" required className={inputClass}>
              <option value="">Seçiniz</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <Label>Öncelik</Label>
            <select name="priority_id" required className={inputClass}>
              <option value="">Seçiniz</option>
              {priorities.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>

          <div>
            <Label>Durum</Label>
            <select name="status_id" required className={inputClass}>
              <option value="">Seçiniz</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <Label>Açıklama</Label>
          <textarea name="description" rows={3} className={inputClass} />
        </div>

        <div>
          <Label>Not</Label>
          <input name="notes" type="text" className={inputClass} />
        </div>
      </div>

      {/* Malzeme satırları */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Kullanılan Malzemeler</h2>
          <button
            type="button"
            onClick={addMaterial}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            <Plus className="h-3.5 w-3.5" /> Satır Ekle
          </button>
        </div>

        {materials.length === 0 && (
          <p className="text-xs text-zinc-400">Henüz malzeme eklenmedi</p>
        )}

        {materials.map((mat, idx) => (
          <div key={idx} className="flex items-end gap-3">
            <div className="flex-1">
              <Label>Malzeme</Label>
              <select
                value={mat.stock_item_id}
                onChange={(e) => updateMaterial(idx, "stock_item_id", e.target.value)}
                className={inputClass}
              >
                <option value="">Seçiniz</option>
                {stockItems.map((si) => (
                  <option key={si.id} value={si.id}>
                    {si.name} ({si.current_quantity} {si.unit?.label ?? ""})
                  </option>
                ))}
              </select>
            </div>
            <div className="w-24">
              <Label>Miktar</Label>
              <input
                type="number"
                min={1}
                value={mat.quantity}
                onChange={(e) => updateMaterial(idx, "quantity", Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => removeMaterial(idx)}
              className="mb-0.5 rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Dosya yükleme */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold">Dosyalar</h2>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 px-4 py-6 text-sm text-zinc-400 hover:border-blue-400 hover:text-blue-500 transition-colors">
          <Upload className="h-5 w-5" />
          {uploading ? "Yükleniyor..." : "Fotoğraf veya PDF yükle"}
          <input
            type="file"
            multiple
            accept="image/*,.pdf"
            onChange={handleFileUpload}
            className="hidden"
            disabled={uploading}
          />
        </label>

        {files.length > 0 && (
          <div className="space-y-2">
            {files.map((f, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 rounded-lg border border-zinc-100 px-3 py-2"
              >
                {f.type === "pdf" ? (
                  <FileText className="h-4 w-4 text-red-500" />
                ) : (
                  <Image className="h-4 w-4 text-blue-500" />
                )}
                <span className="flex-1 truncate text-sm">{f.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  className="text-zinc-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      </fieldset>

      {/* Submit */}
      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}

      <div className="flex gap-3">
        {canEdit && (
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Kaydediliyor..." : "Kaydet"}
          </button>
        )}
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-zinc-300 px-6 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {canEdit ? "Iptal" : "Geri"}
        </button>
      </div>
    </form>
  );
}
