import { Vector3, Quaternion } from 'three'
import clips from '../assets/motions.json' with { type: 'json' }
import { clamp, smooth, mix, cos, sin, PI } from './mesh.js'
const vec = (...v) => new Vector3(...v)
const down = vec(0, -1, 0),
  forward = vec(0, 0, -1)
export const direction = (clip, t, index) => {
  const frames = clips[clip],
    f = clamp(t) * (frames.length - 1),
    i = Math.floor(f)
  const [x, y, z] = vec(...frames[i][index]).lerp(vec(...frames[Math.ceil(f)][index]), f - i)
  return vec(-x, y, -z).normalize()
}
const swingClips = ['slash', 'slash_combo', 'heavy_slash_A', 'dash_slash', 'bash']
// Local-space arm and blade vectors are shared by the renderer and hit tests.
export function swingPose(a) {
  const k = a.combo,
    clip = swingClips[k],
    delta = a.age - a.impact
  const u = delta < 0 ? a.age / a.impact : 1 + delta / (a.duration - a.impact)
  // Sample just one stroke for each button press. Match the contact frame
  // of each recording to the simulated strike, with a longer follow-through.
  const [start, meet, end] = [
    [0, 0.3, 0.61],
    [0.25, 0.405, 0.515],
    [0.05, 0.31, 0.66],
    [0.08, 0.32, 0.79],
    [0, 0.46, 1],
  ][k]
  const t = u < 1 ? mix(start, meet, u) : mix(meet, end, u - 1)
  const sign = k === 1 ? -1 : 1,
    heavy = k === 2,
    bash = k === 4
  const cut = delta < 0 ? -smooth(-delta / 0.182) : smooth(delta / 0.194)
  const weight = 1 - smooth((Math.abs(delta) - 0.074) / 0.115)
  const R = direction(clip, t, 0),
    up = direction(clip, t, 1)
  const yaw = sign * cut * (heavy ? 0.43 : 0.97) + clamp(-R.z, -0.5, 0.5) * (0.35 - 0.31 * weight)
  const body = new Quaternion()
    .setFromAxisAngle(vec(0, 1, 0), yaw)
    .multiply(
      new Quaternion().setFromUnitVectors(
        vec(0, 1, 0),
        up.lerp(vec(0, 1, -0.25).normalize(), 0.72).normalize(),
      ),
    )
  const angle = sign * cut * (heavy ? 0.45 : 1.71)
  const elevation = heavy ? -1.17 * cut : -0.38 * cut * sign + 0.17 * cut * cut
  const aim = vec(-sin(angle) * cos(elevation), sin(elevation), -cos(angle) * cos(elevation))
  const upper = direction(clip, t, 9)
    .lerp(vec(-0.24 - sign * cut * 0.61, -0.38 - cut * 0.2, -0.89), 0.72 + 0.28 * weight)
    .normalize()
  const fore = direction(clip, t, 10)
    .lerp(vec(-0.5 - sign * cut * 0.76, 0.06 - cut * (heavy ? 0.92 : 0.52), -0.85), 0.72 + 0.28 * weight)
    .normalize()
  const blade = direction(clip, t, 2)
    .lerp(aim, 0.76 + 0.24 * weight)
    .normalize()
  if (bash) {
    upper.copy(direction(clip, t, 9))
    fore.copy(direction(clip, t, 10))
    blade.copy(direction(clip, t, 2))
  }
  const grip = vec(0.313, 0.526, 0)
    .applyQuaternion(body)
    .addScaledVector(upper, 0.32)
    .addScaledVector(fore, 0.322)
  return { body, upper, fore, blade, grip, clip, t }
}
export function contact(a, target, scale) {
  if (Math.abs(a.age - a.impact) > 0.126) return false
  const { grip, blade } = swingPose(a),
    dx = target.x - a.x,
    dz = target.z - a.z
  const x = (dx * cos(a.yaw) - dz * sin(a.yaw)) / scale,
    z = (dx * sin(a.yaw) + dz * cos(a.yaw)) / scale
  if (a.combo === 4) return z < 0 && Math.hypot(x, z) < 1.78 && Math.abs(x) < 0.82
  // Closest point on the cutting edge to the opponent's body capsule.
  const t = clamp(
    ((x - grip.x) * blade.x + (z - grip.z) * blade.z) / Math.max(0.001, blade.x ** 2 + blade.z ** 2),
    0.15,
    1.54,
  )
  const y = (0.93 + grip.y + t * blade.y) * scale
  return (
    y > 0.09 && y < 2.13 && Math.hypot(x - grip.x - t * blade.x, z - grip.z - t * blade.z) * scale < 0.51
  )
}
export function retarget(actor, rig, t, dt) {
  const { body, arms, legs, blade, roll, head, shield } = rig
  const { state, age, move, progress: p } = actor
  const blend = (obj, target, w) => obj.quaternion.slerp(target, clamp(w))
  const align = (axis, dir, parent) =>
    new Quaternion().setFromUnitVectors(axis, dir).premultiply(parent.clone().invert())
  const run = move > 0.86 ? 'Sprint_Loop' : 'Jog_Fwd_Loop'
  const stride = actor.stride || 0
  const dodge = state === 'roll',
    strike = state === 'swing',
    guard = state === 'guard'
  const s = strike ? swingPose(actor) : null
  const clip = strike
    ? s.clip
    : dodge
      ? 'right'
      : guard
        ? 'with_the_sword'
        : state === 'hit'
          ? 'Hit_Chest'
          : state === 'heal'
            ? 'Consume'
            : 'with_a_shield'
  const f = strike
    ? s.t
    : dodge
      ? 0.22 + 0.57 * p
      : guard
        ? Math.min(0.4, age * 2)
        : state === 'idle'
          ? (t % 2.5) / 2.5
          : p
  const w = strike
    ? smooth(age / 0.109) * smooth((actor.duration - age) / 0.16)
    : dodge
      ? sin(p * PI)
      : state === 'dead'
        ? 0
        : guard
          ? 0.76
          : 0.54
  if (strike) blend(body, s.body, w)
  else if (!dodge && state !== 'dead') {
    const up = direction(clip, f, 1)
    const q = new Quaternion().setFromUnitVectors(vec(0, 1, 0), up)
    blend(body, q, w * 0.54)
  }
  const idle = state === 'idle' ? 1 - move : 0
  const breath = sin(t * 2.7),
    ready = smooth((sin(t * 1.82) - 0.32) / 0.68) * idle
  if (idle) {
    roll.position.y += 0.018 * breath * idle
    body.rotation.y += idle * 0.105 * sin(t * 1.8) - 0.28 * ready
    body.rotation.z += 0.045 * breath * idle
    head.rotation.y += 0.21 * ready
  }
  if (dodge) {
    const q = sin(PI * p),
      side = sin(actor.yaw - actor.dodgeYaw)
    roll.rotation.x = 0
    roll.position.y = 0.93 - 0.235 * q
    body.rotation.z = -side * 0.52 * q
    body.rotation.x = -0.15 - 0.38 * q
    head.rotation.z = side * 0.28 * q
  }
  for (const { s: side, hip, knee } of legs) {
    const j = side === 1 ? 7 : 3
    if (dodge) {
      const q = sin(p * PI),
        a = actor.yaw - actor.dodgeYaw
      hip.rotation.set(0.53 * q + cos(a) * side * q * 0.57, 0, 0.18 * side + sin(a) * q * 0.67)
      knee.rotation.x = -1.16 * q - 0.25
    } else if (move > 0.01 && !strike) {
      const u = stride % 1
      const rot = new Quaternion().setFromAxisAngle(vec(0, 1, 0), actor.stepAngle || 0)
      const thigh = direction(run, u, j).applyQuaternion(rot),
        shin = direction(run, u, j + 1).applyQuaternion(rot)
      const h = new Quaternion().setFromUnitVectors(down, thigh)
      blend(hip, h, move)
      blend(knee, align(down, shin, h), move)
    }
  }
  for (const { s: side, arm, fore } of arms) {
    const j = side === 1 ? 9 : 5
    const upper = strike && side === 1 ? s.upper : direction(clip, f, j)
    const lower = strike && side === 1 ? s.fore : direction(clip, f, j + 1)
    if (state === 'idle') {
      const gait = move * 0.87
      upper.lerp(direction(run, stride % 1, j), gait).normalize()
      lower.lerp(direction(run, stride % 1, j + 1), gait).normalize()
    }
    const weight = strike && side === 1 ? w : w * (guard && side === -1 ? 0.25 : 0.79)
    blend(arm, align(down, upper, body.quaternion), weight)
    if (idle) arm.rotation.x += idle * 0.09 * breath + ready * (side === 1 ? 0.34 : 0.14)
    const shoulder = body.quaternion.clone().multiply(arm.quaternion)
    blend(fore, align(down, lower, shoulder), weight)
    if (side === 1) {
      const dir = strike ? s.blade : direction(clip, f, 2)
      if (!strike && !guard) {
        const lifted = 0.15 * breath * idle + 0.92 * ready
        dir
          .lerp(
            vec(1 - ready * 0.56, -0.26 + lifted + move * 0.18, -0.2 + move * 0.47).normalize(),
            0.78,
          )
          .normalize()
      }
      blend(
        blade,
        align(forward, dir, shoulder.multiply(fore.quaternion)),
        strike ? w : state === 'dead' ? 0 : 0.92,
      )
    }
  }
  if (shield && guard) {
    const facing = body.quaternion
      .clone()
      .multiply(arms[0].arm.quaternion)
      .multiply(arms[0].fore.quaternion)
    shield.quaternion.copy(align(vec(0, 0, 1), vec(-0.24, 0.08, -1).normalize(), facing))
  }
  if (shield && strike && actor.combo === 4) {
    shield.position.z = -0.44 * sin(p * PI)
    shield.rotation.y = -PI
  }
}
