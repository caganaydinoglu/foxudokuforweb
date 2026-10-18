// ─────────────────────────────────────────────────────────────────────────────
// ODA ARAYÜZ PARÇALARI — düello (`src/duel`) ve ortak çözüm (`src/coop`) ortak
//
// `variant` ("duel" | "coop") yalnızca hangi çeviri grubunun kullanılacağını
// belirler: "duel.online" ↔ "coop.online" gibi. Böylece iki mod aynı görünümü
// paylaşır, metinleri kendi gruplarından alır; hiçbir mod kendi kopyasını taşımaz.
// ─────────────────────────────────────────────────────────────────────────────
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, Copy, Crown, Loader2, Share2, Swords, Trophy, Users, WifiOff } from 'lucide-react'
import { formatTime } from '../domain/sudoku'
import { DIFFS, RANDOM, SIZES, type DiffChoice, type SizeChoice } from '../domain/roomSetup'

export type RoomVariant = 'duel' | 'coop'

/** Odadaki bir oyuncunun arayüz için gereken alanları. */
export interface RoomPlayerView {
  uid: string
  name: string
  photo: string | null
  seen: number
}

export function PlayerChip({
  variant,
  player,
  me,
  label,
  online,
  finish = null,
  progress = 0,
  count = null,
  color = null,
}: {
  variant: RoomVariant
  player: RoomPlayerView | null
  me: boolean
  label: string
  online: boolean
  /** Bitiş bilgisi (düello): bitti mi + süre */
  finish?: { won: boolean; timeSeconds: number } | null
  progress?: number
  /** Doldurulan hücre + hata sayısı (düelloda rakip kartı) */
  count?: { filled: number; total: number; mistakes: number } | null
  /** Ortak çözüm: oyuncunun rengi (nokta) */
  color?: string | null
}) {
  const { t } = useTranslation()
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  return (
    <div className={me ? 'duel-chip me' : 'duel-chip'}>
      <div className="duel-avatar" style={player?.photo ? { backgroundImage: `url(${player.photo})` } : undefined}>
        {!player?.photo && (player?.name.slice(0, 1).toUpperCase() ?? '?')}
        {me && <span className="duel-me-dot" />}
      </div>
      <div className="duel-chip-body">
        <div className="duel-chip-name">
          {label}
          {color && <span className="chip-color" style={{ background: color }} />}
          {online && <span className="duel-online" title={t(`${variant}.online`)} />}
        </div>
        {finish ? (
          <div className="duel-chip-sub">
            {finish.won ? <Trophy size={12} /> : <AlertTriangle size={12} />}
            {finish.won ? t(`${variant}.chipDone`, { time: formatTime(finish.timeSeconds) }) : t(`${variant}.threeMistakes`)}
          </div>
        ) : (
          <>
            <div className="duel-prog">
              <span style={{ width: `${pct}%` }} />
            </div>
            {count && count.total > 0 && (
              <div className="duel-chip-count">
                <b>{count.filled}</b>/{count.total} {t(`${variant}.cells`)}
                {count.mistakes > 0 && (
                  <span className="duel-chip-err">
                    <AlertTriangle size={11} /> {count.mistakes} {t(`${variant}.mistakesUnit`)}
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Sekme arkada kalınca/çevrimdışıyken gerçek nedeni gösteren küçük uyarı. */
export function ConnNote({ variant, conn }: { variant: RoomVariant; conn: { fromCache: boolean; error: boolean } }) {
  const { t } = useTranslation()
  if (!conn.error && !conn.fromCache) return null
  return (
    <div className="duel-conn">
      <WifiOff size={13} />
      {conn.error ? t(`${variant}.connectionError`) : t(`${variant}.connectionPending`)}
    </div>
  )
}

/** Oda kodunu paylaşma kartı: kod, QR, kopyala/paylaş, bağlantı. */
export function RoomShareCard({
  variant,
  code,
  meta,
  shareUrl,
  copied,
  onCopy,
  onShare,
}: {
  variant: RoomVariant
  code: string
  /** Alt satır: "9x9 • ORTA" gibi */
  meta: string
  shareUrl: string
  copied: boolean
  onCopy: () => void
  onShare: () => void
}) {
  const { t } = useTranslation()
  return (
    <>
      <div className="duel-label">{t(`${variant}.roomCode`).toUpperCase()}</div>
      <div className="duel-code">{code}</div>
      <div className="duel-qr">
        <img
          src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(shareUrl)}`}
          alt={t(`${variant}.qrAlt`)}
          width={160}
          height={160}
          loading="lazy"
        />
        <div className="duel-meta-mini">{t(`${variant}.notePayShare`)}</div>
      </div>
      <div className="duel-meta-mini">{meta}</div>
      <div className="btn-row" style={{ width: '100%' }}>
        <button className="btn ghost" onClick={onCopy}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {t('common.copy').toUpperCase()}
        </button>
        <button className="btn" onClick={onShare}>
          <Share2 size={16} /> {t('common.share').toUpperCase()}
        </button>
      </div>
      <div className="duel-link">{shareUrl}</div>
    </>
  )
}

/** Koda göre odaya katılma kartı. */
export function JoinRoomCard({
  variant,
  value,
  onChange,
  onJoin,
  busy,
}: {
  variant: RoomVariant
  value: string
  onChange: (v: string) => void
  onJoin: () => void
  busy: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="duel-card">
      <h3>
        <Crown size={18} /> {t(`${variant}.joinRoom`)}
      </h3>
      <input
        className="duel-input"
        value={value}
        placeholder={t(`${variant}.roomCode`).toUpperCase()}
        maxLength={6}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onJoin()
        }}
      />
      <button className="btn ghost" disabled={busy || value.length < 3} onClick={onJoin}>
        {busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />} {t(`${variant}.join`)}
      </button>
    </div>
  )
}

/** Oda kurma kartı: tahta boyutu + zorluk + kur düğmesi. */
export function SetupCard({
  variant,
  mySize,
  myDiff,
  onSize,
  onDiff,
  busy,
  onCreate,
}: {
  variant: RoomVariant
  mySize: SizeChoice
  myDiff: DiffChoice
  onSize: (s: SizeChoice) => void
  onDiff: (d: DiffChoice) => void
  busy: boolean
  onCreate: () => void
}) {
  const { t } = useTranslation()
  const Icon = variant === 'duel' ? Swords : Users
  return (
    <div className="duel-card">
      <h3>
        <Icon size={18} /> {t(`${variant}.createRoom`)}
      </h3>
      <div className="duel-field">
        <span className="duel-label">{t(`${variant}.boardLabel`)}</span>
        <div className="duel-seg">
          {SIZES.map((s) => (
            <button key={s} className={mySize === s ? 'on' : ''} onClick={() => onSize(s)}>
              {s}x{s}
            </button>
          ))}
          <button className={mySize === RANDOM ? 'on' : ''} onClick={() => onSize(RANDOM)}>
            {t(`${variant}.random`)}
          </button>
        </div>
      </div>
      <div className="duel-field">
        <span className="duel-label">{t('settings.difficulty').toUpperCase()}</span>
        <div className="duel-seg">
          {DIFFS.map((d) => (
            <button key={d} className={myDiff === d ? 'on' : ''} onClick={() => onDiff(d)}>
              {t(`difficulty.${d}`)}
            </button>
          ))}
          <button className={myDiff === RANDOM ? 'on' : ''} onClick={() => onDiff(RANDOM)}>
            {t(`${variant}.random`)}
          </button>
        </div>
      </div>
      <button className="btn" disabled={busy} onClick={onCreate}>
        {busy ? <Loader2 size={16} className="spin" /> : <Icon size={16} />} {t(`${variant}.createRoom`).toUpperCase()}
      </button>
      <p className="duel-note">{t(`${variant}.noteSetup`)}</p>
    </div>
  )
}
