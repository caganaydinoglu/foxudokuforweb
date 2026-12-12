# FOXUDOKU Web

Android uygulaması `foxudokuforandroid`'in React + Vite web portu.

## Özellikler (Android ile birebir)

- 🎲 Rastgele **6x6 (2x3 kutu)** / **9x9** tahta + **KOLAY / ORTA / ZOR** (web'de seçimli, varsayılan rastgele)
- ⏱ Süre sayacı, ❌ 3 hata = kayıp, 💡 3 ipucu, ↺ geri al, ⌫ sil
- 🏆 Skor formülü: `Taban - Zaman*2 - İpucu*15` (min 100), kaybetme eksi puanları aynı
- 🏅 Rozetler: Hızlı Zekâ, Kusursuz Seçim, Sudoku Ustası, Tamamlandı, 3/7/30 günlük seri, Başarısız
- 🔥 Günlük seri + en yüksek seri, son 7 gün grafik, oyun geçmişi (localStorage)
- 🎨 Tema renkleri: Turuncu / Camgöbeği / Zümrüt / Mor + Açık / Karanlık / Sistem (varsayılan AMOLED siyah + tilki turuncusu)
- ⚙️ Rahatlama modu (süreyi gizle), Hardcore (hatayı gizle), Titreşim (`navigator.vibrate`)
- ⌨️ Klavye: `1-9` yaz, `oklar` seç, `⌫` sil, `U` geri al, `H` ipucu
- ⚔️ **Düello** (oda kodu/link, aynı bulmaca, erken bitiren kazanır, çok turlu rövanş) — izole modül, bkz. aşağısı
- 🤝 **Ortak çözüm (co-op)** (oda kodu/link, aynı bulmacayı iki kişi birlikte çözer; ortak hata/ipucu/süre/puan, her oyuncunun kendi rengi, çatışma çözümü) — izole modül, bkz. `src/coop/`
- 🌍 **14 dil + RTL** (tr, en, de, es, fr, it, pt, ru, ar, zh, ja, ko, nl, pl) — i18next, Arapça RTL destekli
- 🦊 **Tilki giydirme** (şapka, gözlük, atkı aksesuarları) — orijinal çizim korunur, aksesuarlar katman
- 🛠 **Yönetim paneli** (PIN kapılı, admin e-posta ile yetkilendirme)
- ⚖️ **Yasal bilgiler sayfası** (gizlilik, kullanım şartları, sorumluluk reddi, çerezler, iletişim)
- 🧪 **`npm test`** (vitest, 187 test)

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
- `firebase.json` hazır (`.firebaserc` repoda yok; deploy'da `--project foxudoku` bayrağı kullan veya `firebase use --add` ile oluştur). İleride `npm run build && firebase deploy --only hosting --project foxudoku` ile yayınlayabilirsin.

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
cd foxudokuforweb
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

## Düello modu (izole modül)

Aynı bulmacayı iki cihazda yarışarak çözme. Anasayfadaki **DÜELLO** tuşuyla girilir; oyun/kontroller
ekranına hiç dokunmaz. Aynı odada **birden çok tur** oynanabilir.

- Tüm kod tek klasörde: `src/duel/` (`room.ts` = oda API'si, `useDuelGame.ts` = oyun motoru, `DuelScreen.tsx` = arayüz).
- Anasayfa bağlantıları: `GameScreen`'deki tek tuş, `App.tsx`'teki tek `lazy()` satırı + `'duel'` rotası +
  `onDuelStat` köprüsü, `index.css` sonundaki `.duel-*` blokları, `firestore.rules` içindeki `rooms/{code}` bloğu.
- **Kaldırmak için:** `src/duel/` klasörünü sil, `GameScreen`'deki düello tuşunu, `App.tsx`'teki `duel`
  satırlarını (lazy import, rota, `handleDuelStat`) ve `index.css`'teki düello bloğunu kaldır (kurallar bloğu
  kalabilir, zararsızdır).

Nasıl çalışır:

- Oda `rooms/{4 haneli kod}` belgesinde tutulur: `status` (waiting/playing/finished), `seed`, boyut, zorluk,
  `round` (tur no), `results` (tur sonuçları), `rematch`/`rematchRejected` (rövanş isteği), `host`/`guest`
  (kalp atışı + ilerleme + hata sayısı), `hostFinish`/`guestFinish`.
- **Aynı bulmaca:** üretici tohumlanabilir hale getirildi (`generateSudoku(size, diff, seed)`). İki cihaz aynı
  tohumdan birebir aynı tahtayı ve çözümü üretir. Anasayfa tohum vermez → eski rastgele davranış aynen sürer.
- **Adil başlangıç:** iki taraf da odada olunca oyun başlar, iki cihazda 3-2-1 geri sayım olur. Kurucu
  çevrimdışıysa misafir de başlatabilir.
- **Kazanan:** bitiş saatleri **sunucu zaman damgasıyla** (`serverTimestamp`) yazılır → telefon saatleri farklı
  olsa da erken bitiren doğru belirlenir. Çözen kaybedeni yener; 3 hata yapan kaybeder; iki taraf da bitiremezse
  berabere. Rakip 30 sn sessiz kalırsa hükmen kazanılır (kalp atışı temelli).
- **Tur skoru:** sonuç kesinleşince iki cihaz da aynı değeri `results.{tur}` alanına yazar (idempotent).
  Ekranda `TUR n` ve `SEN x – y RAKİP` görünür.
- **Çok turlu akış:** tur bitince **RÖVANŞ İSTE** ile karşı tarafa istek gider; o taraf **KABUL ET** derse
  aynı odada yeni tohumla yeni tur açılır ve iki cihazda aynı anda geri sayım başlar. İstek 60 sn'de
  zaman aşımına uğrar, **REDDET** ile iptal edilir. Kaç tur istenirse aynı oda açık kalır.
- **Rakip ilerlemesi:** doldurulan hücre sayısı (verilenler hariç) ve **rakip hata sayısı** canlı akar
  (hata anında, dolu hücre 2 sn'de bir — yazma trafiğini şişirmemek için).
- **Geçmişe yazılır:** her tur `game_stats`e `mode: 'duel'`, `opponent`, `duelResult`, `duelRound` alanlarıyla
  kaydedilir (Android ile aynı koleksiyon). **Çözerek** kazanılan tur normal puanı alır ve **seriye sayılır**;
  rakibin hata yapması/ayrılmasıyla kazanılan tur `Hükmen` (0 puan, seri sayılmaz), kayıp `Başarısız`
  (0 puan), beraberlik `Berabere` olarak yazılır. Tilki parası yalnızca çözerek kazanınca verilir.
- Geçmiş İstatistikler ekranında ayrı **Düello Karnesi** bölümü vardır (galibiyet/yenilgi/berabere, en hızlı
  çözüm, en yüksek puan, son düellolar); hiç düello yoksa görünmez.
- Düello Google girişi ister (eşleşme `uid` ile yapılır).

Test koşum takımı (üretim derlemesine girmez): `duel-harness/` + `vite.duel-harness.config.ts`, sahte Firestore
ile iki sanal cihazı aynı sayfada çalıştırır.
`npx vite --config vite.duel-harness.config.ts` → `http://localhost:5199/`.

Bilinen sınır: bulmacanın çözümü cihazda olduğu için hile teknik olarak mümkündür (kabul edildi). Oda
belgeleri kendiliğinden silinmez; kurucu bekleyen odadan ayrılırsa oda silinir.

