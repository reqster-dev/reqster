# Değişiklik günlüğü

Reqster'daki kayda değer değişiklikler. Biçim [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/), sürümler
[anlamsal sürümleme](https://semver.org/lang/tr/): yeni özellik küçük sürümü, düzeltme ve bağımlılık güncellemesi yama
sürümünü artırır. English: [CHANGELOG.md](CHANGELOG.md). Her sürümün bu dosyadaki bölümü uygulamanın güncelleme
penceresinde de gösterilir (ilk 300 karakter); en önemli madde başa yazılır.

## [Unreleased]

### Eklendi
- Açık sekmeler uygulama kapanıp açılınca geri geliyor: kaydedilmemiş istekler ve kayıtlı isteklerdeki kaydedilmemiş değişiklikler bıraktığınız gibi, aynı sekme sırası ve etkin sekmeyle açılır. Yanıtlar saklanmaz.

### Güvenlik
- Bağımlılık güncellemeleri; HTTP istemcisinin (undici) ve yerel sunucunun (fastify) güvenlik sürümleri dahil.

## [1.5.1] - 2026-12-31

### Düzeltildi
- Sekme değiştirince düzenleyicinin durumu öbür sekmeye taşınmıyor: bir sekmede açılan toplu düzenleme, o sekmenin header'larını diğer sekmede de gösteriyordu. Her sekme kendi açık bölümünü de (Params, Headers, Body…) hatırlıyor.
- Aynı adlı sekmeler ayırt edilebiliyor: sekmede adın önünde koleksiyon (gerekirse klasör) yazıyor, isteğin yeri adının üstünde görünüyor.

## [1.5.0] - 2026-12-07

### Eklendi
- Yanıt panelinde Request sekmesi: isteğin gerçekten gönderilen halini gösterir (script'ler, devralınan auth ve header'lar, değişken çözümü uygulandıktan sonra): yöntem, son adres, her header'ın nereden geldiği (istek, koleksiyon ya da klasör adı, auth, script, otomatik) ve gövde; "cURL olarak kopyala" ile birlikte. Secret değerler bu sekmede maskesiz görünür; geçmişe yine maskeli yazılır.
- Yanıt panelinde Preview sekmesi: resim ve PDF yanıtlar artık yalnızca indirilmek yerine uygulamanın içinde görüntülenir, HTML yanıtlar sayfa olarak çizilir. HTML önizlemesi yalıtılmıştır: script'ler ve bağlantılar çalışmaz, dış kaynaklar yüklenmez.
- Masaüstü uygulamasında "Kaydedildi" bildiriminde, az önce kaydedilen dosya için "Aç" ve "Klasörde göster" düğmeleri var.
- JSON yanıtta bir alanın üzerine gelince değeri seçmeden kopyalanabilir: alan adının ya da değerinin üzerinde "Kopyala: alan" düğmesi çıkar (dizeler tırnaksız kopyalanır).

### Düzeltildi
- Güncelleme artık elle denetlenebiliyor: Ayarlar > Güncellemeler'de "Güncellemeleri denetle" düğmesi (masaüstü uygulaması). Şimdiye kadar denetimi tetiklemenin tek yolu uygulamayı kapatıp açmaktı.

## [1.3.1] - 2026-12-04

### Düzeltildi
- Script önerisi: `rq.collectionVariables.get('…')` ve `rq.globals.get('…')`, aynı adla daha öncelikli bir kapsamda (ortam ya da koleksiyon) da tanımlı olan değişkeni artık listeliyor; önceden öneride görünmüyordu.

## [1.3.0] - 2026-12-04

### Eklendi
- Koleksiyon ve klasörlerde varsayılan header: ayarlardaki yeni Headers sekmesinde tanımlanır, alttaki her istek devralır. Aynı adlı header'da en yakın düzey (klasör, sonra istek) kazanır; isteğin Headers sekmesi devralınanları kaynağıyla gösterir ve istek bazında kapatılabilir.
- Script editöründe otomatik tamamlama: `rq.` ve `pm.` yazınca kullanılabilir üyeler kısa açıklamalarıyla, `expect(…)` zinciri, `get('…')` / `set('…')` içinde değişken adları ve hazır parçacıklar (durum kodu testi, yanıt JSON'ından değişkene, başlık ekleme, `sendRequest`) önerilir.
- Tek satırlık alanlarda (URL, params, headers, form alanları, auth) değişken önerisi: `{{` yazınca kullanılabilir değişkenler kapsamı ve değeriyle listelenir (secret değerler maskeli kalır); ok tuşları ya da fareyle seçilir, Enter/Tab ile yerleştirilir.

### Düzeltildi
- Script'in oluşturduğu ya da değiştirdiği değişken artık hemen tanınıyor: `{{değişken}}` vurgusu ve üzerine gelince açılan ipucu, değişkenler elle kaydedilene kadar eski durumda kalıyor (değişkeni tanımsız gösteriyor) idi.

## [1.2.0] - 2026-11-30

### Eklendi
- Ayarlar > Güncellemeler'de güncelleme kanalı: "Önizleme" seçilirse test sürümleri (rc) de gelir; varsayılan "Kararlı".
- Güncelleme penceresinde notların tamamını tarayıcıda açan "Sürüm notları" düğmesi; penceredeki özet artık cümle ortasında kesilmez.

### Değişti
- Geçmişten açılan kayıt artık yeni sekmede, gönderildiği haliyle istek (adres, parametreler, başlıklar, gövde) ve yanıtıyla birlikte açılır; üzerinde çalıştığınız sekmenin yanıtını değiştirmez.

## [1.1.2] - 2026-11-28

### Değişti
- İstek iptal edilince o sırada çalışan script de durdurulur; sonraki istek onun bitmesini beklemez.
- Uygulama kimliği `dev.reqster.desktop` oldu (eskisi `tr.talhacigdem.reqly`). Veriniz ve güncellemeler etkilenmez; eski kimliğin WebView önbelleği ilk açılışta silinir.

### Düzeltildi
- cURL (cmd) olarak kopyalama ve cURL yapıştırma, çok uzun ters bölü dizilerinde ya da `;type=` eklerinde artık takılmaz.
- Uygulama adına gelen ekler okunuşa göre düzeltildi ("Reqster'ı").

## [1.1.1] - 2026-11-28

### Değişti
- Site, indirmeler ve güncelleme denetimi **reqster.dev** adresine taşındı. Eski adres oraya yönlenir; kurulu sürümler güncellenmeye devam eder.

## [1.1.0] - 2026-11-26

### Eklendi
- Yanıtı kaydet: zip gibi ikili ve büyük yanıtlar dahil, gövdenin tamamı isteği yeniden göndermeden dosyaya kaydedilir.
- İkili yanıtta bozuk metin yerine tür, boyut ve dosya adını gösteren kart.
- Masaüstünde form-data dosya alanı için "Dosya seç" düğmesi.

### Değişti
- İkili yanıtın gövdesi geçmişe yazılmaz; yerine türünü ve boyutunu belirten kısa bir not düşülür. Post-response script'leri ikili yanıtta boş gövde görür.

## [1.0.2] - 2026-11-25

### Eklendi
- TLS doğrulaması artık işletim sisteminin sertifika deposuna da güvenir (Windows sertifika deposu, macOS anahtar zinciri, Linux'ta OpenSSL dizinleri). Bilgisayara kurulu kurum CA'sı, doğrulama kapatılmadan çalışır. Yeni bir CA kurduktan sonra uygulamayı yeniden başlatın.

## [1.0.1] - 2026-11-25

### Güvenlik
- `npm audit`'in bildirdiği tüm açıkları (17, biri kritik) kapatan bağımlılık güncellemeleri: zod 4, @fastify/static 10, adm-zip 0.6, undici 7.30.2, vite 6.4.6, fastify 5.12.8 ve diğerleri.
- Zorunlu güncellemedir: 1.0.1'den eski masaüstü kurulumları güncellenmeden açılmaz.

## [1.0.0] - 2026-11-24

İlk kararlı sürüm.
