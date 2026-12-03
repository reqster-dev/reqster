import { inheritedHeaders, type InheritedHeader, type KeyValueItem } from '@reqster/shared';
import { useT } from '../../lib/i18n';
import { useAppStore, type Draft } from '../../stores/appStore';

interface Level {
  name: string;
  headers: KeyValueItem[];
}

/** Taslağın bağlı olduğu koleksiyon + klasör zinciri (kökten yaprağa); kayıtsız taslakta boş */
function useHeaderLevels(draft: Draft): Level[] {
  const collections = useAppStore((s) => s.collections);
  const tree = collections.find((c) => c.collection.id === draft.collectionId);
  if (!tree) return [];
  const chain: Level[] = [];
  let current = draft.folderId;
  while (current) {
    const folder = tree.folders.find((f) => f.id === current);
    if (!folder) break;
    chain.unshift({ name: folder.name, headers: folder.headers });
    current = folder.parentId;
  }
  return [{ name: tree.collection.name, headers: tree.collection.headers }, ...chain];
}

/** İsteğin kendi satırlarının ezmediği (yani gerçekten gönderilecek) devralınan başlıklar */
export function useInheritedHeaders(draft: Draft): Array<InheritedHeader & { source: string }> {
  const levels = useHeaderLevels(draft);
  const ownNames = new Set(draft.headers.map((h) => h.key.trim().toLowerCase()).filter((n) => n !== ''));
  return inheritedHeaders(levels.map((l) => l.headers))
    .filter((h) => !ownNames.has(h.key.trim().toLowerCase()))
    .map((h) => ({ ...h, source: levels[h.level]!.name }));
}

/**
 * Headers sekmesinin üstünde, koleksiyon/klasör ayarlarından gelen başlıklar (salt-okunur).
 * Kutunun işareti kaldırılınca isteğe aynı adlı kapalı satır eklenir: o satır devralınanı bu istekte kapatır,
 * silinince başlık yeniden devralınır.
 */
export function InheritedHeaders({ draft, onChange }: { draft: Draft; onChange: (headers: KeyValueItem[]) => void }) {
  const t = useT();
  const inherited = useInheritedHeaders(draft);
  if (inherited.length === 0) return null;
  return (
    <div className="kv-inherited">
      <div className="kv-inherited-title">{t('request.headers.inherited')}</div>
      {inherited.map((h) => (
        <div className="kv-row" key={`${h.level}:${h.key}`}>
          <input
            type="checkbox"
            checked
            title={t('request.headers.inherited.disable')}
            aria-label={t('request.headers.inherited.disable')}
            onChange={() => onChange([...draft.headers, { key: h.key, value: h.value, enabled: false }])}
          />
          <input className="kv-key" value={h.key} readOnly tabIndex={-1} />
          <input className="kv-value" value={h.value} readOnly tabIndex={-1} />
          <span className="kv-inherited-source" title={t('request.headers.inherited.source', { name: h.source })}>
            {h.source}
          </span>
        </div>
      ))}
    </div>
  );
}
