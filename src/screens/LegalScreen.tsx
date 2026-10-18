// ─────────────────────────────────────────────────────────────────────────────
// YASAL BİLGİLER ekranı — Ayarlar → "Yasal bilgiler" butonundan açılır.
// Tam ekran sayfa (popup değil): geniş görünümde sekmeler sol sütunda,
// içerik sağda (gerçek bir sitenin yasal sayfası gibi). Dar ekranda
// sekmeler üstte (dikey) kalır.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type Tab = 'privacy' | 'terms' | 'disclaimer' | 'cookies' | 'contact'

const TABS: { id: Tab; label: string }[] = [
  { id: 'privacy', label: 'Gizlilik' },
  { id: 'terms', label: 'Kullanım Şartları' },
  { id: 'disclaimer', label: 'Sorumluluk Reddi' },
  { id: 'cookies', label: 'Çerezler' },
  { id: 'contact', label: 'İletişim' },
]

export function LegalScreen({ onNav }: { onNav: (n: any) => void }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('privacy')

  return (
    <div className="legal-page">
      <header className="legal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, maxWidth: 1080, margin: '0 auto', width: '100%' }}>
          <button className="icon-btn" onClick={() => onNav('settings')} title={t('common.back')}>
            <ArrowLeft size={20} />
          </button>
          <div>
            <div style={{ color: 'var(--primary)', fontWeight: 800, fontSize: 18 }}>FOXUDOKU</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--on-surface-variant)' }}>Yasal Bilgiler</div>
          </div>
        </div>
      </header>

      <div className="legal-body">
        <nav className="legal-tabs">
          {TABS.map((tt) => (
            <button
              key={tt.id}
              className={tab === tt.id ? 'legal-tab active' : 'legal-tab'}
              onClick={() => setTab(tt.id)}
            >
              {tt.label}
            </button>
          ))}
        </nav>
        <article className="legal-content">
          {tab === 'privacy' && <Privacy />}
          {tab === 'terms' && <Terms />}
          {tab === 'disclaimer' && <Disclaimer />}
          {tab === 'cookies' && <Cookies />}
          {tab === 'contact' && <Contact />}
        </article>
      </div>
    </div>
  )
}

function H({ children }: { children: React.ReactNode }) {
  return <h4 style={{ margin: '14px 0 4px', color: 'var(--primary)' }}>{children}</h4>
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
      <P style={{ marginTop: 12, fontSize: 11, color: 'var(--on-surface-variant)' }}>
        Son güncelleme: 2026
      </P>
    </>
  )
}
