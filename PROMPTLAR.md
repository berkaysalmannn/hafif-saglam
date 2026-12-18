# Tek prompt (hepsi bir arada)

```
Bu klasördeki Kas Atlası uygulamasını baştan sona yap. Önce docs/SPEC.md ve docs/PLAN.md dosyalarını oku. CLAUDE.md kuralları geçerli.

NE YAPIYORUZ
- 360° dönen 3D insan kas haritası. Harita tamamen gri; dokunduğum kas kırmızı olur ve o kası çalıştıran egzersizler en çok çalıştırandan en aza sıralanır.
- Her egzersizin detayında ön ve arka 2B kas haritası: çok çalışan kırmızı, daha az çalışan turuncu, çok az çalışan sarı, çalışmayan gri. 3D harita, 2B harita ve listeler aynı renkleri kullanır.
- Ayrı bir Egzersizler bölümü: en az 300 hareket, arama, filtreler ve varyasyonlar (örneğin supinated, wide grip, close grip lat pulldown).
- Haftalık antrenman programı: isim verme, gün gün hareket ekleme, sıralama, set, tekrar ve dinlenme.
- Açık ve koyu tema, şık, modern ve anlaşılır arayüz. Diller: TR, EN, ES, DE, FR, PT-BR.
- GitHub Pages'te çalışacak, Play Store için Android sürümü de hazırlanacak.

HAZIR DOSYALAR
3D model, 2B SVG'ler ve muscles.json hazır. Yeniden üretme, model ve SVG'lerin içini okuma; CLAUDE.md'deki açıklama yeterli.

NASIL ÇALIŞ
1. PLAN.md'deki 6 fazı sırayla yap. Faz aralarında onay bekleme.
2. Her fazın sonunda npm run check çalıştır, hataları düzelt, PLAN.md'de fazı işaretle ve commit at.
3. Arayüzü yaparken frontend-design skill'i varsa kullan.
4. Faz 2'de egzersizleri kas grubu başına parça parça yaz, her gruptan sonra check-data.mjs çalıştır.
5. Token tasarrufu: alt ajan açma, büyük dosyaların tamamını okuma, kodu sohbete yapıştırma, faz özetini en fazla 5 satır tut.
6. Oturum yarıda kalırsa PLAN.md'de işaretlenmemiş ilk fazdan devam et.
7. GitHub'a push etmeden, bir şey yayınlamadan veya imza anahtarı oluşturmadan önce dur ve bana sor.

Şimdi en fazla 8 satırlık plan yaz ve Faz 1'e başla. Faz 1 bitince npm run dev adresini de yaz, ben denerken sen devam et.
```

# Alternatif: faz faz. Sırayla yapıştır. Her fazdan sonra uygulamayı dene, sonra /clear yaz.

## Faz 1
docs/SPEC.md ve docs/PLAN.md dosyalarını oku, yalnız Faz 1'i yap. Arayüz için frontend-design skill'ini kullan. Önce en fazla 8 satırlık plan yaz, onay beklemeden başla. Model, SVG ve muscles.json hazır; CLAUDE.md'deki açıklama yeterli, içlerini okuma. Bitince npm run dev adresini ver ve dur.

## Faz 2
docs/SPEC.md'nin "Veri" bölümünü oku, PLAN.md Faz 2'yi yap. Kas gruplarını tek tek yaz ve her gruptan sonra check-data.mjs çalıştır. Arayüz dosyalarına dokunma. Bitince kas başına hareket sayısını tek tabloda göster ve dur.

## Faz 3
docs/SPEC.md'yi oku, PLAN.md Faz 3'ü yap. exercises.json ve text dosyalarının tamamını okuma, ilk 5 satır şemayı görmeye yeter. Var olan tema ve bileşenleri kullan. Bitince dur.

## Faz 4
docs/SPEC.md'nin Program ve Teknik sınırlar bölümlerini oku, PLAN.md Faz 4'ü yap. Var olan arama ve 2B harita bileşenlerini tekrar kullan. Bitince dur.

## Faz 5
PLAN.md Faz 5'i yap. Kaynak en.json. Her dili ayrı ayrı, parça parça yaz; sonunda check-data.mjs eksik anahtar bulmasın. Bitince dur.

## Faz 6
PLAN.md Faz 6'yı yap. GitHub'a push etmeden ve herhangi bir şey yayınlamadan önce bana sor.

## Hata düzeltme kalıbı
[Ekran] ekranında [ne yaptım], [ne oldu], [ne olmalıydı]. Yalnız bu hatayı düzelt, başka dosyaları değiştirme.
