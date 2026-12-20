// CPU fallback for browsers without an accelerated WebGL context. Draw the
// same animated Three.js hierarchy into a reciprocal-depth buffer.
import { Matrix4, Vector3 } from 'three'
const { min, max, floor, abs, sqrt } = Math
const pack = (r, g, b) =>
  0xff000000 | min(255, max(r, 0)) | (min(255, max(g, 0)) << 8) | (min(255, max(b, 0)) << 16)
function pixels(tex, n) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')
  c.drawImage(tex.image, 0, 0, n, n)
  return c.getImageData(0, 0, n, n).data
}
export function rasterizer(canvas, U, fires) {
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  const paving = pixels(U.paving.value, 1024),
    stone = pixels(U.brick.value, 1024),
    cloud = pixels(U.sky.value, 1024)
  const view = new Matrix4(),
    mat = new Matrix4(),
    temp = new Vector3()
  const buffers = new WeakMap()
  let w,
    h,
    focal,
    depth,
    color,
    frame,
    background,
    baseDepth,
    oldMatrix = new Matrix4()
  function resize() {
    w = canvas.width
    h = canvas.height
    frame = ctx.createImageData(w, h)
    color = new Uint32Array(frame.data.buffer)
    depth = new Float32Array(w * h)
    background = new Uint32Array(w * h)
    baseDepth = new Float32Array(w * h)
    oldMatrix.identity()
  }
  // Rasterize a flat-lit triangle. RGB and depth are stored separately so
  // illuminated scenery can be re-used until the camera changes.
  function triangle(x, y, z, bx, by, bz, cx, cy, cz, col) {
    const x0 = max(0, Math.ceil(min(x, bx, cx))),
      x1 = min(w - 1, floor(max(x, bx, cx)))
    if (x1 < x0) return
    const y0 = max(0, Math.ceil(min(y, by, cy))),
      y1 = min(h - 1, floor(max(y, by, cy)))
    if (y1 < y0) return
    const ux = bx - x,
      uy = by - y,
      vx = cx - x,
      vy = cy - y,
      det = ux * vy - uy * vx
    if (abs(det) < 0.001) return
    const ax = vy / det,
      ay = -vx / det,
      dx = -uy / det,
      dy = ux / det
    for (let l = y0; l <= y1; l++) {
      let a = (x0 - x) * ax + (l - y) * ay,
        b = (x0 - x) * dx + (l - y) * dy,
        i = l * w + x0
      for (let k = x0; k <= x1; k++, a += ax, b += dx, i++) {
        if (a < -0.0001 || b < -0.0001 || a + b > 1.0001) continue
        const q = z + a * (bz - z) + b * (cz - z)
        if (q > depth[i]) {
          depth[i] = q
          color[i] = col
        }
      }
    }
  }
  function mesh(o, dynamic, flash) {
    const geo = o.geometry,
      p = geo.attributes.position.array,
      t = geo.attributes.tint.array,
      idx = geo.index.array
    let scratch = buffers.get(geo)
    if (!scratch) {
      scratch = { screen: new Float32Array(p.length), colors: new Uint32Array(idx.length / 3) }
      buffers.set(geo, scratch)
    }
    const s = scratch.screen,
      colors = scratch.colors,
      M = mat.multiplyMatrices(view, o.matrixWorld).elements
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i],
        y = p[i + 1],
        z = p[i + 2],
        d = -(M[2] * x + M[6] * y + M[10] * z + M[14])
      const inv = d > 0.18 ? 1 / d : 0
      s[i] = w * 0.5 + focal * inv * (M[0] * x + M[4] * y + M[8] * z + M[12])
      s[i + 1] = h * 0.5 - focal * inv * (M[1] * x + M[5] * y + M[9] * z + M[13])
      s[i + 2] = inv
    }
    for (let k = 0; k < idx.length; k += 3) {
      const a = 3 * idx[k],
        b = 3 * idx[k + 1],
        c = 3 * idx[k + 2],
        za = s[a + 2],
        zb = s[b + 2],
        zc = s[c + 2]
      if (!za || !zb || !zc) continue
      const x = s[a],
        y = s[a + 1],
        bx = s[b],
        by = s[b + 1],
        cx = s[c],
        cy = s[c + 1]
      if (max(x, bx, cx) < 0 || min(x, bx, cx) > w || max(y, by, cy) < 0 || min(y, by, cy) > h) continue
      if (!dynamic) {
        if (p[a + 1] === 0 && p[b + 1] === 0 && p[c + 1] === 0) continue
        if (za > 0.19 && abs(x - w / 2) < w * 0.245 && abs(y - h / 2) < h * 0.4) continue
      }
      const area = (bx - x) * (cy - y) - (cx - x) * (by - y)
      if (abs(area) < (dynamic ? 0.08 : 0.29)) continue
      let col = colors[k / 3]
      if (dynamic || !col) {
        const i = idx[k] * 4,
          metal = t[i + 3]
        const ux = p[b] - p[a],
          uy = p[b + 1] - p[a + 1],
          uz = p[b + 2] - p[a + 2],
          vx = p[c] - p[a],
          vy = p[c + 1] - p[a + 1],
          vz = p[c + 2] - p[a + 2]
        let X = uy * vz - uz * vy,
          Y = uz * vx - ux * vz,
          Z = ux * vy - uy * vx
        const mag = 1 / sqrt(X * X + Y * Y + Z * Z)
        if (!Number.isFinite(mag)) continue
        let lit = 0.46 + abs((-0.44 * X + 0.7 * Y - 0.61 * Z) * mag) * 0.63,
          spec = 0,
          hot = 0
        if (dynamic) {
          const sign = area > 0 ? -mag : mag
          const nx = (M[0] * X + M[4] * Y + M[8] * Z) * sign,
            ny = (M[1] * X + M[5] * Y + M[9] * Z) * sign,
            nz = (M[2] * X + M[6] * Y + M[10] * Z) * sign
          lit = 0.57 + max(0, ny * 0.81 - nx * 0.46 - nz * 0.33) * 0.81
          if (metal > 0 && metal < 3) {
            const sheen = max(0, 1 - abs(ny * 0.87 - nx * 0.5 - 0.46) * 4)
            spec = 15 + sheen * 96 + max(0, 1 - abs(nz) * 1.7) * 56
          }
          hot = flash * 330
        } else {
          for (let i = 0; i < 8; i++) {
            const f = fires[i],
              d = (p[a] - f.x) ** 2 + (p[a + 1] - f.y) ** 2 + (p[a + 2] - f.z) ** 2
            if (d < 13) hot += 250 / (1 + d) - 17
          }
        }
        if (metal >= 3) lit = 2
        col = pack(
          t[i] * 245 * lit + hot + spec,
          t[i + 1] * 254 * lit + hot * 0.42 + spec * (metal === 2 ? 0.7 : 1.04),
          t[i + 2] * 271 * lit + hot * 0.1 + spec * (metal === 2 ? 0.35 : 1.13),
        )
        if (!dynamic) colors[k / 3] = col
      }
      triangle(x, y, za, bx, by, zb, cx, cy, zc, col)
    }
  }
  function backdrop(camera) {
    const E = camera.matrixWorld.elements,
      X = E[12],
      Y = E[13],
      Z = E[14]
    for (let y = 0, i = 0; y < h; y++) {
      const v = (h * 0.5 - y) / focal
      let u = (-w * 0.5) / focal,
        rx = E[0] * u + E[4] * v - E[8],
        ry = E[1] * u + E[5] * v - E[9],
        rz = E[2] * u + E[6] * v - E[10]
      for (let x = 0; x < w; x++, i++, rx += E[0] / focal, ry += E[1] / focal, rz += E[2] / focal) {
        const d = -Y / ry
        let q = depth[i],
          c = color[i]
        if (d > 0 && d * q < 1) {
          const px = X + rx * d,
            pz = Z + rz * d,
            r = px * px + pz * pz
          if (
            r < 139.2 ||
            (pz > 8.5 && pz < 21.5 && abs(px) < 5.3) ||
            (pz < -9 && pz > -14 && abs(px) < 4.5)
          ) {
            const j = ((floor(pz * 157) & 1023) * 1024 + (floor(px * 157) & 1023)) * 4
            let lum = paving[j] * 0.72 + (paving[j + 2] - 128) * 0.56
            const border = abs(px),
              arc = abs(r - 46.25)
            if ((pz > 9 && border > 3.45) || (r > 90 && pz < 9)) lum *= 0.74
            let hot = 0
            const fx = pz > 10 ? 3.8 : pz > 4 ? 5.45 : pz > -6 ? 9.64 : 4.05,
              fz = pz > 10 ? 13.54 : pz > 4 ? 7.92 : pz > -6 ? -1 : -9.6
            hot = 345 / (2.1 + (border - fx) ** 2 + (pz - fz) ** 2)
            const line = abs(arc - 4.8) < 0.51 || abs(r - 9) < 0.22
            c = pack(
              lum + hot + (line ? 85 : 0),
              lum * 1.03 + hot * 0.48 + (line ? 56 : 0),
              lum * 1.11 + hot * 0.22,
            )
            depth[i] = q = 1 / d
          }
        }
        const halo = (rx + 0.051) ** 2 + (ry - 0.151) ** 2 + (rz + 1) ** 2
        if (!q) {
          const j =
            4 * ((floor((0.82 - 0.83 * ry) * 1024) & 1023) * 1024 + (floor(512 + rx * 163) & 1023))
          const l = cl(233 - ry * 174 - (cloud[j] - 94) * 0.86, 24, 255),
            a = 1 / (1 + halo * 22)
          let sun = halo < 0.00226 ? -1 : 110 * a + 118 * max(0, 1 - abs(halo - 0.00245) * 390)
          color[i] =
            sun < 0
              ? pack(27 + halo * 9100, 20 + halo * 5200, 25)
              : pack(l + sun, l + 17 + sun * 0.64, l + 31 + sun * 0.22)
        } else {
          const d = 1 / q,
            px = X + rx * d,
            py = Y + ry * d,
            pz = Z + rz * d
          let light = 1
          if (py > 0.05 && d < 32) {
            const j = 4 * ((floor(194 * py) & 1023) * 1024 + (floor((px + pz) * 194) & 1023))
            light = 0.35 + stone[j] * 0.0042
          }
          const fog = min(0.98, max(0, (d - 4) / (d + 23)) + max(0, -py * 0.08))
          const sun = 1 / (1 + halo * 5)
          light *= 1 - fog
          color[i] = pack(
            (c & 255) * light + (140 + sun * 115) * fog,
            ((c >> 8) & 255) * light + (169 + sun * 56) * fog,
            ((c >> 16) & 255) * light + (186 + sun * 22) * fog,
          )
        }
      }
    }
  }
  function cl(x, a, b) {
    return min(b, max(a, x))
  }
  function project(p) {
    temp.copy(p).applyMatrix4(view)
    const q = -1 / temp.z
    return [w / 2 + temp.x * focal * q, h / 2 - temp.y * focal * q, q]
  }
  function spot(cx, cy, q, r, red, green, blue, sy = 1) {
    if (q <= 0 || q > 1 || r < 0.25) return
    const inv = 1 / (r * r)
    for (let y = max(0, floor(cy - r * sy)); y < min(h, cy + r * sy); y++) {
      const dy = (y - cy) / sy
      for (let x = max(0, floor(cx - r)); x < min(w, cx + r); x++) {
        const i = y * w + x
        if (depth[i] > q * 1.1) continue
        const t = 1 - ((x - cx) ** 2 + dy * dy) * inv
        if (t < 0) continue
        const c = color[i],
          k = t * t
        color[i] = pack((c & 255) + red * k, ((c >> 8) & 255) + green * k, ((c >> 16) & 255) + blue * k)
      }
    }
  }
  function fx(o) {
    const g = o.geometry
    if (o.isPoints) {
      const p = g.attributes.position.array,
        s = g.attributes.dataP.array
      for (let i = 0; i < p.length; i += 3) {
        if (!s[i + 2]) continue
        temp.fromArray(p, i)
        const [x, y, q] = project(temp),
          a = s[i + 2] * 180
        spot(
          x,
          y,
          q,
          min(8, max(0.9, s[i] * focal * q)),
          a,
          a * (s[i + 1] === 1 ? 0.43 : 0.96),
          a * (s[i + 1] === 1 ? 0.05 : 1),
        )
      }
    } else if (g.type === 'PlaneGeometry') {
      const [x, y, q] = project(o.position)
      if (q <= 0 || q > 1) return
      const u = o.material.uniforms
      if (u.tint) {
        const c = u.tint.value,
          a = u.intensity.value * 115
        spot(x, y, q, focal * q * g.parameters.width * 0.37, c.x * a, c.y * a, c.z * a)
      } else {
        const r = q * focal
        for (let i = 0; i < 6; i++)
          spot(
            x + (i - 2.5) * r * 0.115,
            y + r * (0.2 + 0.068 * Math.sin(6 * U.time.value + i)),
            q,
            r * 0.22,
            301,
            146,
            22,
            1.85 + (i % 3) * 0.75,
          )
      }
    } else if (g.type === 'BufferGeometry' && g.attributes.uv) {
      const p = g.attributes.position.array,
        enemy = o.userData.enemy
      for (let i = 0; i < p.length; i += 6) {
        const k = (1 - i / p.length) * 82
        for (let j = 0; j <= 18; j++) {
          const f = j / 18
          temp.set(
            p[i] * (1 - f) + p[i + 3] * f,
            p[i + 1] * (1 - f) + p[i + 4] * f,
            p[i + 2] * (1 - f) + p[i + 5] * f,
          )
          const [x, y, q] = project(temp)
          spot(x, y, q, q * focal * 0.071, k, enemy ? k * 0.3 : k, enemy ? k * 0.07 : k * 1.32)
        }
      }
    }
  }
  return (scene, camera) => {
    if (canvas.width !== w || canvas.height !== h) resize()
    scene.updateMatrixWorld()
    focal = h * camera.projectionMatrix.elements[5] * 0.5
    view.copy(camera.matrixWorldInverse)
    if (!view.equals(oldMatrix)) {
      depth.fill(0)
      for (const o of scene.children) if (o.geometry?.attributes.tint) mesh(o, false, 0)
      backdrop(camera)
      background.set(color)
      baseDepth.set(depth)
      oldMatrix.copy(view)
    } else {
      color.set(background)
      depth.set(baseDepth)
    }
    for (const p of [U.hero.value, U.enemy.value]) {
      const [x, y, q] = project(p)
      spot(x, y, q, 0.94 * focal * q, -85, -84, -81, 0.39)
    }
    scene.traverseVisible((o) => {
      if (o.layers.mask === 4 && o.isMesh)
        mesh(o, true, o.material.defines.BOSS ? U.wounds.value.y : U.wounds.value.x)
    })
    for (const o of scene.children)
      if (o.visible && o.layers.mask === 2 && o.geometry && !o.geometry.attributes.tint) fx(o)
    ctx.putImageData(frame, 0, 0)
  }
}
