import { MPEGDecoder } from 'mpg123-decoder'
import { readFileSync, readdirSync } from 'node:fs'
import { audio } from './desktop.js'
const dir = new URL('../assets/', import.meta.url),
  bank = {},
  voices = []
const decoder = new MPEGDecoder()
await decoder.ready
for (const file of readdirSync(dir).filter((n) => n.endsWith('.mp3'))) {
  const result = decoder.decode(readFileSync(new URL(file, dir)))
  bank[file.split(/[-_]/)[0]] = result
  await decoder.reset()
}
decoder.free()
const device = audio()
export let enabled = true
export function toggle() {
  enabled = !enabled
  voices.length = 0
}
function sample(name, start, length, gain) {
  const { channelData, sampleRate } = bank[name]
  voices.push({
    data: channelData[0],
    pos: start * sampleRate,
    step: sampleRate / 44100,
    remaining: length * 44100,
    gain,
  })
}
export function play(ev) {
  if (!enabled || !device) return
  if (['slash', 'sweep', 'roll'].includes(ev)) sample('daviddumaisaudio', 0.045, 0.215, 0.52)
  if (['guard', 'block', 'parry', 'enter', 'won', 'heal'].includes(ev))
    sample('freesound', 0.65, ev === 'guard' ? 0.26 : 1, 0.26)
  if (['cut', 'hurt', 'lost'].includes(ev)) sample('olivia', 0.25, 0.5, 0.8)
}
export function mixAudio() {
  if (!device) return
  while (device.size() < 12000 && voices.length) {
    const samples = new Float32Array(1024)
    for (let j = voices.length - 1; j >= 0; j--) {
      const v = voices[j]
      for (let i = 0; i < samples.length && v.remaining > 0; i++, v.remaining--, v.pos += v.step)
        samples[i] += (v.data[Math.floor(v.pos)] || 0) * v.gain * Math.min(1, v.remaining / 1200)
      if (v.remaining <= 0) voices.splice(j, 1)
    }
    device.push(samples)
  }
}
