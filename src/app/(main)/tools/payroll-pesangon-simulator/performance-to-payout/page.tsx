import { PerformancePayoutPanel } from "@/components/tools/performance-payout-panel";

export default function PerformancePayoutPage() {
  return <main className="mx-auto max-w-5xl space-y-5 pb-12"><header><h1 className="text-2xl font-bold">Performance-to-Payout</h1><p className="mt-1 text-sm text-muted-foreground">Hitung bonus berdasarkan capaian KPI operasional secara lokal di browser.</p></header><PerformancePayoutPanel /></main>;
}
