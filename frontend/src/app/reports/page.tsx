import { LayoutShell } from "@/components/layout-shell";

export default function ReportsPage() {
  return (
    <LayoutShell>
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm shadow-slate-200/50">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Reports</div>
        <h2 className="mt-3 text-2xl font-semibold text-slate-900">Reporting isn’t available yet</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">This page does not provide financial reports. The dashboard shows current invoice and payment totals from your records.</p>
      </div>
    </LayoutShell>
  );
}
