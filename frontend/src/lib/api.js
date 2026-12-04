// Связка с backend (FastAPI, папка backend/). Адрес можно поменять в интерфейсе.
const KEY = 'iss-forms:api-url';
const DEFAULT_URL = import.meta.env?.VITE_API_URL || 'http://localhost:8000';

export function getApiUrl() {
  try { return localStorage.getItem(KEY) || DEFAULT_URL; } catch { return DEFAULT_URL; }
}
export function setApiUrl(url) {
  try { localStorage.setItem(KEY, url.replace(/\/+$/, '')); } catch { /* приватный режим */ }
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function formatDetail(detail) {
  if (!detail) return null;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((d) => `${(d.loc || []).slice(1).join('.')}: ${d.msg}`).join('; ');
  if (detail.message) return detail.message;
  return JSON.stringify(detail);
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(getApiUrl() + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new ApiError(`Сервер недоступен (${getApiUrl()}). Запустите backend: uvicorn app.main:app --reload`, 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(formatDetail(body?.detail) || `Ошибка ${res.status}`, res.status, body?.detail);
  return body;
}

export const api = {
  listSchemas: () => request('/api/schemas'),
  getSchema: (id) => request(`/api/schemas/${encodeURIComponent(id)}`),
  createSchema: (schema) => request('/api/schemas', { method: 'POST', body: JSON.stringify(schema) }),
  updateSchema: (id, schema) => request(`/api/schemas/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(schema) }),
  submit: (id, answers) => request(`/api/schemas/${encodeURIComponent(id)}/submit`, { method: 'POST', body: JSON.stringify({ answers }) }),
  cloneStyle: (url) => request(`/api/clone-style?url=${encodeURIComponent(url)}`),
  listSubmissions: (id) => request(`/api/schemas/${encodeURIComponent(id)}/submissions`),
};

export function shareLink(id) {
  return `${window.location.origin}${window.location.pathname}#/form/${encodeURIComponent(id)}`;
}
