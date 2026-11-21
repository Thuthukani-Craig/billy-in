import Link from "next/link";
import { LayoutShell } from "@/components/layout-shell";

export default function SettingsPage() {
  return (
    <LayoutShell>
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm shadow-slate-200/50">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Settings</div>
        <h2 className="mt-3 text-2xl font-semibold text-slate-900">Workspace settings aren’t available yet</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">You can manage business details, branding and invoice information in your business profile.</p>
        <Link href="/businesses" className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Manage business profiles</Link>
      </div>
    </LayoutShell>
  );
}
