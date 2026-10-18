import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, BookOpen, CloudLightning, CloudRain, Coffee, Coins, Eye, Flame, Gift, Lightbulb, Palette, Shield, Snowflake, Trees, Waves, Zap } from 'lucide-react'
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
  AMBIENT_RAIN_PRICE,
  AMBIENT_FIRE_PRICE,
  AMBIENT_CAFE_PRICE,
  AMBIENT_STORM_PRICE,
  AMBIENT_OCEAN_PRICE,
  AMBIENT_FOREST_PRICE,
  AMBIENT_LIBRARY_PRICE,
  AMBIENT_SNOW_PRICE,
  SHIELD_PRICE,
  buyAccessory,
  buyItem,
  loadWallet,
  ownsAccessory,
  setEquipped,
  setNextUse,
  type BuffKind,
  type ShopItem,
  type Wallet,
} from '../store/wallet'
import { ACCESSORY_SLOTS, accessoriesBySlot, type Accessory } from '../domain/accessories'
import { FoxLogo } from '../components/FoxLogo'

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

  const buyAcc = (acc: Accessory) => {
    const wasOwned = ownsAccessory(wallet, acc.id)
    const after = buyAccessory(acc.id)
    onWallet(after)
    setMsg(!wasOwned && ownsAccessory(after, acc.id) ? t('shop.bought', { name: t(`accessories.${acc.id}.name`) }) : t('shop.insufficient'))
  }

  const wearAcc = (acc: Accessory) => {
    const worn = wallet.equipped[acc.slot] === acc.id
    onWallet(setEquipped(acc.slot, worn ? null : acc.id))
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
          {t('shop.intro1Prefix')}{t('shop.intro1Suffix')}
          {t('shop.intro2')}
          {msg && <div className="sync-msg">{msg}</div>}
        </div>

        {/* Tilki giydirme — tilkinin kendi çizimi değişmez, üstüne katman eklenir */}
        <div className="center" style={{ marginTop: 8 }}>
          <h3>{t('shop.accessoryTitle')}</h3>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="accessory-stage">
            <FoxLogo size={132} equipped={wallet.equipped} />
          </div>
          <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>{t('shop.accessorySub')}</div>
        </div>

        {ACCESSORY_SLOTS.map((slot) => (
          <div key={slot}>
            <div className="slot-head">{t(`shop.slot.${slot}`)}</div>
            {accessoriesBySlot(slot).map((acc) => {
              const owned = ownsAccessory(wallet, acc.id)
              const worn = wallet.equipped[acc.slot] === acc.id
              return (
                <div className="card shop-row accessory-row" key={acc.id}>
                  <div className="accessory-thumb">
                    <FoxLogo size={40} equipped={{ [acc.slot]: acc.id }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <b style={{ color: 'var(--on-bg)', display: 'block' }}>
                      {t(`accessories.${acc.id}.name`)}
                      {(!owned || worn) && (
                        <span className="owned-pill">{worn ? t('shop.equippedTag') : t('shop.locked')}</span>
                      )}
                    </b>
                    <span style={{ fontSize: 13 }}>{t(`accessories.${acc.id}.desc`)}</span>
                  </div>
                  {owned ? (
                    <button className={worn ? 'buy-btn worn' : 'buy-btn'} onClick={() => wearAcc(acc)}>
                      {worn ? t('shop.unequip') : t('shop.equip')}
                    </button>
                  ) : (
                    <button className="buy-btn" disabled={wallet.coins < acc.price} onClick={() => buyAcc(acc)}>
                      <Coins size={14} /> {acc.price}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        ))}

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

        {/* Çevre sesleri */}
        <ShopRow
          icon={<CloudRain size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientRain.name')}
          desc={t('shop.items.ambientRain.desc')}
          price={AMBIENT_RAIN_PRICE}
          owned={wallet.ambientRain ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientRain && wallet.coins >= AMBIENT_RAIN_PRICE}
          onBuy={() => buy('ambientRain', t('shop.buyNames.ambientRain'))}
        />
        <ShopRow
          icon={<Flame size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientFire.name')}
          desc={t('shop.items.ambientFire.desc')}
          price={AMBIENT_FIRE_PRICE}
          owned={wallet.ambientFire ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientFire && wallet.coins >= AMBIENT_FIRE_PRICE}
          onBuy={() => buy('ambientFire', t('shop.buyNames.ambientFire'))}
        />
        <ShopRow
          icon={<Coffee size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientCafe.name')}
          desc={t('shop.items.ambientCafe.desc')}
          price={AMBIENT_CAFE_PRICE}
          owned={wallet.ambientCafe ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientCafe && wallet.coins >= AMBIENT_CAFE_PRICE}
          onBuy={() => buy('ambientCafe', t('shop.buyNames.ambientCafe'))}
        />
        <ShopRow
          icon={<CloudLightning size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientStorm.name')}
          desc={t('shop.items.ambientStorm.desc')}
          price={AMBIENT_STORM_PRICE}
          owned={wallet.ambientStorm ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientStorm && wallet.coins >= AMBIENT_STORM_PRICE}
          onBuy={() => buy('ambientStorm', t('shop.buyNames.ambientStorm'))}
        />
        <ShopRow
          icon={<Waves size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientOcean.name')}
          desc={t('shop.items.ambientOcean.desc')}
          price={AMBIENT_OCEAN_PRICE}
          owned={wallet.ambientOcean ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientOcean && wallet.coins >= AMBIENT_OCEAN_PRICE}
          onBuy={() => buy('ambientOcean', t('shop.buyNames.ambientOcean'))}
        />
        <ShopRow
          icon={<Trees size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientForest.name')}
          desc={t('shop.items.ambientForest.desc')}
          price={AMBIENT_FOREST_PRICE}
          owned={wallet.ambientForest ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientForest && wallet.coins >= AMBIENT_FOREST_PRICE}
          onBuy={() => buy('ambientForest', t('shop.buyNames.ambientForest'))}
        />
        <ShopRow
          icon={<BookOpen size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientLibrary.name')}
          desc={t('shop.items.ambientLibrary.desc')}
          price={AMBIENT_LIBRARY_PRICE}
          owned={wallet.ambientLibrary ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientLibrary && wallet.coins >= AMBIENT_LIBRARY_PRICE}
          onBuy={() => buy('ambientLibrary', t('shop.buyNames.ambientLibrary'))}
        />
        <ShopRow
          icon={<Snowflake size={26} />}
          cls="cat-ambient"
          name={t('shop.items.ambientSnow.name')}
          desc={t('shop.items.ambientSnow.desc')}
          price={AMBIENT_SNOW_PRICE}
          owned={wallet.ambientSnow ? t('shop.unlocked') : t('shop.locked')}
          canBuy={!wallet.ambientSnow && wallet.coins >= AMBIENT_SNOW_PRICE}
          onBuy={() => buy('ambientSnow', t('shop.buyNames.ambientSnow'))}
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
