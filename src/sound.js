import sword from '../assets/freesound_community-sword-35999.mp3'
import impact from '../assets/olivia_parker-sword-hit-flesh-demo-310494.mp3'
import slash from '../assets/daviddumaisaudio-sword-slash-with-metallic-impact-185435.mp3'
// Keep the original files intact. Skip quiet lead-ins and use the air
// movement before the metallic transient for misses.
const bank = {}
function decode() {
  for (const [name, bytes] of Object.entries({ sword, impact, slash })) {
    bank[name] = ctx.decodeAudioData(bytes.slice().buffer).catch((e) => {
      console.warn('Audio decode failed', name, e)
      return null
    })
  }
}
function sample(name, offset, length, gain, rate = 1, delay = 0) {
  const when = ctx.currentTime + delay
  bank[name].then((buffer) => {
    if (!buffer || !enabled || ctx.currentTime - when > 0.25) return
    const src = ctx.createBufferSource(),
      amp = ctx.createGain(),
      t = Math.max(when, ctx.currentTime)
    src.buffer = buffer
    src.playbackRate.value = rate
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(gain, t + 0.005)
    amp.gain.setValueAtTime(gain, t + length * 0.62)
    amp.gain.linearRampToValueAtTime(0, t + length)
    src.connect(amp).connect(master)
    src.start(t, offset)
    src.stop(t + length)
  })
}
let ctx, master, noise, ambience
export let enabled = true
export function wake() {
  if (!enabled) return
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return
  }
  if (!window.AudioContext) return
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = 0.48
  master.connect(ctx.destination)
  decode()
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  let data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  ambience = ctx.createGain()
  ambience.gain.value = 0.12
  ambience.connect(master)
  for (let freq of [55, 82.41, 110.21, 164.81]) {
    let osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      trem = ctx.createOscillator(),
      mod = ctx.createGain()
    osc.frequency.value = freq
    trem.frequency.value = 0.071 + Math.random() * 0.16
    mod.gain.value = 0.16
    amp.gain.value = 0.23
    osc.connect(amp).connect(ambience)
    trem.connect(mod).connect(amp.gain)
    osc.start()
    trem.start()
  }
  let src = ctx.createBufferSource(),
    low = ctx.createBiquadFilter()
  low.frequency.value = 361
  src.buffer = noise
  src.loop = true
  src.connect(low).connect(ambience)
  src.start()
}
export function toggle() {
  enabled = !enabled
  if (enabled) wake()
  if (master) master.gain.setTargetAtTime(enabled ? 0.48 : 0, ctx.currentTime, 0.022)
  if (enabled) play('lock')
}
function tone(f, e, d, v, type = 'sine', delay = 0) {
  let now = ctx.currentTime + delay
  let o = ctx.createOscillator(),
    g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, now)
  o.frequency.exponentialRampToValueAtTime(e, now + d)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(v, now + 0.009)
  g.gain.exponentialRampToValueAtTime(0.0001, now + d)
  o.connect(g).connect(master)
  o.start(now)
  o.stop(now + d + 0.01)
}
function hiss(f, e, d, v, delay = 0) {
  let s = ctx.createBufferSource(),
    g = ctx.createGain(),
    low = ctx.createBiquadFilter(),
    now = ctx.currentTime + delay
  s.buffer = noise
  low.type = 'bandpass'
  low.frequency.setValueAtTime(f, now)
  low.frequency.exponentialRampToValueAtTime(e, now + d)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(v, now + Math.min(0.09, d * 0.26))
  g.gain.exponentialRampToValueAtTime(0.0001, now + d)
  s.connect(low).connect(g).connect(master)
  s.start(now)
  s.stop(now + d + 0.01)
}
export function play(ev, impactTime = 0) {
  if (!enabled || !ctx) return
  if (ev === 'slash' || ev === 'sweep')
    sample(
      'slash',
      0.046,
      0.204,
      0.63,
      ev === 'sweep' ? 0.72 : 0.89,
      ev === 'slash' ? Math.max(0, impactTime - 0.19) : 0,
    )
  if (ev === 'block' || ev === 'parry' || ev === 'break') {
    sample('sword', 0.655, ev === 'parry' ? 1.18 : 0.7, 0.49, ev === 'parry' ? 1.13 : 0.91)
    sample('slash', 0.204, 0.46, 0.41, 0.9)
    return
  }
  if (ev === 'guard') sample('sword', 0.654, 0.27, 0.18, 0.8)
  if (ev === 'cut' || ev === 'hurt') {
    sample('impact', 0.258, 0.51, 1.37, ev === 'hurt' ? 0.83 : 1.03)
    tone(168, 46, 0.24, 0.33)
    return
  }
  if (ev === 'roll') hiss(610, 145, 0.56, 0.47)
  if (ev === 'step') {
    hiss(1550, 120, 0.139, 0.21)
    tone(92, 49, 0.117, 0.19)
  }
  if (ev === 'wind') {
    tone(96, 172, 0.71, 0.205, 'triangle')
    hiss(321, 924, 0.58, 0.24)
  }
  if (['slam', 'lost', 'enter', 'rage'].includes(ev)) {
    tone(123, 28, 1.21, 0.76)
    tone(60, 28, 0.91, 0.51, 'triangle')
    hiss(1130, 46, 0.81, 0.96)
  }
  if (['won', 'lost', 'enter', 'rage'].includes(ev)) {
    let series = ev === 'won' ? [220, 329.63, 440, 554.37, 660] : [110, 164.81, 138.59, 82.41]
    series.forEach((f, i) => tone(f, f * 0.994, 3, 0.22, 'triangle', i * 0.26))
  }
  if (ev === 'lock' || ev === 'heal' || ev === 'drink') {
    tone(660, 673, 0.47, 0.092)
    if (ev === 'heal') {
      tone(880, 883, 1.38, 0.21)
      tone(1320, 1326, 1, 0.14, 'sine', 0.16)
    }
  }
}
