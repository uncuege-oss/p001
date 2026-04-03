import { Building2, AlertTriangle, Wrench, Package } from "lucide-react";

const stats = [
  {
    label: "Toplam Tesis",
    value: 24,
    change: "+2 bu ay",
    icon: Building2,
    color: "text-blue-600 bg-blue-50",
  },
  {
    label: "Açık Arıza",
    value: 7,
    change: "3 kritik",
    icon: AlertTriangle,
    color: "text-red-600 bg-red-50",
  },
  {
    label: "Bekleyen Bakım",
    value: 12,
    change: "5 bu hafta",
    icon: Wrench,
    color: "text-amber-600 bg-amber-50",
  },
  {
    label: "Kritik Stok",
    value: 4,
    change: "minimum altı",
    icon: Package,
    color: "text-emerald-600 bg-emerald-50",
  },
];

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Tesis yönetim sistemi genel bakış
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-zinc-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-zinc-500">
                  {stat.label}
                </p>
                <div className={`rounded-lg p-2 ${stat.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold">{stat.value}</p>
              <p className="mt-1 text-xs text-zinc-400">{stat.change}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
