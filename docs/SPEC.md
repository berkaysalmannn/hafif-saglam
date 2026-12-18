# Ürün tanımı

## Ekranlar (altta 4 sekme; geniş ekranda sol menü)
1. **Harita**: 360° dönen 3D model. Sürükle = döndür, iki parmak/teker = yakınlaş, Ön/Arka/Yan düğmeleri. Model başta **tamamen gri**. Kasa dokununca o kas kırmızı olur, diğerleri gri kalır, kamera o bölgeye yumuşakça döner. Sürükleme dokunma sayılmaz (6 px eşik). Derin kaslar (`deep`) bir kas listesinden de seçilir; seçilince üstteki kaslar saydamlaşır.
   Seçimden sonra panel (telefonda alttan açılan, masaüstünde sağda): kas adı + o kası çalıştıran egzersizler, **en çoktan en aza** sıralı. Üç bölüm: "Ana hedef" (puan 7-10, kırmızı), "Yardımcı" (4-6, turuncu), "Az çalıştıran" (1-3, sarı). Ekipman filtresi.
2. **Egzersizler**: tüm hareketler doğrudan listede. Arama + kas, ekipman, seviye filtreleri. Varyasyonlar ana hareketin altında açılır grup; arama varyasyonu doğrudan bulur.
3. **Program**: haftalık program. Birden çok program, isim verme, kopyalama, silme. 7 gün; her güne isim ("İtiş Günü") veya dinlenme. Hareket ekle, sürükleyerek sırala, set / tekrar aralığı / dinlenme süresi / not. Haftalık kas hacmi 2B haritada (set x puan/10; haftada 10+ kırmızı, 5-10 turuncu, 0-5 sarı, hiç yoksa gri). Programı JSON olarak dışa/içe aktarma.
4. **Ayarlar**: dil, tema (açık / koyu / sistem), verileri yedekle ve sil, kaynaklar ve lisanslar (ATTRIBUTION).

**Egzersiz detayı**: ad (seçili dil + altta İngilizce), **ön + arka 2B kas haritası** (Kas renkleri kuralıyla; kas listesi aynı renk noktalarıyla yanında), yapılış adımları, sık hatalar, varyasyonlar ve birbirinden farkı, "Programa ekle".

## Veri
`src/data/exercises.json`, satır başına bir kayıt:
`{"id":"lat_pulldown_wide","base":"lat_pulldown","en":"Wide-Grip Lat Pulldown","tr":"Geniş Tutuş Lat Pulldown","eq":"cable","lv":1,"m":{"lats":10,"teres_major":7,"biceps":5},"k":["kanat çekiş"]}`
- `m`: kas id -> 1-10 etki puanı. Puan editör tahminidir; arayüzde yüzde veya bilimsel ölçüm gibi gösterme, seviye çubuğu kullan. Eşitlikte temel hareket önce.
- `base` yoksa ana harekettir. Varyasyon kendi `m` değerini taşır, çünkü tutuş değişince puan değişir.
- Hedef: ~85 ana hareket, varyasyonlarla **en az 300** kayıt. Her kasta en az 8 hareket (`deep_core`, `serratus`, `tibialis`, `neck`, `rotator_cuff` için 5).
- Örnek derinlik, lat_pulldown: wide, close, neutral, supinated, single-arm, behind-neck (omuz uyarısıyla), straight-arm ayrı ana hareket.
- Metinler `src/data/text/<dil>.json`: ana hareket için 3-5 kısa adım + 2 hata; varyasyon için yalnız 1 cümle fark (`diff`). Varyasyon adımları tekrar yazılmaz.
- `scripts/check-data.mjs`: tekrar eden id, bilinmeyen kas/base, puan aralığı, eksik metin, kas başına sayı. Dosyayı okumak yerine bunu çalıştır.
- Metinleri özgün yaz. Başka uygulamadan metin, görsel veya marka kopyalama.

## Arama
Cihazda çalışır. Büyük/küçük harf, Türkçe karakter (ı/i, ş/s, ğ/g...) ve küçük yazım hatası toleranslı. Seçili dil + İngilizce + `k` takma adlarında arar. "supinated pulldown", "ters tutuş kanat" aynı sonucu bulmalı.

## Diller
TR, EN, ES, DE, FR, PT-BR. Cihaz dilini algıla, yoksa EN. Dil dosyaları yalnız gerekince yüklenir. Hareket adları: spor salonunda İngilizcesi kullanılıyorsa İngilizce kalır.

## Tasarım
- Sade, modern, spor salonunda tek elle kullanılır. Dokunma alanı en az 48 px, gövde yazısı en az 16 px. Kahraman öğe 3D modeldir; gerisi sakin.
- Nötr yüzeyler + tek vurgu rengi. Mor gradyan, cam efekti, emoji ikon, her şeyi kart yapma yok.
- **Kas renkleri (3D, 2B, listeler, her yerde aynı):** çalışmayan kas, kemik, tendon gri; 7-10 kırmızı `#E5252A`; 4-6 turuncu `#FF8A1F`; 1-3 sarı `#FFD23F`. Üç düz renk, ara ton veya geçiş yok. Tek yerde tanımla: `muscleColor(score)` + CSS değişkenleri. Haritanın yanında küçük renk açıklaması olsun; renk körlüğü için listede seviye adı da yazsın. Bu üç renk başka amaçla kullanılmaz, uygulamanın vurgu rengi bunlardan farklı olsun.
- Açık ve koyu tema eşit özenle; 3D sahnenin zemini ve ışığı da temaya uyar. Kontrast WCAG AA. `prefers-reduced-motion` desteklenir.

## Teknik sınırlar
- 3D: `frameloop="demand"`, DPR en fazla 2, sahne ayrı chunk ve lazy. Detay ekranlarında ikinci 3D sahne açma, 2B SVG kullan. WebGL yoksa 2B harita tıklanabilir olur.
- Orta seviye Android telefonda akıcı; ilk açılışta modelden önce iskelet ekran.
- Hesap, reklam, izleme, internet izni gerektiren özellik yok. Kullanıcı verisi yalnız cihazda. Kayıt şemasında `version` alanı olsun.
- Sağlık notu: ayarlarda kısa "tıbbi tavsiye değildir" metni.
