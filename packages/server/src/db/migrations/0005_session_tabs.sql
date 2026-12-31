-- Açık sekmelerin geçici kaydı (kaydedilmemiş taslaklar dahil): tek satır, uygulama açılırken okunup silinir
CREATE TABLE session_tabs (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  state_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
