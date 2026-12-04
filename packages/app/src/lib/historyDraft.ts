import type { ExecuteResult, HistoryDetail, KeyValueItem, RequestBody, SentRequest } from '@reqster/shared';
import { MASKED_VALUE } from '@reqster/shared';
import type { Draft } from '../stores/appStore';

/**
 * Geçmiş kaydı gönderilmiş isteğin ÇÖZÜLMÜŞ halidir: `{{değişken}}`ler yerine değerleri, auth yerine
 * ürettiği başlık/param, script yok. Taslak bu yüzden kayda bağsız ve auth'suz kurulur; aynen
 * gönderildiğinde aynı istek çıkar (maskelenmiş secret'lar hariç, bkz. `hasMaskedValue`).
 */

function headerValue(headers: Array<[string, string]>, name: string): string | undefined {
  return headers.find(([k]) => k.toLowerCase() === name)?.[1];
}

/** Sorgu, sunucunun gönderimde yeniden kodlayacağı çözülmüş param listesine ayrılır */
function splitUrl(raw: string): { url: string; params: KeyValueItem[] } {
  const q = raw.indexOf('?');
  if (q === -1) return { url: raw, params: [] };
  const hash = raw.indexOf('#', q);
  const query = raw.slice(q + 1, hash === -1 ? undefined : hash);
  const params = [...new URLSearchParams(query)].map(([key, value]) => ({ key, value, enabled: true }));
  return { url: raw.slice(0, q) + (hash === -1 ? '' : raw.slice(hash)), params };
}

/** Geçmişteki multipart metnini alanlara ayırır; dosya alanından yalnızca dosya adı kalmıştır */
function parseMultipart(text: string, boundary: string): KeyValueItem[] {
  const items: KeyValueItem[] = [];
  for (const part of text.split(`--${boundary}`)) {
    const split = part.indexOf('\r\n\r\n');
    if (split === -1) continue;
    const head = part.slice(0, split);
    const name = /name="([^"]*)"/.exec(head)?.[1];
    if (name == null) continue;
    const fileName = /filename="([^"]*)"/.exec(head)?.[1];
    const value = part.slice(split + 4).replace(/\r\n$/, '');
    items.push(
      fileName != null
        ? { key: name, value: fileName, enabled: true, type: 'file' }
        : { key: name, value, enabled: true },
    );
  }
  return items;
}

const RAW_TYPES = ['application/json', 'text/plain', 'application/xml', 'text/xml', 'text/html'];

export function draftFromHistory(detail: HistoryDetail): Draft {
  const { url, params } = splitUrl(detail.url);
  let headers = detail.requestHeaders.map(([key, value]): KeyValueItem => ({ key, value, enabled: true }));

  const contentType = headerValue(detail.requestHeaders, 'content-type') ?? '';
  const mime = contentType.split(';')[0]!.trim().toLowerCase();
  let body: RequestBody = { mode: 'none' };
  if (detail.requestBody != null) {
    const boundary = /boundary=([^;]+)/i.exec(contentType)?.[1];
    if (mime === 'multipart/form-data' && boundary) {
      body = { mode: 'form-data', items: parseMultipart(detail.requestBody, boundary) };
      // Sınır her gönderimde yeniden üretilir; eski başlık kalırsa gövdeyle uyuşmaz
      headers = headers.filter((h) => h.key.toLowerCase() !== 'content-type');
    } else if (mime === 'application/x-www-form-urlencoded') {
      body = {
        mode: 'urlencoded',
        items: [...new URLSearchParams(detail.requestBody)].map(([key, value]) => ({ key, value, enabled: true })),
      };
    } else {
      // Gerçek tür başlık satırında durur; `contentType` yalnızca editörün dilini seçer
      body = { mode: 'raw', raw: detail.requestBody, contentType: RAW_TYPES.includes(mime) ? mime : 'text/plain' };
    }
  }

  return {
    folderId: null,
    name: url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '') || detail.method,
    method: detail.method as Draft['method'],
    url,
    headers,
    params,
    body,
    auth: { type: 'none' },
    preRequestScript: '',
    postResponseScript: '',
  };
}

export function responseFromHistory(detail: HistoryDetail): ExecuteResult {
  return {
    historyId: detail.id,
    status: detail.statusCode ?? undefined,
    statusText: detail.statusCode != null ? String(detail.statusCode) : undefined,
    headers: detail.responseHeaders,
    body: detail.responseBody ?? '',
    sizeBytes: detail.responseSize ?? 0,
    durationMs: detail.durationMs ?? 0,
    truncated: detail.truncated,
    error: detail.error ?? undefined,
    resolvedUrl: detail.url,
    unresolvedVariables: [],
    scriptLogs: [],
    testResults: [],
    timings: detail.timings ?? undefined,
    sentRequest: sentRequestFromHistory(detail),
  };
}

/**
 * Geçmişin maskeli kopyasından gönderilen istek; kaynak bilgisi saklanmadığı için header'lar kaynaksızdır.
 * Hata kaydında ne header ne gövde varsa istek gönderilmemiş sayılır.
 */
function sentRequestFromHistory(detail: HistoryDetail): SentRequest | undefined {
  if (detail.error != null && detail.requestHeaders.length === 0 && detail.requestBody == null) return undefined;
  return {
    method: detail.method,
    url: detail.url,
    headers: detail.requestHeaders.map(([name, value]) => ({ name, value })),
    body: detail.requestBody,
  };
}

/** Secret değerler geçmişe maskelenerek yazılır; böyle bir kayıt doldurulmadan aynen yeniden gönderilemez */
export function hasMaskedValue(detail: HistoryDetail): boolean {
  return (
    detail.url.includes(MASKED_VALUE) ||
    detail.url.includes(encodeURIComponent(MASKED_VALUE)) ||
    detail.requestHeaders.some(([, v]) => v.includes(MASKED_VALUE)) ||
    (detail.requestBody?.includes(MASKED_VALUE) ?? false)
  );
}
