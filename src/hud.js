import { GlobalFonts } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'
GlobalFonts.registerFromPath(
  fileURLToPath(
    new URL('../node_modules/@fontsource/cinzel/files/cinzel-latin-500-normal.woff', import.meta.url),
  ),
  'Cinzel',
)
export function paint(c, game, paused, audio, message, pain, target) {
  const gold = '#ebce92',
    ivory = '#fff3d6',
    a = game.player,
    b = game.boss
  c.save()
  const shade = c.createLinearGradient(0, 0, 0, 540)
  for (const [t, col] of [
    [0, '#030409bf'],
    [0.2, '#00000000'],
    [0.79, '#00000000'],
    [1, '#070507da'],
  ])
    shade.addColorStop(t, col)
  c.fillStyle = shade
  c.fillRect(0, 0, 960, 540)
  if (pain > 0) {
    c.globalAlpha = pain * 0.26
    c.fillStyle = '#b10700'
    c.fillRect(0, 0, 960, 540)
    c.globalAlpha = 1
  }
  c.shadowColor = 'black'
  c.shadowBlur = 5
  function label(text, x, y, size = 15, col = ivory, align = 'center') {
    c.font = size + 'px Cinzel, serif'
    c.fillStyle = col
    c.textAlign = align
    c.fillText(text, x, y)
  }
  function bar(x, y, w, h, value, col) {
    c.fillStyle = '#110e12'
    c.fillRect(x, y, w, h)
    c.strokeStyle = '#bf9d62'
    c.strokeRect(x, y, w, h)
    const g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, '#ffffbf')
    g.addColorStop(0.28, col)
    g.addColorStop(1, '#170c0b')
    c.fillStyle = g
    c.fillRect(x + 2, y + 2, (w - 4) * value, h - 4)
  }
  bar(52, 30, 207, 15, a.hp / a.maxHP, '#df3223')
  bar(52, 48, 165, 12, a.sp / 100, '#99d477')
  c.save()
  c.translate(48, 45)
  c.rotate(Math.PI / 4)
  c.fillStyle = '#27150a'
  c.fillRect(-19, -19, 38, 38)
  c.strokeStyle = gold
  c.strokeRect(-19, -19, 38, 38)
  c.restore()
  label('✧', 48, 56, 33, gold)
  label(audio ? 'M   Sound on' : 'M   Muted', 845, 40, 13, gold)
  label('Esc   Ⅱ', 923, 40, 13)
  if (!game.active) {
    label('C I N D E R F A L L   K E E P', 480, 40, 17)
    label('───  ◆  ───', 480, 59, 11, gold)
  }
  if (target.z < 1 && b.hp) {
    const x = 480 * (1 + target.x),
      y = 270 * (1 - target.y)
    if (game.active) {
      bar(x - 55, y - 58, 110, 9, b.hp / b.maxHP, '#ef4931')
      label('Keep Guard', x, y - 64, 13)
    }
    if (game.locked) label('◇', x, y + 5, 20)
  }
  label('R   Ember Flask   × ' + a.flasks, 28, 510, 16, gold, 'left')
  label(
    'WASD   Move      J   Strike      K   Guard      Space   Dodge      Q   Lock',
    932,
    509,
    13,
    ivory,
    'right',
  )
  if (message) label(message, 480, 437, 19, gold)
  if (paused) {
    c.fillStyle = '#08090de0'
    c.fillRect(0, 0, 960, 540)
    label('A S H E N   V O W', 480, 142, 16, gold)
    label(game.ending === 'won' ? 'Victory' : game.ending ? 'Fallen' : 'Paused', 480, 210, 45)
    label('◆', 480, 242, 12, gold)
    label('Shift   Sprint      Arrows   Camera      R   Heal      M   Sound', 480, 295)
    label('Attack during a sprint to dash or while guarding to bash.', 480, 332)
    label(game.ending ? 'Enter   Fight again' : 'Enter   Resume      N   Restart', 480, 395, 19, gold)
    label('F10   Quit', 480, 447, 13)
  }
  c.restore()
}
