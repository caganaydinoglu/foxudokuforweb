// Sentetik ama gerçekçi ortam sesleri (AudioBuffer + Oscillator karma)
// MP3 gerekmez — tamamen Web Audio API ile üretilir.

let ctx: AudioContext | null = null
function getCtx(): AudioContext | null {
  try {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

// Gürültü tamponu üreten yardımcı (rain, cafe uğultusu için)
function makeNoiseBuffer(ac: AudioContext, duration: number): AudioBuffer {
  const samples = ac.sampleRate * duration
  const buf = ac.createBuffer(1, samples, ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < samples; i++) data[i] = Math.random() * 2 - 1
  return buf
}

// Yağmur: beyaz gürültü + düşük filtre + hafif dalgalanma
export function startRain(vol = 0.08) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 2)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 800
  const gain = ac.createGain()
  gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  return { src, gain, stop: () => { try { src.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.2) } catch {} } }
}

// Şömine: düşük rumble + ara sıra kıvılcım
export function startFire(vol = 0.07) {
  const ac = getCtx(); if (!ac) return
  const rumble = ac.createOscillator()
  rumble.type = 'triangle'
  rumble.frequency.value = 65
  const rumbleGain = ac.createGain()
  rumbleGain.gain.setValueAtTime(vol, ac.currentTime)
  rumble.connect(rumbleGain); rumbleGain.connect(ac.destination)
  rumble.start()
  // Kıvılcım sesleri aralıklı
  let crackleTimer: ReturnType<typeof setInterval> | null = null
  const doCrackle = () => {
    const c = ac.createBufferSource()
    const b = makeNoiseBuffer(ac, 0.06)
    c.buffer = b; c.connect(ac.destination)
    const g = ac.createGain(); g.gain.setValueAtTime(0.02, ac.currentTime); g.connect(ac.destination)
    c.connect(g); c.start(); c.stop(ac.currentTime + 0.06)
  }
  crackleTimer = setInterval(doCrackle, 1200 + Math.random() * 1500)
  return { rumble, gain: rumbleGain, stop: () => { try { rumble.stop() } catch {}; if (crackleTimer) clearInterval(crackleTimer) } }
}

// Kafe: düşük uğultu + hafif hava sesi (sentetik)
export function startCafe(vol = 0.06) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 3)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'; filter.frequency.value = 400
  const gain = ac.createGain()
  gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  return { src, gain, stop: () => { try { src.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3) } catch {} } }
}

// Fırtına: düşük gürültü + derin rumble
export function startStorm(vol = 0.08) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 2)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'; filter.frequency.value = 300
  const gain = ac.createGain()
  gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  const rumble = ac.createOscillator()
  rumble.type = 'triangle'; rumble.frequency.value = 45
  const rGain = ac.createGain(); rGain.gain.setValueAtTime(vol * 0.5, ac.currentTime)
  rumble.connect(rGain); rGain.connect(ac.destination); rumble.start()
  return { src, gain, rumble, stop: () => { try { src.stop(); rumble.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3) } catch {} } }
}

// Okyanus: yumuşak dalga sesi (modüle edilmiş gürültü)
export function startOcean(vol = 0.07) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 3)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'; filter.frequency.value = 500; filter.Q.value = 1
  const gain = ac.createGain(); gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  return { src, gain, stop: () => { try { src.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3) } catch {} } }
}

// Orman: hafif kuş sesi + yaprak uğultusu
export function startForest(vol = 0.06) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 3)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'; filter.frequency.value = 1200
  const gain = ac.createGain(); gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  const bird = ac.createOscillator()
  bird.type = 'sine'; bird.frequency.value = 1800
  const bGain = ac.createGain(); bGain.gain.setValueAtTime(vol * 0.15, ac.currentTime)
  bird.connect(bGain); bGain.connect(ac.destination); bird.start()
  return { src, gain, bird, stop: () => { try { src.stop(); bird.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3) } catch {} } }
}

// Kütüphane: çok düşük sesli uğultu + sessizlik hissi
export function startLibrary(vol = 0.05) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 5)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'; filter.frequency.value = 200
  const gain = ac.createGain(); gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  return { src, gain, stop: () => { try { src.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3) } catch {} } }
}

// Kar / Kış: yumuşak beyaz gürültü + düşük frekans
export function startSnow(vol = 0.06) {
  const ac = getCtx(); if (!ac) return
  const src = ac.createBufferSource()
  src.buffer = makeNoiseBuffer(ac, 3)
  src.loop = true
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'; filter.frequency.value = 600
  const gain = ac.createGain(); gain.gain.setValueAtTime(vol, ac.currentTime)
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination)
  src.start()
  return { src, gain, stop: () => { try { src.stop(); gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3) } catch {} } }
}
