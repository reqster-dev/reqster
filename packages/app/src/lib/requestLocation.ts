import type { CollectionTree } from '@reqster/shared';

/** İsteğin ağaçtaki yeri: koleksiyon adı, ardından kökten yaprağa klasör adları. Kayıtsız taslakta boş. */
export function requestLocation(
  collections: CollectionTree[],
  draft: { collectionId?: string; folderId: string | null },
): string[] {
  const tree = collections.find((c) => c.collection.id === draft.collectionId);
  if (!tree) return [];
  const folders: string[] = [];
  let folderId = draft.folderId;
  // Döngüye karşı üst sınır: bozuk veride sonsuza gitmesin
  for (let i = 0; folderId && i < 100; i++) {
    const folder = tree.folders.find((f) => f.id === folderId);
    if (!folder) break;
    folders.unshift(folder.name);
    folderId = folder.parentId;
  }
  return [tree.collection.name, ...folders];
}
