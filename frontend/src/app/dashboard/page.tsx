"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LayoutShell } from "@/components/layout-shell";
import { AuthSession, ensureCsrfCookie, fetchJson, getStoredActiveTenantId, normalizeAuthSession, setStoredActiveTenantId } from "@/lib/api";

type DashboardSummary = {
  business_count: number;
  active_business_count: number;
  customer_count: number;
  invoice_count: number;
  quotation_count: number;
  total_invoiced: number | string;
  total_payments_received: number | string;
  outstanding_balances: number | string;
  overdue_invoices: number;
  recent_invoices: Array<{ id: number; document_number: string; customer_name: string; total: number | string; status: string; created_at: string }>;
  recent_quotations: Array<{ id: number; document_number: string; customer_name: string; total: number | string; status: string; created_at: string }>;
  recent_payments: Array<{ id: number; customer_name: string; amount: number | string; payment_method: string; payment_date: string }>;
};

const money = (value: number | string) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(Number(value || 0));

const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("en-ZA", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));

function MetricCard({ label, value, caption, accent }: { label: string; value: string; caption: string; accent: string }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.025)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`h-2 w-2 rounded-full ${accent}`} />
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight text-slate-950 sm:text-[1.8rem]">{value}</p>
      <p className="mt-2 text-xs text-slate-400">{caption}</p>
    </section>
  );
}

function StatusPill({ status }: { status: string }) {
  const normalized = status.toLowerCase().replaceAll("_", " ");
  const styles = normalized === "paid" || normalized === "accepted"
    ? "bg-emerald-50 text-emerald-700"
    : normalized.includes("overdue") || normalized.includes("reject") || normalized.includes("cancel")
      ? "bg-rose-50 text-rose-700"
      : normalized.includes("draft")
        ? "bg-slate-100 text-slate-600"
        : normalized.includes("partial")
          ? "bg-amber-50 text-amber-700"
          : "bg-blue-50 text-blue-700";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${styles}`}>{normalized}</span>;
}

export default function Home() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const authGeneration = useRef(0);
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState("");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  useEffect(() => {
    let active = true;
    const generation = authGeneration.current;

    const restoreSession = async () => {
      try {
        await ensureCsrfCookie();
        const currentUser = await fetchJson<unknown>("/api/v1/auth/me/");
        if (!active || generation !== authGeneration.current) return;
        const normalizedSession = normalizeAuthSession(currentUser);
        if (normalizedSession) {
          const storedTenantId = getStoredActiveTenantId();
          const selected = normalizedSession.tenants.find((tenant) => tenant.tenant_id === storedTenantId);
          const tenantId = selected?.tenant_id ?? (normalizedSession.tenants.length === 1 ? normalizedSession.tenants[0].tenant_id : null);
          setActiveTenantId(tenantId);
          setStoredActiveTenantId(tenantId);
        }
        setSession(normalizedSession);
      } catch {
        if (active && generation === authGeneration.current) {
          setStoredActiveTenantId(null);
          setSession(null);
          router.replace(`/login?next=${encodeURIComponent("/dashboard")}`);
        }
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!session || session.tenants.length === 0 || (session.tenants.length > 1 && !activeTenantId)) return;

    let active = true;
    const loadSummary = async () => {
      setIsLoadingSummary(true);
      setSummaryError("");
      try {
        const payload = await fetchJson<DashboardSummary>("/api/v1/reporting/dashboard/");
        if (active) setSummary(payload);
      } catch (loadError) {
        if (active) setSummaryError(loadError instanceof Error ? loadError.message : "Unable to load financial overview.");
      } finally {
        if (active) setIsLoadingSummary(false);
      }
    };

    void loadSummary();
    return () => {
      active = false;
    };
  }, [session, activeTenantId]);

  const createWorkspace = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setIsSubmitting(true);
    try {
      const tenant = await fetchJson<{ tenant_id: number; tenant__name: string }>("/api/v1/auth/create-workspace/", { method: "POST", body: JSON.stringify({ name: workspaceName }) });
      setStoredActiveTenantId(tenant.tenant_id); setActiveTenantId(tenant.tenant_id);
      setSession((current) => current ? { ...current, tenants: [{ tenant_id: tenant.tenant_id, tenant__name: tenant.tenant__name, role: "owner" }] } : current);
    } catch (workspaceError) { setError(workspaceError instanceof Error ? workspaceError.message : "Unable to create your workspace."); }
    finally { setIsSubmitting(false); }
  };

  const logout = async () => {
    authGeneration.current += 1;
    setStoredActiveTenantId(null);
    setActiveTenantId(null);
    setSession(null);
    setSummary(null);
    await fetchJson("/api/v1/auth/logout/", { method: "POST" }).catch(() => undefined);
    router.replace("/");
  };

  if (!session) return <div className="flex min-h-screen items-center justify-center bg-[#f4f6fa] text-sm text-slate-500">Checking your session…</div>;

  if (session.tenants.length === 0) return <div className="flex min-h-screen items-center justify-center bg-[#f4f6fa] px-4"><form onSubmit={createWorkspace} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl"><Link href="/" aria-label="Uroo home" className="mb-7 block w-40"><Image src="/uroo-logo.png" alt="Uroo — Build, Grow, Manage" width={2172} height={724} className="h-auto w-full" /></Link><h1 className="text-2xl font-semibold">Set up your workspace</h1><p className="mt-2 text-sm text-slate-500">Choose a name for the workspace where you’ll manage your business.</p><label htmlFor="workspace-name" className="mt-6 block text-sm font-medium">Workspace name</label><input id="workspace-name" required maxLength={255} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm" />{error ? <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p> : null}<button disabled={isSubmitting} className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{isSubmitting ? "Creating workspace…" : "Continue"}</button></form></div>;

  if (session.tenants.length > 1 && !activeTenantId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6fa] px-4">
        <form onSubmit={(event) => {
          event.preventDefault();
          const tenantId = Number(new FormData(event.currentTarget).get("tenant"));
          if (session.tenants.some((tenant) => tenant.tenant_id === tenantId)) {
            setActiveTenantId(tenantId);
            setStoredActiveTenantId(tenantId);
          }
        }} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
          <Link href="/" aria-label="Uroo home" className="mb-7 block w-40"><Image src="/uroo-logo.png" alt="Uroo — Build, Grow, Manage" width={2172} height={724} className="h-auto w-full" /></Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Choose a workspace</h1>
          <p className="mt-2 text-sm text-slate-500">Select which business workspace to open.</p>
          <select name="tenant" required defaultValue="" className="mt-6 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
            <option value="" disabled>Select a workspace</option>
            {session.tenants.map((tenant) => <option key={tenant.tenant_id} value={tenant.tenant_id}>{tenant.tenant__name}</option>)}
          </select>
          <button className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white">Continue</button>
        </form>
      </div>
    );
  }

  return (
    <LayoutShell>
      <div className="space-y-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Business overview</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Good to see you, {session.user.username || "there"}.</h2>
            <p className="mt-2 text-sm text-slate-500">Here’s what’s happening across your workspace.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">Workspace active</span>
            <button onClick={logout} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-950">Log out</button>
          </div>
        </div>

        {summaryError ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">The financial overview could not be loaded: {summaryError}</div> : null}

        {summary && (summary.business_count === 0 || summary.customer_count === 0 || summary.invoice_count === 0) ? <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6"><div><p className="text-sm font-semibold text-slate-900">{summary.business_count === 0 ? "Set up your business profile" : summary.customer_count === 0 ? "Add your first customer" : "Create your first invoice"}</p><p className="mt-1 text-sm text-slate-600">{summary.business_count === 0 ? "Add your business details and logo to prepare professional invoices." : summary.customer_count === 0 ? "Save a customer first so you can address and send an invoice." : "Choose a customer and add your items. Uroo calculates totals and prepares a PDF."}</p></div><Link href={summary.business_count === 0 ? "/businesses" : summary.customer_count === 0 ? "/customers" : "/invoices"} className="mt-4 inline-flex rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white sm:mt-0">{summary.business_count === 0 ? "Set up business" : summary.customer_count === 0 ? "Add customer" : "Create invoice"}</Link></section> : null}

        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          <MetricCard label="Total invoiced" value={isLoadingSummary && !summary ? "—" : money(summary?.total_invoiced ?? 0)} caption="Value of recorded invoices" accent="bg-blue-500" />
          <MetricCard label="Payments received" value={isLoadingSummary && !summary ? "—" : money(summary?.total_payments_received ?? 0)} caption="Payments recorded in the system" accent="bg-emerald-500" />
          <MetricCard label="Outstanding balance" value={isLoadingSummary && !summary ? "—" : money(summary?.outstanding_balances ?? 0)} caption="Remaining invoice balances" accent="bg-amber-500" />
          <MetricCard label="Overdue invoices" value={isLoadingSummary && !summary ? "—" : String(summary?.overdue_invoices ?? 0)} caption="Invoices needing attention" accent="bg-rose-500" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <section className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Businesses</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{summary?.active_business_count ?? "—"}</p>
            <p className="mt-1 text-xs text-slate-500">of {summary?.business_count ?? "—"} registered</p>
          </section>
          <section className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Customers</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{summary?.customer_count ?? "—"}</p>
            <p className="mt-1 text-xs text-slate-500">Across your workspace</p>
          </section>
          <section className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Workspace access</p>
            <p className="mt-2 text-2xl font-semibold capitalize text-slate-950">{session.tenants.length} tenant{session.tenants.length === 1 ? "" : "s"}</p>
            <p className="mt-1 text-xs text-slate-500">Authenticated memberships</p>
          </section>
        </div>

        <div className="grid gap-5 2xl:grid-cols-[1.2fr_0.8fr]">
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div><h3 className="font-semibold text-slate-950">Recent invoices</h3><p className="mt-1 text-xs text-slate-400">Latest invoice activity</p></div>
              <Link href="/invoices" className="text-sm font-medium text-blue-600 hover:text-blue-700">View invoices →</Link>
            </div>
            {summary?.recent_invoices.length ? (
              <div className="divide-y divide-slate-100">
                {summary.recent_invoices.map((invoice) => (
                  <div key={invoice.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div><p className="text-sm font-semibold text-slate-800">{invoice.document_number}</p><p className="mt-1 text-sm text-slate-500">{invoice.customer_name} · {dateLabel(invoice.created_at)}</p></div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end"><span className="text-sm font-semibold text-slate-900">{money(invoice.total)}</span><StatusPill status={invoice.status} /></div>
                  </div>
                ))}
              </div>
            ) : <div className="px-5 py-8"><h4 className="text-sm font-semibold text-slate-800">No invoices yet</h4><p className="mt-1 text-sm text-slate-500">Create your first invoice to start tracking your sales and payments.</p>{summary && summary.business_count > 0 && summary.customer_count > 0 ? <Link href="/invoices" className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-800">Create invoice →</Link> : null}</div>}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <div className="border-b border-slate-100 px-5 py-4"><h3 className="font-semibold text-slate-950">Recent payments</h3><p className="mt-1 text-xs text-slate-400">Money recorded as received</p></div>
            {summary?.recent_payments.length ? (
              <div className="divide-y divide-slate-100">
                {summary.recent_payments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between gap-3 px-5 py-4">
                    <div><p className="text-sm font-medium text-slate-800">{payment.customer_name}</p><p className="mt-1 text-xs capitalize text-slate-400">{payment.payment_method.replaceAll("_", " ")} · {dateLabel(payment.payment_date)}</p></div>
                    <p className="whitespace-nowrap text-sm font-semibold text-emerald-700">+{money(payment.amount)}</p>
                  </div>
                ))}
              </div>
          ) : <div className="px-5 py-8 text-sm text-slate-500">{isLoadingSummary ? "Loading payment activity…" : "No payments have been recorded yet."}</div>}
          </section>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="border-b border-slate-100 px-5 py-4"><h3 className="font-semibold text-slate-950">Recent quotations</h3><p className="mt-1 text-xs text-slate-400">Your latest customer proposals</p></div>
          {summary?.recent_quotations.length ? (
            <div className="divide-y divide-slate-100">
              {summary.recent_quotations.map((quote) => (
                <div key={quote.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="text-sm font-semibold text-slate-800">{quote.document_number}</p><p className="mt-1 text-sm text-slate-500">{quote.customer_name} · {dateLabel(quote.created_at)}</p></div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end"><span className="text-sm font-semibold text-slate-900">{money(quote.total)}</span><StatusPill status={quote.status} /></div>
                </div>
              ))}
            </div>
          ) : <div className="px-5 py-8"><h4 className="text-sm font-semibold text-slate-800">No quotations yet</h4><p className="mt-1 text-sm text-slate-500">Your quotations will appear here once you create your first one.</p>{summary && summary.business_count > 0 && summary.customer_count > 0 ? <Link href="/quotations" className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-800">Create quotation →</Link> : null}</div>}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <h3 className="font-semibold text-slate-950">Platform status</h3>
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
            Signed in as <span className="font-semibold text-slate-700">{session.user.username || "Unknown user"}</span> and connected to the active tenant workflow.
          </div>
        </section>

        <p className="text-xs leading-5 text-slate-400">Figures reflect records currently stored in Uroo. Accounting statements and cash-flow analysis will be introduced after the financial ledger is implemented.</p>
      </div>
    </LayoutShell>
  );
}
