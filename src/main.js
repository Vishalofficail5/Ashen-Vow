import * as T from 'three'
import { clamp, cos, sin, PI, rand, max, min, mix, hypot } from './mesh.js'
import { camera, canvas, draw, U } from './render.js'
import { architecture, obstacles } from './world.js'
import { knight } from './knight.js'
import { flamesFX, effects, burst, luminous, trail } from './effects.js'
import { Duel } from './duel.js'
import * as sound from './sound.js'

import { display, events, quit } from './desktop.js'
import { paint } from './hud.js'
import { writeFileSync } from 'node:fs'
const game = new Duel(obstacles, event),
  keys = new Set()
let message = '',
  paused = false,
  running = true,
  shake = 0,
  pain = 0,
  stop = 0,
  flash = 0,
  lastStep = 0,
  messageTime = 0,
  player,
  boss,
  swordTrail,
  bossTrail
let glow,
  aura,
  eye,
  drag = null,
  stickID = null,
  combat = 0,
  started = false
const input = { x: 0, y: 0, guard: false, attack: false, sprint: false }

const profile = new T.Vector3()
function say(text, duration = 1.34) {
  message = text
  messageTime = duration
}
function event(ev, dmg) {
  const a = game.player,
    b = game.boss
  sound.play(ev === 'slash' && a.combo === 4 ? 'roll' : ev, a.impact)
  switch (ev) {
    case 'enter':
      shake = 0.043
      break
    case 'roll':
      burst(a.x, 0.12, a.z, 9, 0, 0.53)
      break
    case 'parry':
      say('Perfect parry')
      shake = 0.099
      stop = 0.094
      burst(a.x, 1.48, a.z, 67, 3, 1.58)
      break
    case 'block':
      shake = 0.052
      burst(a.x, 1.19, a.z, 28, 2)
      break
    case 'break':
      say('Guard broken')
      break
    case 'empty':
      say('No flasks left')
      break
    case 'full':
      say('Health is full')
      break
    case 'tired':
      say('Out of stamina', 0.85)
      break
    case 'free':
      say('Free camera', 0.84)
      break
    case 'lock':
      say('Locked on', 0.84)
      break
    case 'hurt':
      shake = 0.126
      pain = 1
      stop = 0.06
      burst(a.x, 1.09, a.z, 32, 1, 1.6)
      break
    case 'evade':
      burst(a.x, 0.5, a.z, 16, 3, 0.61)
      break
    case 'cut':
      say('−' + dmg, 0.4)
      shake = dmg > 36 ? 0.076 : 0.04
      stop = 0.045
      burst(b.x + 0.24 * sin(b.yaw), 1.38, b.z - 0.41 * cos(b.yaw), 37, 2, 1.23)
      break
    case 'heal':
      flash = 1
      for (let j = 0; j < 5; j++) burst(a.x, rand(0.4, 1.48), a.z, 11, 2, 0.61)
      break
    case 'slam':
      shake = 0.16
      burst(b.x - sin(b.yaw) * 2, 0.11, b.z - cos(b.yaw) * 2, 88, 1, 1.42)
      break
    case 'lost':
    case 'won':
      let target = ev === 'won' ? b : a
      burst(target.x, 1, target.z, 111, 1, 1.21)
      shake = 0.11
      messageTime = 0
      break
  }
}

function menu() {
  paused = true
  keys.clear()
}
function key(code, down) {
  if (!down) {
    keys.delete(code)
    return
  }
  if (code === 67) {
    running = false
    return
  }
  if (code === 16) {
    sound.toggle()
    return
  }
  if (paused) {
    if (code === 17 || (code === 40 && game.ending)) {
      game.reset()
      combat = shake = pain = stop = messageTime = lastStep = 0
      paused = false
    } else if (!game.ending && (code === 40 || code === 41)) paused = false
    return
  }
  if (code === 41) {
    menu()
    return
  }
  keys.add(code)
  const action = { 13: 'attack', 44: 'roll', 21: 'heal', 20: 'lock' }[code]
  if (action) game.push(action)
}
function readInput(dt) {
  const held = (k) => Number(keys.has(k))
  input.x = held(7) - held(4)
  input.y = held(26) - held(22)
  input.guard = keys.has(14)
  input.attack = keys.has(13)
  input.sprint = keys.has(225) || keys.has(229)
  if (held(80) || held(79) || held(81) || held(82))
    game.orbit((held(80) - held(79)) * dt * 2.31, (held(81) - held(82)) * dt * 0.83)
}
function frame(dt) {
  const a = game.player,
    b = game.boss,
    t = game.time
  const d = hypot(a.x - b.x, a.z - b.z)
  U.time.value = t
  U.wounds.value.set(a.flash, b.flash)
  U.rage.value = 0
  U.hero.value.set(a.x, 0, a.z)
  U.enemy.value.set(b.x, 0, b.z)
  for (let [model, f, state] of [
    [player, a, U.hero],
    [boss, b, U.enemy],
  ]) {
    model.root.position.copy(state.value)
    model.root.rotation.y = f.yaw
    model.pose(t, dt, f)
  }
  // Keep both combatants inside the frame as the distance closes
  combat += (clamp((12.6 - d) / 8.3) - combat) * min(1, dt * 3.7)
  let aspect = clamp((1.25 - camera.aspect) * 1.44)
  let yaw = game.yaw,
    dist = mix(5.1, 5.51, combat) + aspect * 0.97
  let height = 2.94 + combat * 1.53 + game.tilt * 4.37
  const jitter = () => rand(-shake, shake)
  const shoulder = combat * 1.18 * (1 - aspect * 0.72)
  camera.position.set(
    a.x + cos(yaw) * shoulder + sin(yaw) * dist + jitter(),
    height + jitter(),
    a.z - sin(yaw) * shoulder + cos(yaw) * dist + jitter(),
  )
  camera.rotation.order = 'YXZ'
  camera.rotation.set(
    -0.163 - 0.282 * combat - game.tilt * 0.68,
    yaw + shoulder * 0.116,
    jitter() * 0.045,
  )
  camera.updateMatrixWorld()
  const active = (f) =>
    f.state === 'swing' && f.combo !== 4 && f.age > f.impact - 0.128 && f.age < f.impact + 0.207
  swordTrail(active(a), t)
  bossTrail(active(b), t)
  let warn = b.state === 'swing' && b.age < b.impact,
    pre = warn ? clamp(b.age / b.impact) : 0
  boss.blade.localToWorld(glow.position.set(0, 0, -1.06))
  glow.material.uniforms.intensity.value = 0.04 + pre * pre * 1.5
  eye.position.set(b.x - 0.26 * sin(b.yaw), 1.78, b.z - 0.26 * cos(b.yaw))
  eye.material.uniforms.intensity.value = 0.32 + pre * 0.77
  if (warn && Math.random() < 0.6) burst(...glow.position, 1, 1, 0.46)
  if (a.state === 'heal' && a.age < 0.69) {
    player.hand.getWorldPosition(aura.position)
    aura.material.uniforms.intensity.value = 0.49
  } else {
    aura.position.set(a.x, 1.32, a.z)
    aura.material.uniforms.intensity.value = flash * 0.86
  }
  if (a.move > 0.3 && t - lastStep > 0.36 - 0.105 * a.move) {
    sound.play('step')
    lastStep = t
  }
  shake = max(0, shake - dt * 0.56)
  pain = max(0, pain - dt * 1.57)
  flash = max(0, flash - dt * 1.73)
  messageTime -= dt

  effects(t, dt)

  if (game.elapsedEnd >= 1.26 && !paused) menu()
}
function simulate(dt) {
  readInput(dt)
  let left = dt
  while (left > 0.00001) {
    let h = min(1 / 90, left)
    if (stop > 0) stop -= h
    else game.tick(h, input)
    left -= h
  }
}
architecture()
flamesFX()
player = knight()
boss = knight(true)
for (let m of [player, boss]) m.root.traverse((o) => o.layers.set(2))
swordTrail = trail(player.blade, false)
bossTrail = trail(boss.blade, true)
glow = luminous(3.56, [1, 0.235, 0.014])
eye = luminous(1.11, [1, 0.22, 0.023])
aura = luminous(2.42, [1, 0.64, 0.13], 0)
frame(0.016)

const smoke = process.argv.includes('--smoke')
let last = performance.now(),
  count = 0
function loop() {
  const now = performance.now(),
    dt = smoke ? 1 / 30 : clamp((now - last) / 1000, 0.001, 0.065)
  last = now
  if (!events(key, smoke ? () => {} : menu) || !running) {
    quit()
    return
  }
  if (smoke) {
    if (count === 0) key(13, true)
    if (count === 1) key(13, false)
  }
  if (!paused) {
    simulate(dt)
    frame(dt)
  }
  draw()
  paint(
    canvas.getContext('2d'),
    game,
    paused,
    sound.enabled,
    messageTime > 0 ? message : '',
    pain,
    profile.set(game.boss.x, 1.35, game.boss.z).project(camera),
  )
  display(canvas)
  sound.mixAudio()
  if (smoke && ++count === 7) {
    console.log(game.player.state, game.time, paused)
    if (game.player.state !== 'swing') throw Error('Attack failed')
    if (process.env.SHOT) writeFileSync(process.env.SHOT, canvas.toBuffer('image/png'))
    quit()
    console.log('SDL smoke test passed')
    return
  }
  setTimeout(loop, Math.max(1, 16 - performance.now() + now))
}
loop()
