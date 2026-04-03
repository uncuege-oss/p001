"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, ArrowDownUp } from "lucide-react";

interface StockItem {
  id: string;
  name: string;
  code: string | null;
  current_quantity: number;
  min_quantity: number;
  is_active: boolean;
  category: { label: string } | null;
  unit: { label: string } | null;
}

interface Facility {
  id: string;
  name: string;
}

// ─── Malzeme Listesi ─────────────────────────────────────
function StockTable({
  items,
  onSelect,
}: {
  items: StockItem[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
            <th className="px-4 py-3 font-medium text-zinc-500">Malzeme</th>
            <th className="px-4 py-3 font-medium text-zinc-500 hidden sm:table-cell">Kategori</th>
            <th className="px-4 py-3 font-medium text-zinc-500 text-right">Miktar</th>
            <th className="px-4 py-3 font-medium text-zinc-500 text-right hidden sm:table-cell">Min</th>
            <th className="px-4 py-3 font-medium text-zinc-500">Durum</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const isLow = item.current_quantity <= item.min_quantity;
            return (
              <tr
                key={item.id}
                onClick={() => onSelect(item.id)}
                className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 cursor-pointer transition-colors"
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-zinc-900">{item.name}</p>
                  {item.code && (
                    <p className="text-xs text-zinc-400 font-mono">{item.code}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-zinc-500 hidden sm:table-cell">
                  {item.category?.label ?? "—"}
                </td>
                <td className="px-4 py-3 text-right font-medium">
                  <span className={isLow ? "text-red-600" : "text-zinc-900"}>
                    {item.current_quantity}
                  </span>
                  <span className="text-zinc-400 text-xs ml-1">
                    {item.unit?.label ?? ""}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-zinc-400 hidden sm:table-cell">
                  {item.min_quantity}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      isLow
                        ? "bg-red-50 text-red-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {isLow ? "Kritik" : "Yeterli"}
                  </span>
                </td>
              </tr>
            );
          })}
          {items.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                Malzeme kaydı yok
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// ─── Stok Giriş Formu ───────────────────────────────────
function MovementForm({
  items,
  facilities,
  onSuccess,
}: {
  items: StockItem[];
  facilities: Facility[];
  onSuccess: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const stockItemId = fd.get("stock_item_id") as string;
    const movementType = fd.get("movement_type") as string;
    const quantity = Number(fd.get("quantity"));
    const facilityId = (fd.get("facility_id") as string) || null;
    const note = (fd.get("reference_note") as string) || null;

    const res = await fetch(`/api/stock/${stockItemId}/movements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        movement_type: movementType,
        quantity,
        facility_id: facilityId,
        reference_note: note,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Bir hata oluştu");
      setLoading(false);
      return;
    }

    e.currentTarget.reset();
    setLoading(false);
    onSuccess();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4"
    >
      <h2 className="text-sm font-semibold flex items-center gap-2">
        <Plus className="h-4 w-4" /> Stok Hareketi Ekle
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-1">
            Malzeme
          </label>
          <select
            name="stock_item_id"
            required
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Seçiniz</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-1">
            Hareket Tipi
          </label>
          <select
            name="movement_type"
            required
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="in">Giriş</option>
            <option value="out">Çıkış</option>
            <option value="adjustment">Sayım Farkı</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-1">
            Miktar
          </label>
          <input
            name="quantity"
            type="number"
            min={1}
            required
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-1">
            Tesis (çıkış için)
          </label>
          <select
            name="facility_id"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">—</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-500 mb-1">
          Not
        </label>
        <input
          name="reference_note"
          type="text"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? "Kaydediliyor..." : "Kaydet"}
      </button>
    </form>
  );
}

// ─── Stok Hareket Listesi ────────────────────────────────
interface Movement {
  id: string;
  movement_type: string;
  quantity: number;
  reference_note: string | null;
  created_at: string;
  facility: { name: string } | null;
  creator: { name: string } | null;
}

function MovementList({
  movements,
  loading,
}: {
  movements: Movement[];
  loading: boolean;
}) {
  const typeLabel: Record<string, string> = {
    in: "Giriş",
    out: "Çıkış",
    adjustment: "Sayım",
  };
  const typeColor: Record<string, string> = {
    in: "bg-emerald-50 text-emerald-700",
    out: "bg-red-50 text-red-700",
    adjustment: "bg-amber-50 text-amber-700",
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white">
      <div className="flex items-center gap-2 border-b border-zinc-200 px-5 py-3">
        <ArrowDownUp className="h-4 w-4 text-zinc-400" />
        <h2 className="text-sm font-semibold">Son Hareketler</h2>
      </div>

      {loading ? (
        <p className="px-5 py-8 text-center text-sm text-zinc-400">
          Yükleniyor...
        </p>
      ) : movements.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-zinc-400">
          Hareket seçmek için bir malzemeye tıklayın
        </p>
      ) : (
        <div className="divide-y divide-zinc-100">
          {movements.map((m) => (
            <div key={m.id} className="flex items-center gap-4 px-5 py-3">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  typeColor[m.movement_type] ?? ""
                }`}
              >
                {typeLabel[m.movement_type] ?? m.movement_type}
              </span>
              <span className="text-sm font-medium">{m.quantity}</span>
              <span className="flex-1 truncate text-xs text-zinc-400">
                {m.facility?.name}
                {m.reference_note ? ` — ${m.reference_note}` : ""}
              </span>
              <span className="text-xs text-zinc-400 hidden sm:block">
                {m.creator?.name ?? "—"}
              </span>
              <span className="text-xs text-zinc-300">
                {new Date(m.created_at).toLocaleDateString("tr-TR")}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Ana Bileşen ─────────────────────────────────────────
export function StockClient({
  items,
  facilities,
}: {
  items: StockItem[];
  facilities: Facility[];
}) {
  const router = useRouter();
  const [movements, setMovements] = useState<Movement[]>([]);
  const [movLoading, setMovLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  async function loadMovements(stockItemId: string) {
    setSelectedId(stockItemId);
    setMovLoading(true);
    const res = await fetch(`/api/stock/${stockItemId}/movements`);
    const data = await res.json();
    setMovements(Array.isArray(data) ? data : []);
    setMovLoading(false);
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <Package className="h-6 w-6 text-zinc-400" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stok</h1>
          <p className="text-sm text-zinc-500">
            {items.length} malzeme kartı
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Sol: tablo + hareketler */}
        <div className="space-y-6">
          <StockTable
            items={items}
            onSelect={(id) => loadMovements(id)}
          />
          <MovementList movements={movements} loading={movLoading} />
        </div>

        {/* Sağ: form */}
        <MovementForm
          items={items}
          facilities={facilities}
          onSuccess={() => {
            router.refresh();
            if (selectedId) loadMovements(selectedId);
          }}
        />
      </div>
    </div>
  );
}
