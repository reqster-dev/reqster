import { sessionTabsSchema, type SessionTabs } from '@reqster/shared';
import { getDb } from '../connection.js';

/** Açık sekmelerin geçici kaydını yazar; boş liste kaydı siler */
export function saveSessionTabs(state: SessionTabs): void {
  if (state.tabs.length === 0) {
    getDb().prepare('DELETE FROM session_tabs').run();
    return;
  }
  getDb()
    .prepare(
      `INSERT INTO session_tabs (id, state_json, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
    )
    .run(JSON.stringify(state), Date.now());
}

/** Kaydı okur ve aynı transaction'da siler; kayıt yoksa ya da bozuksa null */
export function takeSessionTabs(): SessionTabs | null {
  const db = getDb();
  const row = db.transaction(() => {
    const found = db.prepare('SELECT state_json FROM session_tabs WHERE id = 1').get() as
      | { state_json: string }
      | undefined;
    db.prepare('DELETE FROM session_tabs').run();
    return found;
  })();
  if (!row) return null;
  try {
    const parsed = sessionTabsSchema.safeParse(JSON.parse(row.state_json));
    return parsed.success ? (parsed.data as SessionTabs) : null;
  } catch {
    return null;
  }
}
