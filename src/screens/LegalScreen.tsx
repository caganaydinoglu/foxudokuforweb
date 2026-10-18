// ─────────────────────────────────────────────────────────────────────────────
// YASAL BİLGİLER ekranı — Ayarlar → "Yasal bilgiler" butonundan açılır.
// Tüm metinler i18n ile çevrilir (legal.* anahtarları, 14 dil).
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'

type Tab = 'privacy' | 'terms' | 'disclaimer' | 'cookies' | 'contact'

const TABS: { id: Tab; key: string }[] = [
  { id: 'privacy', key: 'legal.tabs.privacy' },
  { id: 'terms', key: 'legal.tabs.terms' },
  { id: 'disclaimer', key: 'legal.tabs.disclaimer' },
  { id: 'cookies', key: 'legal.tabs.cookies' },
  { id: 'contact', key: 'legal.tabs.contact' },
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
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--on-surface-variant)' }}>{t('legal.title')}</div>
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
              {t(tt.key)}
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
  const { t } = useTranslation()
  return (
    <>
      <H>{t('legal.privacy.h1')}</H>
      <P>{t('legal.privacy.p1')}</P>
      <P>{t('legal.privacy.p2')}</P>
      <P>{t('legal.privacy.p3')}</P>
      <P>{t('legal.privacy.p4')}</P>
      <P>{t('legal.privacy.p5')}</P>
      <H>{t('legal.privacy.h2')}</H>
      <P>{t('legal.privacy.p6')}</P>
      <H>{t('legal.privacy.h3')}</H>
      <P>{t('legal.privacy.p7')}</P>
      <H>{t('legal.privacy.h4')}</H>
      <P>{t('legal.privacy.p8')}</P>
      <H>{t('legal.privacy.h5')}</H>
      <P>{t('legal.privacy.p9')}</P>
      <H>{t('legal.privacy.h6')}</H>
      <P>{t('legal.privacy.p10')}</P>
      <H>{t('legal.privacy.h7')}</H>
      <P>{t('legal.privacy.p11')}</P>
    </>
  )
}

function Terms() {
  const { t } = useTranslation()
  return (
    <>
      <H>{t('legal.terms.h1')}</H>
      <P>{t('legal.terms.p1')}</P>
      <H>{t('legal.terms.h2')}</H>
      <P>{t('legal.terms.p2')}</P>
      <H>{t('legal.terms.h3')}</H>
      <P>{t('legal.terms.p3')}</P>
      <H>{t('legal.terms.h4')}</H>
      <P>{t('legal.terms.p4')}</P>
      <H>{t('legal.terms.h5')}</H>
      <P>{t('legal.terms.p5')}</P>
      <H>{t('legal.terms.h6')}</H>
      <P>{t('legal.terms.p6')}</P>
      <H>{t('legal.terms.h7')}</H>
      <P>{t('legal.terms.p7')}</P>
    </>
  )
}

function Disclaimer() {
  const { t } = useTranslation()
  return (
    <>
      <H>{t('legal.disclaimer.h1')}</H>
      <P>{t('legal.disclaimer.p1')}</P>
      <P>{t('legal.disclaimer.p2')}</P>
      <P>{t('legal.disclaimer.p3')}</P>
    </>
  )
}

function Cookies() {
  const { t } = useTranslation()
  return (
    <>
      <H>{t('legal.cookies.h1')}</H>
      <P>{t('legal.cookies.p1')}</P>
      <P>{t('legal.cookies.p2')}</P>
      <P>{t('legal.cookies.p3')}</P>
      <P>{t('legal.cookies.p4')}</P>
      <P>{t('legal.cookies.p5')}</P>
    </>
  )
}

function Contact() {
  const { t } = useTranslation()
  return (
    <>
      <H>{t('legal.contact.h1')}</H>
      <P>{t('legal.contact.p1')}</P>
      <P style={{ fontWeight: 700 }}>{t('legal.contact.email')}</P>
      <P>{t('legal.contact.p2')}</P>
      <P style={{ marginTop: 12, fontSize: 11, color: 'var(--on-surface-variant)' }}>
        {t('legal.contact.updated')}
      </P>
    </>
  )
}
