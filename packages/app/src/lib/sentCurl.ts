import type { SentRequest } from '@reqster/shared';

/** curl bu header'ları kendisi ekler; istemcinin eklediği değerler komuta yazılmaz */
const CURL_OWNED_AUTO_HEADERS = new Set(['host', 'connection', 'content-length']);

/** Bash tek tırnak kaçışı: içerideki `'` → `'\''` */
function quote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/**
 * Gerçekten gönderilmiş isteği bash sözdiziminde cURL komutuna çevirir. Değerler olduğu gibi yazılır
 * (değişkenler zaten çözülmüş, secret'lar maskesiz). Dosyalı ya da kırpılmış gövdede komut birebir
 * olmaz; çağıran bu durumda kopyalamayı sunmaz.
 */
export function sentRequestToCurl(sent: SentRequest): string {
  const parts = [`curl -X ${sent.method} ${quote(sent.url)}`];
  for (const header of sent.headers) {
    if (header.source === 'auto' && CURL_OWNED_AUTO_HEADERS.has(header.name.toLowerCase())) continue;
    parts.push(`-H ${quote(`${header.name}: ${header.value}`)}`);
  }
  if (sent.body != null) parts.push(`--data-raw ${quote(sent.body)}`);
  return parts.join(' \\\n  ');
}
