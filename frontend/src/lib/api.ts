// Use the Next.js same-origin /api rewrite by default so session and CSRF cookies
// remain first-party during local development. Set NEXT_PUBLIC_API_URL only when
// the deployed frontend and API are intentionally served from separate origins.
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const ACTIVE_BUSINESS_STORAGE_KEY = "uroo-active-business";
export const ACTIVE_TENANT_STORAGE_KEY = "uroo-active-tenant";
const LEGACY_ACTIVE_BUSINESS_STORAGE_KEY = "billyin-active-business";
const LEGACY_ACTIVE_TENANT_STORAGE_KEY = "billyin-active-tenant";

function readMigratedStorageValue(key: string, legacyKey: string): string | null {
  const current = window.localStorage.getItem(key);
  if (current !== null) return current;
  const legacy = window.localStorage.getItem(legacyKey);
  if (legacy !== null) {
    window.localStorage.setItem(key, legacy);
    window.localStorage.removeItem(legacyKey);
  }
  return legacy;
}

export type TenantSummary = {
  tenant_id: number;
  tenant__name: string;
  role: string;
};

export type AuthSession = {
  detail?: string;
  user: {
    id: number;
    username: string;
    email: string;
    is_staff: boolean;
  };
  tenants: TenantSummary[];
};

export function normalizeAuthSession(payload: unknown): AuthSession | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const nestedUser = record.user && typeof record.user === "object" ? (record.user as Record<string, unknown>) : record;
  const tenants = Array.isArray(record.tenants) ? (record.tenants as TenantSummary[]) : [];

  const username = typeof nestedUser.username === "string" ? nestedUser.username : "";

  return {
    detail: typeof record.detail === "string" ? record.detail : undefined,
    user: {
      id: typeof nestedUser.id === "number" ? nestedUser.id : 0,
      username,
      email: typeof nestedUser.email === "string" ? nestedUser.email : "",
      is_staff: Boolean(nestedUser.is_staff),
    },
    tenants,
  };
}

export function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function getStoredActiveBusiness(): { id: number; name: string } | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = readMigratedStorageValue(ACTIVE_BUSINESS_STORAGE_KEY, LEGACY_ACTIVE_BUSINESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: number; name?: string };
    if (!parsed.id || !parsed.name) return null;
    return { id: parsed.id, name: parsed.name };
  } catch {
    window.localStorage.removeItem(ACTIVE_BUSINESS_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ACTIVE_BUSINESS_STORAGE_KEY);
    return null;
  }
}

export function setStoredActiveBusiness(business: { id: number; name: string } | null): void {
  if (typeof window === "undefined") return;
  if (!business) {
    window.localStorage.removeItem(ACTIVE_BUSINESS_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ACTIVE_BUSINESS_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(ACTIVE_BUSINESS_STORAGE_KEY, JSON.stringify(business));
  window.localStorage.removeItem(LEGACY_ACTIVE_BUSINESS_STORAGE_KEY);
}

export function getStoredActiveTenantId(): number | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = readMigratedStorageValue(ACTIVE_TENANT_STORAGE_KEY, LEGACY_ACTIVE_TENANT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    window.localStorage.removeItem(ACTIVE_TENANT_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ACTIVE_TENANT_STORAGE_KEY);
    return null;
  }
}

export function setStoredActiveTenantId(tenantId: number | null): void {
  if (typeof window === "undefined") return;
  if (!tenantId) {
    window.localStorage.removeItem(ACTIVE_TENANT_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ACTIVE_TENANT_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, String(tenantId));
  window.localStorage.removeItem(LEGACY_ACTIVE_TENANT_STORAGE_KEY);
}

export async function ensureCsrfCookie(): Promise<void> {
  if (typeof window === "undefined") return;
  const existing = getCsrfToken();
  if (existing) return;

  try {
    await fetch(`${API_BASE_URL}/api/v1/auth/csrf/`, { credentials: "include" });
  } catch {
    // No-op; a later authenticated request will handle the real CSRF flow.
  }
}

function flattenErrorValue(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => flattenErrorValue(entry));
  }

  if (typeof value === "string") {
    return [value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()].filter(Boolean);
  }

  if (value && typeof value === "object") {
    const entries = Object.values(value as Record<string, unknown>).flatMap((entry) => flattenErrorValue(entry));
    return entries.filter(Boolean);
  }

  return [];
}

function formatApiError(payload: unknown): string {
  if (!payload) return "Request failed.";

  if (typeof payload === "string") {
    const cleaned = payload.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return cleaned || "Request failed.";
  }

  if (typeof payload === "object") {
    const candidate = (payload as { detail?: unknown; non_field_errors?: unknown }).detail ??
      (payload as { non_field_errors?: unknown }).non_field_errors ??
      (payload as Record<string, unknown>);

    const flattened = flattenErrorValue(candidate);
    if (flattened.length > 0) {
      return flattened.join(" ");
    }
  }

  return "Request failed.";
}

export async function fetchJson<T>(input: string, init: RequestInit = {}): Promise<T> {
  const relativePath = input.startsWith("http") ? input : `${input.startsWith("/") ? "" : "/"}${input}`;
  const normalizedInput = relativePath.includes("?")
    ? relativePath.replace(/\/?(?=\?)/, "/")
    : relativePath.endsWith("/") ? relativePath : `${relativePath}/`;
  const requestUrl = relativePath.startsWith("http") ? normalizedInput : `${API_BASE_URL}${normalizedInput}`;
  const headers = new Headers(init.headers ?? {});
  if (!(init.body instanceof FormData) && !headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers.set("X-CSRFToken", csrfToken);
  }

  const isAuthEndpoint = /\/api\/v1\/auth\//.test(requestUrl);
  const tenantId = !isAuthEndpoint ? getStoredActiveTenantId() : null;
  if (tenantId) {
    headers.set("X-Tenant-ID", String(tenantId));
  }

  const response = await fetch(requestUrl, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json") ? await response.json() : await response.text();
    throw new Error(formatApiError(payload));
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return undefined as T;
  }

  const payload = (await response.json()) as T & { results?: unknown };
  if (Array.isArray(payload)) {
    return payload as T;
  }
  if (payload && typeof payload === "object" && Array.isArray((payload as { results?: unknown }).results)) {
    return (payload.results as T);
  }
  return payload as T;
}
