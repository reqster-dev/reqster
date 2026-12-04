import type { ExecuteResult } from '@reqster/shared';

export type PreviewKind = 'image' | 'pdf' | 'html';

/** Resim/PDF önizlemesinde tam gövde belleğe alınır; daha büyüğü yalnızca kaydedilir */
export const PREVIEW_MAX_BYTES = 50 * 1024 * 1024;

const IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/bmp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/avif',
]);

/** `Content-Type` başlığının parametresiz, küçük harfli hali; başlık yoksa boş metin */
export function previewContentType(response: ExecuteResult): string {
  const header = response.headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? '';
  return (header.split(';')[0] ?? '').trim().toLowerCase();
}

/** Yanıt panelde önizlenebiliyorsa türü, değilse null */
export function previewKind(response: ExecuteResult): PreviewKind | null {
  if (response.error) return null;
  const type = previewContentType(response);
  if (type === 'text/html' || type === 'application/xhtml+xml') {
    return !response.binary && response.body !== '' ? 'html' : null;
  }
  const file = response.bodyFile;
  const fileOk = file != null && file.complete && file.sizeBytes <= PREVIEW_MAX_BYTES;
  if (!fileOk) return null;
  if (IMAGE_TYPES.has(type)) return 'image';
  if (type === 'application/pdf') return 'pdf';
  return null;
}
