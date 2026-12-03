"use client";

import { useEffect, useMemo, useState } from "react";

import { fetchJson } from "@/lib/api";
import { LayoutShell } from "@/components/layout-shell";

type Business = {
  id: number;
  tenant: number;
  name: string;
  trading_name: string;
  email: string;
  telephone: string;
  physical_address: string;
  primary_brand_colour: string;
  default_document_notes: string;
  registration_number: string;
  vat_registration_number: string;
  is_active: boolean;
  logo: string | null;
  logo_url: string | null;
};

const emptyBusinessForm = {
  name: "",
  trading_name: "",
  email: "",
  telephone: "",
  physical_address: "",
  primary_brand_colour: "#2563EB",
  default_document_notes: "",
  logo: null as File | null,
  logoPreview: "",
  removeLogo: false,
};

export default function BusinessesPage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingBusinessId, setEditingBusinessId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyBusinessForm);

  useEffect(() => {
    if (!form.logoPreview.startsWith("blob:")) return;
    const previewUrl = form.logoPreview;
    return () => URL.revokeObjectURL(previewUrl);
  }, [form.logoPreview]);

  useEffect(() => {
    const loadBusinesses = async () => {
      try {
        const payload = await fetchJson<Business[] | { results?: Business[] }>("/api/v1/businesses/");
        const nextBusinesses = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.results)
            ? payload.results
            : [];
        setBusinesses(nextBusinesses);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load businesses.");
      } finally {
        setIsLoadingBusinesses(false);
      }
    };

    void loadBusinesses();
  }, []);

  const filteredBusinesses = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return businesses;
    return businesses.filter((business) => business.name.toLowerCase().includes(query));
  }, [businesses, search]);

  const addBusiness = async () => {
    const name = form.name.trim();
    if (!name) {
      setError("Business name is required.");
      return;
    }

    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      const payload = {
        name,
        trading_name: form.trading_name.trim() || name,
        email: form.email.trim(),
        telephone: form.telephone.trim(),
        physical_address: form.physical_address.trim(),
        primary_brand_colour: form.primary_brand_colour,
        default_document_notes: form.default_document_notes,
      };
      const body = new FormData();
      Object.entries(payload).forEach(([key, value]) => body.append(key, value));
      if (form.logo) body.append("logo", form.logo);
      if (form.removeLogo) body.append("clear_logo", "true");
      const saved = await fetchJson<Business>(editingBusinessId ? `/api/v1/businesses/${editingBusinessId}/` : "/api/v1/businesses/", {
        method: editingBusinessId ? "PATCH" : "POST",
        body,
      });

      setBusinesses((current) => editingBusinessId
        ? current.map((business) => business.id === saved.id ? saved : business)
        : [saved, ...current]);
      setForm(emptyBusinessForm);
      setMessage(`Business ${editingBusinessId ? "updated" : "saved"} successfully: ${saved.name}.`);
      setEditingBusinessId(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save business.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const editBusiness = (business: Business) => {
    setEditingBusinessId(business.id);
    setForm({
      name: business.name,
      trading_name: business.trading_name,
      email: business.email,
      telephone: business.telephone,
      physical_address: business.physical_address,
      primary_brand_colour: business.primary_brand_colour || "#2563EB",
      default_document_notes: business.default_document_notes || "",
      logo: null,
      logoPreview: business.logo_url || "",
      removeLogo: false,
    });
    setError("");
    setMessage("");
  };

  return (
    <LayoutShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Business management</p>
            <h2 className="mt-1 text-3xl font-semibold text-slate-900">Businesses</h2>
          </div>
          <div className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">
            {businesses.length} record{businesses.length === 1 ? "" : "s"}
          </div>
        </div>

        {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
        {message ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div> : null}

        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Business directory</h3>
              <div className="w-full max-w-xs">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search business name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none ring-0 transition focus:border-blue-500"
                />
              </div>
            </div>

            <div className="space-y-3">
              {filteredBusinesses.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center"><h4 className="text-sm font-semibold text-slate-800">{isLoadingBusinesses ? "Loading business profiles…" : businesses.length === 0 ? "Add your first business" : "No businesses match that search"}</h4><p className="mt-1 text-sm text-slate-500">{isLoadingBusinesses ? "Your saved profiles will appear here." : businesses.length === 0 ? "Your business profile stores the details and logo used on invoices." : "Try a different business name."}</p></div> : null}
              {filteredBusinesses.map((business) => (
                <div key={business.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-50 text-sm font-bold text-white" style={{ backgroundColor: business.logo_url ? undefined : business.primary_brand_colour || "#2563EB" }}>
                      {business.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={business.logo_url} alt={`${business.name} logo`} className="h-full w-full object-contain" />
                      ) : (business.name || "B").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-base font-semibold text-slate-900">{business.name}</div>
                      <div className="text-sm text-slate-500">{business.trading_name || business.name}</div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 text-sm sm:items-end">
                    <div className="text-slate-600">{business.email || "No email"}</div>
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>{business.telephone || "No phone"}</span>
                      <span className={business.is_active ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700" : "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700"}>
                        {business.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <button type="button" onClick={() => editBusiness(business)} className="text-xs font-semibold text-blue-700 hover:text-blue-800">Edit</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
            <h3 className="text-lg font-semibold text-slate-900">{editingBusinessId ? "Edit business" : "Add business"}</h3>
            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-600">Business name</label>
                <input
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                  placeholder="Business name"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-600">Trading name</label>
                <input
                  value={form.trading_name}
                  onChange={(event) => setForm((current) => ({ ...current, trading_name: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                  placeholder="Trading name"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Email</label>
                  <input
                    value={form.email}
                    onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                    placeholder="mail@company.co.za"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Phone</label>
                  <input
                    value={form.telephone}
                    onChange={(event) => setForm((current) => ({ ...current, telephone: event.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                    placeholder="+27 00 000 0000"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-600">Physical address</label>
                <textarea
                  value={form.physical_address}
                  onChange={(event) => setForm((current) => ({ ...current, physical_address: event.target.value }))}
                  className="min-h-20 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                  placeholder="Business address"
                />
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <label htmlFor="business-logo" className="block text-sm font-semibold text-slate-800">Business logo</label>
                <p className="mt-1 text-xs text-slate-500">PNG or JPG, up to 5 MB. It will appear on new invoices and quotations.</p>
                {form.logoPreview && !form.removeLogo ? <div className="mt-3 flex min-h-24 items-center justify-center rounded-xl bg-slate-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.logoPreview} alt="Business logo preview" className="max-h-24 max-w-full object-contain" />
                </div> : <div className="mt-3 flex min-h-20 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">No logo selected</div>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <label htmlFor="business-logo" className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{form.logoPreview && !form.removeLogo ? "Change logo" : "Upload logo"}</label>
                  {form.logoPreview && !form.removeLogo ? <button type="button" onClick={() => setForm((current) => ({ ...current, logo: null, logoPreview: "", removeLogo: Boolean(editingBusinessId) }))} className="rounded-lg px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50">Remove logo</button> : null}
                </div>
                <input id="business-logo" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" className="sr-only" onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024) { setError("Logo must be 5 MB or smaller."); event.target.value = ""; return; }
                  if (!/[.](png|jpe?g)$/i.test(file.name) || !["image/png", "image/jpeg"].includes(file.type)) { setError("Choose a PNG or JPG/JPEG image."); event.target.value = ""; return; }
                  try {
                    const decoded = await createImageBitmap(file);
                    const dimensionsValid = decoded.width <= 5000 && decoded.height <= 5000;
                    decoded.close();
                    if (!dimensionsValid) { setError("Logo dimensions must be no larger than 5000 × 5000 pixels."); event.target.value = ""; return; }
                  } catch {
                    setError("This file is not a valid PNG or JPG/JPEG image."); event.target.value = ""; return;
                  }
                  setError("");
                  setForm((current) => ({ ...current, logo: file, logoPreview: URL.createObjectURL(file), removeLogo: false }));
                }} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-600">Default document notes</label>
                <textarea value={form.default_document_notes} onChange={(event) => setForm((current) => ({ ...current, default_document_notes: event.target.value }))} className="min-h-28 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="Standard terms, conditions, warranty details or other notes for new documents" />
                <p className="mt-1 text-xs text-slate-500">Added to new quotations and invoices by default. You can still change the notes on each document.</p>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-600">Primary brand colour</label>
                <input
                  type="color"
                  value={form.primary_brand_colour}
                  onChange={(event) => setForm((current) => ({ ...current, primary_brand_colour: event.target.value }))}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 p-1"
                />
              </div>
              <button
                type="button"
                onClick={addBusiness}
                disabled={isSubmitting}
                className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
              >
                {isSubmitting ? "Saving..." : editingBusinessId ? "Update business" : "Save business"}
              </button>
              {editingBusinessId ? <button type="button" onClick={() => { setEditingBusinessId(null); setForm(emptyBusinessForm); }} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel edit</button> : null}
            </div>
          </div>
        </div>
      </div>
    </LayoutShell>
  );
}
