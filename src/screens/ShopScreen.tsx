import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Coins, Eye, Gift, Lightbulb, Palette, Shield, Snowflake, Zap } from 'lucide-react'
import {
  FREEHINT_PRICE,
  FREEZE_PRICE,
  GOLD_PRICE,
  HINT_PRICE,
  MAX_BUFFS,
  MAX_FREEZES,
  MULT_PRICE,
  OPENER_PRICE,
  ROSE_PRICE,
  SHIELD_PRICE,
  buyItem,
  loadWallet,
  setNextUse,
  type BuffKind,
  type ShopItem,
  type Wallet,
} from '../store/wallet'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop'

export function ShopScreen({ wallet, onWallet, onNav }: { wallet: Wallet; onWallet: (w: Wallet) => void; onNav: (n: Nav) => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const { t } = useTranslation()

  const stockOf = (item: ShopItem): number => {
    if (item === 'freeze') return wallet.freezes
    if (item === 'shield') return wallet.shields
    if (item === 'hint') return wallet.hints
    if (item === 'mult') return wallet.mults
    if (item === 'freehint') return wallet.freeHints
    if (item === 'opener') return wallet.openers
    return 0
  }

  const buy = (item: ShopItem, name: string) => {
    const before = stockOf(item)
    const beforeGold = wallet.goldUnlocked
    const beforeRose = wallet.roseUnlocked
    const after = buyItem(item)
    onWallet(after)
    const got =
      stockOfItem(after, item) > before ||
      after.goldUnlocked !== beforeGold ||
      after.roseUnlocked !== beforeRose
    setMsg(got ? t('shop.bought', { name }) : t('shop.insufficient'))
  }

  const toggle = (kind: BuffKind) => {
    const key = { shield: wallet.useShieldNext, hint: wallet.useHintNext, mult: wallet.useMultNext, freehint: wallet.useFreeHintNext, opener: wallet.useOpenerNext }[kind]
    onWallet(setNextUse(kind, !key))
  }

  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('game')} title={t('common.back')}>
            <ArrowLeft size={20} />
          </button>
          <h1 className="page-title">{t('shop.title')}</h1>
        </div>
        <div className="coin-pill">
          <Coins size={16} /> {wallet.coins}
        </div>
      </header>

      <div className="page">
        <div className="card" style={{ textAlign: 'left' }}>
          {t('shop.intro1Prefix')}<b className="hl">10 + skor/100</b>{t('shop.intro1Suffix')}
          {t('shop.intro2')}
          {msg && <div className="sync-msg">{msg}</div>}
        </div>

        <ShopRow
          icon={<Snowflake size={26} />}
          cls="cat-hiz"
          name={t('shop.items.freeze.name')}
          desc={t('shop.items.freeze.desc')}
          price={FREEZE_PRICE}
          owned={`${wallet.freezes}/${MAX_FREEZES}`}
          canBuy={wallet.coins >= FREEZE_PRICE && wallet.freezes < MAX_FREEZES}
          onBuy={() => buy('freeze', t('shop.buyNames.freeze'))}
        />

        <ShopRow
          icon={<Shield size={26} />}
          cls="cat-zorluk"
          name={t('shop.items.shield.name')}
          desc={t('shop.items.shield.desc')}
          price={SHIELD_PRICE}
          owned={`${wallet.shields}/${MAX_BUFFS}`}
          canBuy={wallet.coins >= SHIELD_PRICE && wallet.shields < MAX_BUFFS}
          onBuy={() => buy('shield', t('shop.buyNames.shield'))}
          toggle={wallet.shields > 0 ? <ToggleMini label={t('shop.useNext')} checked={wallet.useShieldNext} onChange={() => toggle('shield')} /> : undefined}
        />

        <ShopRow
          icon={<Lightbulb size={26} />}
          cls="cat-skor"
          name={t('shop.items.hint.name')}
          desc={t('shop.items.hint.desc')}
          price={HINT_PRICE}
          owned={`${wallet.hints}/${MAX_BUFFS}`}
          canBuy={wallet.coins >= HINT_PRICE && wallet.hints < MAX_BUFFS}
          onBuy={() => buy('hint', t('shop.buyNames.hint'))}
          toggle={wallet.hints > 0 ? <ToggleMini label={t('shop.useNext')} checked={wallet.useHintNext} onChange={() => toggle('hint')} /> : undefined}
        />

        <ShopRow
          icon={<Zap size={26} />}
          cls="cat-skor"
          name={t('shop.items.mult.name')}
          desc={t('shop.items.mult.desc')}
          price={MULT_PRICE}
          owned={`${wallet.mults}/${MAX_BUFFS}`}
          canBuy={wallet.coins >= MULT_PRICE && wallet.mults < MAX_BUFFS}
          onBuy={() => buy('mult', t('shop.buyNames.mult'))}
          toggle={wallet.mults > 0 ? <ToggleMini label={t('shop.useNext')} checked={wallet.useMultNext} onChange={() => toggle('mult')} /> : undefined}
        />

        <ShopRow
          icon={<Gift size={26} />}
          cls="cat-ustalik"
          name={t('shop.items.freehint.name')}
          desc={t('shop.items.freehint.desc')}
          price={FREEHINT_PRICE}
          owned={`${wallet.freeHints}/${MAX_BUFFS}`}
          canBuy={wallet.coins >= FREEHINT_PRICE && wallet.freeHints < MAX_BUFFS}
          onBuy={() => buy('freehint', t('shop.buyNames.freehint'))}
          toggle={wallet.freeHints > 0 ? <ToggleMini label={t('shop.useNext')} checked={wallet.useFreeHintNext} onChange={() => toggle('freehint')} /> : undefined}
        />

        <ShopRow
          icon={<Eye size={26} />}
          cls="cat-oyun"
          name={t('shop.items.opener.name')}
          desc={t('shop.items.opener.desc')}
          price={OPENER_PRICE}
          owned={`${wallet.openers}/${MAX_BUFFS}`}
          canBuy={wallet.coins >= OPENER_PRICE && wallet.openers < MAX_BUFFS}
          onBuy={() => buy('opener', t('shop.buyNames.opener'))}
          toggle={wallet.openers > 0 ? <ToggleMini label={t('shop.useNext')} checked={wallet.useOpenerNext} onChange={() => toggle('opener')} /> : undefined}
        />

        <ShopRow
          icon={<Palette size={26} />}
          cls="cat-skor"
          name={t('shop.items.gold.name')}
          desc={t('shop.items.gold.desc')}
          price={GOLD_PRICE}
          owned={wallet.goldUnlocked ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.goldUnlocked && wallet.coins >= GOLD_PRICE}
          onBuy={() => buy('gold', t('shop.buyNames.gold'))}
        />

        <ShopRow
          icon={<Palette size={26} />}
          cls="cat-rozet"
          name={t('shop.items.rose.name')}
          desc={t('shop.items.rose.desc')}
          price={ROSE_PRICE}
          owned={wallet.roseUnlocked ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.roseUnlocked && wallet.coins >= ROSE_PRICE}
          onBuy={() => buy('rose', t('shop.buyNames.rose'))}
        />
      </div>
    </>
  )
}

function stockOfItem(w: Wallet, item: ShopItem): number {
  if (item === 'freeze') return w.freezes
  if (item === 'shield') return w.shields
  if (item === 'hint') return w.hints
  if (item === 'mult') return w.mults
  if (item === 'freehint') return w.freeHints
  if (item === 'opener') return w.openers
  return 0
}

function ShopRow({
  icon,
  cls,
  name,
  desc,
  price,
  owned,
  canBuy,
  onBuy,
  toggle,
}: {
  icon: React.ReactNode
  cls: string
  name: string
  desc: string
  price: number
  owned: string
  canBuy: boolean
  onBuy: () => void
  toggle?: React.ReactNode
}) {
  return (
    <div className="card shop-row">
      <div className={`badge-ico ${cls}`} style={{ margin: 0 }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <b style={{ color: 'var(--on-bg)', display: 'block' }}>
          {name} <span className="owned-pill">{owned}</span>
        </b>
        <span style={{ fontSize: 13 }}>{desc}</span>
        {toggle}
      </div>
      <button className="buy-btn" disabled={!canBuy} onClick={onBuy}>
        <Coins size={14} /> {price}
      </button>
    </div>
  )
}

function ToggleMini({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button className="toggle-mini" onClick={onChange} aria-pressed={checked}>
      <span className={checked ? 'switch on sm' : 'switch sm'} />
      {label}
    </button>
  )
}
