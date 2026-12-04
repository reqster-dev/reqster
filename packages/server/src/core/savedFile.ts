/**
 * Masaüstü kabuğunun az önce kaydettiği dosyayı açtırma / klasöründe gösterme (kaydetme bildirimindeki düğmeler).
 * Sayfa kabuğa yol GÖNDERMEZ: kabuk kaydettiği her dosyaya bir numara verir (`reqster:file-saved` olayında gelir) ve
 * yalnızca kendi tuttuğu o kayıtları açar. Böylece sayfada çalışan bir kod kabuğa keyfi bir yolu açtıramaz.
 * İstek tek yönlüdür: sunucu stdout'a `REQSTER_OPEN_SAVED <numara> <open|reveal>` yazar, yanıt beklenmez.
 */
export const OPEN_SAVED_PREFIX = 'REQSTER_OPEN_SAVED ';

export type SavedFileAction = 'open' | 'reveal';

export function requestOpenSaved(id: number, action: SavedFileAction): void {
  process.stdout.write(`${OPEN_SAVED_PREFIX}${id} ${action}\n`);
}
