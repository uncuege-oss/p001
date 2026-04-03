import Link from "next/link";
import { Plus } from "lucide-react";

export default function BakimPage() {
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bakım</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Bakım kayıtları ve planlama
          </p>
        </div>
        <Link
          href="/bakim/yeni"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Yeni Bakım
        </Link>
      </div>

      {/* TODO: bakım listesi tablosu */}
      <div className="mt-6 rounded-xl border border-dashed border-zinc-200 bg-white p-8 text-center text-sm text-zinc-400">
        Bakım kayıtları burada listelenecek
      </div>
    </div>
  );
}
