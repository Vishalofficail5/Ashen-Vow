import * as T from 'three'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'
import { rasterizer } from './software.js'
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 16 / 9, 0.06, 290)
export const canvas = createCanvas(960, 540)
export const fires = Array.from({ length: 8 }, () => new T.Vector3())
export const U = {
  time: { value: 0 },
  hero: { value: new T.Vector3() },
  enemy: { value: new T.Vector3() },
  wounds: { value: new T.Vector2() },
  rage: { value: 0 },
}
for (const name of ['paving', 'brick', 'sky']) {
  const image = await loadImage(fileURLToPath(new URL('../assets/' + name + '.jpg', import.meta.url)))
  U[name] = { value: { image } }
}
export const shader = (vertex, fragment, options = {}) =>
  new T.ShaderMaterial({ uniforms: U, ...options })
export const worldMat = shader(),
  hillsMat = shader(),
  heroMat = shader(),
  bossMat = shader(null, null, { defines: { BOSS: 1 } })
const render = rasterizer(canvas, U, fires)
export const draw = () => render(scene, camera)
