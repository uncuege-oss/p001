import Link from "next/link";
import {
  AlertTriangle,
  Wrench,
  Package,
  TrendingUp,
  DollarSign,
} from "lucide-react";

const reports = [
  {
    title: "Arıza Raporu",
    description: "Tesis/tür/öncelik bazlı arıza analizleri",
    href: "/raporlar/arizalar",
    icon: AlertTriangle,
  },
  {
    title: "Bakım Raporu",
    description: "Bakım performansı ve tamamlanma oranları",
    href: "/raporlar/bakim",
    icon: Wrench,
  },
  {
    title: "Stok Raporu",
    description: "Stok durumu ve hareket geçmişi",
    href: "/raporlar/stok",
    icon: Package,
  },
  {
    title: "Maliyet Raporu",
    description: "Tesis bazlı arıza ve bakım maliyetleri",
    href: "/raporlar/maliyet",
    icon: DollarSign,
  },
  {
    title: "KPI",
    description: "MTTR, MTBF ve performans metrikleri",
    href: "/raporlar/kpi",
    icon: TrendingUp,
  },
];

export default function RaporlarPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Raporlar</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Analiz ve performans raporları
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reports.map((r) => {
          const Icon = r.icon;
          return (
            <Link
              key={r.href}
              href={r.href}
              className="group rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-blue-200 hover:bg-blue-50/50"
            >
              <Icon className="h-6 w-6 text-zinc-400 group-hover:text-blue-600" />
              <h2 className="mt-3 font-semibold">{r.title}</h2>
              <p className="mt-1 text-sm text-zinc-500">{r.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
