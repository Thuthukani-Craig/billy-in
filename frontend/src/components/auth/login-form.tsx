"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthSession, ensureCsrfCookie, fetchJson, getStoredActiveTenantId, normalizeAuthSession, setStoredActiveTenantId } from "@/lib/api";

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tenantId, setTenantId] = useState<number | null>(null);
  const nextPath = typeof window === "undefined" ? "/dashboard" : new URLSearchParams(window.location.search).get("next") || "/dashboard";
  const safeNextPath = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard";

  useEffect(() => {
    let active = true;
    void fetchJson<unknown>("/api/v1/auth/me/").then((payload) => {
      if (!active) return;
      const current = normalizeAuthSession(payload);
      if (!current) return;
      setSession(current);
      const stored = current.tenants.find((tenant) => tenant.tenant_id === getStoredActiveTenantId());
      const selected = stored?.tenant_id ?? (current.tenants.length === 1 ? current.tenants[0].tenant_id : null);
      setTenantId(selected);
      setStoredActiveTenantId(selected);
      if (selected) router.replace(safeNextPath);
      else if (!current.tenants.length) router.replace("/dashboard");
    }).catch(() => undefined);
    return () => { active = false; };
  }, [router, safeNextPath]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSubmitting(true); setError("");
    try {
      await ensureCsrfCookie();
      const payload = await fetchJson<unknown>("/api/v1/auth/login/", { method: "POST", body: JSON.stringify({ username: identifier.trim(), password }) });
      const authenticated = normalizeAuthSession(payload);
      if (!authenticated) throw new Error("The server did not return an authenticated session.");
      setSession(authenticated);
      const stored = authenticated.tenants.find((tenant) => tenant.tenant_id === getStoredActiveTenantId());
      const selected = stored?.tenant_id ?? (authenticated.tenants.length === 1 ? authenticated.tenants[0].tenant_id : null);
      setTenantId(selected); setStoredActiveTenantId(selected);
      setPassword("");
      if (selected) router.replace(safeNextPath);
      else if (!authenticated.tenants.length) router.replace("/dashboard");
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "Unable to sign in."); }
    finally { setSubmitting(false); }
  };

  if (session && session.tenants.length > 1 && !tenantId) {
    return <AuthCard title="Choose a workspace" description="Select which workspace to open.">
      <form onSubmit={(event) => { event.preventDefault(); const id = Number(new FormData(event.currentTarget).get("tenant")); if (session.tenants.some((tenant) => tenant.tenant_id === id)) { setTenantId(id); setStoredActiveTenantId(id); router.replace(safeNextPath); } }} className="space-y-4">
        <select required name="tenant" defaultValue="" className={inputClass}><option value="" disabled>Select a workspace</option>{session.tenants.map((tenant) => <option key={tenant.tenant_id} value={tenant.tenant_id}>{tenant.tenant__name}</option>)}</select>
        <button className={buttonClass}>Continue</button>
      </form>
    </AuthCard>;
  }

  return <AuthCard title="Welcome back" description="Sign in to manage your business and finances.">
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700" htmlFor="login-identifier">Email or username</label>
      <input id="login-identifier" required autoComplete="username" maxLength={254} value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={inputClass} placeholder="you@business.com or username" />
      <label className="block text-sm font-medium text-slate-700" htmlFor="login-password">Password</label>
      <PasswordInput id="login-password" value={password} onChange={setPassword} autoComplete="current-password" />
      {error ? <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p> : null}
      <button disabled={submitting} className={buttonClass}>{submitting ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="mt-5 text-center text-sm text-slate-500">New to Uroo? <Link className="font-semibold text-blue-700" href="/register">Create an account</Link></p>
  </AuthCard>;
}

export const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export const buttonClass = "w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

export function AuthCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#f4f6fa] px-4 py-10"><section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60 sm:p-9"><Link href="/" aria-label="Uroo home" className="block w-40"><Image src="/uroo-logo.png" alt="Uroo — Build, Grow, Manage" width={2172} height={724} priority className="h-auto w-full" /></Link><p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Your business workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p><div className="mt-7">{children}</div></section></main>;
}

export function PasswordInput({ id, value, onChange, autoComplete, maxLength }: { id: string; value: string; onChange: (value: string) => void; autoComplete: string; maxLength?: number }) {
  const [visible, setVisible] = useState(false);
  return <div className="relative"><input id={id} required type={visible ? "text" : "password"} autoComplete={autoComplete} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClass} pr-16`} /><button type="button" onClick={() => setVisible((current) => !current)} className="absolute inset-y-0 right-3 text-xs font-medium text-slate-500">{visible ? "Hide" : "Show"}</button></div>;
}
