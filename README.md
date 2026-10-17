# FOXUDOKU Web

Android uygulaması `foxudokuforandroid`'in React + Vite web portu.

## Özellikler (Android ile birebir)

- 🎲 Rastgele **6x6 (2x3 kutu)** / **9x9** tahta + **KOLAY / ORTA / ZOR** (web'de seçimli, varsayılan rastgele)
- ⏱ Süre sayacı, ❌ 3 hata = kayıp, 💡 3 ipucu, ↺ geri al, ⌫ sil
- 🏆 Skor formülü: `Taban - Zaman*2 - İpucu*15` (min 100), kaybetme eksi puanları aynı
- 🏅 Rozetler: Hızlı Zekâ, Kusursuz Seçim, Sudoku Ustası, Tamamlandı, 3/7/30 günlük seri, Başarısız
- 🔥 Günlük seri + en yüksek seri, son 7 gün grafik, oyun geçmişi (localStorage)
- 🎨 Tema renkleri: Turuncu / Camgöbeği / Zümrüt / Mor + Açık / Karanlık / Sistem (varsayılan AMOLED siyah + tilki turuncusu)
- ⚙️ Rahatlama modu (süreyi gizle), Hardcore (hatayı gizle), Titreşim (`navigator.vibrate`), bildirim tercihi
- ⌨️ Klavye: `1-9` yaz, `oklar` seç, `⌫` sil, `U` geri al, `H` ipucu

## Yeni oyun

`+` düğmesi Android'deki gibi davranır: her seferinde **rastgele boyut (6x6 / 9x9) + rastgele zorluk
(KOLAY / ORTA / ZOR)** ile yeni tahta üretir. Seçim ekranı yoktur.

## Google ile giriş + bulut senkron (Firebase)

Android'deki `FirebaseManager` ile aynı model: `users/{uid}/game_stats` koleksiyonu, iki yönlü birleştirme
(docId: `timestamp_gridSize_score`). Giriş yapılınca otomatik senkron çalışır, biten her oyun buluta yüklenir.

Skorlara ek olarak cüzdan ve ayarlar da hesabına bağlıdır (`users/{uid}/meta/wallet`, `users/{uid}/meta/settings`):

- **Cüzdan** (tilki parası, dondurma/güçlendirme stokları, açılan temalar, alınan eşyalar): iki cihazın verisi
  alan alan birleştirilir — hiçbir kazanım kaybolmaz (max / OR / günlük birleşimi).
- **Ayarlar** (tema, mod, titreşim…): kullanıcı tercihi olduğu için en son değiştiren kazanır (`updatedAt` damgası).

Bu sayede telefondaki paran, aldıkların ve teman MacBook'ta Google ile giriş yapınca aynen gelir.

Kurulum — **zaten yapıldı** ✅

- `foxudoku` projesindeki mevcut **Foxudoku Web** uygulaması bağlandı (App ID `…1d3bfcb`).
- `.env` dosyası CLI ile çekilen gerçek config ile dolduruldu.
- Firestore kuralları deploy edildi (`firestore.rules`): herkes yalnızca `users/{kendi-uid}/game_stats` ve
  `users/{kendi-uid}/meta/*` altına yazıp okuyabilir. Android uygulaması aynı koleksiyonu kullandığı için
  telefonundaki verilerle çakışmaz.
- `firebase.json` + `.firebaserc` hazır: ileride `npm run build && firebase deploy --only hosting` ile yayınlayabilirsin.

Deploy edip gerçek domainde giriş yapacaksan tek kalan adım:
**Authentication → Settings → Authorized domains** listesine sitenin domainini ekle (`localhost` zaten yetkilidir).

Sıfırdan kurulum (başka proje için):

1. [Firebase Console](https://console.firebase.google.com/) → yeni proje (veya Android'de kullandığın proje).
2. **Build → Authentication → Sign-in method → Google → Etkinleştir.**
3. **Authentication → Settings → Authorized domains:** oynayacağın domaini ekle (`localhost` varsayılan olarak
   yetkilidir; deploy edince sitene ait domaini ekle, örn. `kullanici.github.io`).
4. **Project settings → Your apps → Web (`</>`) → Register** → verilen `firebaseConfig` değerlerini kopyala.
5. Proje kökünde `.env` oluştur:
   ```bash
   cp .env.example .env
   ```
   ve `VITE_FIREBASE_*` alanlarını doldur. Sonra dev sunucusunu yeniden başlat (`npm run dev`).
6. **Build → Firestore Database → Create database** (production mode). Kurallar — yalnızca kendi verisini
   okuyup yazabilsin:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/game_stats/{docId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
       match /users/{userId}/meta/{docId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```

`.env` yoksa veya eksikse uygulama yine çalışır; giriş düğmesi seni Ayarlar'daki kuruluma yönlendirir ve
ilerleme yalnızca bu tarayıcıda saklanır.

## Çalıştırma

```bash
cd foxudoku-web
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

Veriler giriş yapılmadıysa `localStorage`'da saklanır (`foxudoku-stats-v1`, `foxudoku-settings-v1`).
Google ile giriş yapılınca Firestore'a iki yönlü senkronize edilir. `.env.example` dosyasını `.env` olarak
kopyalayıp doldurmayı unutma — `.env` commit'lenmez.
