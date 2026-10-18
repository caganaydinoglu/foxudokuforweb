import { useEffect, useRef } from 'react'
import { loadSettings, saveSettings } from './settings'
import { startRain, startFire, startCafe } from './ambient'

export function useAmbient() {
  const rainRef = useRef<ReturnType<typeof startRain> | null>(null)
  const fireRef = useRef<ReturnType<typeof startFire> | null>(null)
  const cafeRef = useRef<ReturnType<typeof startCafe> | null>(null)

  useEffect(() => {
    const settings = loadSettings()
    if (!settings.ambientEnabled || !settings.relaxationMode) {
      rainRef.current?.stop?.()
      fireRef.current?.stop?.()
      cafeRef.current?.stop?.()
      return
    }
    // Her birinden düşük sesle birini seç (varsayılan: yağmur)
    const vol = Math.max(0.02, Math.min(0.35, settings.ambientVolume || 0.1))
    rainRef.current = startRain(vol)
    return () => { rainRef.current?.stop?.(); rainRef.current = null }
  }, [])

  return { rain: rainRef, fire: fireRef, cafe: cafeRef }
}
