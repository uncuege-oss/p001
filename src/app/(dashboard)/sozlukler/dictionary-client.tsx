"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Plus, Pencil, Trash2, Check, X } from "lucide-react";

interface Category {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
}

interface Item {
  id: string;
  category_id: string;
  label: string;
  value: string | null;
  sort_order: number;
  is_active: boolean;
}

export function DictionaryClient({
  categories,
  items,
}: {
  categories: Category[];
  items: Item[];
}) {
  const router = useRouter();
  const [selectedCatId, setSelectedCatId] = useState<string | null>(
    categories[0]?.id ?? null
  );
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCat = categories.find((c) => c.id === selectedCatId);
  const catItems = items
    .filter((i) => i.category_id === selectedCatId)
    .sort((a, b) => a.sort_order - b.sort_order);

  const inputCls =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedCat) return;
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/dictionaries/${selectedCat.code}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: fd.get("label"),
        value: fd.get("value") || null,
        sort_order: Number(fd.get("sort_order") || 0),
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Eklenemedi");
      setLoading(false);
      return;
    }

    setLoading(false);
    setAdding(false);
    router.refresh();
  }

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>, item: Item) {
    e.preventDefault();
    if (!selectedCat) return;
    setLoading(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const res = await fetch(
      `/api/dictionaries/${selectedCat.code}/items/${item.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: fd.get("label"),
          value: fd.get("value") || null,
          sort_order: Number(fd.get("sort_order") || 0),
          is_active: fd.get("is_active") === "on",
        }),
      }
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Guncellenemedi");
      setLoading(false);
      return;
    }

    setLoading(false);
    setEditingId(null);
    router.refresh();
  }

  async function handleDelete(item: Item) {
    if (!selectedCat) return;
    if (!confirm(`"${item.label}" silinsin mi?`)) return;

    const res = await fetch(
      `/api/dictionaries/${selectedCat.code}/items/${item.id}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Silinemedi");
      return;
    }

    router.refresh();
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <BookOpen className="h-6 w-6 text-zinc-400" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sozlukler</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Referans veri yonetimi
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Sol: kategori listesi */}
        <div className="space-y-1">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCatId(cat.id);
                setAdding(false);
                setEditingId(null);
                setError(null);
              }}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                cat.id === selectedCatId
                  ? "bg-blue-50 text-blue-700"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {cat.name}
              <span className="ml-2 text-xs text-zinc-400">
                {items.filter((i) => i.category_id === cat.id).length}
              </span>
            </button>
          ))}
        </div>

        {/* Sag: kalemler */}
        <div className="rounded-xl border border-zinc-200 bg-white">
          {selectedCat ? (
            <>
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3">
                <div>
                  <h2 className="text-sm font-semibold">{selectedCat.name}</h2>
                  {selectedCat.description && (
                    <p className="text-xs text-zinc-400">
                      {selectedCat.description}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setAdding(true);
                    setEditingId(null);
                    setError(null);
                  }}
                  className="flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Ekle
                </button>
              </div>

              {error && (
                <div className="border-b border-zinc-100 px-5 py-2">
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}

              {/* Yeni ekleme formu */}
              {adding && (
                <form
                  onSubmit={handleAdd}
                  className="flex items-end gap-2 border-b border-zinc-100 px-5 py-3 bg-blue-50/50"
                >
                  <div className="flex-1">
                    <label className="block text-xs text-zinc-500 mb-1">
                      Ad *
                    </label>
                    <input
                      name="label"
                      required
                      className={inputCls}
                      autoFocus
                    />
                  </div>
                  <div className="w-32">
                    <label className="block text-xs text-zinc-500 mb-1">
                      Deger
                    </label>
                    <input name="value" className={inputCls} />
                  </div>
                  <div className="w-20">
                    <label className="block text-xs text-zinc-500 mb-1">
                      Sira
                    </label>
                    <input
                      name="sort_order"
                      type="number"
                      defaultValue={catItems.length + 1}
                      className={inputCls}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="rounded-lg border border-zinc-300 p-2 text-zinc-500 hover:bg-zinc-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </form>
              )}

              {/* Kalem listesi */}
              <div className="divide-y divide-zinc-100">
                {catItems.map((item) =>
                  editingId === item.id ? (
                    <form
                      key={item.id}
                      onSubmit={(e) => handleUpdate(e, item)}
                      className="flex items-end gap-2 px-5 py-3 bg-amber-50/50"
                    >
                      <div className="flex-1">
                        <input
                          name="label"
                          required
                          defaultValue={item.label}
                          className={inputCls}
                          autoFocus
                        />
                      </div>
                      <div className="w-32">
                        <input
                          name="value"
                          defaultValue={item.value ?? ""}
                          className={inputCls}
                        />
                      </div>
                      <div className="w-20">
                        <input
                          name="sort_order"
                          type="number"
                          defaultValue={item.sort_order}
                          className={inputCls}
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          name="is_active"
                          type="checkbox"
                          defaultChecked={item.is_active}
                          className="h-4 w-4 rounded border-zinc-300"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-zinc-300 p-2 text-zinc-500 hover:bg-zinc-50"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 px-5 py-3"
                    >
                      <span className="w-8 text-xs text-zinc-300 text-right">
                        {item.sort_order}
                      </span>
                      <span
                        className={`flex-1 text-sm ${
                          item.is_active
                            ? "text-zinc-900"
                            : "text-zinc-400 line-through"
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.value && (
                        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-mono text-zinc-500">
                          {item.value}
                        </span>
                      )}
                      {!item.is_active && (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] text-zinc-400">
                          pasif
                        </span>
                      )}
                      <button
                        onClick={() => {
                          setEditingId(item.id);
                          setAdding(false);
                          setError(null);
                        }}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(item)}
                        className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                )}
                {catItems.length === 0 && !adding && (
                  <p className="px-5 py-8 text-center text-sm text-zinc-400">
                    Bu kategoride henuz kalem yok
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-zinc-400">
              Soldan bir kategori secin
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
