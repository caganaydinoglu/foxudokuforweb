// ─────────────────────────────────────────────────────────────────────────────
// YASAL BİLGİLER diyalogu — Ayarlar → Puanlama sistemi'nin altında açılır.
//
// NOT: Metinler şimdilik yalnızca Türkçe'dir (geliştirici aracı değil, ama
// henüz 14 dile çevrilmedi). Diğer dillerde Türkçe gösterilir; i18n anahtarı
// eklendiğinde dil desteği tamamlanır. İçerik gerçek bir sitenin yasal
// sayfalarına benzer şekilde düzenlenmiştir.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react'
import { Scale, Shield, FileText, Cookie, Mail } from 'lucide-react'

type Tab = 'privacy' | 'terms' | 'disclaimer' | 'cookies' | 'contact'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'privacy', label: 'Gizlilik', icon: <Shield size={14} /> },
  { id: 'terms', label: 'Kullanım Şartları', icon: <FileText size={14} /> },
  { id: 'disclaimer', label: 'Sorumluluk Reddi', icon: <Scale size={14} /> },
  { id: 'cookies', label: 'Çerezler', icon: <Cookie size={14} /> },
  { id: 'contact', label: 'İletişim', icon: <Mail size={14} /> },
]

export function LegalDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('privacy')

  return (
    <div className="overlay">
      <div className="dialog" style={{ maxWidth: 560, width: '92vw', maxHeight: '86vh', display: 'flex', flexDirection: 'column' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
          <Scale size={20} color="var(--primary)" /> Yasal Bilgiler
        </h2>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0 10px', flex: 'none' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'btn' : 'btn ghost'}
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => setTab(t.id)}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', paddingRight: 4, fontSize: 13, lineHeight: 1.55, color: 'var(--on-surface)' }}>
          {tab === 'privacy' && <Privacy />}
          {tab === 'terms' && <Terms />}
          {tab === 'disclaimer' && <Disclaimer />}
          {tab === 'cookies' && <Cookies />}
          {tab === 'contact' && <Contact />}
        </div>
        <div className="btn-row" style={{ width: '100%', marginTop: 12, flex: 'none' }}>
          <button className="btn" onClick={onClose}>Kapat</button>
        </div>
      </div>
    </div>
  )
}

function H({ children }: { children: React.ReactNode }) {
  return <h4 style={{ margin: '12px 0 4px', color: 'var(--primary)' }}>{children}</h4>
}
function P({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <p style={{ margin: '6px 0', ...style }}>{children}</p>
}

function Privacy() {
  return (
    <>
      <H>1. Toplanan veriler</H>
      <P>Foxudoku ("Uygulama"), oyun deneyimini sunmak için aşağıdaki verileri işler:</P>
      <P>• Oyun istatistikleri (çözülen bulmacalar, süre, puan, hata sayısı, seri).</P>
      <P>• Cüzdan bilgisi (tilki parası, satın alınan temalar/aksesuarlar).</P>
      <P>• Ayarlar (tema rengi, ses seviyesi, titreşim tercihi).</P>
      <P>• Google hesabınızla giriş yaptıysanız: görünen ad, e-posta adresi ve profil fotoğrafı (yalnızca oturum açma ve bulut senkronu için).</P>
      <H>2. Verilerin saklanması</H>
      <P>Verileriniz cihazınızda (localStorage) ve — giriş yaptıysanız — Google Firebase (Firestore) üzerinde, yalnızca size ait belgelerde saklanır. Başka kullanıcılar verilerinize erişemez.</P>
      <H>3. Üçüncü taraf hizmetler</H>
      <P>Uygulama Google Firebase (Authentication, Firestore, Hosting) ve Google Sign-In kullanır. Bu hizmetlerin kendi gizlilik politikaları geçerlidir.</P>
      <H>4. Veri paylaşımı</H>
      <P>Verileriniz satılmaz, kiralanmaz veya reklam amaçlı üçüncü taraflarla paylaşılmaz. Düello/ortak çözüm odalarında yalnızca oda kodu ve oyun içi hamleler geçici olarak paylaşılır.</P>
      <H>5. Haklarınız</H>
      <P>Verilerinizi Ayarlar → "İlerlemeyi sil" ile yerel olarak, hesabınızı silmek içinse bizimle iletişime geçerek silebilirsiniz.</P>
      <H>6. Çocuklar</H>
      <P>Uygulama 13 yaşın altındaki çocuklara yönelik değildir.</P>
      <H>7. Değişiklikler</H>
      <P>Bu politika güncellenebilir; güncel sürüm her zaman bu sayfada yayımlanır.</P>
    </>
  )
}

function Terms() {
  return (
    <>
      <H>1. Kabul</H>
      <P>Foxudoku'yu kullanarak bu kullanım şartlarını kabul etmiş olursunuz.</P>
      <H>2. Hesap</H>
      <P>Google ile giriş yaparak oluşturduğunuz hesap sizin sorumluluğunuzdadır. Hesabınızın güvenliğini korumak sizin görevinizdir.</P>
      <H>3. Kabul edilebilir kullanım</H>
      <P>Uygulamayı hile, bot veya otomatik araçlarla manipüle etmek; başkalarının deneyimini bozmak; tersine mühendislik yaparak oyun ekonomisini suistimal etmek yasaktır.</P>
      <H>4. Oyun içi para birimi</H>
      <P>Tilki parası yalnızca uygulama içi kozmetik öğeler için kullanılır; gerçek para ile satın alınamaz veya nakde çevrilemez.</P>
      <H>5. Hizmet kesintisi</H>
      <P>Uygulama "olduğu gibi" sunulur; kesintisiz veya hatasız çalışma garantisi verilmez. Bakım veya güncellemeler nedeniyle geçici erişim kısıtları olabilir.</P>
      <H>6. Fikri mülkiyet</H>
      <P>Foxudoku adı, logosu, tasarımı ve kaynak kodu geliştiriciye aittir. İzinsiz kopyalama, dağıtım veya ticari kullanım yasaktır.</P>
      <H>7. Hesap sonlandırma</H>
      <P>Kuralları ihlal eden hesaplar önceden bildirim yapılmaksızın askıya alınabilir veya silinebilir.</P>
    </>
  )
}

function Disclaimer() {
  return (
    <>
      <H>Sorumluluk Reddi</H>
      <P>Foxudoku eğlence amaçlı bir bulmaca uygulamasıdır. Uygulamanın kullanımından doğabilecek doğrudan veya dolaylı zararlardan (veri kaybı, cihaz arızası, vb.) geliştirici sorumlu tutulamaz.</P>
      <P>Oyun içi puanlar, sıralamalar ve başarılar yalnızca uygulama içi motivasyon amaçlıdır; herhangi bir maddi değer taşımaz.</P>
      <P>Uygulama üçüncü taraf hizmetlere (Firebase, Google) bağlıdır; bu hizmetlerdeki kesintilerden geliştirici sorumlu değildir.</P>
    </>
  )
}

function Cookies() {
  return (
    <>
      <H>Çerez Politikası</H>
      <P>Uygulama çerez yerine tarayıcı yerel depolaması (localStorage) kullanır. Saklanan veriler:</P>
      <P>• Oturum ve tercih bilgileri (dil, tema, ses, titreşim).</P>
      <P>• Oyun ilerlemesi ve istatistikler (giriş yapılmadıysa yalnızca bu cihazda).</P>
      <P>• Gizli test girişi için hiçbir çerez kullanılmaz.</P>
      <P>Tarayıcınızın depolama ayarlarından bu verileri silebilirsiniz; bu durumda ilerlemeniz sıfırlanır.</P>
    </>
  )
}

function Contact() {
  return (
    <>
      <H>İletişim</H>
      <P>Sorular, hata bildirimleri, veri silme talepleri veya yasal konular için:</P>
      <P style={{ fontWeight: 700 }}>cagandev@icloud.com</P>
      <P>En kısa sürede dönüş yapılacaktır.</P>
      <P style={{ marginTop: 12, fontSize: 11, color: 'var(--on-surface-variant)' }}>
        Son güncelleme: 2026
      </P>
    </>
  )
}
