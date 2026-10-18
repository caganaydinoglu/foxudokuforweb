// ─────────────────────────────────────────────────────────────────────────────
// ⚠️ SADECE TEST / GELİŞTİRME ARACI — normal kullanıcıya görünmez.
//
// Neden var: uygulamaya yalnızca Google ile giriş yapılabiliyor ve Google
// oturumu otomatik testlerde (headless tarayıcı) açılamıyor. Bu diyalog,
// gizli test hesaplarıyla e-posta + parola girip CANLI Firestore/oda
// davranışını gerçek iki tarayıcıda test edebilmek için eklendi.
//
// Nasıl açılır: Ayarlar ekranının en altındaki "© 2026 FOXUDOKU ..." satırına
// 5 kez hızlıca dokunun (2 saniye içinde). Ekranda bunu belli eden hiçbir
// görsel ipucu yoktur; amaç kullanıcıya görünmemesidir.
//
// Güvenlik sınırları (bilerek):
//   • E-posta/parola KODA YAZILMAZ — alanları kullanıcı doldurur.
//   • YALNIZCA giriş yapar; uygulamadan hesap AÇMA yolu yoktur.
//   • Yetki yükseltmez: admin kapısı e-posta kontrolüne bağlı, Firestore
//     kuralları da kullanıcıyı uid ile sınırlar (bkz. firestore.rules).
//
// Kaldırmak için: bu dosyayı sil + SettingsScreen'deki gizli dokunuş sayacını
// (testTaps/onCopyrightTap) ve diyaloğu kaldır.
//
// NOT: Bilerek 14 dile çevrilmedi — gizli, geliştirici aracı; yalnızca Türkçe.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { signInWithEmailPassword } from '../store/firebase'

/** Firebase Auth hata kodlarını Türkçe, anlaşılır mesaja çevirir. */
function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'E-posta veya parola hatalı.'
  }
  if (code === 'auth/invalid-email') return 'E-posta biçimi geçersiz.'
  if (code === 'auth/too-many-requests') return 'Çok fazla deneme oldu. Biraz bekleyip tekrar dene.'
  if (code === 'auth/operation-not-allowed') return 'Firebase projesinde e-posta/parola girişi kapalı.'
  if (code === 'auth/network-request-failed') return 'Ağ hatası: bağlantı kurulamadı.'
  return e instanceof Error && e.message ? e.message : 'Giriş yapılamadı.'
}

export function TestLoginDialog({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const submit = async () => {
    if (busy || !email.trim() || !password) return
    setBusy(true)
    setErr(null)
    try {
      await signInWithEmailPassword(email, password)
      // Oturum açıldığında uygulamanın kendi auth aboneliği (App.tsx →
      // subscribeAuth) kullanıcıyı görür ve bulut senkronu kendiliğinden
      // başlar; burada ek bir şey yapmak gerekmez.
      onClose()
    } catch (e) {
      setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overlay">
      <div className="dialog">
        <h2>
          <FlaskConical size={20} color="var(--primary)" /> Test girişi
        </h2>
        <p style={{ color: 'var(--on-surface-variant)', fontSize: 12 }}>Yalnızca test hesabı — Google girişini etkilemez.</p>
        <input
          type="email"
          className="duel-input"
          style={{ fontSize: 16, padding: '10px 12px', marginTop: 10 }}
          placeholder="E-posta"
          autoComplete="off"
          name="foxudoku-test-email"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          className="duel-input"
          style={{ fontSize: 16, padding: '10px 12px', marginTop: 8 }}
          placeholder="Parola"
          autoComplete="new-password"
          name="foxudoku-test-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit()
          }}
        />
        {err && <p style={{ color: 'var(--error)', fontSize: 12, marginTop: 8, fontWeight: 700 }}>{err}</p>}
        <div className="btn-row" style={{ width: '100%', marginTop: 12 }}>
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Vazgeç
          </button>
          <button className="btn" onClick={() => void submit()} disabled={busy || !email.trim() || !password}>
            {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
          </button>
        </div>
      </div>
    </div>
  )
}
