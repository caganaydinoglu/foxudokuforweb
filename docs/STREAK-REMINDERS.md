# Akşam Seri Hatırlatıcısı (Web Push)

Uygulama kapalıyken bile çalışan, kullanıcının seçtiği saatte "serin tehlikede"
bildirimi gönderen sistem.

> **Durum:** İstemci, service worker, Firestore kaydı, gönderici ve GitHub
> Actions zamanlayıcısı hazır. Gerçek Web Push teslimatı (201 + bildirim)
> yerelde doğrulandı. **Tek eksik:** `FIREBASE_SERVICE_ACCOUNT` secret'ı —
> aşağıdaki "Yapılması gereken tek şey" adımı.

## Nasıl çalışır?

```
┌──────────────────────────┐        ┌──────────────────────────────┐
│ FOXUDOKU (tarayıcı/PWA)  │        │ Firestore                    │
│                          │        │ push_subscriptions/{hash}    │
│ 1. Kullanıcı saati seçer │        │  - endpoint + anahtarlar     │
│ 2. İzin + push aboneliği ├───────▶│  - timezone, reminderTime    │
│ 3. Firestore'a yazar     │        │  - language, streak, freezes │
└──────────────────────────┘        │  - lastSuccessLocalDay       │
                                    └──────────────┬───────────────┘
                                                   │ okur
                                    ┌──────────────▼───────────────┐
                                    │ GitHub Actions (30 dk'da 1)  │
                                    │ scheduler/send-reminders.mjs │
                                    │  - yerel saati hesaplar      │
                                    │  - bugün oynanmadıysa        │
                                    │    web-push ile gönderir     │
                                    └──────────────┬───────────────┘
                                                   │ Web Push
                                    ┌──────────────▼───────────────┐
                                    │ Service Worker (push-handler)│
                                    │  - uygulama kapalıyken uyanır│
                                    │  - bildirimi gösterir        │
                                    └──────────────────────────────┘
```

- **Tarayıcı tarafı:** `src/store/push.ts`, `public/push-handler.js`,
  `src/config/push.ts`, `src/components/StreakReminderBanner.tsx`
- **Gönderici:** `scheduler/send-reminders.mjs`, `scheduler/reminder-logic.mjs`
- **Zamanlayıcı:** `.github/workflows/streak-reminders.yml`
- **Veri:** Firestore `push_subscriptions` koleksiyonu (kurallar:
  `firestore.rules`)

## Zaten hazır olanlar

- VAPID anahtar çifti üretildi (`.secrets/vapid-keys.json`, git'e girmez).
  Genel anahtar `src/config/push.ts` içinde.
- GitHub secret'ları `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
  ayarlandı.
- Firestore kuralları ve istemci kodu hazır.

## Yapılması gereken: service account + Firestore izni

Göndericinin Firestore'u okuyabilmesi için bir service account anahtarı gerekir.
Bu anahtar **hiçbir zaman** repoya eklenmez; yalnızca GitHub secret'ı olur.

1. [Firebase Console](https://console.firebase.google.com/project/foxudoku/settings/serviceaccounts/adminsdk)
   → ⚙️ **Project settings** → **Service accounts** → **Generate new private key**
2. İndirilen JSON dosyasını GitHub secret'ı olarak ekle:

   ```sh
   gh secret set FIREBASE_SERVICE_ACCOUNT < ~/Downloads/foxudoku-*.json
   ```

3. İndirilen dosyayı bilgisayarından sil.
4. **Firestore iznini ver.** Bu projede varsayılan
   `firebase-adminsdk-fbsvc@foxudoku.iam.gserviceaccount.com` hesabı
   Firestore'a erişemiyor (`PERMISSION_DENIED`). Düzeltmek için:
   [Google Cloud Console → IAM](https://console.cloud.google.com/iam-admin/iam?project=foxudoku)
   → **Grant access** → principal:
   `firebase-adminsdk-fbsvc@foxudoku.iam.gserviceaccount.com`
   → rol: **Cloud Datastore User** → **Save**.
   Rol birkaç dakikada yayılır; sonra workflow'u yeniden çalıştır.

> Admin SDK Firestore kurallarını **atlar**; bu hata `firestore.rules` ile
> ilgili değildir, Google Cloud IAM rolü eksiktir.

## Yayınlama

```sh
cd foxudoku-web
npm run build
firebase deploy --only firestore:rules,hosting --project foxudoku
```

## Açma ve test etme

1. Uygulamada **Ayarlar → Akşam Hatırlatıcısı**'nı aç.
2. Tarayıcı bildirim iznini ver.
3. Saati, bir sonraki 30 dakikalık dilime ayarla (ör. şu an 20:07 ise 20:30).
4. "Test bildirimi gönder" ile service worker'ın bildirim gösterebildiğini doğrula.
5. Gerçek push'u hemen denemek için workflow'u elle çalıştır:

   ```sh
   # Kuru çalışma (hiçbir şey göndermez)
   gh workflow run streak-reminders.yml -f dry_run=true

   # Tek bir aboneye gerçek gönderim (Firestore'daki belge kimliği ile)
   gh workflow run streak-reminders.yml -f only_doc=<belgeId> -f force=true

   # Sonucu izle
   gh run watch
   ```

   `force=true` zaman/seri kontrollerini atlar; yalnızca test için kullan.

   > `force=true` gerçek gönderim yapar ve o gün için `lastSentLocalDay`
   > alanını yazar. Aynı gün normal akışta ikinci bildirim gelmez; ertesi gün
   > seçilen saatte devam eder.

## Sorun giderme

### `PERMISSION_DENIED: Missing or insufficient permissions`

Service account doğru projede (`foxudoku`) ama Firestore rolü yok. Admin SDK
Firestore kurallarını atladığı için bu bir IAM sorunudur:

1. [IAM & Admin](https://console.cloud.google.com/iam-admin/iam?project=foxudoku)
   sayfasını aç.
2. `firebase-adminsdk-fbsvc@foxudoku.iam.gserviceaccount.com` satırını bul →
   kalem (**Edit principal**) → **Add another role** →
   **Cloud Datastore User** → **Save**.
3. Birkaç dakika bekle, sonra dry-run'ı yeniden çalıştır:

   ```sh
   gh workflow run streak-reminders.yml -f dry_run=true
   gh run list --workflow=streak-reminders.yml --limit 1
   gh run view --log
   ```

Workflow logunda `service account: ... (proje: foxudoku)` satırı hangi
hesabın kullanıldığını gösterir.

### Bildirim gelmiyor

- Ayarlar → Akşam Hatırlatıcısı açık mı, saat geçti mi?
- Seri en az 1 mi? Seri 0 ise gönderilmez.
- Bugün oynandıysa gönderilmez.
- iOS'ta uygulama Ana Ekrana eklenmiş mi (iOS 16.4+)?
- Abonelik belgesi `push_subscriptions` içinde `enabled: true` mı?
- GitHub Actions zamanlamaları gecikebilir; 15 dakika bekle.

## Ücretsiz kota

| Kaynak | Kullanım | Spark/Free sınırı |
| --- | --- | --- |
| Firestore okuma | 48 çalışma/gün × abone sayısı | 50.000/gün |
| Firestore yazma | Yalnızca gönderim + uygulama açılışı | 20.000/gün |
| GitHub Actions | ~1.440 dk/ay (30 dk'da bir) | Özel repoda 2.000 dk/ay |
| Hosting | Değişmedi | 10 GB / ~360 MB/gün |

> GitHub Actions dakikaları sıkışırsa `.github/workflows/streak-reminders.yml`
> içindeki cron'u saatlik yap: `0 * * * *` → ~720 dk/ay. Hatırlatma yine
> çalışır, sadece saat başına yuvarlanır.

## Sınırlar (dürüst liste)

- **Uygulama tamamen kapalıyken çalışır**, ancak gönderim GitHub Actions'a
  bağlıdır: zamanlamalar birkaç dakika (bazen 15+ dk) gecikebilir.
- **30 dakikalık dilim:** saat seçimi 30 dakikaya yuvarlanır.
- **iOS:** Bildirim yalnızca iOS 16.4+ ve uygulama **Ana Ekrana Eklendi** ise
  çalışır. Normal Safari sekmesinde çalışmaz.
- **Tarayıcı desteği:** Chrome, Edge, Firefox, Opera; Safari macOS 13+.
- **TTL 1 saat:** Cihaz çevrimdışıysa push servisi bildirimi 1 saat tutar.
- **Seri 0 ise gönderilmez:** Korunacak bir seri yoksa hatırlatıcı anlamsızdır.
- **Başka cihazda oynama:** Abonelik belgesi yalnızca uygulamanın açık olduğu
  cihazdan güncellenir. Nadir bir durumda gereksiz bildirim gelebilir.
- **Uygulama içi şerit:** Push'a ek olarak, seçilen saatten sonra oyun
  ekranında kapatılabilir bir uyarı da gösterilir (izin verilmese bile çalışır).
- **60 gün hareketsizlik:** GitHub, repoya 60 gün commit gelmezse zamanlanmış
  workflow'ları durdurur. Repoya küçük bir commit atınca yeniden etkinleşir.

## VAPID anahtarlarını yenileme

Anahtarlar kaybolursa veya sızdığını düşünürsen:

```sh
node -e "const wp=require('./scheduler/node_modules/web-push'); const k=wp.generateVAPIDKeys(); console.log(JSON.stringify(k,null,2))"
```

1. Yeni **publicKey**'i `src/config/push.ts` içine yaz.
2. `gh secret set VAPID_PUBLIC_KEY --body "<yeni publicKey>"`
3. `gh secret set VAPID_PRIVATE_KEY --body "<yeni privateKey>"`
4. Yeniden build + deploy et.

Eski abonelikler geçersiz olur; kullanıcıların hatırlatıcıyı kapatıp yeniden
açması gerekir.

## Yerelde çalıştırma

```sh
npm install --prefix scheduler

export FIREBASE_SERVICE_ACCOUNT="$(cat /yol/service-account.json)"
export VAPID_PUBLIC_KEY="$(node -p "require('./.secrets/vapid-keys.json').publicKey")"
export VAPID_PRIVATE_KEY="$(node -p "require('./.secrets/vapid-keys.json').privateKey")"
export VAPID_SUBJECT="mailto:aydinoglucagan@gmail.com"

DRY_RUN=1 node scheduler/send-reminders.mjs
```

## Güvenlik notu

`push_subscriptions` koleksiyonu, misafir oyuncuların da hatırlatıcı
kurabilmesi için kimlik doğrulaması istemez. Belge kimliği endpoint'in
SHA-256 özetidir; okuma tamamen kapalıdır. Kötüye kullanım Firestore kotasıyla
sınırlıdır. İleride gerekirse kimlik doğrulama veya App Check zorunlu
kılınabilir.
