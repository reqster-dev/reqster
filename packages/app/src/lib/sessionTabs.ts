import type { SessionTabs } from '@reqster/shared';
import { api } from '../api/client';
import { isPristine, useAppStore, type RequestTab } from '../stores/appStore';

/**
 * Açık sekmelerin (kaydedilmemiş taslaklar dahil) uygulama kapanıp açılınca geri gelmesi. Kayıt sunucudaki
 * SQLite'tadır, tarayıcı deposunda değil: masaüstü kabuğu her açılışta farklı origin ile açılır. Açılışta kayıt
 * bir kez alınır (sunucu alınanı siler) ve sekmelere yazılır; sonrasında her değişiklik kısa bir gecikmeyle
 * yeniden yazılır. Yanıtlar saklanmaz.
 */
const SAVE_DELAY_MS = 400;

let started: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Son yazılan durumun izi: taslak nesneleri değişmez olduğu için referans karşılaştırması yeter */
let lastTabs: RequestTab[] = [];
let lastActiveId = '';

function snapshot(): SessionTabs {
  const { tabs, activeTabId } = useAppStore.getState();
  // Dokunulmamış boş sekme saklanmaz
  const kept = tabs.filter((tab) => !isPristine(tab));
  return {
    tabs: kept.map((tab) => ({ draft: tab.draft, dirty: tab.dirty })),
    activeIndex: Math.max(0, kept.findIndex((tab) => tab.id === activeTabId)),
  };
}

function changed(): boolean {
  const { tabs, activeTabId } = useAppStore.getState();
  if (activeTabId !== lastActiveId || tabs.length !== lastTabs.length) return true;
  return tabs.some((tab, i) => tab.draft !== lastTabs[i]!.draft || tab.dirty !== lastTabs[i]!.dirty);
}

function remember(): void {
  const { tabs, activeTabId } = useAppStore.getState();
  lastTabs = tabs;
  lastActiveId = activeTabId;
}

function save(closing = false): void {
  timer = undefined;
  remember();
  // Yazılamazsa sessiz geçilir: sonraki değişiklik yeniden dener
  api.put('/session/tabs', snapshot(), closing).catch(() => undefined);
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => save(), SAVE_DELAY_MS);
}

/** Önceki oturumun sekmelerini geri yükler ve kaydı sürekli güncel tutmaya başlar; bir kez çalışır */
export function initSessionTabs(): Promise<void> {
  started ??= (async () => {
    try {
      const { session } = await api.post<{ session: SessionTabs | null }>('/session/tabs/take');
      if (session) useAppStore.getState().restoreTabs(session);
    } catch {
      // Geri yüklenemezse boş sekmeyle devam edilir
    }
    // Alınan kayıt sunucuda silindi: geri yüklenen durum hemen yeniden yazılır
    save();
    useAppStore.subscribe(() => {
      if (changed()) schedule();
    });
    // Pencere kapanırken bekleyen yazma son bir kez denenir
    window.addEventListener('pagehide', () => {
      if (!timer) return;
      clearTimeout(timer);
      save(true);
    });
  })();
  return started;
}
