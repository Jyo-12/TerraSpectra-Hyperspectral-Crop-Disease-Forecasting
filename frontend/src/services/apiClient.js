export const API_BASE = (import.meta.env?.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
export const apiUrl = path => `${API_BASE}/api/v1${path}`;
export const segment = value => encodeURIComponent(value);
export async function request(path, options = {}) {
  const response = await fetch(apiUrl(path), { ...options, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const error = new Error(typeof detail === "string" ? detail : detail ? JSON.stringify(detail) : `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}
export const getHealth = signal => request("/health", {signal});
export const getModels = signal => request("/models", {signal});
export const getSystem = signal => request("/system", {signal});
