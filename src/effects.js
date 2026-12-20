import * as T from 'three'
import { scene, camera, shader, fires, U } from './render.js'
import { rand, sin, cos, TAU, min, max, clamp } from './mesh.js'
const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
let billboards = [],
  flames = []
export function luminous(scale, color, power = 1) {
  let mat = shader(
    `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec2 v;uniform vec3 tint;uniform float intensity;void main(){
 float d=length(v-.5)*2.;
 float f=pow(max(0.,1.-d),3.)+exp(-12.*d)*1.7;
 gl_FragColor=vec4(tint*f*intensity,1.);}`,
    { ...additive, uniforms: { tint: { value: new T.Vector3(...color) }, intensity: { value: power } } },
  )
  const obj = new T.Mesh(new T.PlaneGeometry(scale, scale), mat)
  obj.layers.set(1)
  scene.add(obj)
  billboards.push(obj)
  return obj
}
export function flamesFX() {
  const fire = shader(
    `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec2 v;uniform sampler2D weather;uniform float time;
 void main(){
 vec2 p=vec2((v.x-.5)*2.,v.y);
 vec3 noise=texture2D(weather,vec2(p.x*.18,p.y*.26-time*.38)).rgb;
 float x=abs(p.x+.52*p.y*(noise.r-.5)+.08*sin(p.y*7.-time*3.)+.19*p.y);
 float s=1.-p.y-x;
 s+=.79*(noise.g-.53)+.42*(noise.b-.5);
 float a=smoothstep(.07,.28,s)*smoothstep(0.,.11,p.y);
 vec3 c=mix(vec3(1.,.12,.008),vec3(1.,.76,.18),smoothstep(.28,.74,s));
 c+=vec3(.24,.29,.52)*smoothstep(.48,.85,s);
 gl_FragColor=vec4(c,a);
 }`,
    additive,
  )
  fires.forEach((p, i) => {
    let obj = new T.Mesh(new T.PlaneGeometry(1.32, 1.72), fire)
    obj.position.copy(p)
    obj.position.y += 0.44
    obj.layers.set(1)
    scene.add(obj)
    billboards.push(obj)
    flames.push(obj)
    luminous(5, [1, 0.275, 0.026], 0.79).position.copy(p)
    luminous(2, [1, 0.35, 0.04], 0.69).position.copy(p)
  })
}
const pool = [],
  count = 1450
let cursor = 0
const g = new T.BufferGeometry()
const pos = new T.BufferAttribute(new Float32Array(count * 3), 3),
  info = new T.BufferAttribute(new Float32Array(count * 3), 3)
g.setAttribute('position', pos)
g.setAttribute('dataP', info)
for (let i = 0; i < count; i++) pool.push({ life: 0 })
export function burst(x, y, z, amount = 29, kind = 1, force = 1) {
  for (let i = 0; i < amount; i++) {
    let p = pool[cursor++ % 370],
      a = rand(0, TAU),
      s = rand(0.25, 4) * force
    Object.assign(p, {
      x,
      y,
      z,
      dx: cos(a) * s,
      dz: sin(a) * s,
      dy: rand(0.1, 4) * force,
      size: rand(0.018, 0.074),
      life: rand(0.19, 0.72),
      kind,
    })
  }
}
const sparks = new T.Points(
  g,
  shader(
    `attribute vec3 dataP; varying vec3 data;
void main(){
data=dataP;
vec4 p=modelViewMatrix*vec4(position,1.);
gl_PointSize=clamp(800.*data.x/max(.4,-p.z),1.,40.);
gl_Position=projectionMatrix*p;
}`,
    `varying vec3 data;
void main(){
 float r=length(gl_PointCoord-.5)*2.;
 vec3 c=data.y<.5?vec3(.81,.81,.75):data.y<1.5?vec3(1.,.31,.028):data.y<2.5?vec3(1.,.74,.25):vec3(.65,.89,1.);
 gl_FragColor=vec4(c*(max(0.,1.-r)*.65+1.37*max(0.,1.-2.6*r))*data.z,1.);
}`,
    additive,
  ),
)
sparks.layers.set(1)
sparks.frustumCulled = false
scene.add(sparks)
export function effects(t, dt) {
  for (let m of billboards) m.quaternion.copy(camera.quaternion)
  flames.forEach((m, i) => {
    m.scale.y = 0.86 + 0.13 * sin(t * 7 + i) + 0.047 * sin(t * 16 + i)
    m.rotation.y += 0.03
  })
  for (let i = 0; i < count; i++) {
    let p = pool[i]
    if (i < 370) {
      p.life -= dt
      if (p.life > 0) {
        p.x += p.dx * dt
        p.z += p.dz * dt
        p.y += p.dy * dt
        p.dy -= dt * 7.4
        pos.setXYZ(i, p.x, p.y, p.z)
        info.setXYZ(i, p.size, p.kind, clamp(p.life * 5) * 2)
      } else info.setZ(i, 0)
    } else {
      let fire = i < 770
      if (p.life <= 0) {
        let f = fires[i % 8]
        Object.assign(p, {
          life: rand(0.7, 2.35),
          x: fire ? f.x + rand(-0.43, 0.43) : rand(-12, 12),
          z: fire ? f.z + rand(-0.43, 0.43) : rand(-11, 22),
          y: fire ? f.y + rand(0, 0.37) : rand(0.17, 8),
          size: rand(0.009, 0.058),
          kind: fire || rand() > 0.63 ? 1 : 0,
        })
        if (t < 0.14 && fire) p.y += rand(0, 1.8)
      }
      p.life -= dt * (fire ? 1 : 0.22)
      p.x += (sin(t * 3 + i) * (fire ? 0.65 : 0.22) - 0.21) * dt
      p.z += 0.12 * cos(t + i) * dt
      p.y += dt * (fire ? 1.03 : 0.1 + sin(i + t) * 0.12)
      pos.setXYZ(i, p.x, p.y, p.z)
      info.setXYZ(i, p.size, p.kind, p.life * (p.kind ? 1 : 0.32))
    }
  }
  pos.needsUpdate = true
  info.needsUpdate = true
}
// Sweep a fading ribbon through the real blade positions
export function trail(weapon, boss) {
  let g = new T.BufferGeometry(),
    n = 13,
    v = new T.BufferAttribute(new Float32Array(6 * n), 3)
  const indices = [],
    uv = []
  for (let i = 0; i < n; i++) {
    let k = i * 2
    if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    uv.push(i / (n - 1), 0, i / (n - 1), 1)
  }
  g.setIndex(indices)
  g.setAttribute('position', v)
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  let obj = new T.Mesh(
    g,
    shader(
      `varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      `varying vec2 tex;void main(){gl_FragColor=vec4(${boss ? '1.,.285,.025' : '.71,.88,1.'},(1.-tex.x)*(.25+.52*tex.y));}`,
      additive,
    ),
  )
  scene.add(obj)
  obj.layers.set(1)
  obj.frustumCulled = false
  obj.userData.enemy = boss
  const history = []
  return (active, time) => {
    obj.visible = active
    if (!active) {
      history.length = 0
      return
    }
    const a = weapon.localToWorld(new T.Vector3(0, 0, -0.31))
    const b = weapon.localToWorld(new T.Vector3(0, 0, -1.54))
    history.unshift({ time, a, b })
    while (history.length > 2 && history[history.length - 2].time < time - 0.1) history.pop()
    let j = 0
    for (let i = 0; i < n; i++) {
      const stamp = time - (0.1 * i) / (n - 1)
      while (j + 1 < history.length && history[j + 1].time > stamp) j++
      const p = history[j],
        q = history[j + 1] || p
      const k = clamp((p.time - stamp) / (p.time - q.time || 1))
      v.setXYZ(i * 2, ...p.a.clone().lerp(q.a, k))
      v.setXYZ(i * 2 + 1, ...p.b.clone().lerp(q.b, k))
    }
    v.needsUpdate = true
  }
}
