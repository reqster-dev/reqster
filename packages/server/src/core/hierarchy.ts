import { mergeInheritedHeaders, type AuthConfig, type CollectionModel, type FolderModel, type KeyValueItem } from '@reqster/shared';
import { getFolder } from '../db/repositories/folders.js';

/**
 * Yapraktan köke doğru klasör zinciri. Auth inheritance (istek → klasör → koleksiyon)
 * ve script zinciri sıralaması (koleksiyon → klasör(ler) → istek, root'tan yaprağa
 * için ters çevrilir) bu tek kaynağı paylaşır.
 */
export function getFolderChainLeafToRoot(folderId: string | null | undefined): FolderModel[] {
  const chain: FolderModel[] = [];
  let current = folderId;
  while (current) {
    const folder = getFolder(current);
    if (!folder) break;
    chain.push(folder);
    current = folder.parentId;
  }
  return chain;
}

/**
 * Auth inheritance (TASARIM.md §4.1): istek → klasör zinciri → koleksiyon.
 * Kayıtlı bir isteğe bağlı değilse zincir boştur, yalnızca koleksiyon auth'una bakılır.
 */
export function resolveEffectiveAuth(
  own: AuthConfig | null,
  folderChainLeafToRoot: FolderModel[],
  collection: CollectionModel | null | undefined,
): AuthConfig | null {
  if (own) return own;
  for (const folder of folderChainLeafToRoot) {
    if (folder.auth) return folder.auth;
  }
  return collection?.auth ?? null;
}

/**
 * Devralınan başlıklar (koleksiyon → klasör zinciri) + isteğin kendi satırları; aynı adlı satırda
 * en yakın düzey kazanır, kapalı satır üstten geleni kapatır (`shared` `mergeInheritedHeaders`).
 */
export function resolveEffectiveHeaders(
  own: KeyValueItem[],
  folderChainLeafToRoot: FolderModel[],
  collection: CollectionModel | null | undefined,
): KeyValueItem[] {
  const levels = [collection?.headers ?? [], ...[...folderChainLeafToRoot].reverse().map((f) => f.headers)];
  return mergeInheritedHeaders(levels, own);
}
