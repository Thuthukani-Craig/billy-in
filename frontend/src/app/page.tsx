"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { fetchJson } from "@/lib/api";

export default function WelcomePage() {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    void fetchJson("/api/v1/auth/me/").then(() => {
      if (active) router.replace("/dashboard");
    }).catch(() => {
      // Public landing content should render even when the API is unavailable.
    });
    return () => { active = false; };
  }, [router]);

  return <main className="min-h-screen overflow-hidden bg-[#f7f8fb] text-slate-950">
    <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
      <Link href="/" aria-label="Uroo home" className="block w-36"><Image src="/uroo-logo.png" alt="Uroo — Build, Grow, Manage" width={2172} height={724} priority className="h-auto w-full" /></Link>
      <nav className="flex items-center gap-3"><Link href="/login" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white">Sign in</Link><Link href="/register" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700">Create account</Link></nav>
    </header>

    <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 md:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28 lg:pt-24">
      <div className="pointer-events-none absolute -right-48 -top-28 h-[32rem] w-[32rem] rounded-full bg-blue-100/70 blur-3xl" />
      <div className="relative max-w-2xl">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-sm"><span className="h-1.5 w-1.5 rounded-full bg-blue-600" />Business finance, clearly.</div>
        <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-5xl lg:text-[4.3rem]">Your business.<br />Your numbers.<br /><span className="text-blue-700">Your control.</span></h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Manage your business, customers and invoices in one place. Spend less time on admin and more time running your business.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row"><Link href="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-700/15 transition hover:bg-blue-800">Create your free account <span aria-hidden="true">→</span></Link><Link href="/login" className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Sign in</Link></div>
        <p className="mt-4 text-xs text-slate-400">A focused workspace for the day-to-day running of your business.</p>
      </div>

      <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
        <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-blue-100 via-white to-slate-100 blur-xl" />
        <div className="relative rounded-[1.7rem] border border-slate-200/80 bg-white p-4 shadow-[0_30px_90px_-40px_rgba(15,23,42,0.28)] sm:p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-600">Product preview</p><p className="mt-1 text-sm font-semibold">A clearer view of your business</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">Example data</span></div>
          <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Outstanding</p><p className="mt-2 text-xl font-semibold">R 18,450</p><p className="mt-1 text-[10px] text-slate-400">Across open invoices</p></div><div className="rounded-2xl bg-blue-50/70 p-4"><p className="text-xs text-slate-500">Received</p><p className="mt-2 text-xl font-semibold">R 42,800</p><p className="mt-1 text-[10px] text-slate-400">Payments recorded</p></div></div>
          <div className="mt-4 rounded-2xl border border-slate-100 p-4"><div className="mb-4 flex items-center justify-between"><p className="text-xs font-semibold">Recent invoices</p><span className="text-[10px] text-slate-400">This month</span></div><div className="space-y-3"><InvoiceRow number="INV-0108" client="Northline Studio" amount="R 6,200" state="Paid" /><InvoiceRow number="INV-0107" client="Field & Form" amount="R 3,450" state="Due soon" /><InvoiceRow number="INV-0106" client="Morrow Supply" amount="R 8,800" state="Awaiting" /></div></div>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-950 p-4 text-white"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sm">↗</span><div><p className="text-xs font-semibold">Your work, in one place</p><p className="mt-0.5 text-[10px] text-slate-300">Businesses · Customers · Invoices</p></div></div>
        </div>
      </div>
    </section>

    <footer className="mx-auto flex max-w-7xl flex-col gap-2 border-t border-slate-200/70 px-5 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10"><span>Uroo · Build • Grow • Manage</span><span>Make room for the work that matters.</span></footer>
  </main>;
}

function InvoiceRow({ number, client, amount, state }: { number: string; client: string; amount: string; state: string }) {
  const tone = state === "Paid" ? "bg-emerald-50 text-emerald-700" : state === "Due soon" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600";
  return <div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="text-[11px] font-semibold">{number}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{client}</p></div><div className="text-right"><p className="text-[11px] font-semibold">{amount}</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-medium ${tone}`}>{state}</span></div></div>;
}
