# FOXUDOKU Design System — v1

> **Bu dosya nedir?** FOXUDOKU web uygulamasının (ve Android eşinin) tüm görsel dilini
> tek yerde tanımlayan, makine-okunabilir bir tasarım sistemi şartnamesidir.
> Amaç: aynı tasarım dilini **yeni uygulamalarda sıfırdan** birebir üretebilmek.
>
> **Kaynak (single source of truth):** `src/index.css` ve
> `src/store/settings.ts` (yollar FOXUDOKU web projesinin köküne göredir).
> Bu doküman o koddan **birebir çıkarılmıştır**; yorum/öneri olan yerler
> açıkça `[ÖNERİ]` olarak işaretlenmiştir. Sürümlenen kopya:
> `docs/DESIGN-SYSTEM.md`.

---

## 0. AI Ajanı İçin Okuma Protokolü (ZORUNLU)

Bir AI (veya geliştirici) bu sistemi yeni bir uygulamaya uygularken **şu sırayı izler**:

1. Bölüm 2'deki **token'ları** birebir kopyala. Renkleri/token'ları **asla elle tahmin etme veya "yakın bir ton" uydurma**.
2. Tema motorunu (Bölüm 3) kur: `<html data-color data-effective>` + `meta[name=theme-color]`.
3. Bileşenleri **sınıf adlarına ve token'lara bağlı kalarak** üret (Bölüm 4). Sabit hex/px yazma; **her zaman `var(--token)` kullan**.
4. Düzeni kur (Bölüm 5) ve hareketi uygula (Bölüm 6).
5. Erişilebilirlik (Bölüm 8), i18n/RTL (Bölüm 9) ve gizli hareketler (Bölüm 10) kurallarını uygula.
6. Bölüm 11'deki **YASAK listesine** uy — ihlaller "tasarım dili dışı" sayılır.
7. Bölüm 13'teki bootstrap kontrol listesi + AI istem şablonu ile başla.

**Anahtar kelimeler (RFC-2119 tarzı):**
`MUST / ZORUNLU` = ihlal edilemez · `SHOULD / ÖNERİLEN` = güçlü öneri ·
`MUST NOT / YASAK` = kesinlikle yapılmaz · `MAY / OPSİYONEL` = serbest.

**Değişmez değişken adları:** Token adları (`--primary`, `--surface`, …) **dondurulmuştur**.
Yeni bir uygulamada bile aynı adlar kullanılır; böylece bu dosya doğrudan çalışır.

---

## 1. Tasarım Kimliği (Principles)

1. **Tek renk, çok yüz.** Uygulamanın tüm kimliği tek bir `--primary` renginden türer.
   Kullanıcı rengi değiştirir; arayüz komple buna uyar. Hiçbir bileşen sabit marka rengi taşımaz.
2. **Koyu-öncelikli, çift modlu.** Hem `light` hem `dark` tam eşitlikte tasarlanır;
   varsayılan `DARK`'tır. `SYSTEM` modu işletim sistemini izler.
3. **"Ring" ile çerçeve, gölge ile derinlik.** Kartlar/butonlar renkli kenarlık yerine
   `box-shadow: inset 0 0 0 1px var(--border-soft)` (iç halka) kullanır. Yüzen öğeler
   büyük yumuşak gölgeyle (`0 16px 48px rgba(0,0,0,.45)`) yükselir.
4. **Şeffaf tonlar `color-mix` ile.** Vurgu yüzeyleri `color-mix(in srgb, var(--primary) X%, transparent)`
   ile üretilir; böylece renk değişince tonlar otomatik uyum sağlar.
5. **Tek sütun, mobil-öncelikli, ekrana oturan.** İçerik ortalanmış `maxw: 520px` sütunda akar;
   geniş ekranda yatay iki panoya genişler. Sayfa kaymaz (`scroll shifting` yasak).
6. **Dokunma-öncelikli.** Hedefler ≥ 40–64px yüksekliğinde, `active` durumunda hafif küçülür
   (`scale(.94–.98)`), haptik geri bildirim desteklenir.
7. **Hareket kısa ve amaçlı.** 100–400 ms, çoğunlukla `ease-out`. `prefers-reduced-motion` **ZORUNLU** saygı görür.
8. **Sıcak, oyuncu kişilik.** Maskot (tilki), konfeti kutlaması, yuvarlak köşeler (12–24px),
   kalın (800–900) başlıklar, geniş harf aralığı (`letter-spacing`) ile "marka" hissi.
9. **Metin = çeviri anahtarı.** Kullanıcıya görünen **hiçbir** metin sabit yazılmaz (bkz. Bölüm 9).

---

## 2. Design Tokens

### 2.1 Tema mimarisi (iki eksen)

Tema iki **bağımsız** eksene ayrılır ve `<html>` üstünde `data-*` ile uygulanır:

| Eksen | Attribute | Değerler | Anlam |
|---|---|---|---|
| Renk (hue) | `data-color` | `ORANGE` `CYAN` `EMERALD` `PURPLE` `GOLD` `ROSE` | Vurgu rengi ailesi |
| Mod (light/dark) | `data-effective` | `light` `dark` | Aydınlık/karanlık |

Kullanıcı `themeMode` olarak `SYSTEM | LIGHT | DARK` seçer; `SYSTEM` iken
`data-effective` işletim sistemi tercihinden (`prefers-color-scheme`) hesaplanır.

**Kural:** Bir renk değişkenini okumak için CSS seçicisi her zaman
`[data-effective='dark'][data-color='X']` biçiminde bileşebilir olmalıdır.

### 2.2 Normatif token bloğu (birebir kopyala)

```css
/* Sabit (moddan bağımsız) */
:root {
  --radius: 20px;   /* Genel köşe yarıçapı (kart/dialog tabanı) */
  --maxw: 520px;    /* Mobil içerik sütun genişliği */
}

/* ── Renk aileleri (moddan bağımsız): --primary her zaman iki modda da AYNI ── */
[data-color='ORANGE']  { --primary: #ff8c00; --primary-strong: #ff8c00; }
[data-color='CYAN']    { --primary: #00b8d4; --primary-strong: #00b8d4; }
[data-color='EMERALD'] { --primary: #00e676; --primary-strong: #00e676; }
[data-color='PURPLE']  { --primary: #a55eea; --primary-strong: #a55eea; }
[data-color='GOLD']    { --primary: #ffd60a; --primary-strong: #ffd60a; }
[data-color='ROSE']    { --primary: #ff5fa2; --primary-strong: #ff5fa2; }

/* ── Koyu mod ── */
[data-effective='dark'] {
  --bg: #000000;
  --surface: #141414;
  --surface-variant: #141414;
  --cell-alt: #212121;
  --on-bg: #ffffff;
  --on-surface: #ffffff;
  --on-surface-variant: #8a8a8a;
  --grid-line: #2c2c2c;
  --grid-box: #545454;
  --border-soft: #1e1e1e;
  --error: #ff3b30;
  --on-primary: #000000;
  --secondary-btn: #1f1f1f;
}
[data-effective='dark'][data-color='ORANGE']  { --primary-container: #4a2b09; --on-primary-container: #ff8c00; }
[data-effective='dark'][data-color='CYAN']    { --primary-container: #003d47; --on-primary-container: #00b8d4; }
[data-effective='dark'][data-color='EMERALD'] { --primary-container: #004d27; --on-primary-container: #00e676; }
[data-effective='dark'][data-color='PURPLE']  { --primary-container: #3b205e; --on-primary-container: #a55eea; }
[data-effective='dark'][data-color='GOLD']    { --primary-container: #4a3a08; --on-primary-container: #ffd60a; }
[data-effective='dark'][data-color='ROSE']    { --primary-container: #4d1030; --on-primary-container: #ff5fa2; }

/* ── Açık mod ── */
[data-effective='light'] {
  --bg: #f5f5f5;
  --surface: #ffffff;
  --surface-variant: #ffffff;
  --cell-alt: #ececec;
  --on-bg: #121212;
  --on-surface: #121212;
  --on-surface-variant: #757575;
  --grid-line: #e0e0e0;
  --grid-box: #a8a8a8;
  --border-soft: #e0e0e0;
  --error: #ff3b30;
  --on-primary: #ffffff;
  --secondary-btn: #efefef;
}
[data-effective='light'][data-color='ORANGE']  { --primary-container: #ffe0b2; --on-primary-container: #e06f00; }
[data-effective='light'][data-color='CYAN']    { --primary-container: #b2ebf2; --on-primary-container: #008ba3; }
[data-effective='light'][data-color='EMERALD'] { --primary-container: #b9f6ca; --on-primary-container: #00a152; }
[data-effective='light'][data-color='PURPLE']  { --primary-container: #e1bee7; --on-primary-container: #8e24aa; }
[data-effective='light'][data-color='GOLD']    { --primary-container: #fff3b0; --on-primary-container: #a97e00; }
[data-effective='light'][data-color='ROSE']    { --primary-container: #ffd3e3; --on-primary-container: #c2185b; }
```

### 2.3 Token sözlüğü (anlamları)

| Token | Rol | Kullanım kuralı |
|---|---|---|
| `--primary` / `--primary-strong` | Marka vurgu rengi | İkonlar, aktif durumlar, vurgu metni, `.btn` dolgusu |
| `--primary-container` | Vurgunun yumuşak zemini | Seçili/öne çıkan yüzey (chip, badge, summary) |
| `--on-primary-container` | `--primary-container` üstü metin | Sadece bu zemin üstünde |
| `--on-primary` | `--primary` dolgu üstü metin | Sadece `--primary` dolgu üstünde |
| `--bg` | Uygulama zemin rengi | `body`, `.app`, üst bar |
| `--surface` | Kart/panel zemini | Kart, buton, dialog, input |
| `--surface-variant` | `--surface` ile neredeyse aynı | Avatar zemini (küçük fark) |
| `--cell-alt` | Tahta satranç deseni | Sadece `--grid-line` bağlamında |
| `--on-bg` | `--bg` üstü ana metin | Gövde metni |
| `--on-surface` | `--surface` üstü ana metin | Kart başlıkları |
| `--on-surface-variant` | İkincil/soluk metin | Açıklamalar, etiketler |
| `--grid-line` | İnce çizgi/rehber | Tahta çizgileri, ayraçlar |
| `--grid-box` | Kalın blok çizgisi | Sudoku 3×3 blok kenarları |
| `--border-soft` | İç halka kenarlığı | `inset 0 0 0 1px` her yerde |
| `--error` | Hata/kayıp | Uyarı metni, yanlış hücre |
| `--secondary-btn` | Nötr buton zemini | Pasif switch/seg/duel-seg |

**Yasak:** `--bg` üstünde `--surface` metni (veya tersi) kullanma. Zemin ↔ metin eşleşmesi zorunlu:
`bg↔on-bg`, `surface↔on-surface`, `primary↔on-primary`, `primary-container↔on-primary-container`.

### 2.4 Çıkarımsal ölçekler `[ÖNERİ]`

Kaynak kod çoğunlukla çıplak değer kullanır. Yeni uygulamada tutarlılık için bu ölçeklere otur `[ÖNERİ]`.

```
/* Yarıçap */
--r-xs: 8px;    /* tooltip, QR kenarı */
--r-sm: 12px;   /* num-btn, btn, seg, input, pill-buton */
--r-md: 14px;   /* kart(alt), liste öğesi, duel-chip */
--r-lg: 16px;   /* card, action-btn, fox-bubble */
--r-xl: 20px;   /* --radius: dialog, duel-card, board-inner */
--r-2xl: 24px;  /* board dış çerçeve, summary */
--r-pill: 999px;/* chip, switch, badge-pill */

/* Boşluk (4'ün katları) */
--sp-1: 4px; --sp-2: 8px; --sp-3: 10px; --sp-4: 12px;
--sp-5: 16px; --sp-6: 20px; --sp-7: 24px; --sp-8: 28px; --sp-9: 32px;

/* Dokunma hedefleri */
--tap-sm: 40px;  /* icon-btn, num-btn min */
--tap-md: 48px;  /* .btn */
--tap-lg: 60px;  /* num-btn (mobil) */
--tap-xl: 64px;  /* action-btn */

/* Harf aralığı (marka) */
--ls-brand: 1px;   /* .brand */
--ls-title: 2px;   /* .page-title */
--ls-caps: 1.5px;  /* BÜYÜK ETİKETLER */
```

### 2.5 Makine-okunabilir token'ları (JSON)

AI/araç zinciri için düz veri. Değerler Bölüm 2.2 ile **aynı olmalıdır**.

```json
{
  "foxudoku.designSystem": "1.0",
  "radii": { "xs": 8, "sm": 12, "md": 14, "lg": 16, "xl": 20, "2xl": 24, "pill": 999 },
  "layout": { "maxWidthMobile": 520, "maxWidthDesktop": 1080, "desktopBreakpoint": 920, "legalBreakpoint": 720 },
  "fontStack": "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, Arial, sans-serif",
  "colors": {
    "hues": { "ORANGE": "#ff8c00", "CYAN": "#00b8d4", "EMERALD": "#00e676", "PURPLE": "#a55eea", "GOLD": "#ffd60a", "ROSE": "#ff5fa2" },
    "modes": {
      "dark": {
        "bg": "#000000", "surface": "#141414", "surfaceVariant": "#141414", "cellAlt": "#212121",
        "onBg": "#ffffff", "onSurface": "#ffffff", "onSurfaceVariant": "#8a8a8a",
        "gridLine": "#2c2c2c", "gridBox": "#545454", "borderSoft": "#1e1e1e",
        "error": "#ff3b30", "onPrimary": "#000000", "secondaryBtn": "#1f1f1f",
        "primaryContainer": { "ORANGE": "#4a2b09", "CYAN": "#003d47", "EMERALD": "#004d27", "PURPLE": "#3b205e", "GOLD": "#4a3a08", "ROSE": "#4d1030" },
        "onPrimaryContainer": { "ORANGE": "#ff8c00", "CYAN": "#00b8d4", "EMERALD": "#00e676", "PURPLE": "#a55eea", "GOLD": "#ffd60a", "ROSE": "#ff5fa2" }
      },
      "light": {
        "bg": "#f5f5f5", "surface": "#ffffff", "surfaceVariant": "#ffffff", "cellAlt": "#ececec",
        "onBg": "#121212", "onSurface": "#121212", "onSurfaceVariant": "#757575",
        "gridLine": "#e0e0e0", "gridBox": "#a8a8a8", "borderSoft": "#e0e0e0",
        "error": "#ff3b30", "onPrimary": "#ffffff", "secondaryBtn": "#efefef",
        "primaryContainer": { "ORANGE": "#ffe0b2", "CYAN": "#b2ebf2", "EMERALD": "#b9f6ca", "PURPLE": "#e1bee7", "GOLD": "#fff3b0", "ROSE": "#ffd3e3" },
        "onPrimaryContainer": { "ORANGE": "#e06f00", "CYAN": "#008ba3", "EMERALD": "#00a152", "PURPLE": "#8e24aa", "GOLD": "#a97e00", "ROSE": "#c2185b" }
      }
    }
  },
  "motion": { "fast": 120, "base": 160, "slow": 220, "hero": 320, "easing": "ease-out" },
  "themeMetaColor": { "dark": "#000000", "light": "#f5f5f5" }
}
```

### 2.6 Tipografi

- **Aile:** `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, Arial, sans-serif` (sistem yığını; web font yüklenmez).
- **Ağırlık dili:** Gövde `500–700`; başlık/vurgu `800–900`.
- **Rol tablosu:**

| Rol | Boyut | Ağırlık | Örnek sınıf |
|---|---|---|---|
| Marka | 18px | 900, ls 1px, `--primary` | `.brand` |
| Sayfa başlığı | 20px | 900, ls 2px, `--primary` | `.page-title` |
| Kart başlığı | ~16px | 700–800, `--on-bg` | `.card h3` |
| Gövde | 14px / 1.5 | 500 | `.card` |
| İkincil | 12px | 500–700, `--on-surface-variant` | açıklamalar |
| Mikro-etiket | 11px | 800, ls 1.5px, BÜYÜK HARF | `.duel-label` |
| Dev sayı | 34–104px | 900, `--primary` | `.score`, `.notfound-code` |

---

## 3. Tema Motoru (uygulama spec)

Her yeni uygulamada bu adımlar **aynen** uygulanır:

1. **Uygula:** `<html data-color="ORANGE" data-effective="dark">` (başlangıç).
2. **Mod hesabı:**
   ```
   effective = themeMode === 'DARK' ? 'dark'
             : themeMode === 'LIGHT' ? 'light'
             : (prefersDarkScheme ? 'dark' : 'light')
   ```
3. **Reaktiflik:** `prefers-color-scheme` değişimini dinle; `SYSTEM` modunda `data-effective`'i güncelle.
4. **Tarayıcı çubuğu:** `<meta name="theme-color">` → `dark: #000000`, `light: #f5f5f5`.
5. **Kalıcılık:** Ayarları `localStorage`'a yaz (bkz. anahtar adları) + "değişti" damgası (`updatedAt`) tut (bulut çakışma çözümü için).
6. **Kritik:** Tema **yalnızca** `data-*` attribute'ları ve CSS token'ları ile değişir.
   JS hiçbir zaman ham hex set etmez.

**Varsayılanlar:** `themeColor: 'ORANGE'`, `themeMode: 'DARK'`.

**Depolama anahtarları (isimlendirme kuralı `app-adı-vN`):**

| Anahtar | İçerik |
|---|---|
| `foxudoku-settings-v1` | `{ themeColor, themeMode, … }` |
| `foxudoku-settings-updated-v1` | Son ayar değişiminin `Date.now()` damgası |
| `foxudoku-wallet-v1` / `-updated-v1` | Kullanıcı verisi (coin, kilidi açılanlar) |
| `foxudoku-lang-v1` | Seçili dil kodu |
| `foxudoku-onboarded-v1` | Karşılama turu tamamlandı mı |

**Tema rengi kilidi (oyunlaştırma):** `GOLD` ve `ROSE` "kilitli" renklerdir;
ancak kilit açıldığında tema seçicisinde görünür. **Seçilebilir renk listesi
daima "kilitli olmayanlar"** olarak hesaplanır.

---

## 4. Bileşen Reçeteleri

> Tüm bileşenler **yalnızca token** kullanır. Aşağıdaki CSS, Bölüm 2.2 token'larıyla çalışır.

### 4.1 `.btn` — birincil buton
Dolgu `--primary`, metin `--on-primary`, `h:48px`, `r:12px`, ağırlık 800, tam genişlik, üst boşluk 16px.
Varyant `.btn.ghost`: şeffaf zemin + iç halka, metin `--on-surface`. `disabled` → `opacity:.6`.

### 4.2 `.card` — panel
Zemin `--surface`, `r:16px`, `p:16px`, metin `--on-surface-variant`,
çerçeve `inset 0 0 0 1px var(--border-soft)`. Başlık `.card h3` → `--on-bg`.
Vurgu `.card .hl` → `--primary` 800; hata `.card .bad-t` → `--error` 800.

### 4.3 Yuvarlak butonlar / ikonlar
`.icon-btn` 40×40 daire, metin `--primary`; hover zemin `--surface`. `.avatar` 32 daire.
Hover/aktif: küçük ölçek + gölge; `:active` → `transform: scale(.94)`.

### 4.4 Pill'ler (chip)
`.chip` yükseklik 36px, `r:pill`, zemin `--surface`, metin `--on-surface-variant`, iç halka.
Seçili `.chip.sel` → `--primary-container` / `--on-primary-container`, 800.
Yatay kaydırma: `.chip-row { overflow-x:auto }`.

### 4.5 Segment kontrol
`.seg` (ve düelloda `.duel-seg`): eşit bölünmüş butonlar `r:12px`,
pasif zemin `--secondary-btn`; aktif `.sel`/`.on` → `--primary-container`/`--on-primary-container`
(veya düelloda dolu `--primary`/`--on-primary`).

### 4.6 Switch (anahtar)
`.switch` 52×30 pill, pasif zemin `#3a3a3a`, aktif `--primary`;
topuz 24px beyaz, `left` 3px→25px, `transition .15s`. Küçük varyant `.switch.sm` 40×24 (topuz 18px).
**RTL:** topuz sağdan hizalanır (bkz. Bölüm 9).

### 4.7 Dialog / overlay
`.overlay` tam ekran `rgba(0,0,0,.6)`, `z:50`, ortalı. `.dialog` `--surface`, `r:20px`, `p:24px`,
`max-width:420px`, gölge `0 20px 60px rgba(0,0,0,.4)`, giriş animasyonu `pop .18s`.

### 4.8 İnput
Zemin `--bg`, metin `--on-bg`, iç halka, `r:14px`, odaklanınca belirgin (düelloda büyük harf + geniş harf aralığı).
Placeholder `--on-surface-variant`.

### 4.9 Tooltip (`.tip`)
`:hover`/`:focus-within` ile çıkar; zemin `--on-bg`, metin `--bg` (ters kontrast), 12px 700, `r:8px`, `translateY(-4px)→0`.

### 4.10 Rozet / durum kutuları
`.badge-pill` `--primary-container`; `.badge-pill.bad` → `color-mix(--error 15%)`.
İlerleme: `.progress` = `--secondary-btn` zemin + dolgu `--primary` (rozetizasyon: `r:pill`).

### 4.11 Renk seçici nokta
`.color-dot` 56px daire, seçili olan `border-color:#fff` + halka gölge. Kilitli renkler
`--secondary-btn` zemin + kilit ikonu (metin `--on-surface-variant`). Tıklama: kilitli → mağazaya yönlendir.

### 4.12 Spinner & yükleme
`.spinner` 36px daire, `border:3px solid --border-soft`, üst `--primary`, `spin .8s linear infinite`.

**Bileşen sınıf envanteri (yeniden kullanılabilir):**
`btn`(+`ghost`) · `card` · `chip`(+`sel`) · `seg` · `switch`(+`sm`,`on`) · `overlay`/`dialog` ·
`tip` · `badge-pill`(+`bad`) · `color-dot`(+`sel`) · `spinner` · `num-btn` · `action-btn`(+`primary`) ·
`streak-pill` · `icon-btn` · `avatar`(+`google-avatar`) · `coin-pill` · `buy-btn` · `bar`/`baseline` (grafik).

---

## 5. Düzen (Layout)

- **Kök:** `#root` tam yükseklik, `display:flex; justify-content:center`.
- **Sütun:** `.app { width:100%; max-width:var(--maxw); min-height:100dvh; display:flex; flex-direction:column }`.
- **Güvenli alanlar:** üstte `padding-top: max(12px, env(safe-area-inset-top))`; altta `.app { padding-bottom: env(safe-area-inset-bottom) }`.
- **Üst bar:** `.topbar` `position:sticky; top:0; z-index:5; background:var(--bg)`.
- **Atmosfer:** `body::before` sabit, `pointer-events:none`, tepe `radial-gradient(640px 420px at 50% -100px, color-mix(--primary 12%), transparent 70%)`.
- **Kırılım noktaları:**
  | Genişlik | Etki |
  |---|---|
  | `≤480px` | `.brand-text` gizlenir, üst bar daralır |
  | `≥720px` | Yasal sayfa sekmeleri yan sütuna geçer |
  | `≥920px` | `.app max-width:1080px`; oyun yatay düzen (tahta + 300px kontrol); ayarlar 2 sütun; admin yan menü |
  | `min-height:700px` | Oyun düzeni dikeyde ortalanır |
  | `max-height:820px` + landscape | Tüm boşluklar sıkıştırılır; sayfa kaymaz |
- **Kural:** Hiçbir sayfa yatay kaydırmamalı. Uzun içerik kendi bölgesinde `overflow-y:auto` (tahta/panel sabit kalır).

---

## 6. Hareket (Motion)

**Süre/easing:** etkileşim `100–160ms ease-out`; giriş `180–280ms ease-out`; kahraman (konfeti/geri sayım) `~320–800ms`.
**Geçiş özellikleri:** ağırlıklı `transform`, `opacity`, `filter`, `background`, `box-shadow`, `width` (ilerleme).

**Standart keyframe'ler (isimleri koru):**

```
pop         : scale(.94)→1, opacity 0→1         (dialog, baloncuk)  .18–.20s
pageIn      : opacity 0→1, translateY(10px→0)   (sayfa girişi)       .22s
cellIn      : opacity 0→1, scale(.5→1)          (tahta dağıtımı)     .28s
numPop      : scale(.3→1.25→1)                  (sayı yerleşimi)     .18s
cellShake   : translateX 0,-5,5,-3,3,0          (yanlış hücre)       .32s
flick       : scale/rotate mikro                (ateş ikonu)         1.8s loop
countPop    : scale(.4→1.15→1)                  (geri sayım)         .8s
spin        : rotate 0→360                      (spinner)            .8s/.1s linear
coop-toast-in : translate(-50%,8px→0), opacity  (toast)              .18s
notfound-*  : wobble / bob / entrance           (404)                sürekli/`.35s`
```

**Etkileşim hareket dili:**
- Dokunma: `:active { transform: scale(.94–.98) }`.
- Hover (masaüstü): hafif büyüme/parlaklık — `.fox-btn` `scale(1.12) rotate(-4deg)`, `.num-btn` `brightness(1.15)`.
- Açık modda hover parlaklığı **azalır** (`brightness(0.94)`), koyu modda **artar** (`1.3`).
- Kutlama: kazanınca konfeti (`--primary` + beyaz), tahta `won` durumunda `--primary` çift halka + dış parıltı.

**ZORUNLU — hareket azaltma:**
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
```

---

## 7. Etkileşim ve Geri Bildirim

- **Titreşim (haptik):** destekleyen cihazlarda dokunuş/başarı/hata için `navigator.vibrate` (ayarlardan kapatılabilir).
- **Ses/ortam:** isteğe bağlı ortam sesleri (yağmur, ateş, kafe); ses düzeyi varsayılan ~0.1, aralık `0.02–0.35`.
- **Durum bantları:** `.offline-bar` (çevrimdışı) ve `.update-bar` (yeni sürüm hazır) üstte, tam genişlik, `color-mix(--primary 18%)` zeminli.
- **Bağlantı/hata:** sessizce başarısız olacak işlemler (kalp atışı, imleç) **kullanıcıyı kesmemeli**; kritik işlemler (oda kur/katıl) açık hata mesajı gösterir.
- **Klavye:** Sayılar 1–9 giriş; `Backspace/Delete/0` sil; `U` geri al; `H` ipucu; oklar gezinme; `Enter` onay. Girdi alanlarında kısayollar **devre dışı** (bkz. Bölüm 10).

---

## 8. Erişilebilirlik (ZORUNLU)

1. **Kontrast:** metin/zemin eşleşmeleri yukarıdaki token çiftlerine uymalı. `--on-surface-variant` **asla** ana metin için kullanılmaz.
2. **Dokunma hedefi ≥ 40px** (tercihen 48px+).
3. **Odak:** etkileşimli öğelerde `:focus-within`/`:focus` görünür olmalı (`.tip:focus-within` örneği gibi).
4. **`prefers-reduced-motion`** saygı görür (Bölüm 6).
5. **Semantik:** ikon-only butonlarda `aria-label`; dekoratif görsellerde `alt=""`/`aria-hidden`.
6. **Renk tek başına anlam taşımaz:** hata hem renk (`--error`) hem ikon/metinle belirtilir.
7. **Dil/yön:** `html[lang]` doğru; RTL'de `dir="rtl"` (Bölüm 9).

---

## 9. i18n ve RTL Kuralları (ZORUNLU)

1. **Sabit metin YASAK.** Her kullanıcı metni çeviri anahtarıdır (`t('alan.anahtar')`).
2. **Anahtar dosyası kaynağı:** bir temel dil (ör. `tr`) şemadır; tüm diller **aynı anahtar kümesine** sahip olmalıdır. Otomatik kontrol: eksik/fazla/boş/değişken-uyumsuzluk = 0.
3. **İsimlendirme:** `ekran.öğe` (örn. `settings.themeColorTitle`, `legal.privacy.p1`).
4. **Değişkenler:** `{{count}}` gibi interpolation; tüm dillerde aynı değişkenler bulunmalı.
5. **Çoğul:** dil-bağımsız güvenli ol; mümkünse sayaç/jargon göstermekten kaçın (yerine tam cümle).
6. **Tembel yükleme:** yalnızca temel dil pakete gömülür; diğerleri gerektiğinde yüklenir.
7. **RTL (`ar`, `he`, `fa`, `ur`):** `<html dir="rtl">`. Yönlü öğeler düzeltilir:
   ```css
   [dir="rtl"] .switch::after { left:auto; right:3px; }
   [dir="rtl"] .switch.on::after { left:auto; right:25px; }
   [dir="rtl"] .owned-pill { margin-left:0; margin-right:6px; }
   [dir="rtl"] .board, [dir="rtl"] .pad2 { direction: ltr; } /* Sudoku yönü asla değişmez */
   ```
8. **Desteklenen diller (14):** tr, en, de, es, fr, it, pt, ru, ar, zh, ja, ko, nl, pl.

---

## 10. Gizli Hareketler (Easter Eggs)

Aynı desen: bir tuşa **1.5 saniye içinde 3 kez** basmak. Hepsi oyun ekranında (`GameScreen`) çalışır.

| Tuş | Etki | Kural |
|---|---|---|
| `F` ×3 | **Odak modu**: yalnızca tahta tam ekran; tüm diğer UI render edilmez. Tekrar → normal. | `focus-container`: `position:fixed; inset:0; z-index:1000; background:var(--bg)`. Tahta `width/height: min(92vmin, 640px)`. |
| `T` ×3 | **Tema modu** açık ↔ karanlık geçişi. | Ekranda görünen `data-effective`'in tersine geçer (`SYSTEM`'de de doğru). Ayarlarla aynı kalıcılık/senkron. |
| `R` ×3 | **Tema rengi** erişilebilir renkler arasında sırayla döner. | Sıra: `ORANGE→CYAN→EMERALD→PURPLE→GOLD→ROSE→(başa)`. Kilitli renkler **atlanır**. |

**Zorunlu koruma kuralları (tüm gizli hareketler için):**
- `Ctrl`/`Cmd`/`Alt` basılıyken çalışmaz.
- Girdi alanındayken (`INPUT`/`TEXTAREA`/`SELECT`/`contentEditable`) çalışmaz:
  ```ts
  function isTypingTarget(el: EventTarget | null): boolean {
    if (!(el instanceof HTMLElement)) return false
    return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
  }
  ```
- Sayaç/timer, sayaç 0'lanınca veya bileşen sökülünce temizlenir.

---

## 11. YASAK Listesi (tasarım dili ihlalleri)

- ❌ Sabit hex/rgb renk yazmak (token yerine). Örn. `color:#ff8c00` **yasak**; `color:var(--primary)` **zorunlu**.
- ❌ Ham metin dizesi (çeviri anahtarı yerine). Örn. `"Ayarlar"` **yasak**.
- ❌ Renkli kenarlık (`border:1px solid …`). Yerine iç halka: `box-shadow: inset 0 0 0 1px var(--border-soft)`.
- ❌ Aynı zeminde eşleşmeyen metin token'ı (`--surface` üstünde `--on-bg` gibi).
- ❌ `--primary` dolgu üstünde `--on-primary` dışında metin.
- ❌ Animasyon süresini `400ms` üstüne çıkarmak (kahraman kutlama hariç).
- ❌ `prefers-reduced-motion` bloğunu atlamak.
- ❌ Sudoku tahtası/sayı tuşlarını RTL'de ters çevirmek.
- ❌ Yatay sayfa kaydırması üretmek.
- ❌ Kilitli tema rengini seçici mantığına dahil etmek.
- ❌ Yeni token adı uydurmak (dondurulmuş adlar kullanılır).

---

## 12. Referans (kaynak dosyalar)

| Konu | Dosya |
|---|---|
| Tüm stil/token/bileşen | `src/index.css` |
| Ayarlar & tema tipleri | `src/store/settings.ts` |
| Tema uygulama (data-*, meta) | `src/App.tsx` |
| Tema seçici UI | `src/screens/SettingsScreen.tsx` |
| Oyun ekranı & easter egg'ler | `src/screens/GameScreen.tsx` |
| i18n motoru & diller | `src/i18n/` |
| Cüzdan/veri depolama | `src/store/wallet.ts` |

---

## 13. Yeni Uygulama Bootstrap (kontrol listesi)

Yeni projede bu sistemi kurarken sırayla işaretle:

- [ ] Bölüm 2.2 token bloğunu `:root`/`[data-*]` olarak ekle.
- [ ] `body` temel stilini kur (bg, renk, font yığını, `-webkit-tap-highlight-color: transparent`).
- [ ] `body::before` tepe ışımasını ekle.
- [ ] `#root`/`.app` sütun düzenini + güvenli alanları kur.
- [ ] Tema motoru (Bölüm 3): `data-color`+`data-effective`, `meta theme-color`, sistem dinleyicisi, `localStorage` kalıcılığı.
- [ ] `prefers-reduced-motion` bloğunu ekle.
- [ ] En az şu bileşenleri token'larla üret: `.btn`, `.card`, `.chip`, `.seg`, `.switch`, `.dialog/.overlay`, `.spinner`.
- [ ] Üst bar + `sticky` + `.page-enter` giriş animasyonu.
- [ ] i18n iskeleti (temel dil + çeviri anahtarları) ve RTL blokları.
- [ ] Klavye kısayolları + gizli hareketler için `isTypingTarget` koruması.
- [ ] Bölüm 11 YASAK listesine karşı denetim.

### 13.1 AI istem şablonu (kopyala-yapıştır)

> Aşağıdaki istem, yeni bir uygulamayı bu tasarım diliyle üretmek için bir AI'ya verilir.
> `{UYGULAMA}` ve `{EKRANLAR}` yer tutucularını doldur.

```
Sen kıdemli bir UI mühendisisin. "{UYGULAMA}" adlı yeni bir web uygulaması
kuracaksın. Tasarım dili olarak FOXUDOKU Design System v1'i BİREBİR kullan.

ZORUNLU KURALLAR:
1. Renk/ölçü/hareket için SADECE docs/DESIGN-SYSTEM.md Bölüm 2'deki token'ları kullan.
   Sabit hex/px YASAK. Örnek: color: var(--primary); box-shadow: inset 0 0 0 1px var(--border-soft).
2. Tema: <html data-color="ORANGE" data-effective="dark">; mod SYSTEM|LIGHT|DARK
   (SYSTEM → prefers-color-scheme). <meta name="theme-color">: dark #000000 / light #f5f5f5.
3. Zemin↔metin eşleşmesi zorunlu: bg↔on-bg, surface↔on-surface,
   primary↔on-primary, primary-container↔on-primary-container.
4. Kart/buton kenarlığı = iç halka (inset box-shadow). Renkli border YASAK.
5. Köşe yarıçapları ve hedef yükseklikleri Bölüm 2.4 ölçeğinden seç.
6. Hareket 100–280ms ease-out; prefers-reduced-motion bloğunu ekle.
7. Kullanıcıya görünen HİÇBİR sabit metin yok; hepsi t('alan.anahtar') ile.
   RTL ([dir=rtl]) düzeltmelerini ekle.
8. Klavye kısayolları ve gizli hareketler için isTypingTarget koruması kullan.

Kurulacak ekranlar: {EKRANLAR}

Çıktı: dosya dosya, tam çalışır kod. Önce token/theme katmanı, sonra bileşenler,
sonra ekranlar. Her bileşende hangi token'ı neden kullandığını bir yorumla belirt.
Bitince Bölüm 11 YASAK listesine göre kendi kodunu denetle ve ihlalleri düzelt.
```

---

### Sürüm notu
- **v1** — FOXUDOKU web (`foxudoku-web`) kodundan çıkarıldı: token'lar, bileşenler, düzen, hareket, i18n/RTL, easter egg'ler.
- Renk paletleri Android eşiyle (`Color.kt`) hizalıdır.
- Token adları **dondurulmuştur**; değiştirmek geriye dönük uyumluluğu bozar.
