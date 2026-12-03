-- Koleksiyon ve klasör düzeyinde varsayılan başlıklar; alt istekler devralır (NULL = tanımlı başlık yok)
ALTER TABLE collections ADD COLUMN headers_json TEXT;
ALTER TABLE folders ADD COLUMN headers_json TEXT;
