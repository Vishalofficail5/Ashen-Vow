import { retarget } from './motion.js'
import weapon from '../assets/mercenary.json' with { type: 'json' }
import * as T from 'three'
import {
  Shapes,
  group,
  rand,
  rgb,
  TAU,
  PI,
  min,
  max,
  clamp,
  smooth,
  mix,
  cos,
  sin,
  abs,
} from './mesh.js'
import { heroMat, bossMat, scene } from './render.js'
const dark = 0x22232a,
  steel = 0x59606a,
  silver = 0xadb2b7,
  gold = 0xc68d3f,
  brass = 0x845327,
  leather = 0x482c25,
  black = 0x0c0a10
function sigil(b, x, y, z, r, c, k) {
  const p = (a, s) => [x + cos(a) * r * s, y + sin(a) * r * s, z]
  b.hoop(x, y, z, r * 0.61, 0.11 * r, c, k, 32)
  b.hoop(x, y, z, r * 0.4, 0.043 * r, c, k, 24)
  for (let i = 0; i < 16; i++) {
    let a = (i * TAU) / 16
    b.tri(p(a - 0.12, 0.66), p(a + 0.12, 0.66), p(a, i % 4 === 0 ? 1.28 : i % 2 === 0 ? 1 : 0.81), c, k)
  }
  b.quad(p(0, 0.132), p(PI / 2, 0.47), p(PI, 0.132), p(PI * 1.5, 0.47), c, k)
}
function cloak(parent, boss, mat) {
  let b = new Shapes()
  const color = boss ? 0x282731 : 0xab1421
  for (let i = 0; i < 36; i++) {
    let a = i / 36 - 0.5,
      e = (i + 1) / 36 - 0.5
    let hem = -0.616 + 0.22 * abs(a) - rand(0, 0.12) + (rand() > 0.8 ? 0.16 : 0)
    let c = rgb(color, rand(0.89, 1.04))
    for (let j = 0; j < 20; j++) {
      let l = 0.64 - j * 0.064,
        f = j === 19 ? hem : l - 0.064
      b.quad([a, l, 0], [e, l, 0], [e, f, 0], [a, f, 0], c)
      if (i === 1 || i === 34) b.quad([a, l, 0.003], [e, l, 0.003], [e, f, 0.003], [a, f, 0.003], brass)
    }
  }
  sigil(b, 0, 0.194, 0.006, 0.192, boss ? 0xff6411 : 0xe1a355, boss ? 3 : 0)
  b.tri([-0.027, 0.028, 0.007], [0.027, 0.028, 0.007], [0, -0.398, 0.007], 0xd19a4c)
  b.tri([-0.066, -0.108, 0.008], [0.066, -0.108, 0.008], [0, -0.144, 0.008], 0xe1ae63)
  let mesh = b.mesh(parent, mat),
    a = mesh.geometry.attributes.position,
    src = a.array.slice()
  mesh.frustumCulled = false
  return (t, speed, curl) => {
    for (let i = 0; i < a.count; i++) {
      let u = src[i * 3],
        y = src[i * 3 + 1],
        z = src[i * 3 + 2],
        v = (0.64 - y) * 0.73
      let wave = sin(u * 14 + v * 3 + t * 2.43) * 0.055 + sin(28 * u - v * 3 + t * 1.8) * 0.027
      a.setXYZ(
        i,
        u * (0.56 + 0.64 * v) - v * v * (0.4 + 0.15 * sin(t * 2.7)) - 0.035 * v * sin(v * 7 + t * 4),
        y + v * v * (0.095 * sin(u * 6 + t * 3.5) + speed * 0.34 + curl * 0.66),
        0.196 -
          0.12 * u * u +
          z +
          wave * (0.69 + v * 0.9) +
          v * (0.33 + speed * 0.46) +
          v * v * 0.118 * cos(t * 2 + u * 4),
      )
    }
    a.needsUpdate = true
  }
}
function sword(parent, enemy, mat) {
  const obj = group(parent),
    mesh = new Shapes()
  weapon.forEach((triangles, i) => {
    for (const [a, b, c] of triangles)
      mesh.tri(
        a,
        b,
        c,
        [leather, gold, brass, enemy ? 0x777b86 : 0xbecbd3][i],
        i === 0 ? 0 : i === 3 ? 1 : 2,
      )
  })
  mesh.mesh(obj, mat)
  return obj
}
export function knight(boss = false) {
  const mat = boss ? bossMat : heroMat,
    metal = boss ? 0x342b32 : steel,
    trim = boss ? 0xe06d23 : gold,
    cloth = boss ? 0x362227 : 0xb61b23
  const root = group(scene),
    roll = group(root, 0, 0.929, 0),
    body = group(roll),
    head = group(body, 0, 0.758, 0)
  root.scale.setScalar(boss ? 1.08 : 1)
  let b = new Shapes()
  // Fitted breastplate, waist lames and gorget
  b.lathe(
    0,
    0,
    0,
    [
      [-0.081, 0.19, 0.142],
      [0.134, 0.205, 0.148],
      [0.34, 0.26, 0.19, 0, -0.02],
      [0.52, 0.314, 0.196, 0, -0.02],
      [0.64, 0.249, 0.145],
      [0.7, 0.12, 0.123],
    ],
    metal,
    1,
    16,
  )
  for (let j = 0; j < 4; j++) {
    let y = j * 0.069 + 0.084,
      r = 0.229 + j * 0.013
    b.lathe(
      0,
      y,
      0,
      [
        [0, r, 0.164],
        [0.034, r + 0.008, 0.172],
        [0.083, r - 0.009, 0.156],
      ],
      metal,
      1,
    )
    b.lathe(
      0,
      y,
      0,
      [
        [0, r + 0.004, 0.166],
        [0.012, r + 0.006, 0.17],
      ],
      brass,
      2,
    )
  }
  b.lathe(
    0,
    0,
    0,
    [
      [-0.218, 0.316, 0.22],
      [-0.01, 0.237, 0.178],
      [0.071, 0.223, 0.16],
    ],
    dark,
    0,
    16,
  )
  for (let i = 0; i < 14; i++) {
    let a = (i * TAU) / 14
    let p = (u, y, r) => [sin(a + u) * r, y, cos(a + u) * r * 0.77]
    b.quad(
      p(-0.205, 0.012, 0.244),
      p(0.205, 0.012, 0.244),
      p(0.193, -0.225, 0.34),
      p(-0.193, -0.225, 0.34),
      metal,
      1,
    )
    b.quad(
      p(-0.195, -0.22, 0.343),
      p(0.195, -0.22, 0.343),
      p(0.19, -0.233, 0.343),
      p(-0.19, -0.233, 0.343),
      trim,
      2,
    )
  }
  b.lathe(
    0,
    0,
    0,
    [
      [-0.006, 0.259, 0.196],
      [0.089, 0.241, 0.184],
    ],
    leather,
    0,
    16,
  )
  b.box(0, 0.052, -0.19, 0.13, 0.083, 0.041, trim, 2)
  for (let s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      b.rod([0, 0.27 + i * 0.05, -0.202], [s * 0.254, 0.474 + i * 0.036, -0.107], 0.012, 0.007, trim, 2)
    b.cyl(s * 0.19, 0.587, -0.141, 0.064, 0.046, 0.064, trim, 2)
  }
  b.lathe(
    0,
    0,
    0,
    [
      [0.55, 0.204, 0.19],
      [0.62, 0.298, 0.215],
      [0.74, 0.177, 0.178],
    ],
    cloth,
    0,
    16,
  )
  for (let i = 0; i < 3; i++) {
    let v = 0.608 + i * 0.047
    b.lathe(
      0,
      v,
      0,
      [
        [0, 0.28 - i * 0.026, 0.21],
        [0.032, 0.292 - i * 0.025, 0.216],
        [0.068, 0.207, 0.168],
      ],
      rgb(cloth, 0.76 + i * 0.12),
    )
  }
  b.mesh(body, mat)
  const drape = cloak(body, boss, mat)
  // Great helm with recessed eye slit and fluted crest
  b = new Shapes()
  b.lathe(
    0,
    0,
    0,
    [
      [-0.066, 0.144, 0.142],
      [0.015, 0.169, 0.181],
      [0.177, 0.179, 0.181],
      [0.241, 0.146, 0.152],
      [0.29, 0.082, 0.093],
      [0.319, 0],
    ],
    metal,
    1,
    16,
  )
  for (let j = 0; j < 5; j++) {
    let a = (j - 2) * 0.29,
      x = 0.156 * sin(a),
      z = 0.161 * cos(a)
    b.rod(
      [x, 0.007, z],
      [x * 1.07, 0.19, z * 1.064],
      0.014,
      0.012,
      j === 2 ? gold : dark,
      j === 2 ? 2 : 1,
      6,
    )
    b.rod(
      [x * 1.07, 0.19, z * 1.064],
      [0, 0.31, 0],
      0.013,
      0.006,
      j === 2 ? gold : dark,
      j === 2 ? 2 : 1,
      6,
    )
  }
  for (let y of [0.019, 0.177])
    b.lathe(
      0,
      y,
      0,
      [
        [0, 0.183, 0.186],
        [0.014, 0.183, 0.186],
      ],
      brass,
      2,
      16,
    )
  for (let s of [-1, 1]) {
    b.quad(
      [0, -0.079, -0.182],
      [s * 0.148, 0.003, -0.101],
      [s * 0.158, 0.147, -0.116],
      [0, 0.114, -0.235],
      metal,
      1,
    )
    b.rod([0, 0.108, -0.238], [s * 0.16, 0.145, -0.118], 0.016, 0.006, black, 0)
    b.rod([s * 0.018, 0.108, -0.249], [s * 0.125, 0.138, -0.163], 0.006, 0.002, 0xff6210, 4)
    b.rod([0, 0.16, -0.225], [s * 0.158, 0.166, -0.103], 0.016, 0.015, trim, 2)
    b.rod([s * 0.177, 0.072, 0], [s * 0.177, 0.222, 0], 0.038, 0.013, trim, 2)
  }
  b.mesh(head, mat)
  const legs = [],
    arms = []
  let blade, shield
  for (let s of [-1, 1]) {
    let hip = group(roll, s * 0.145, 0, 0),
      knee = group(hip, 0, -0.425, 0)
    legs.push({ hip, knee, s })
    b = new Shapes()
    b.lathe(
      0,
      0,
      0,
      [
        [-0.435, 0.09, 0.1],
        [-0.31, 0.101, 0.124],
        [-0.095, 0.14, 0.138],
        [0.039, 0.101],
      ],
      dark,
      0,
    )
    b.lathe(
      0,
      0,
      0,
      [
        [-0.395, 0.105, 0.119],
        [-0.216, 0.132, 0.138],
        [-0.191, 0.128, 0.14],
      ],
      metal,
      1,
    )
    b.cyl(0, -0.29, 0, 0.131, 0.032, 0.132, leather)
    b.mesh(hip, mat)
    b = new Shapes()
    b.lathe(
      0,
      0,
      0,
      [
        [-0.441, 0.074, 0.079],
        [-0.324, 0.084, 0.098],
        [-0.165, 0.115, 0.126],
        [-0.049, 0.098, 0.123],
        [0.035, 0.095],
      ],
      metal,
      1,
    )
    b.lathe(
      0,
      -0.428,
      0,
      [
        [-0.067, 0.111, 0.174, 0, -0.059],
        [-0.029, 0.112, 0.205, 0, -0.082],
        [0.019, 0.097, 0.17, 0, -0.048],
        [0.078, 0.085, 0.095],
      ],
      dark,
      1,
    )
    b.lathe(
      0,
      -0.452,
      0,
      [
        [-0.049, 0.109, 0.199, 0, -0.072],
        [-0.026, 0.113, 0.201, 0, -0.073],
      ],
      leather,
    )
    b.lathe(
      0,
      0,
      -0.072,
      [
        [-0.118, 0.076, 0.081],
        [0, 0.12, 0.108],
        [0.096, 0.064, 0.061],
      ],
      steel,
      1,
    )
    for (let v of [-0.333, -0.298, -0.117, -0.09])
      b.cyl(0, v, 0, v > -0.2 ? 0.127 : 0.098, 0.018, v > -0.2 ? 0.128 : 0.101, brass, 2)
    b.rod([s * 0.093, -0.34, 0], [s * 0.12, -0.093, 0], 0.009, 0.012, trim, 2)
    b.mesh(knee, mat)
    const arm = group(body, s * 0.313, 0.526, 0),
      fore = group(arm, 0, -0.32, 0),
      hand = group(fore, 0, -0.322, 0)
    arms.push({ arm, fore, hand, s })
    b = new Shapes()
    b.cyl(0, -0.35, 0, 0.092, 0.366, 0.113, dark)
    b.lathe(
      0,
      0,
      0,
      [
        [-0.105, 0.189, 0.21],
        [0.032, 0.204, 0.227],
        [0.102, 0.169, 0.192],
        [0.16, 0.096, 0.116],
        [0.178, 0],
      ],
      metal,
      1,
      12,
    )
    for (let j = 0; j < 4; j++) {
      let y = -0.17 + j * 0.063,
        r = 0.18 + j * 0.009
      b.lathe(
        0,
        y,
        0,
        [
          [0, r, r * 1.12],
          [0.017, r + 0.006, r * 1.13],
          [0.071, r - 0.027, r],
        ],
        metal,
        1,
      )
      b.lathe(
        0,
        y,
        0,
        [
          [0, r + 0.003, r * 1.14],
          [0.014, r + 0.008, r * 1.15],
        ],
        j === 3 ? trim : brass,
        2,
      )
    }
    for (let j = -2; j <= 2; j++) {
      let x = j * 0.063
      b.rod([x, 0.041, 0.21 - 0.015 * j * j], [x * 0.42, 0.169, 0.012], 0.011, 0.006, trim, 2, 5)
      if (boss)
        b.rod([x, 0.106, 0.05], [x * 1.94 + s * 0.053, 0.325 - 0.022 * j * j, 0.095], 0.046, 0, brass, 2)
    }
    b.mesh(arm, mat)
    b = new Shapes()
    b.lathe(
      0,
      0,
      0,
      [
        [-0.31, 0.074, 0.076],
        [-0.171, 0.097, 0.092],
        [-0.078, 0.11, 0.119],
        [0.012, 0.098, 0.111],
        [0.053, 0],
      ],
      metal,
      1,
    )
    for (let v of [-0.261, -0.215, -0.087]) b.cyl(0, v, 0, 0.102, 0.016, 0.103, brass, 2)
    b.lathe(
      0,
      -0.325,
      0,
      [
        [-0.094, 0.061],
        [-0.055, 0.092, 0.089],
        [0.018, 0.091, 0.096],
        [0.066, 0.061],
      ],
      leather,
    )
    for (let i = 0; i < 4; i++) b.cyl(0, -0.392 + i * 0.036, 0, 0.088, 0.022, 0.09, steel, 1, 9)
    b.mesh(fore, mat)
    if (s === 1) blade = sword(hand, boss, mat)
    if (s === -1 && !boss) {
      shield = group(fore, -0.122, -0.254, 0)
      b = new Shapes()
      for (let j = 0; j < 24; j++) {
        let p = (i, r, z) => [r * cos((i * TAU) / 24), r * sin((i * TAU) / 24), z]
        b.tri([0, 0, 0.132], p(j, 0.417, 0), p(j + 1, 0.417, 0), dark, 1)
        b.rod(p(j, 0.421, 0), p(j + 1, 0.421, 0), 0.019, 0.019, trim, 2, 5)
        b.rod(p(j, 0.37, 0.02), p(j + 1, 0.37, 0.02), 0.011, 0.011, brass, 2, 5)
        if (j % 3 === 0) b.rod(p(j, 0.096, 0.11), p(j, 0.381, 0.019), 0.019, 0.009, gold, 2)
        b.rod(p(j, 0.391, 0.007), p(j, 0.391, 0.022), 0.011, 0.004, gold, 2, 5)
      }
      b.rod([0, 0, 0.107], [0, 0, 0.176], 0.123, 0.036, brass, 2, 12)
      b.mesh(shield, mat)
    }
  }
  const joints = [
    body,
    head,
    ...legs.flatMap((l) => [l.hip, l.knee]),
    ...arms.flatMap((a) => [a.arm, a.fore]),
    blade,
  ]
  const lastPose = joints.map((j) => j.quaternion.clone())
  let posed = false
  let stride = 0
  function pose(t, dt, actor) {
    for (const joint of joints) joint.quaternion.identity()
    let { move, state, progress: p, combo } = actor
    let rolling = state === 'roll',
      hit = state === 'hit',
      swing = state === 'swing',
      guard = state === 'guard'
    let q = rolling ? sin(p * PI) : 0,
      dead = state === 'dead' ? smooth(p) : 0
    let strike = 0,
      wind = 0,
      slam = 0
    if (swing) {
      let cut = actor.impact / actor.duration
      wind = smooth(p / (cut * 0.74)) * (1 - smooth((p - cut * 0.76) / (0.23 * cut)))
      strike =
        smooth((p - cut * 0.76) / (0.37 * cut)) * (1 - smooth((p - cut - 0.14) / (1 - cut - 0.16)))
      if (combo === 2) slam = wind
    }
    if (state === 'roar') wind = sin(PI * p)
    let handSide = combo === 1 ? -1 : 1
    let heal = state === 'heal' ? smooth(p * 4) * (1 - smooth((p - 0.69) * 3.25)) : 0
    if (actor.baking) stride = actor.stride * TAU
    else stride += dt * (boss ? 6.8 : 10.3) * (0.75 + 0.48 * move)
    let breath = sin(2.51 * t) * 0.012
    let hurt = hit ? sin(PI * p) : 0
    let lunge = strike * 0.16
    let bend = max(lunge, dead * 0.5, q * 0.31, hurt * 0.095, guard ? 0.12 : 0)
    roll.position.y = 0.937 + breath + move * (abs(cos(stride)) * 0.047 - 0.061) - bend
    roll.rotation.x = -TAU * (rolling ? smooth(p) : 0)
    body.rotation.x =
      -0.12 - 0.21 * move - 0.29 * strike + 0.22 * wind - 0.61 * q + hurt * 0.47 - 0.94 * dead
    body.rotation.y = 0.073 * cos(stride) * move - 0.16 + handSide * (strike * 1.43 - wind * 0.82)
    body.rotation.z = -wind * 0.1 + strike * 0.18
    head.rotation.x = -body.rotation.x * 0.62 - 0.52 * dead
    head.rotation.y = -body.rotation.y * 0.51
    for (let { hip, knee, s } of legs) {
      let step = sin(stride) * s * move
      hip.rotation.x = 0.208 + 0.12 * s + 0.572 * step + 1.04 * bend + 0.71 * q + 0.58 * lunge * s
      hip.rotation.z = s * (0.124 + 0.09 * move + 0.24 * strike)
      knee.rotation.x =
        -0.32 - 0.65 * max(0.0, -cos(stride) * move * s) - 1.44 * bend - 0.54 * q - 0.68 * dead
    }
    for (let { arm, fore, s } of arms) {
      let r = s === 1
      arm.rotation.x = -0.081 - 0.431 * s * sin(stride) * move + 0.26 * q
      fore.rotation.x = 0.28 + move * 0.26 + q * 0.74
      arm.rotation.z = s * (0.271 + 0.088 * move + 0.11 * hurt)
      if (r) {
        arm.rotation.x += wind * (0.62 + slam * 1.14) + strike * 1.16 + 0.29 * guard
        arm.rotation.z += wind * 0.74 - 0.41 * strike
        fore.rotation.x += wind * 0.53 - 0.17 * strike
      } else {
        arm.rotation.x += guard ? 0.96 : 0.21 + heal * 0.71
        fore.rotation.x += (guard ? 0.91 : 0.28) + heal * 1.19
        arm.rotation.z -= 0.29 * wind
      }
    }
    blade.rotation.order = 'YXZ'
    blade.rotation.y =
      -1.68 +
      0.18 * move +
      (handSide === 1 ? -0.37 : 2.24) * wind +
      (handSide === 1 ? 1.78 : 1.04) * strike +
      0.98 * q
    blade.rotation.x =
      -0.16 + 0.047 * sin(2 * t) + 0.12 * move + 0.72 * wind - 0.44 * strike + guard * 0.81
    blade.rotation.z = 0.128 + 0.29 * move
    if (shield) {
      shield.rotation.y = guard ? -2.9 : -1.06
      shield.rotation.x = guard ? 1.95 : 0.04
      shield.position.z = guard ? -0.11 : 0
      shield.visible = heal < 0.3
    }
    retarget(actor, { roll, body, head, blade, arms, legs, shield }, t, dt)
    const cutting = swing && Math.abs(actor.age - actor.impact) < 0.134
    joints.forEach((j, i) => {
      if (posed && !cutting)
        j.quaternion.slerp(lastPose[i], Math.exp(-dt * (swing || rolling ? 39 : 23)))
      lastPose[i].copy(j.quaternion)
    })
    posed = true
    drape(t, move, q)
  }
  return { root, pose, blade, bones: { roll, body, head, legs, arms, shield }, hand: arms[0].hand }
}
