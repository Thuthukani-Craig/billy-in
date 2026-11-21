import { LayoutShell } from "@/components/layout-shell";

export default function ReceiptsPage() {
  return (
    <LayoutShell>
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm shadow-slate-200/50">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Receipts</div>
        <h2 className="mt-3 text-2xl font-semibold text-slate-900">Receipt management isn’t available yet</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">This page does not create or store receipts at this time.</p>
      </div>
    </LayoutShell>
  );
}
