import * as T from 'three'
import { clamp, cos, sin, PI, rand, max, min, mix, hypot } from './mesh.js'
import { camera, scene, ready, draw, skyDome, U, renderer, resize, software } from './render.js'
import { architecture, obstacles } from './world.js'
import { knight } from './knight.js'
import { flamesFX, effects, burst, luminous, trail } from './effects.js'
import { Duel } from './duel.js'
import * as sound from './sound.js'

const $ = (id) => document.getElementById(id)
const game = new Duel(obstacles, event)
const keys = new Set(),
  pad = { x: 0, y: 0 }
let awakened = false,
  paused = false,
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
const mobile = matchMedia('(pointer:coarse), (max-width:690px)').matches
const profile = new T.Vector3()
function say(text, duration = 1.34) {
  $('message').textContent = text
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
      $('damage').textContent = '−' + dmg
      $('damage').animate(
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-38px)' },
        ],
        550,
      )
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
function resetInput() {
  keys.clear()
  pad.x = pad.y = 0
  stickID = null
  drag = null
  game.queued = ''
  $('nub').style.transform = ''
}
function menu(show = true) {
  if (!started) return
  if (game.ending && game.elapsedEnd < 1.26) return
  paused = show
  resetInput()
  $('overlay').hidden = !show
  $('hud').style.opacity = show ? 0 : 1
  $('hud').inert = show
  if (!show) {
    last = performance.now()
    return
  }
  let end = game.ending,
    won = end === 'won'
  $('heading').textContent = end ? (won ? 'Victory' : 'Fallen') : 'Paused'
  $('sub').textContent = end
    ? won
      ? 'The bridge is clear.'
      : 'The guard held the bridge.'
    : 'Defeat the guard on the bridge.'
  $('tip').textContent = won
    ? 'Duel won in ' + game.time.toFixed(1) + ' seconds  ·  ' + game.player.flasks + ' flasks left'
    : mobile
      ? 'Push the stick fully to sprint. Guard and tap Slash to bash.'
      : 'Guard just before impact to parry. Attack while sprinting to dash, or while guarding to bash.'
  $('resume').hidden = !!end
  $('controls').hidden = !!end
  $('retry').textContent = end ? (won ? 'Fight again' : 'Rise again') : 'Restart duel'
}
function restart() {
  game.reset()
  combat = shake = pain = stop = flash = messageTime = lastStep = 0
  menu(false)
}
function press(code) {
  sound.wake()
  if (code === 'KeyM') {
    mute()
    return
  }
  if (code === 'Escape' || code === 'KeyP') {
    if (!game.ending) menu(!paused)
    return
  }
  if (paused) {
    if (code === 'Enter' && !document.activeElement?.matches('button')) {
      if (game.ending) restart()
      else menu(false)
    }
    return
  }
  keys.add(code)
  const action = { KeyJ: 'attack', Space: 'roll', KeyR: 'heal', KeyQ: 'lock' }[code]
  if (action) game.push(action)
}
function mute() {
  sound.toggle()
  $('audio').classList.toggle('muted', !sound.enabled)
  $('audio').setAttribute('aria-pressed', String(sound.enabled))
}
$('audio').onclick = mute
$('pause').onclick = () => menu()
$('resume').onclick = () => menu(false)
$('flask').onclick = () => {
  sound.wake()
  game.push('heal')
}
$('retry').onclick = restart
for (const x of document.querySelectorAll('button')) x.addEventListener('pointerdown', () => x.blur())
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (!e.repeat) {
    awaken()
    press(e.code)
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  if (!paused && started && !game.ending && game.time > 1) menu()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !game.ending) menu()
})
addEventListener('contextmenu', (e) => e.preventDefault())
$('view').onpointerdown = (e) => {
  if (paused) return
  sound.wake()
  if (e.pointerType !== 'touch') {
    if (e.button === 0) press('KeyJ')
    if (e.button === 2) press('KeyK')
    if (e.button === 1) press('KeyQ')
  }
  drag = {
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    canOrbit: e.pointerType === 'touch' || e.button === 0,
  }
  $('view').setPointerCapture(e.pointerId)
}
addEventListener('pointermove', (e) => {
  // A second mouse button during a hold is reported as a pointer move.
  if (drag && drag.id === e.pointerId && e.pointerType === 'mouse' && !paused) {
    if (e.button === 0 && e.buttons & 1) press('KeyJ')
    if (e.button === 2 && e.buttons & 2) press('KeyK')
    if (!(e.buttons & 1)) keys.delete('KeyJ')
    if (!(e.buttons & 2)) keys.delete('KeyK')
  }
  if (!drag || drag.id !== e.pointerId || !drag.canOrbit || paused || game.locked) return
  game.orbit((drag.x - e.clientX) * 0.0046, (e.clientY - drag.y) * 0.0035)
  drag.x = e.clientX
  drag.y = e.clientY
})
function up(e) {
  if (drag?.id === e.pointerId) drag = null
  if (e.pointerType !== 'touch') {
    if (!(e.buttons & 1)) keys.delete('KeyJ')
    if (!(e.buttons & 2)) keys.delete('KeyK')
  }
}
addEventListener('pointerup', up)
addEventListener('pointercancel', up)
for (let b of document.querySelectorAll('#touch button')) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    press(b.dataset.key)
  }
  b.onlostpointercapture = () => keys.delete(b.dataset.key)
}
function moveStick(e) {
  if (e.pointerId !== stickID) return
  const box = $('stick').getBoundingClientRect(),
    r = box.width / 2
  let x = e.clientX - box.left - r,
    y = box.top + r - e.clientY
  let norm = max(r * 0.7, hypot(x, y))
  pad.x = x / norm
  pad.y = y / norm
  $('nub').style.transform = 'translate(' + pad.x * 60 + '%,' + -pad.y * 60 + '%)'
}
$('stick').onpointerdown = (e) => {
  sound.wake()
  stickID = e.pointerId
  $('stick').setPointerCapture(stickID)
  moveStick(e)
}
$('stick').onpointermove = moveStick
$('stick').onlostpointercapture = () => {
  pad.x = pad.y = 0
  stickID = null
  $('nub').style.transform = ''
}
function readInput(dt) {
  const held = (k) => Number(keys.has(k))
  input.x = held('KeyD') - held('KeyA') + pad.x
  input.y = held('KeyW') - held('KeyS') + pad.y
  input.guard = keys.has('KeyK')
  input.attack = keys.has('KeyJ')
  input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || hypot(pad.x, pad.y) > 0.96
  const yawStep = held('ArrowLeft') - held('ArrowRight'),
    tilt = held('ArrowDown') - held('ArrowUp')
  if (yawStep || tilt) game.orbit(yawStep * dt * 2.31, tilt * dt * 0.83)
}
function hud() {
  let a = game.player,
    b = game.boss
  $('hp').style.width = (100 * a.hp) / a.maxHP + '%'
  $('sp').style.width = a.sp + '%'
  profile.set(b.x, 2.36, b.z).project(camera)
  for (const id of ['boss', 'damage']) {
    const el = $(id)
    el.style.left = 50 * (profile.x + 1) + '%'
    el.style.top = Math.max(12, 50 * (1 - profile.y)) + '%'
    el.style.visibility = profile.z < 1 && b.hp ? 'visible' : 'hidden'
  }
  $('bossHP').style.width = (100 * b.hp) / b.maxHP + '%'
  $('count').textContent = a.flasks
  $('flask').style.filter = a.flasks ? '' : 'grayscale(1) brightness(.63)'
  $('hud').classList.toggle('fighting', game.active)
  $('message').style.opacity = messageTime > 0 ? 1 : 0
  $('target').style.display = 'none'
  if (game.locked && b.hp) {
    profile.set(b.x, 1.31, b.z).project(camera)
    if (profile.z < 1 && profile.z > 0) {
      $('target').style.display = 'block'
      $('target').style.left = 50 * (profile.x + 1) + '%'
      $('target').style.top = 50 * (1 - profile.y) + '%'
    }
  }
  $('pain').style.opacity = max(pain, a.hp <= 28 ? 0.3 : 0)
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
  hud()
  effects(t, dt)
  draw()
  if (game.elapsedEnd >= 1.26 && !paused) menu()
}
let last = 0,
  slow = 0,
  fast = 0,
  quality = 1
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
function awaken() {
  if (!started || awakened) return
  awakened = true
  last = performance.now()
  if (!__TEST__) requestAnimationFrame(loop)
}
addEventListener('pointerdown', awaken, { capture: true })
function loop(ms) {
  requestAnimationFrame(loop)
  if (paused || document.hidden) return
  let elapsed = (ms - last) / 1000
  last = ms
  if (elapsed < 0) return
  slow = elapsed > 0.047 ? slow + 1 : 0
  fast = elapsed < 0.022 ? fast + 1 : 0
  if (slow > 12 && quality > 0.56) {
    quality = max(0.55, quality - 0.15)
    resize(quality)
    slow = 0
  }
  if (!software && fast > 180 && quality < 1) {
    quality = min(1, quality + 0.1)
    resize(quality)
    fast = 0
  }
  const dt = clamp(elapsed, 0, 0.062)
  simulate(dt)
  frame(dt)
}
async function init() {
  await ready
  skyDome()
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
  started = true
  $('loading').hidden = true
  window.loaded = 1
  if (__TEST__) {
    window.test = {
      player,
      boss,
      sound,
      game,
      renderer,
      step: (secs) => {
        const elapsed = secs
        while (secs > 0) {
          let d = min(secs, 0.016)
          simulate(d)
          secs -= d
          combat +=
            (clamp((12.6 - hypot(game.player.x - game.boss.x, game.player.z - game.boss.z)) / 8.3) -
              combat) *
            d *
            3.7
        }
        frame(min(0.062, elapsed))
      },
      frame: () => frame(0.016),
      restart,
      menu,
    }
  } else {
    awaken()
  }
  addEventListener('resize', () => {
    if (__TEST__ || !awakened || paused) frame(0)
  })
}
init().catch((err) => {
  $('loading').textContent = 'Unable to load the game. Please reload the page.'
  console.error(err)
})
