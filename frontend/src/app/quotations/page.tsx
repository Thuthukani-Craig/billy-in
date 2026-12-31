"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { LayoutShell } from "@/components/layout-shell";
import { API_BASE_URL, fetchJson, getCsrfToken, getStoredActiveTenantId } from "@/lib/api";

type Business = {
  id: number;
  name: string;
  trading_name: string;
  email: string;
  telephone: string;
  physical_address: string;
  primary_brand_colour: string;
  default_document_notes: string;
};

type Customer = {
  id: number;
  business: number;
  business_name: string;
  customer_type: "COMPANY" | "INDIVIDUAL";
  name: string;
  contact_person: string;
  email: string;
  telephone: string;
  physical_address: string;
};

type LineItem = {
  description: string;
  quantity: string;
  unit_of_measure: string;
  unit_price: string;
  tax_rate: string;
  discount: string;
};

type DocumentResponse = {
  id: number;
  business: number;
  customer: number;
  document_number: string;
  document_type: string;
  status: string;
  total: string;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  business_name: string;
  customer_name: string;
  issue_date: string;
  due_date: string | null;
  notes: string;
  line_items?: LineItem[];
};

type HistoryDocument = DocumentResponse & { created_at: string };
type DocumentTheme = "CLASSIC" | "MODERN" | "MINIMAL" | "CORPORATE" | "BOLD" | "INDUSTRIAL";
type DesignProfile = { id: number; business: number; document_type: string; theme: DocumentTheme };

const emptyLineItem = (): LineItem => ({
  description: "",
  quantity: "1",
  unit_of_measure: "",
  unit_price: "0",
  tax_rate: "15",
  discount: "0",
});

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export function DocumentBuilder({ documentType }: { documentType: "INVOICE" | "QUOTATION" }) {
  const documentLabel = documentType === "INVOICE" ? "Invoice" : "Quotation";
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true);
  const [documents, setDocuments] = useState<HistoryDocument[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [selectedTheme, setSelectedTheme] = useState<DocumentTheme>("CLASSIC");
  const [notes, setNotes] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([emptyLineItem()]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdDocument, setCreatedDocument] = useState<DocumentResponse | null>(null);
  const [sourceDocumentNumber, setSourceDocumentNumber] = useState<string | null>(null);
  const [customerForm, setCustomerForm] = useState({
    name: "",
    contact_person: "",
    email: "",
    telephone: "",
    physical_address: "",
    customer_type: "COMPANY" as Customer["customer_type"],
  });

  const selectedBusiness = businesses.find((business) => String(business.id) === selectedBusinessId) ?? null;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIssueDate(new Date().toISOString().slice(0, 10)));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const loadBusinesses = async () => {
      try {
        const payload = await fetchJson<Business[]>("/api/v1/businesses/");
        setBusinesses(payload);
        if (payload.length > 0) {
          const firstBusinessId = String(payload[0].id);
          setSelectedBusinessId(firstBusinessId);
          setNotes(payload[0].default_document_notes || "");
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load businesses.");
      } finally {
        setIsLoadingBusinesses(false);
      }
    };

    void loadBusinesses();
  }, []);

  useEffect(() => {
    if (!selectedBusinessId) return;

    const loadCustomers = async () => {
      setIsLoadingCustomers(true);
      try {
        const response = await fetchJson<Customer[]>(`/api/v1/customers/?business_id=${selectedBusinessId}`);
        setCustomers(response);
        if (response.length > 0) {
          setSelectedCustomerId(String(response[0].id));
        } else {
          setSelectedCustomerId("");
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load customers.");
      } finally {
        setIsLoadingCustomers(false);
      }
    };

    const loadDocuments = async () => {
      try {
        const response = await fetchJson<HistoryDocument[]>(`/api/v1/documents/?business_id=${selectedBusinessId}&document_type=${documentType}`);
        setDocuments(response);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load documents.");
      }
    };

    void loadCustomers();
    void loadDocuments();
  }, [selectedBusinessId, documentType]);

  useEffect(() => {
    if (!selectedBusinessId) return;
    const loadDesignProfile = async () => {
      try {
        const payload = await fetchJson<DesignProfile[] | { results: DesignProfile[] }>(`/api/v1/documents/design-profiles/?business_id=${selectedBusinessId}`);
        const profiles = Array.isArray(payload) ? payload : payload.results;
        const documentProfile = profiles.find((profile) => profile.document_type === documentType);
        setSelectedTheme(documentProfile?.theme ?? "CLASSIC");
      } catch {
        setSelectedTheme("CLASSIC");
      }
    };
    void loadDesignProfile();
  }, [selectedBusinessId, documentType]);

  const subtotal = useMemo(
    () => lineItems.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0), 0),
    [lineItems],
  );

  const discountTotal = useMemo(
    () => lineItems.reduce((sum, item) => sum + Number(item.discount || 0), 0),
    [lineItems],
  );

  const taxTotal = useMemo(
    () =>
      lineItems.reduce((sum, item) => {
        const quantity = Number(item.quantity || 0);
        const unitPrice = Number(item.unit_price || 0);
        const discount = Number(item.discount || 0);
        const taxable = quantity * unitPrice - discount;
        const taxRate = Number(item.tax_rate || 0) / 100;
        return sum + taxable * taxRate;
      }, 0),
    [lineItems],
  );

  const grandTotal = subtotal - discountTotal + taxTotal;

  const updateLineItem = (index: number, field: keyof LineItem, value: string) => {
    setLineItems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)));
  };

  const addLineItem = () => setLineItems((current) => [...current, emptyLineItem()]);
  const removeLineItem = (index: number) => {
    setLineItems((current) => (current.length > 1 ? current.filter((_, itemIndex) => itemIndex !== index) : current));
  };

  const createCustomer = async () => {
    if (!selectedBusinessId) {
      setError("Choose a business before creating a customer.");
      return;
    }

    const customerName = customerForm.name.trim();
    if (!customerName) {
      setError("Customer name is required.");
      return;
    }

    try {
      const created = await fetchJson<Customer>("/api/v1/customers/", {
        method: "POST",
        body: JSON.stringify({
          business: Number(selectedBusinessId),
          customer_type: customerForm.customer_type,
          name: customerName,
          contact_person: customerForm.contact_person.trim(),
          email: customerForm.email.trim(),
          telephone: customerForm.telephone.trim(),
          physical_address: customerForm.physical_address.trim(),
        }),
      });

      setCustomers((current) => [created, ...current]);
      setSelectedCustomerId(String(created.id));
      setCustomerForm({
        name: "",
        contact_person: "",
        email: "",
        telephone: "",
        physical_address: "",
        customer_type: "COMPANY",
      });
      setMessage(`Customer added: ${created.name}.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to create customer.");
    }
  };

  const downloadPdf = async (documentId: number, documentNumber: string) => {
    const headers = new Headers();
    const csrfToken = getCsrfToken();
    if (csrfToken) headers.set("X-CSRFToken", csrfToken);
    const tenantId = getStoredActiveTenantId();
    if (tenantId) headers.set("X-Tenant-ID", String(tenantId));
    const response = await fetch(`${API_BASE_URL}/api/v1/documents/${documentId}/pdf/`, { credentials: "include", headers });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(detail || "Unable to generate the PDF.");
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${documentNumber}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const handleSubmit = async (status: "draft" | "issued" = "draft") => {
    if (!selectedBusinessId || !selectedCustomerId) {
      setError(`Please select a business and customer before saving the ${documentLabel.toLowerCase()}.`);
      return;
    }

    const payload = {
      business: Number(selectedBusinessId),
      customer: Number(selectedCustomerId),
      document_type: documentType,
      status,
      issue_date: issueDate,
      due_date: dueDate || null,
      notes,
      line_items: lineItems
        .filter((item) => item.description.trim())
        .map((item) => ({
          description: item.description.trim(),
          quantity: Number(item.quantity || 0),
          unit_of_measure: item.unit_of_measure.trim(),
          unit_price: Number(item.unit_price || 0),
          discount: Number(item.discount || 0),
          tax_rate: Number(item.tax_rate || 0),
        })),
    };

    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      if (status === "issued") {
        const existingProfiles = await fetchJson<DesignProfile[] | { results: DesignProfile[] }>(`/api/v1/documents/design-profiles/?business_id=${selectedBusinessId}`);
        const profiles = Array.isArray(existingProfiles) ? existingProfiles : existingProfiles.results;
        const existing = profiles.find((profile) => profile.document_type === documentType);
        const profilePayload = { business: Number(selectedBusinessId), document_type: documentType, theme: selectedTheme };
        await fetchJson<DesignProfile>(existing ? `/api/v1/documents/design-profiles/${existing.id}/` : "/api/v1/documents/design-profiles/", {
          method: existing ? "PATCH" : "POST",
          body: JSON.stringify(profilePayload),
        });
      }
      const existingDraft = createdDocument?.status === "draft";
      const result = await fetchJson<DocumentResponse>(
        existingDraft ? `/api/v1/documents/${createdDocument.id}/` : "/api/v1/documents/",
        {
          method: existingDraft ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setCreatedDocument(result);
      setSourceDocumentNumber(null);
      setDocuments((current) => [result as HistoryDocument, ...current.filter((item) => item.id !== result.id)]);
      setMessage(status === "issued" ? `${documentLabel} ${result.document_number} issued. Your PDF is ready.` : `${documentLabel} saved successfully as ${result.document_number}.`);
      if (status === "issued") {
        try {
          await downloadPdf(result.id, result.document_number);
        } catch (downloadError) {
          setError(`${documentLabel} was issued, but its PDF could not be downloaded: ${downloadError instanceof Error ? downloadError.message : "Unknown error"}`);
        }
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : `Unable to save ${documentLabel.toLowerCase()}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const createRevisedCopy = async (documentId: number) => {
    try {
      const source = await fetchJson<DocumentResponse>(`/api/v1/documents/${documentId}/`);
      setCreatedDocument(null);
      setSourceDocumentNumber(source.document_number);
      setSelectedBusinessId(String(source.business));
      setSelectedCustomerId(String(source.customer));
      setIssueDate(new Date().toISOString().slice(0, 10));
      setDueDate(source.due_date ?? "");
      setNotes(`Revised from ${source.document_number}.\n\n${source.notes ?? ""}`.trim());
      setLineItems(source.line_items?.map((item) => ({
        description: item.description,
        quantity: String(item.quantity),
        unit_of_measure: item.unit_of_measure,
        unit_price: String(item.unit_price),
        discount: String(item.discount),
        tax_rate: String(item.tax_rate),
      })) ?? [emptyLineItem()]);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setMessage(`A separate draft has been prepared from ${source.document_number}. The original issued document remains unchanged.`);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : `Unable to prepare a revised ${documentLabel.toLowerCase()} draft.`);
    }
  };

  const convertQuotationToInvoice = async (documentId: number) => {
    if (!window.confirm("Create an invoice draft using this quotation's current details? The quotation will remain unchanged.")) return;
    setError("");
    setMessage("");
    try {
      const invoice = await fetchJson<DocumentResponse>(`/api/v1/documents/${documentId}/convert-to-invoice/`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      window.location.href = `/invoices?edit=${invoice.id}`;
    } catch (conversionError) {
      setError(conversionError instanceof Error ? conversionError.message : "Unable to convert quotation to invoice.");
    }
  };

  const editDraft = async (documentId: number) => {
    try {
      const draft = await fetchJson<DocumentResponse>(`/api/v1/documents/${documentId}/`);
      setCreatedDocument(draft);
      setSourceDocumentNumber(null);
      setSelectedBusinessId(String(draft.business));
      setSelectedCustomerId(String(draft.customer));
      setIssueDate(draft.issue_date ?? "");
      setDueDate(draft.due_date ?? "");
      setNotes(draft.notes ?? "");
      setLineItems(draft.line_items?.map((item) => ({
        description: item.description,
        quantity: String(item.quantity),
        unit_of_measure: item.unit_of_measure,
        unit_price: String(item.unit_price),
        discount: String(item.discount),
        tax_rate: String(item.tax_rate),
      })) ?? [emptyLineItem()]);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setMessage(`Editing draft ${draft.document_number}.`);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : `Unable to load ${documentLabel.toLowerCase()} draft.`);
    }
  };

  useEffect(() => {
    if (documentType !== "INVOICE") return;
    const params = new URLSearchParams(window.location.search);
    const documentId = Number(params.get("edit"));
    if (Number.isInteger(documentId) && documentId > 0) {
      void editDraft(documentId);
    }
  }, [documentType]);

  return (
    <LayoutShell>
      <div className="min-w-0 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{documentLabel}s</p>
            <h2 className="mt-1 text-3xl font-semibold text-slate-900">{documentLabel} builder</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleSubmit("draft")} disabled={isSubmitting || isLoadingBusinesses || businesses.length === 0 || isLoadingCustomers || customers.length === 0} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">
              {isSubmitting ? "Saving..." : "Save draft"}
            </button>
            <button type="button" onClick={() => handleSubmit("issued")} disabled={isSubmitting || isLoadingBusinesses || businesses.length === 0 || isLoadingCustomers || customers.length === 0} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400">
              {isSubmitting ? "Processing..." : "Issue & download PDF"}
            </button>
          </div>
        </div>

        {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
        {message ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div> : null}
        {!isLoadingBusinesses && businesses.length === 0 ? <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6"><div><h3 className="text-sm font-semibold text-slate-900">Set up a business before creating a {documentLabel.toLowerCase()}</h3><p className="mt-1 text-sm text-slate-600">Your business profile supplies the details and logo on your documents.</p></div><Link href="/businesses" className="mt-4 inline-flex rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white sm:mt-0">Add business profile</Link></section> : null}
        {!isLoadingBusinesses && businesses.length > 0 && !isLoadingCustomers && customers.length === 0 ? <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6"><div><h3 className="text-sm font-semibold text-slate-900">Add a customer before creating a {documentLabel.toLowerCase()}</h3><p className="mt-1 text-sm text-slate-600">Documents need a customer so the correct billing details appear on the PDF.</p></div><Link href="/customers" className="mt-4 inline-flex rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white sm:mt-0">Add customer</Link></section> : null}

        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div className="min-w-0 space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900">{documentLabel} details</h3>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Business</label>
                  <select
                    value={selectedBusinessId}
                    onChange={(event) => {
                      const nextBusinessId = event.target.value;
                      setSelectedBusinessId(nextBusinessId);
                      if (!createdDocument) {
                        const nextBusiness = businesses.find((business) => String(business.id) === nextBusinessId);
                        setNotes(nextBusiness?.default_document_notes || "");
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                  >
                    {businesses.map((business) => (
                      <option key={business.id} value={String(business.id)}>{business.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Customer</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(event) => setSelectedCustomerId(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500"
                  >
                    {customers.length === 0 ? <option value="">No customers found</option> : null}
                    {customers.map((customer) => (
                      <option key={customer.id} value={String(customer.id)}>{customer.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-sm font-medium text-slate-600">Document design</label>
                <select value={selectedTheme} onChange={(event) => setSelectedTheme(event.target.value as DocumentTheme)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500">
                  <option value="CLASSIC">Classic — timeless and balanced</option>
                  <option value="MODERN">Modern — crisp and contemporary</option>
                  <option value="MINIMAL">Minimal — clean and restrained</option>
                  <option value="CORPORATE">Corporate — formal and structured</option>
                  <option value="BOLD">Bold — confident and expressive</option>
                  <option value="INDUSTRIAL">Industrial — strong and utilitarian</option>
                </select>
                <p className="mt-1.5 text-xs text-slate-500">This theme is captured when the {documentLabel.toLowerCase()} is issued. Existing issued documents keep their original design.</p>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Issue date</label>
                  <input type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">{documentType === "INVOICE" ? "Due date" : "Expiry date"}</label>
                  <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900">Customer</h3>
                <button type="button" onClick={createCustomer} disabled={!selectedBusinessId} className="text-sm font-medium text-blue-600 disabled:cursor-not-allowed disabled:text-slate-400">Add customer</button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Customer type</label>
                  <select value={customerForm.customer_type} onChange={(event) => setCustomerForm((current) => ({ ...current, customer_type: event.target.value as Customer["customer_type"] }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500">
                    <option value="COMPANY">Company</option>
                    <option value="INDIVIDUAL">Individual</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Name</label>
                  <input value={customerForm.name} onChange={(event) => setCustomerForm((current) => ({ ...current, name: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="Customer name" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Contact person</label>
                  <input value={customerForm.contact_person} onChange={(event) => setCustomerForm((current) => ({ ...current, contact_person: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="Primary contact" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Telephone</label>
                  <input value={customerForm.telephone} onChange={(event) => setCustomerForm((current) => ({ ...current, telephone: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="+27 00 000 0000" />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Email</label>
                  <input value={customerForm.email} onChange={(event) => setCustomerForm((current) => ({ ...current, email: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="customer@example.com" />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-slate-600">Address</label>
                  <textarea value={customerForm.physical_address} onChange={(event) => setCustomerForm((current) => ({ ...current, physical_address: event.target.value }))} className="min-h-20 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="Customer postal or physical address" />
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900">Line items</h3>
                <button type="button" onClick={addLineItem} className="text-sm font-medium text-blue-600">Add item</button>
              </div>

              <div className="space-y-4">
                {lineItems.map((item, index) => (
                  <div key={`${index}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)_minmax(0,0.8fr)_minmax(0,0.6fr)]">
                      <input value={item.description} onChange={(event) => updateLineItem(index, "description", event.target.value)} placeholder="Description" className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                      <input value={item.quantity} onChange={(event) => updateLineItem(index, "quantity", event.target.value)} placeholder="Qty" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                      <input value={item.unit_price} onChange={(event) => updateLineItem(index, "unit_price", event.target.value)} placeholder="Unit price" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                      <button type="button" onClick={() => removeLineItem(index)} className="rounded-xl border border-red-200 bg-red-50 px-2 py-2.5 text-sm font-medium text-red-700">Remove</button>
                    </div>

                    <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-3">
                      <input value={item.unit_of_measure} onChange={(event) => updateLineItem(index, "unit_of_measure", event.target.value)} placeholder="Optional: e.g. hours, people, trips" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                      <input value={item.tax_rate} onChange={(event) => updateLineItem(index, "tax_rate", event.target.value)} placeholder="Tax %" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                      <input value={item.discount} onChange={(event) => updateLineItem(index, "discount", event.target.value)} placeholder="Discount" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <label className="mb-1.5 block text-sm font-medium text-slate-600">Notes</label>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-28 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500" placeholder="Scope of work, notes, conditions, acceptance criteria..." />
            </div>
          </div>

          <div className="min-w-0 space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <h3 className="text-lg font-semibold text-slate-900">Business info</h3>
              {selectedBusiness ? (
                <div className="mt-4 space-y-3 text-sm text-slate-600">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-bold text-white" style={{ backgroundColor: selectedBusiness.primary_brand_colour || "#2563EB" }}>
                      {selectedBusiness.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{selectedBusiness.name}</div>
                      <div>{selectedBusiness.trading_name || "Trading name not supplied"}</div>
                    </div>
                  </div>
                  <div>{selectedBusiness.email || "No email saved"}</div>
                  <div>{selectedBusiness.telephone || "No phone saved"}</div>
                  <div>{selectedBusiness.physical_address || "No physical address saved"}</div>
                </div>
              ) : (
                <div className="mt-4 text-sm text-slate-500">Select a business to view saved information.</div>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <h3 className="text-lg font-semibold text-slate-900">{documentLabel} summary</h3>
              <div className="mt-4 space-y-3 text-sm text-slate-600">
                <div className="flex items-center justify-between"><span>Subtotal</span><span className="font-semibold text-slate-900">{formatCurrency(subtotal)}</span></div>
                <div className="flex items-center justify-between"><span>Discount</span><span className="font-semibold text-slate-900">-{formatCurrency(discountTotal)}</span></div>
                <div className="flex items-center justify-between"><span>Tax</span><span className="font-semibold text-slate-900">{formatCurrency(taxTotal)}</span></div>
                <div className="border-t border-slate-200 pt-3 text-base font-semibold text-slate-900 flex items-center justify-between"><span>Total</span><span>{formatCurrency(grandTotal)}</span></div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <h3 className="text-lg font-semibold text-slate-900">Document preview</h3>
              <div className="print-shell mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="print-page rounded-2xl bg-white p-6 shadow-sm">
                  <div className="mb-5 flex items-start justify-between border-b border-slate-200 pb-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">{documentLabel}</div>
                      <h4 className="mt-1 text-xl font-semibold text-slate-900">{sourceDocumentNumber ? `Draft revision of ${sourceDocumentNumber}` : createdDocument?.document_number ?? `Draft ${documentLabel.toLowerCase()}`}</h4>
                    </div>
                    <div className="text-right text-sm text-slate-600">
                      <div>{selectedBusiness?.name ?? "Business name"}</div>
                      <div>{selectedBusiness?.email ?? "Email"}</div>
                    </div>
                  </div>

                  <div className="mb-5 grid gap-3 text-sm text-slate-600 md:grid-cols-2">
                    <div>
                      <div className="font-semibold text-slate-900">Customer</div>
                      <div>{customers.find((item) => String(item.id) === selectedCustomerId)?.name ?? "Select a customer"}</div>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">Dates</div>
                      <div>Issued: {issueDate || "—"}</div>
                      <div>{documentType === "INVOICE" ? "Due" : "Expiry"}: {dueDate || "—"}</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {lineItems.filter((item) => item.description.trim()).map((item, index) => {
                      const quantity = Number(item.quantity || 0);
                      const unitPrice = Number(item.unit_price || 0);
                      const discount = Number(item.discount || 0);
                      const taxable = quantity * unitPrice - discount;
                      const taxRate = Number(item.tax_rate || 0) / 100;
                      const total = taxable + taxable * taxRate;

                      return (
                        <div key={`${index}`} className="grid gap-2 border-b border-slate-200 pb-2 text-sm text-slate-700 md:grid-cols-[2fr_0.8fr_0.8fr_0.8fr_0.8fr]">
                          <div>{item.description}</div>
                          <div>{[quantity, item.unit_of_measure.trim()].filter(Boolean).join(" ")}</div>
                          <div>{formatCurrency(unitPrice)}</div>
                          <div>{formatCurrency(discount)}</div>
                          <div>{formatCurrency(total)}</div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-5 space-y-2 text-sm text-slate-700">
                    <div className="flex items-center justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
                    <div className="flex items-center justify-between"><span>Discount</span><span>-{formatCurrency(discountTotal)}</span></div>
                    <div className="flex items-center justify-between"><span>Tax</span><span>{formatCurrency(taxTotal)}</span></div>
                    <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900"><span>Total</span><span>{formatCurrency(grandTotal)}</span></div>
                  </div>
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-slate-500">Review the draft here. Once issued, Uroo generates a downloadable PDF from the preserved document snapshot.</p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/50">
              <h3 className="text-lg font-semibold text-slate-900">{documentLabel} history</h3>
              <div className="mt-4 space-y-3">
                {documents.length === 0 ? (
                  <div className="px-2 py-4"><h4 className="text-sm font-semibold text-slate-800">No {documentLabel.toLowerCase()}s yet</h4><p className="mt-1 text-sm text-slate-500">{documentLabel === "Invoice" ? "Create your first invoice to start tracking sales and payments." : "Your quotations will appear here once you create your first one."}</p></div>
                ) : (
                  documents.slice(0, 5).map((document) => (
                    <div key={document.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{document.document_number}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-700">{document.status}</span>
                      </div>
                      <div className="mt-1 text-slate-600">{document.customer_name}</div>
                      <div className="mt-2 flex items-center justify-between text-slate-500">
                        <span>{document.issue_date}</span>
                        <span>{formatCurrency(Number(document.total || 0))}</span>
                      </div>
                      {document.status === "draft" ? <button type="button" onClick={() => editDraft(document.id)} className="mt-3 text-xs font-semibold text-blue-700 hover:text-blue-800">Open & edit draft</button> : null}
                      {documentType === "QUOTATION" && document.status !== "cancelled" ? <button type="button" onClick={() => convertQuotationToInvoice(document.id)} className="mt-2 block text-xs font-semibold text-indigo-700 hover:text-indigo-800">Convert to invoice</button> : null}
                      {document.status !== "draft" ? <button type="button" onClick={() => downloadPdf(document.id, document.document_number).catch((downloadError) => setError(downloadError instanceof Error ? downloadError.message : "Unable to download PDF."))} className="mt-3 text-xs font-semibold text-blue-700 hover:text-blue-800">Download PDF ↓</button> : null}
                      {((documentType === "QUOTATION" && document.status !== "draft") || (documentType === "INVOICE" && document.status === "issued")) ? <button type="button" onClick={() => createRevisedCopy(document.id)} className="mt-2 block text-xs font-semibold text-indigo-700 hover:text-indigo-800">Create revised draft</button> : null}
                      {documentType === "INVOICE" && document.status === "issued" ? <p className="mt-1 text-xs leading-5 text-slate-500">This creates a separate draft and does not cancel or replace the issued invoice. Resolve the original invoice before issuing a replacement to avoid duplicate balances.</p> : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </LayoutShell>
  );
}

export default function QuotationsPage() {
  return <DocumentBuilder documentType="QUOTATION" />;
}
