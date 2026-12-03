import type { KeyValueItem } from './types/index.js';

/** Üst düzeyden (koleksiyon / klasör) gelen, gönderilecek bir başlık */
export interface InheritedHeader {
  key: string;
  value: string;
  /** `levels` içindeki sıra (0 = kök, yani koleksiyon) */
  level: number;
}

const nameOf = (item: KeyValueItem) => item.key.trim().toLowerCase();

/**
 * Koleksiyon → klasör(ler) zincirinden devralınan başlıklar. `levels` kökten yaprağa sıralıdır.
 * Alt düzeydeki aynı adlı satır üsttekini ezer; satır kapalıysa başlık hiç gönderilmez
 * (bir düzeyde kapalı satır = "üstten geleni burada kapat"). Ad karşılaştırması büyük/küçük harf duyarsızdır.
 */
export function inheritedHeaders(levels: KeyValueItem[][]): InheritedHeader[] {
  let result: InheritedHeader[] = [];
  levels.forEach((items, level) => {
    const named = items.filter((i) => nameOf(i) !== '');
    const names = new Set(named.map(nameOf));
    result = result.filter((h) => !names.has(h.key.trim().toLowerCase()));
    for (const item of named) {
      if (item.enabled) result.push({ key: item.key, value: item.value, level });
    }
  });
  return result;
}

/**
 * Gönderilecek başlık listesi: isteğin ezmediği devralınan başlıklar + isteğin kendi satırları.
 * İstekteki kapalı satır da aynı adlı devralınan başlığı kapatır.
 */
export function mergeInheritedHeaders(levels: KeyValueItem[][], own: KeyValueItem[]): KeyValueItem[] {
  const ownNames = new Set(own.filter((i) => nameOf(i) !== '').map(nameOf));
  const inherited = inheritedHeaders(levels)
    .filter((h) => !ownNames.has(h.key.trim().toLowerCase()))
    .map((h): KeyValueItem => ({ key: h.key, value: h.value, enabled: true }));
  return [...inherited, ...own];
}
