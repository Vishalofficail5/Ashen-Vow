import * as T from 'three'
export const PI = Math.PI,
  TAU = 2 * PI,
  { sin, cos, pow, sqrt, atan2, hypot, min, max, abs } = Math
export const clamp = (x, l = 0, h = 1) => min(h, max(l, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const turn = (a, b, t) => a + atan2(sin(b - a), cos(b - a)) * t
export let seed = 9359
export const rand = (a = 0, b = 1) => mix(a, b, (seed = (seed * 16807) % 2147483647) / 2147483647)
export const pick = (a) => a[Math.floor(rand(0, a.length))]
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function rgb(color, f = 1) {
  if (Array.isArray(color)) return color
  return [((color >> 16) * f) / 255, (((color >> 8) & 255) * f) / 255, ((color & 255) * f) / 255]
}
export class Shapes {
  p = []
  c = []
  idx = []
  vert(x, y, z, col, k) {
    this.p.push(x, y, z)
    this.c.push(col[0], col[1], col[2], k)
  }
  tri(A, B, C, c, k = 0) {
    let i = this.p.length / 3,
      t = rgb(c)
    this.vert(...A, t, k)
    this.vert(...B, t, k)
    this.vert(...C, t, k)
    this.idx.push(i, i + 1, i + 2)
  }
  quad(A, B, C, D, c, k = 0) {
    let i = this.p.length / 3,
      t = rgb(c)
    this.vert(...A, t, k)
    this.vert(...B, t, k)
    this.vert(...C, t, k)
    this.vert(...D, t, k)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  box(x, y, z, w, h, d, c, k = 0, a = 0) {
    let point = (u, v, t) => [
      x + (u * w * cos(a) + t * d * sin(a)) / 2,
      y + (v * h) / 2,
      z + (t * d * cos(a) - u * w * sin(a)) / 2,
    ]
    let A = point(-1, -1, 1),
      B = point(1, -1, 1),
      C = point(1, 1, 1),
      D = point(-1, 1, 1),
      E = point(-1, -1, -1),
      F = point(1, -1, -1),
      G = point(1, 1, -1),
      H = point(-1, 1, -1)
    this.quad(A, B, C, D, c, k)
    this.quad(F, E, H, G, c, k)
    this.quad(D, C, G, H, c, k)
    this.quad(E, F, B, A, c, k)
    this.quad(B, F, G, C, c, k)
    this.quad(E, A, D, H, c, k)
  }
  // Cylindrical profiles. Rings can vary in both axes and shift their centers.
  lathe(x, y, z, rings, c, k = 0, n = 12, phase = PI / n) {
    let prev
    for (const [v, r, s = r, dx = 0, dz = 0] of rings) {
      let ring = []
      for (let j = 0; j < n; j++) {
        let a = phase + (j * TAU) / n
        ring.push([x + dx + r * sin(a), y + v, z + dz + s * cos(a)])
      }
      if (prev)
        for (let j = 0; j < n; j++)
          this.quad(prev[j], prev[(j + 1) % n], ring[(j + 1) % n], ring[j], c, k)
      prev = ring
    }
  }
  cyl(x, y, z, r, h, R, c, k = 0, n = 10) {
    this.lathe(
      x,
      y,
      z,
      [
        [0, 0],
        [0, r],
        [h, R],
        [h, 0],
      ],
      c,
      k,
      n,
    )
  }
  rod(A, B, r, R, c, k = 0, n = 7) {
    let v = new T.Vector3(...B).sub(new T.Vector3(...A)).normalize()
    let i = new T.Vector3(0, 1, 0)
    if (abs(v.y) > 0.95) i.set(1, 0, 0)
    i.cross(v).normalize()
    let j = new T.Vector3().crossVectors(v, i)
    const ring = (p, s, a) => [
      p[0] + (cos(a) * i.x + sin(a) * j.x) * s,
      p[1] + (cos(a) * i.y + sin(a) * j.y) * s,
      p[2] + (cos(a) * i.z + sin(a) * j.z) * s,
    ]
    for (let l = 0; l < n; l++) {
      let a = (l * TAU) / n,
        b = ((l + 1) * TAU) / n
      this.quad(ring(A, r, a), ring(A, r, b), ring(B, R, b), ring(B, R, a), c, k)
    }
  }
  hoop(x, y, z, r, t, c, k = 0, n = 24, vertical = true) {
    const pt = (a, s) => [
      x + cos(a) * s,
      y + (vertical ? sin(a) * s : 0),
      z + (vertical ? 0 : sin(a) * s),
    ]
    for (let i = 0; i < n; i++) {
      let a = (i * TAU) / n,
        b = ((i + 1) * TAU) / n
      this.quad(pt(a, r - t), pt(a, r), pt(b, r), pt(b, r - t), c, k)
    }
  }
  mesh(parent, material) {
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('tint', new T.Float32BufferAttribute(this.c, 4))
    geo.setIndex(this.idx)
    let m = new T.Mesh(geo, material)
    parent.add(m)
    return m
  }
}
