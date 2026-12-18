# Fazlar
Sırayla yapılır. Kullanıcı tek faz istediyse o faz bitince dur; hepsini istediyse devam et.

- [x] **1 İskelet + 3D**: proje kurulumu (var olan dosyaları koru), tema değişkenleri, sekmeler, i18n (TR+EN arayüz), 3D harita: döndürme, seçim, vurgu, kamera, derin kaslar, kas paneli (3 sahte hareketle).
  Bitti: 34 kasın hepsi seçilebiliyor, sürükleyince yanlış seçim olmuyor, iki tema da çalışıyor.
- [x] **2 Veri**: exercises.json, check-data.mjs, text/tr.json, text/en.json. Veriyi kas grubu başına parça parça yaz (göğüs, sırt, omuz, kol+ön kol, bacak+kalça, karın+boyun).
  Bitti: en az 300 kayıt, doğrulama hatasız.
- [x] **3 Egzersizler**: sıralı kas paneli, egzersiz listesi, arama, filtreler, varyasyon grupları, 2B haritalı detay. Arama için birkaç birim test.
- [ ] **4 Program**: haftalık program, sıralama, hacim haritası, yedekleme.
- [ ] **5 Diller**: ES, DE, FR, PT-BR arayüz + hareket metinleri.
- [ ] **6 Yayın**: PWA, GitHub Pages iş akışı (doğru `base` yolu), ekran görüntülü kısa İngilizce README, kod için MIT, görsel dosyalar için CC BY-SA 4.0 notu. Capacitor Android, ikon, açılış ekranı, geri tuşu. Google Play'in o günkü hedef SDK şartını resmî sayfadan kontrol et. İmza anahtarını repoya koyma; AAB alma adımlarını `docs/ANDROID.md`'ye yaz.
