"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthCard, buttonClass, inputClass, PasswordInput } from "@/components/auth/login-form";
import { AuthSession, ensureCsrfCookie, fetchJson, normalizeAuthSession, setStoredActiveTenantId } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchJson<unknown>("/api/v1/auth/me/").then((payload) => {
      if (!active) return;
      const session = normalizeAuthSession(payload);
      if (session) router.replace("/dashboard");
    }).catch(() => undefined);
    return () => { active = false; };
  }, [router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError("");
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setSubmitting(true);
    try {
      await ensureCsrfCookie();
      const session = await fetchJson<AuthSession>("/api/v1/auth/register/", { method: "POST", body: JSON.stringify({ username: username.trim(), email: email.trim(), password }) });
      const normalized = normalizeAuthSession(session);
      if (!normalized) throw new Error("Your account was created, but we could not start your session. Please sign in.");
      if (normalized.tenants.length === 1) setStoredActiveTenantId(normalized.tenants[0].tenant_id);
      router.replace("/dashboard");
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "Unable to create your account."); }
    finally { setSubmitting(false); }
  };

  return <AuthCard title="Create your account" description="Start with your account. You can set up your business workspace next.">
    <form onSubmit={submit} className="space-y-4">
      <div><label htmlFor="register-username" className="mb-1.5 block text-sm font-medium text-slate-700">Username</label><input id="register-username" required minLength={1} maxLength={20} autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className={inputClass} placeholder="Choose a username" /></div>
      <div><label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-700">Email</label><input id="register-email" required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} placeholder="you@business.com" /></div>
      <div><label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-slate-700">Password</label><PasswordInput id="register-password" value={password} onChange={setPassword} autoComplete="new-password" maxLength={20} /><p className="mt-1.5 text-xs leading-5 text-slate-500">Use 8–20 characters and avoid common or easy-to-guess passwords.</p></div>
      <div><label htmlFor="register-confirm" className="mb-1.5 block text-sm font-medium text-slate-700">Confirm password</label><PasswordInput id="register-confirm" value={confirmation} onChange={setConfirmation} autoComplete="new-password" maxLength={20} /></div>
      {error ? <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p> : null}
      <button disabled={submitting} className={buttonClass}>{submitting ? "Creating account…" : "Create account"}</button>
    </form>
    <p className="mt-5 text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-semibold text-blue-700">Sign in</Link></p>
  </AuthCard>;
}
