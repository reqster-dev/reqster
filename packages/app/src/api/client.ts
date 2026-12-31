import { getLanguage } from '../lib/i18n';
import { sessionHeaders } from '../lib/session';

const BASE = '/api';

/** Her isteğe aktif UI dili eklenir; sunucu mesajlarını bu dilde üretecek (şimdilik yok sayar) */
function headers(json: boolean): Record<string, string> {
  return json
    ? { 'Content-Type': 'application/json', 'X-Reqster-Lang': getLanguage(), ...sessionHeaders() }
    : { 'X-Reqster-Lang': getLanguage(), ...sessionHeaders() };
}

/** Hata yanıtını sunucunun `{error, details}` gövdesinden `Error`a çevirir */
async function throwIfFailed(res: Response): Promise<void> {
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { error?: string; details?: string[] };
      if (body.error) message = body.details?.length ? `${body.error}: ${body.details.join(', ')}` : body.error;
    } catch {
      // gövde JSON değilse durum satırı yeterli
    }
    throw new Error(message);
  }
}

async function handle<T>(res: Response): Promise<T> {
  await throwIfFailed(res);
  // 204 No Content (ör. DELETE /proxies/:id) gövdesizdir; json() çağrısı SyntaxError fırlatır
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => fetch(`${BASE}${path}`, { headers: headers(false) }).then((r) => handle<T>(r)),
  /** İkili gövde (ör. yanıt önizlemesi); token başlıkla gittiği için `<img src="/api/…">` kullanılamaz */
  getArrayBuffer: (path: string, signal?: AbortSignal) =>
    fetch(`${BASE}${path}`, { headers: headers(false), signal }).then(async (r) => {
      await throwIfFailed(r);
      return r.arrayBuffer();
    }),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    fetch(`${BASE}${path}`, {
      method: 'POST',
      signal,
      // Gövdesiz POST'ta (ör. /duplicate) Content-Type gönderilmez: Fastify boş JSON gövdeyi 400 ile reddeder
      headers: headers(body !== undefined),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }).then((r) => handle<T>(r)),
  /** `keepalive`: sayfa kapanırken de tamamlansın (tarayıcı 64 KB üstü gövdeyi reddeder) */
  put: <T>(path: string, body: unknown, keepalive = false) =>
    fetch(`${BASE}${path}`, {
      method: 'PUT',
      keepalive,
      headers: headers(true),
      body: JSON.stringify(body),
    }).then((r) => handle<T>(r)),
  patch: <T>(path: string, body: unknown) =>
    fetch(`${BASE}${path}`, {
      method: 'PATCH',
      headers: headers(true),
      body: JSON.stringify(body),
    }).then((r) => handle<T>(r)),
  delete: <T>(path: string) =>
    fetch(`${BASE}${path}`, { method: 'DELETE', headers: headers(false) }).then((r) => handle<T>(r)),
};
