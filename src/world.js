import { Shapes, rand, rgb, pick, TAU, PI, min, max, cos, sin, abs, sqrt } from './mesh.js'
import { worldMat, hillsMat, scene, fires } from './render.js'
const stone = 0x88898b,
  light = 0xa4a29c,
  gray = 0x676973,
  dark = 0x414454,
  iron = 0x363038,
  gold = 0xc49a55
const rock = () => rgb(pick([stone, light, gray]), rand(0.76, 1.02))
const distant = new Shapes(),
  w = new Shapes()
export const obstacles = []
function spire(b, x, y, z, r, h) {
  const c = pick([0x3d4454, 0x525365, 0x646474])
  b.cyl(x, y, z, r, h * 0.61, r * 0.85, c, 0, 8)
  for (let i = 0; i < 3; i++) {
    let v = y + h * (0.38 + 0.1 * i)
    b.cyl(x, v, z, r * 0.95, h * 0.023, r * 1.05, gray, 1, 8)
  }
  b.cyl(x, y + h * 0.61, z, 1.06 * r, h * 0.082, 0.68 * r, dark, 1, 8)
  b.cyl(x, y + h * 0.692, z, 0.68 * r, h * 0.32, 0, 0x222431, 1, 8)
  b.rod([x, y + h, z], [x, y + h * 1.08, z], r * 0.038, 0, dark, 1, 4)
  for (let j = 0; j < 7; j++) {
    let X = x + 0.83 * r * cos((TAU * j) / 7),
      Z = z + 0.83 * r * sin((TAU * j) / 7)
    b.cyl(X, y + h * 0.32, Z, r * 0.165, h * 0.3, r * 0.115, gray, 1, 5)
    b.cyl(X, y + h * 0.62, Z, r * 0.157, h * 0.098, 0, dark, 1, 5)
  }
}
function skyline() {
  for (let j = 0; j < 3; j++) {
    let n = 198,
      rows = 10,
      p = []
    let ridges = Array.from({ length: n / 6 }, () => rand(6, 36))
    for (let i = 0; i <= n; i++) {
      let a = (TAU * i) / n
      let top =
        4 +
        sin(a * 13) * 3 +
        sin(a * 7) * 5 +
        rand(-4, 4) +
        ridges[Math.floor(i / 6) % ridges.length] * (0.52 + 0.48 * abs(cos((PI * i) / 6)))
      let stripe = []
      for (let l = 0; l <= rows; l++) {
        let f = l / rows,
          r = 73 + j * 32 + f * 32 + rand(-3, 3)
        let h = -20 + f * (top + 20) * (0.63 + j * 0.24) + rand(-1.3, 1.3)
        stripe.push([sin(a) * r, h, cos(a) * r])
        if (i && l) {
          let col = rgb(h > 21 ? 0xb9c3c7 : 0x363d4d, rand(0.65, 1.2))
          distant.tri(p[l - 1], stripe[l - 1], stripe[l], col)
          distant.tri(p[l - 1], stripe[l], p[l], col)
        }
      }
      p = stripe
    }
  }
  for (let i = 0; i < 26; i++) {
    let a = i * 2.4,
      r = rand(38, 88),
      x = sin(a) * r,
      z = cos(a) * r
    if (z < 0 && abs(x) < 12) continue
    let h = rand(1, 19)
    distant.cyl(x, -36, z, rand(9, 16), 36 + h, rand(3, 6), 0x41485a, 0, 9)
    spire(distant, x, h - 7, z, rand(2, 4), rand(14, 39))
    for (let j = 0; j < 4; j++)
      spire(distant, x + rand(-6, 6), h - 9, z + rand(-5, 5), rand(0.92, 2), rand(9, 24))
  }
  // A broken aqueduct among the cliffs
  for (let side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      let x = side * (12 + i * 7),
        z = -34 + cos(i * 0.7) * 5
      let y = 5 + sin(i * 1.4) * 2
      distant.box(x, y - 26, z, 4.5, 52, 6, gray)
      if (i !== 4) arch(distant, x + side * 3.5, y - 4, z, 3.5, 4, 1.3, 3)
      if (i % 3 === 1) spire(distant, x, y - 1, z, 2, rand(8, 22))
    }
    let x = side * 15,
      z = -19
    spire(w, x, -8, z, 3.1, side === 1 ? 31 : 23)
    spire(w, x - 2 * side, -9, z + 3, 1.8, side === 1 ? 20 : 25)
  }
  const m = distant.mesh(scene, hillsMat)
  m.layers.set(1)
  m.renderOrder = 100
}
function arch(b, x, y, z, r, h, width, depth) {
  // Two pointed Gothic arcs with recessed ribs
  for (let side of [-1, 1]) {
    const pt = (a, s, d) => [
      x + side * (r * (1 - a ** 1.94) + s * (1 - 0.45 * a)),
      y + h * (1.38 * a - 0.38 * a * a) + s * a,
      z + d,
    ]
    let n = b === w ? 14 : 6
    for (let i = 0; i < n; i++) {
      let u = i / n,
        v = (i + 1) / n,
        g = depth / 2
      let c = rock()
      for (let d of [-g, g]) {
        b.quad(pt(u, 0, d), pt(v, 0, d), pt(v, width, d), pt(u, width, d), c)
        if (b === w) {
          for (let k of [0, 0.26, 0.85]) {
            let f = k * width
            b.rod(pt(u, f, d), pt(v, f, d), 0.072, 0.072, k === 0.26 ? dark : light, 1, 6)
          }
        }
      }
      b.quad(pt(u, 0, g), pt(v, 0, g), pt(v, 0, -g), pt(u, 0, -g), gray, 0)
      b.quad(pt(u, width, g), pt(v, width, g), pt(v, width, -g), pt(u, width, -g), gray, 0)
    }
  }
}
function pillar(x, z, h, r, broken = false) {
  let c = rock()
  w.box(x, 0.18, z, r * 2.6, 0.36, r * 2.6, gray)
  w.box(x, 0.43, z, r * 2.27, 0.2, r * 2.27, light, 1)
  w.cyl(x, 0.53, z, r * 1.21, 0.39, r, stone, 1, 8)
  w.cyl(x, 0.89, z, r, h - 0.89, r * 0.92, c, 0, 12)
  for (let i = 0; i < 8; i++) {
    let a = (TAU * i) / 8,
      X = x + r * 0.92 * cos(a),
      Z = z + r * 0.92 * sin(a)
    w.cyl(
      X,
      0.58,
      Z,
      r * 0.153,
      h - 0.58 + (broken ? rand(-0.5, 0.8) : 0),
      r * 0.139,
      pick([gray, stone, light]),
      1,
      7,
    )
  }
  for (let y of [1.05, 1.24, h * 0.53, h * 0.53 + 0.14, h - 0.32, h - 0.14]) {
    w.cyl(x, y, z, r * 1.09, 0.114, r * 1.12, y === 1.05 ? dark : light, 1, 12)
  }
  if (broken) {
    for (let i = 0; i < 8; i++)
      w.box(x + rand(-0.5, 0.5), h, z + rand(-0.5, 0.5), 0.43, rand(0.3, 1.2), 0.49, rock(), 0, i)
  } else {
    w.cyl(x, h, z, r, 0.43, r * 1.4, gray, 1, 10)
    w.box(x, h + 0.54, z, r * 2.68, 0.22, r * 2.68, stone, 1)
  }
}
function banner(x, y, z, width, h) {
  const pt = (u, v, d = 0) => [
    x + u * width + 0.16 * sin(v * 4) * v,
    y - h * v,
    z + 0.11 * sin(u * 9 + v * 2) + 0.08 * sin(u * 15 + 1) + d,
  ]
  for (let j = 0; j < 32; j++) {
    let a = j / 32 - 0.5,
      b = (j + 1) / 32 - 0.5,
      end = 1 - 0.28 * abs(a) - rand(0, 0.089) - (rand() > 0.88 ? 0.18 : 0)
    let c = abs(a + 0.015) > 0.45 ? 0xaa7537 : 0x9e171c
    for (let i = 0; i < 8; i++) {
      let v = i * 0.1,
        t = i === 7 ? end : v + 0.1
      w.quad(pt(a, v), pt(b, v), pt(b, t), pt(a, t), c, 1)
    }
  }
  w.rod([x - width * 0.68, y, z], [x + width * 0.68, y, z], 0.055, 0.055, iron, 1)
  let mark = (u, v) => pt(u, v, 0.16)
  for (let i = 0; i < 16; i++) {
    let a = (i * TAU) / 16
    let p = (a, r) => mark(cos(a) * r, 0.39 + (sin(a) * r * width) / h)
    w.tri(p(a - 0.13, 0.169), p(a + 0.13, 0.169), p(a, i % 4 === 0 ? 0.345 : 0.238), gold, 1)
    w.rod(p(a, 0.146), p(a + TAU / 16, 0.146), 0.019, 0.019, gold, 1, 5)
  }
  w.tri(mark(-0.051, 0.39), mark(0.051, 0.39), mark(0, 0.714), gold, 1)
  w.tri(mark(-0.051, 0.39), mark(0.051, 0.39), mark(0, 0.126), gold, 1)
}
function torch(x, z, i) {
  w.box(x, 0.11, z, 0.97, 0.22, 0.97, gray)
  w.lathe(
    x,
    0.21,
    z,
    [
      [0, 0.53],
      [0.11, 0.46],
      [0.18, 0.44],
      [0.25, 0.31],
      [0.8, 0.25],
      [0.94, 0.4],
      [1, 0.43],
    ],
    stone,
    1,
    8,
  )
  for (let y of [0.39, 1.04]) w.cyl(x, y, z, 0.388, 0.074, 0.385, iron, 1, 10)
  w.lathe(
    x,
    1.18,
    z,
    [
      [0, 0.24],
      [0.12, 0.44],
      [0.39, 0.61],
      [0.45, 0.6],
    ],
    iron,
    1,
    12,
  )
  w.cyl(x, 1.55, z, 0.63, 0.065, 0.63, gold, 1, 12)
  w.cyl(x, 1.55, z, 0.56, 0.08, 0.46, 0xff6911, 3, 12)
  for (let j = 0; j < 12; j++) {
    let a = ((j + 0.5) * TAU) / 12
    w.rod(
      [x + 0.32 * sin(a), 1.24, z + 0.32 * cos(a)],
      [x + 0.68 * sin(a), 1.83, z + 0.68 * cos(a)],
      0.076,
      0.005,
      iron,
      1,
    )
  }
  fires[i].set(x, 1.93, z)
  obstacles.push([x, z, 0.74])
}
function stump(x, z, h = 1) {
  w.box(x, h * 0.5, z, 0.82, h, 0.82, rock())
  w.box(x, h, z, 0.98, 0.18, 0.98, light, 1)
  w.cyl(x, h + 0.09, z, 0.47, 0.21, 0.22, gray, 1, 4)
}
function chain(x, z, X, Z, y) {
  let prev
  for (let i = 0; i <= 16; i++) {
    let t = i / 16,
      p = [x + (X - x) * t, y - 2.3 * t * (1 - t), z + (Z - z) * t]
    if (prev) w.rod(prev, p, 0.037, 0.037, iron, 1, 5)
    prev = p
  }
}
function tuft(x, z, s) {
  for (let j = 0; j < 12; j++) {
    let a = rand(0, TAU),
      h = rand(0.14, 0.53) * s,
      X = x + rand(-0.24, 0.24),
      Z = z + rand(-0.24, 0.24)
    w.tri(
      [X, 0.01, Z],
      [X + 0.038 * cos(a), 0.01, Z + 0.038 * sin(a)],
      [X + h * sin(a) * 0.47, h, Z + h * cos(a) * 0.4],
      pick([0x8c733c, 0x674022, 0xcc9951, 0x4a3e2a]),
      1,
    )
  }
}
function rubble(x, z, r) {
  let c = rock(),
    h = r * rand(0.3, 0.87)
  w.lathe(
    x,
    0,
    z,
    [
      [0, r, r * 0.81],
      [h, r * 0.63, r * 0.6, r * 0.3],
      [h, 0, 0, r * 0.3],
    ],
    c,
    1,
    5,
    rand(0, 3),
  )
}
export function architecture(extend = false) {
  skyline()
  w.box(0, -3.5, 15, 10.6, 7, 13, stone)
  w.cyl(0, -12, 0, 12, 12, 11.8, stone, 0, 64)
  w.box(0, -3.5, -12, 9, 7, 5, stone)
  for (let s of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      let z = 10 + j
      if (j !== 2 && j !== 3) w.box(s * 5.18, 0.23, z, 0.62, 0.46, 1, rock())
      if (j % 4 === 0) stump(s * 5, z, 1.2)
      if (j % 4 === 0 && j <= 8) chain(s * 5, z, s * 5, z + 4, 1.08)
    }
    for (let i = 0; i < 24; i++) {
      let a = 0.475 + i * 0.096
      let x = 11.44 * sin(a) * s,
        z = 11.44 * cos(a)
      if (i % 7 !== 1) w.box(x, 0.29, z, 1.09, rand(0.4, 0.76), 0.75, rock(), 0, s * a)
      if (i % 4 === 0) stump(x, z, rand(0.9, 1.47))
    }
    let side = s === 1 ? 0 : 1
    torch(3.8 * s, 13.54, side)
    torch(5.45 * s, 7.92, side + 2)
    torch(9.64 * s, -1, side + 4)
    torch(4.05 * s, -9.6, side + 6)
    pillar(5.6 * s, 11.48, 8.6, 0.98)
    banner(4.84 * s, 6.86, 12.78, 1.65, 4.58)
    pillar(5.6 * s, 19.94, 6.8, 0.8, true)
    pillar(7.88 * s, 8.84, 5.51, 0.83, true)
    pillar(11.86 * s, 3.17, 7.2, 1, true)
    pillar(11.57 * s, -4.2, 9.7, 1.19)
    pillar(8.21 * s, -9.54, 7.08, 1.16, true)
    pillar(4.98 * s, -12, 6.2, 1.11)
    banner(4.85 * s, 6.1, -10.57, 1.58, 4.89)
    spire(w, 6.4 * s, -8, -13, 1.84, s === 1 ? 27 : 19)
    arch(w, 9.4 * s, 4.2, -12.6, 2.72, 3.45, 0.6, 1.24)
    for (let j = 0; j < 155; j++) {
      let a = rand(0.36, 2.73),
        r = rand(9.84, 11.5),
        x = s * r * sin(a),
        z = r * cos(a)
      if (j < 69) {
        x = s * rand(3.92, 5.21)
        z = rand(10.3, 21)
      }
      if (rand() < 0.52) tuft(x, z, rand(0.58, 1.62))
      rubble(x + rand(-0.45, 0.45), z, rand(0.044, 0.42))
    }
    for (let j = 0; j < 94; j++) {
      let x = s * rand(0.5, 4.6),
        z = rand(9, 20)
      rubble(x, z, rand(0.015, 0.095))
      if (j % 12 === 1) tuft(x, z, 0.29)
    }
  }
  arch(w, 0, 6.2, -12, 4.04, 5.4, 1.14, 2.02)
  arch(w, 0, 8.6, 11.48, 4.74, 5.72, 1.15, 1.88)
  for (let i = 0; i < 9; i++) w.box(0, i * 0.185 - 0.09, -10.5 - i * 0.53, 8, 0.18, 0.62, rock(), 1)
  for (let j = 0; j < 44; j++) {
    let a = (TAU * j) / 44,
      r = rand(15, 32)
    if (cos(a) > 0.83) continue
    w.cyl(r * sin(a), -35, r * cos(a), rand(3, 7), rand(26, 37), rand(1, 3), gray, 0, 7)
  }
  if (extend) {
    // Accessible past the old nine steps. Keep the original random stream intact.
    w.box(0,-2.52,-18,7.6,8,8,stone)
    w.cyl(0,-8.52,-29,10,10,9.6,gray,0,64)
    for (let side of [-1,1]) {
      for(let i=0;i<8;i++) w.box(3.62*side,1.81,-14.7-i,.44,.66,.98,rock())
      for(let i=0;i<9;i++){
        let theta=.48+i*.315, x=9.2*sin(theta)*side,z=-29+9.2*cos(theta)
        pillar(x,z,rand(2.2,7.5),.69,i%3===0)
        if(i%2===0) banner(x*.96,5.65,z,1.14,2.84)
        for(let j=0;j<7;j++) {
          const r=rand(7.45,8.4)
          // Fallen masonry on the raised court.
          w.box(side*r*sin(theta)+rand(-.36,.36),1.55,-29+r*cos(theta)+rand(-.3,.3),
            rand(.15,.42),rand(.16,.48),rand(.16,.54),rock(),1,theta)
        }
      }
    }
    arch(w,0,6.2,-38,3.5,5,.9,1.7)
  }
  w.mesh(scene, worldMat).renderOrder = 5
}
