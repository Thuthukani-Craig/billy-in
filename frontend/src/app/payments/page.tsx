import { LayoutShell } from "@/components/layout-shell";

export default function PaymentsPage() {
  return (
    <LayoutShell>
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm shadow-slate-200/50">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Payments</div>
        <h2 className="mt-3 text-2xl font-semibold text-slate-900">Payment tracking isn’t available yet</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Payments recorded against invoices will appear here. For now, this page does not record or reconcile payments.</p>
      </div>
    </LayoutShell>
  );
}
