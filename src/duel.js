import { contact } from './motion.js'
import { clamp, PI, max, min, abs, sin, cos, atan2, hypot, turn } from './mesh.js'
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
const face = (a, b) => atan2(a.x - b.x, a.z - b.z)
function start(a, state, duration = 0, impact = 0) {
  Object.assign(a, { state, duration, impact, age: 0, progress: 0, landed: false, sounded: false })
}
function fighter(z, health, yaw) {
  const f = {
    x: 0,
    z,
    yaw,
    hp: health,
    maxHP: health,
    combo: 0,
    move: 0,
    flash: 0,
    vx: 0,
    vz: 0,
    stride: 0,
  }
  start(f, 'idle')
  return f
}
function advance(a, dt) {
  a.age += dt
  a.progress = a.duration ? clamp(a.age / a.duration) : 0
  a.flash = max(0, a.flash - dt * 3.4)
  if (a.progress >= 1 && a.state !== 'dead') start(a, 'idle')
}
function walk(a, angle, d) {
  a.x -= sin(angle) * d
  a.z -= cos(angle) * d
}
function limit(a, props) {
  // Union of the circular courtyard and the bridge
  const radius = 10.62
  if (a.z > 9.69) {
    a.x = clamp(a.x, -4.36, 4.36)
    a.z = min(19, a.z)
  } else {
    let factor = max(1, hypot(a.x, a.z) / radius)
    a.x /= factor
    a.z /= factor
  }
  for (let [x, z, r] of props) {
    const d = hypot(x - a.x, z - a.z)
    if (d < r + 0.19 && d > 0.0001) {
      a.x = x + ((a.x - x) * (r + 0.19)) / d
      a.z = z + ((a.z - z) * (r + 0.19)) / d
    }
  }
}
export class Duel {
  constructor(obstacles, emit) {
    this.props = obstacles
    this.emit = emit
    this.reset()
  }
  reset() {
    this.player = Object.assign(fighter(15, 110, 0), { sp: 100, regen: 0, flasks: 3, chain: 0 })
    this.boss = Object.assign(fighter(0, 185, PI), { cooldown: 0.51, step: 0, flank: 1, retreat: 0 })
    this.active = false
    this.locked = false
    this.manual = false
    this.yaw = 0
    this.tilt = 0
    this.time = 0
    this.ending = ''
    this.elapsedEnd = 0
    this.queued = ''
  }
  push(action) {
    if (this.ending) return
    if (action === 'lock') {
      this.locked = !this.locked
      this.manual = true
      this.emit(this.locked ? 'lock' : 'free')
    } else {
      this.queued = action
      this.expires = this.time + (action === 'roll' ? 0.33 : 0.235)
    }
  }
  orbit(x, y) {
    if (x && this.locked) {
      this.locked = false
      this.manual = true
    }
    this.yaw += x
    this.tilt = clamp(this.tilt + y, -0.145, 0.43)
  }
  damage(a, n) {
    a.hp = max(0, a.hp - n)
    a.flash = 0.43
    if (!a.hp) {
      start(a, 'dead', 1.04)
      this.ending = a === this.boss ? 'won' : 'lost'
      this.locked = false

      this.emit(this.ending)
    }
  }
  incoming(kind, angle) {
    const a = this.player,
      b = this.boss
    if (this.ending) return
    if (a.state === 'roll' && a.age >= 0.025 && a.age < 0.313) {
      this.emit('evade')
      return
    }
    const heavy = kind === 2,
      shock = kind === 3
    if (a.state === 'guard' && cos(a.yaw - face(a, b)) > -0.01) {
      if (a.age <= 0.215 && !shock) {
        this.emit('parry')
        start(b, 'hit', 1.63)
        a.sp = min(100, a.sp + 20)
        return
      }
      a.sp -= heavy ? 45 : shock ? 20 : 29
      a.regen = 0.68
      if (a.sp >= 0) {
        walk(a, angle, 0.24)
        this.emit('block')
        return
      }
      a.sp = 0
      this.emit('break')
    }
    this.damage(a, shock ? 17 : heavy ? 37 : kind === 1 ? 24 : 27)
    if (a.hp > 0) start(a, 'hit', heavy ? 0.39 : 0.301)
    walk(a, angle, heavy ? 0.6 : 0.28)
    this.emit('hurt')
  }
  playerStep(dt, input) {
    const a = this.player,
      b = this.boss
    const aim = face(a, b),
      d = dist(a, b)
    const power = min(1, hypot(input.x, input.y)),
      moving = power > 0.05
    const angle = this.yaw + atan2(-input.x, input.y)
    a.regen -= dt
    a.chain -= dt
    if (this.queued && this.time > this.expires) this.queued = ''
    if (a.state === 'guard' && !input.guard) start(a, 'idle')
    if (
      a.state === 'swing' &&
      a.age > a.impact + 0.115 &&
      (this.queued === 'roll' || (input.guard && !input.attack))
    )
      start(a, 'idle')
    let speed = 0
    if (a.state === 'idle' || a.state === 'guard') {
      let action = this.queued
      this.queued = ''
      if (action === 'roll') {
        if (a.sp >= 23) {
          start(a, 'roll', 0.474)
          a.sp -= 23
          a.regen = 0.75
          a.dodgeYaw = moving ? angle : a.yaw + PI
          this.emit('roll')
        } else this.emit('tired')
      } else if (action === 'heal') {
        if (a.flasks === 0) this.emit('empty')
        else if (a.hp === a.maxHP) this.emit('full')
        else {
          start(a, 'heal', 1.08, 0.66)
          a.regen = 0.31
          this.emit('drink')
        }
      } else if (action === 'attack' || (input.attack && !input.guard)) {
        const combo = input.guard
          ? 4
          : input.sprint && moving
            ? 3
            : a.chain > 0 && a.combo < 3
              ? (a.combo + 1) % 3
              : 0
        const cost = [14, 16, 22, 25, 20][combo]
        if (a.sp >= cost) {
          a.combo = combo
          start(
            a,
            'swing',
            [0.495, 0.51, 0.76, 0.68, 0.56][combo],
            [0.234, 0.245, 0.396, 0.32, 0.264][combo],
          )
          if (this.locked || (d < 3.62 && cos(a.yaw - aim) > 0.14)) a.yaw = aim
          a.sp -= cost
          a.regen = 0.84
          a.chain = a.duration + 0.48
          this.emit('slash')
        } else if (action) this.emit('tired')
      } else if (input.guard && a.state !== 'guard') {
        start(a, 'guard')
        this.emit('guard')
      }
    }
    if (a.state === 'idle' || a.state === 'guard') {
      const guarding = a.state === 'guard',
        sprint = input.sprint && moving && !guarding && a.sp > 2
      if (sprint) {
        a.sp = max(0, a.sp - dt * 11)
        a.regen = 0.53
      }
      if (moving) {
        speed = guarding ? 1.86 : sprint ? 6.12 : 3.96
        a.stepAngle = angle - a.yaw
      }
      if (this.locked || guarding || moving) {
        a.yaw = turn(a.yaw, this.locked || guarding ? aim : angle, min(1, dt * 17))
      }
    }
    const accel = 1 - Math.exp(-dt * (moving ? 19 : 25))
    a.vx += (-sin(angle) * speed * power - a.vx) * accel
    a.vz += (-cos(angle) * speed * power - a.vz) * accel
    if (a.state === 'idle' || a.state === 'guard') {
      a.x += a.vx * dt
      a.z += a.vz * dt
    }
    a.move = min(1, hypot(a.vx, a.vz) / 5)
    a.stride += (dt * hypot(a.vx, a.vz)) / 2.8
    if (a.state === 'swing') {
      if (a.age < a.impact - 0.09 && this.locked) a.yaw = turn(a.yaw, aim, min(1, dt * 14))
      if (a.age < a.impact + 0.02 && d > 1.42) walk(a, a.yaw, dt * (a.combo === 3 ? 8.5 : 1.93))
      if (!a.landed && contact(a, b, 1)) {
        a.landed = true
        let dmg = [24, 28, 44, 34, 15][a.combo]
        if (b.state === 'hit') dmg = Math.ceil(dmg * 1.3)
        this.damage(b, dmg)
        if (b.hp > 0) {
          const stun = a.combo === 4 || a.combo === 2
          if (stun || b.state === 'idle') {
            start(b, 'hit', stun ? 0.52 : 0.24)
            b.retreat = stun ? 0.88 : 0.48
            b.cooldown = max(b.cooldown, 0.49)
          }
          walk(b, aim, stun ? 0.36 : 0.13)
        }
        this.emit('cut', dmg)
      }
    } else if (a.state === 'roll') {
      walk(a, a.dodgeYaw, dt * (0.95 + 8.65 * sin(PI * a.progress) ** 2))
      if (this.locked) a.yaw = turn(a.yaw, aim, min(dt * 12, 1))
    } else if (a.state === 'heal' && a.age >= a.impact && !a.landed) {
      a.landed = true
      a.flasks--
      a.hp = min(a.maxHP, a.hp + 61)
      this.emit('heal')
    }
    if (a.regen < 0) a.sp = min(100, a.sp + dt * (a.state === 'guard' ? 13 : 31))
  }
  bossStep(dt) {
    const a = this.player,
      b = this.boss
    const aim = face(b, a),
      d = dist(a, b)
    let m = 0
    if (!this.active && d < 10.4) {
      this.active = true
      if (!this.manual) this.locked = true
      this.emit('enter')
    }
    if (!this.active) return
    b.cooldown -= dt
    b.retreat -= dt
    if (b.state === 'idle') {
      b.yaw = turn(b.yaw, aim, min(1, dt * 10))
      const rush = a.state === 'heal' && d < 5
      if ((d < 2.62 || rush) && b.cooldown <= 0 && cos(aim - b.yaw) > 0.85) {
        b.combo = rush && d > 2.6 ? 3 : a.state === 'guard' ? 2 : b.step % 3
        b.step++
        b.flank *= -1
        const delay = [0.69, 0.53, 0.91, 0.65][b.combo]
        start(b, 'swing', delay + (b.combo === 2 ? 0.86 : 0.56), delay)
        b.cooldown = b.duration + 0.41
        this.emit('wind')
      } else {
        const back = b.retreat > 0 || d < 1.6
        const forward = back ? -1.83 : d > 2.3 ? (d > 4 ? 3.42 : 1.84) : 0
        const side = d > 5 ? 0 : b.flank * (back ? 1.18 : 1.54)
        const angle = aim + atan2(side, forward)
        const speed = hypot(forward, side)
        walk(b, angle, dt * speed)
        b.stride += (speed * dt) / 2.7
        b.stepAngle = angle - b.yaw
        m = speed / 4
      }
    } else if (b.state === 'swing') {
      if (b.age < b.impact - 0.24) b.yaw = turn(b.yaw, aim, min(dt * 8, 1))
      if (b.age > b.impact - 0.32 && b.age < b.impact && d > 1.37)
        walk(b, b.yaw, dt * (b.combo === 3 ? 8 : 2.27))
      if (!b.sounded && b.age >= b.impact - 0.094) {
        b.sounded = true
        this.emit('sweep')
      }
      if (!b.landed && contact(b, a, 1.08)) {
        b.landed = true
        this.incoming(b.combo === 3 ? 0 : b.combo, b.yaw)
      }
    }
    b.move += (m - b.move) * min(1, dt * 14)
  }
  tick(dt, input) {
    this.time += dt
    const a = this.player,
      b = this.boss
    if (this.ending) {
      this.elapsedEnd += dt
      // Let the finishing stroke play out while the opponent falls.
      advance(a, dt)
      advance(b, dt)
      a.move = b.move = 0
      return
    }
    advance(a, dt)
    advance(b, dt)
    if (this.locked) this.yaw = turn(this.yaw, face(a, b), min(dt * 7.7, 1))
    this.playerStep(dt, input)
    if (!this.ending) this.bossStep(dt)
    let d = dist(a, b),
      gap = a.state === 'roll' ? 0.76 : 1.56
    if (d < gap) {
      let angle = face(b, a)
      walk(a, angle, 0.68 * (gap - d))
      walk(b, angle, -0.32 * (gap - d))
    }
    limit(a, this.props)
    limit(b, this.props)
  }
}
