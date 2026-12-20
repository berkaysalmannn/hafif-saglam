# Hafif Sağlam
3D kas haritalı egzersiz ve antrenman programı uygulaması. Web (GitHub Pages) + Android (Capacitor). Sunucu yok, çevrimdışı çalışır.
Kullanıcıyla Türkçe konuş. Kod, commit ve README İngilizce.

Stack: Vite, React, TypeScript (strict), @react-three/fiber + drei, Tailwind, Zustand (persist), i18next, Capacitor.

## Hazır dosyalar (yeniden üretme, içini okuma)
- `public/models/muscles.glb`: meshopt sıkıştırmalı (MeshoptDecoder gerekir), metre, +Y yukarı, +Z ön, boy ~1.74, ayaklar y=0. Node adı = kas id'si. `base_muscle`, `base_tendon`, `base_bone` seçilemez. Malzemeler gri ve kaslar arasında ortaktır: boyamadan önce her kasın malzemesini klonla.
- `src/assets/muscles-front.svg`, `muscles-back.svg`: viewBox 300x600, `path.body` ve `path.muscle[data-muscle=id]`. `.deep` yollar üst kasın altında kalan kaslardır, yalnız vurgulanınca çizilir.
- `src/data/muscles.json`: 34 kasın tek doğru listesi.

## Kurallar
- Kas renkleri: gri = çalışmıyor, kırmızı 7-10, turuncu 4-6, sarı 1-3. Ayrıntı SPEC "Kas renkleri".
- İş tanımı `docs/SPEC.md`, sıra `docs/PLAN.md`. Yalnız istenen fazları yap.
- Token: dosyanın tamamını değil gereken satırları oku; küçük değişiklikte Edit kullan; alt ajan açma; kodu sohbete yapıştırma; faz sonu özeti en fazla 5 satır.
- Uzun komut çıktısını kısalt. Aynı hata iki denemede çözülmezse dur ve sor.
- Sabit metin yazma, hepsi i18n. Sabit renk yazma, hepsi CSS değişkeni.
- Faz bitince `npm run check` (tsc + veri doğrulama + build) geçmeli, PLAN.md'de işaretle, commit at.
