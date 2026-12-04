import type { UpdateCheckResult } from '@reqster/shared';
import { newId } from '../db/ids.js';

/**
 * Masaüstü kabuğuna elle güncelleme denetimi yaptırma (Ayarlar > Güncellemeler). Güncellemeyi kabuk yapar ve
 * sayfa Tauri IPC kullanmaz; istek dosya seçiciyle (`filePicker.ts`) aynı iki kanaldan geçer:
 *
 *   arayüz `POST /api/shell/check-update` (yanıt bekler) → sunucu stdout'a `REQSTER_CHECK_UPDATE <id>` yazar →
 *   kabuk manifesti denetler → kabuk `POST /api/internal/update-checked {id, status, version?}` → bekleyen yanıt döner.
 *
 * Yeni sürüm varsa kabuk sonucu bildirdikten sonra kendi kurulum diyaloğunu açar; arayüz yalnızca durumu gösterir.
 * Aynı anda tek denetim: yeni istek bekleyeni `failed` ile kapatır.
 */
export const CHECK_UPDATE_PREFIX = 'REQSTER_CHECK_UPDATE ';
/** Kabuk yanıt vermezse (manifest yavaş proxy arkasında, kabuk eski) bekleyen istek bu kadar sonra başarısız sayılır */
const CHECK_TIMEOUT_MS = 60_000;

let pending: { id: string; resolve: (result: UpdateCheckResult) => void; timer: NodeJS.Timeout } | null = null;

export function requestUpdateCheck(): Promise<UpdateCheckResult> {
  settle({ status: 'failed' });
  return new Promise((resolve) => {
    const id = newId();
    const timer = setTimeout(() => settle({ status: 'failed' }), CHECK_TIMEOUT_MS);
    timer.unref();
    pending = { id, resolve, timer };
    process.stdout.write(`${CHECK_UPDATE_PREFIX}${id}\n`);
  });
}

/** Kabuğun yanıtı; `id` bekleyen istekle eşleşmiyorsa yok sayılır */
export function completeUpdateCheck(id: string, result: UpdateCheckResult): boolean {
  if (pending?.id !== id) return false;
  settle(result);
  return true;
}

function settle(result: UpdateCheckResult): void {
  if (!pending) return;
  const { resolve, timer } = pending;
  pending = null;
  clearTimeout(timer);
  resolve(result);
}
