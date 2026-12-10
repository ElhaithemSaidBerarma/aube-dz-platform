import { ERROR_MESSAGES } from '@aube/shared';
import { accessToken, login, refreshIfNeeded } from './auth';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public detail?: string,
    public errors?: { key: string; message: string }[],
  ) {
    super(code);
  }
  message_(lang: 'ar' | 'fr') {
    const base = ERROR_MESSAGES[this.code]?.[lang] ?? ERROR_MESSAGES.INTERNAL_ERROR[lang];
    return this.detail && this.code !== 'INTERNAL_ERROR' ? `${base} (${this.detail})` : base;
  }
}

async function request(method: string, path: string, body?: unknown, raw = false): Promise<Response> {
  await refreshIfNeeded();
  const headers: Record<string, string> = {};
  const token = accessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const r = await fetch(`/api/v1${path}`, { method, headers, body: payload });
  if (r.status === 401) {
    await login();
    throw new ApiError(401, 'UNAUTHENTICATED');
  }
  if (!r.ok) {
    const p = (await r.json().catch(() => ({}))) as { code?: string; detail?: string; errors?: { key: string; message: string }[] };
    throw new ApiError(r.status, p.code ?? 'INTERNAL_ERROR', p.detail, p.errors);
  }
  if (raw) return r;
  return r;
}

export const api = {
  get: async <T>(path: string) => (await request('GET', path)).json() as Promise<T>,
  post: async <T>(path: string, body?: unknown) => {
    const r = await request('POST', path, body ?? {});
    return (r.status === 204 ? undefined : r.json()) as Promise<T>;
  },
  put: async <T>(path: string, body: unknown) => (await request('PUT', path, body)).json() as Promise<T>,
  patch: async <T>(path: string, body: unknown) => (await request('PATCH', path, body)).json() as Promise<T>,
  del: async <T>(path: string) => {
    const r = await request('DELETE', path);
    return (r.status === 204 ? undefined : r.json()) as Promise<T>;
  },
  /** Download a protected file (documents, exports) through the API with the bearer token. */
  download: async (method: 'GET' | 'POST', path: string, body?: unknown, fallbackName = 'download') => {
    const r = await request(method, path, body, true);
    const blob = await r.blob();
    const cd = r.headers.get('Content-Disposition') ?? '';
    const m = /filename\*=UTF-8''([^;]+)/.exec(cd) ?? /filename="([^"]+)"/.exec(cd);
    const name = m ? decodeURIComponent(m[1]) : fallbackName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  },
  blobUrl: async (path: string) => {
    const r = await request('GET', path, undefined, true);
    return { url: URL.createObjectURL(await r.blob()), type: r.headers.get('Content-Type') ?? '' };
  },
};
