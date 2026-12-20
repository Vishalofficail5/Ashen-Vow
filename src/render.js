import { rasterizer } from './software.js'
import * as T from 'three'
import skyURL from '../assets/sky.jpg'
import pavingURL from '../assets/paving.jpg'
import brickURL from '../assets/brick.jpg'
import weatherURL from '../assets/weather.jpg'
import { clamp, min, max } from './mesh.js'
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 1, 0.06, 290)
const surface = document.createElement('canvas')
const gl = surface.getContext('webgl2', {
  alpha: false,
  antialias: true,
  powerPreference: 'high-performance',
})
const debug = gl?.getExtension('WEBGL_debug_renderer_info')
export const software =
  !gl ||
  !!(debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
const canvas = software ? document.createElement('canvas') : surface
export const renderer = software
  ? { domElement: canvas, info: { render: { mode: 'cpu' } } }
  : new T.WebGLRenderer({ canvas, context: gl })
document.querySelector('#view').appendChild(canvas)
let cpuDraw
let scale = 1
export function resize(q = scale) {
  scale = q
  camera.aspect = innerWidth / innerHeight
  camera.fov = 54 + clamp(1.32 - camera.aspect, 0, 0.9) * 22
  camera.updateProjectionMatrix()
  if (software) {
    const ratio = min(devicePixelRatio, Math.sqrt(510000 / (innerWidth * innerHeight))) * scale
    canvas.width = Math.floor(innerWidth * ratio)
    canvas.height = Math.floor(innerHeight * ratio)
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    return
  }
  renderer.setPixelRatio(
    min(devicePixelRatio, 1.7, Math.sqrt(2200000 / innerWidth / innerHeight)) * scale,
  )
  renderer.setSize(innerWidth, innerHeight)
}
resize()
addEventListener('resize', () => resize())
export const fires = Array.from({ length: 8 }, () => new T.Vector3(0, -200, 0))
export const U = {
  time: { value: 0 },
  sun: { value: new T.Vector3(-0.051, 0.151, -1).normalize() },
  hero: { value: new T.Vector3() },
  enemy: { value: new T.Vector3() },
  fires: { value: fires },
  wounds: { value: new T.Vector2() },
  rage: { value: 0 },
  shadow: { value: null },
  shadowMatrix: { value: new T.Matrix4() },
}
export const ready = Promise.all(
  Object.entries({ sky: skyURL, paving: pavingURL, brick: brickURL, weather: weatherURL }).map(
    async ([k, url]) => {
      let tx = await new T.TextureLoader().loadAsync(url)
      tx.wrapS = tx.wrapT = T.RepeatWrapping
      if (k !== 'sky') tx.flipY = false
      tx.anisotropy = k === 'paving' ? 4 : 2
      U[k] = { value: tx }
    },
  ),
)
const boiler = `
uniform sampler2D sky,brick,paving,weather;
uniform vec3 sun,hero,enemy,fires[8];
uniform vec2 wounds;
uniform float time,rage;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
`
export function shader(vertexShader, fragmentShader, opts = {}) {
  return new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: U, side: T.DoubleSide, ...opts })
}
export function skyDome() {
  const sky = shader(
    `
 varying vec3 ray;
 void main(){
 ray=position;
 gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
 gl_Position.z=gl_Position.w;
 }`,
    boiler +
      `
 varying vec3 ray;
 void main(){
 vec3 v=normalize(ray);
 float h=max(0.,v.y);
 vec2 uv=vec2(atan(v.x,-v.z)/6.283+.5,.18+asin(h)*.83);
 vec3 nc=texture2D(sky,uv+vec2(time*.00011,0)).rgb;
 float d=length(v-sun);
 float aura=exp(-d*4.2);
 float c=nc.r*.74+.27*nc.b;
 float density=smoothstep(.23,.83,c+.22*h-.4*aura);
 vec3 base=mix(vec3(.91,.854,.75),vec3(.18,.34,.46),smoothstep(-.04,.48,h));
 vec3 storm=mix(vec3(.43,.51,.57),vec3(.061,.105,.16),sat(density*.85+h*.43));
 vec3 color=mix(base,storm,density);
 color+=(nc.g-.48)*(.3*density+.09);
 color+=vec3(1.,.63,.26)*aura*(.45+.32*nc.b);
 color=mix(vec3(.77,.75,.69)+vec3(.22,.12,.03)*aura,color,smoothstep(-.11,.082,v.y));
 // Ring of the dying sun
 float r=.049;
 float corona=abs(d-r);
 float angle=atan(v.y-sun.y,v.x-sun.x);
 float fire=texture2D(weather,vec2(angle*.9,corona*7.-time*.015)).r;
 color+=vec3(1.,.61,.2)*exp(-corona*50.)*(.65+.45*fire);
 color+=vec3(1.,.82,.43)*exp(-corona*310.)*2.0;
 vec3 core=vec3(.094,.088,.098)+vec3(.52,.24,.07)*pow(sat(d/r),6.)+.08*nc.r;
 color=mix(color,core,(1.-smoothstep(r-.003,r-.001,d))*(1.-.23*density));
 color+=vec3(.12,.077,.022)*exp(-d*1.7)*sin(14.*angle+nc.r)*sat(d*9.);
 gl_FragColor=vec4(color,1.);
 }`,
    { depthWrite: false, side: T.BackSide },
  )
  const m = new T.Mesh(new T.SphereGeometry(150, 48, 24), sky)
  m.frustumCulled = false
  m.renderOrder = 200
  m.layers.set(1)
  scene.add(m)
}
camera.layers.enable(1)
camera.layers.enable(2)
const vs = `
 attribute vec4 tint;
 varying vec3 wp;
 varying vec4 col;
 varying vec3 local;
 void main(){
 local=position;
 wp=(modelMatrix*vec4(position,1.)).xyz;
 col=tint;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`
const fs =
  boiler +
  `
 varying vec3 wp,local;
 varying vec4 col;
 uniform mat4 shadowMatrix;
 uniform sampler2D shadow;
 float visibility(){
 vec3 st=(shadowMatrix*vec4(wp,1.)).xyz*.5+.5;
 if(max(abs(st.x-.5),abs(st.y-.5))>.498)return 1.;
 float z=st.z-.00115;
 vec2 e=vec2(.00031,0.);
 return .25*(step(z,texture2D(shadow,st.xy+e.xy).x)+step(z,texture2D(shadow,st.xy-e.xy).x)+
 step(z,texture2D(shadow,st.xy+e.yx).x)+step(z,texture2D(shadow,st.xy-e.yx).x));
 }
 void main(){
 #ifdef WORLD
 // Cut away solid masonry between the camera and the duelist near walls.
 vec3 axis=hero+vec3(0.,1.,0.)-cameraPosition;
 vec3 eye=wp-cameraPosition;
 float along=dot(axis,eye)/dot(axis,axis);
 if(wp.y>.35&&along<.98&&length(eye-axis*along)<1.14*along+.54)discard;
 #endif
 float k=col.w;
 vec3 v=cameraPosition-wp;
 float d=length(v);
 v/=d;
 vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
 vec3 albedo=col.xyz;
 vec3 light=normalize(vec3(-.46,.78,-.64));
 vec3 amber=vec3(1.,.425,.104);
 float shine=.0;
 float wet=0.;
 vec3 result;
 #ifdef DISTANT
 float sunlit=max(dot(n,light),.0);
 result=albedo*(vec3(.55,.66,.77)+vec3(.68,.59,.53)*sunlit);
 #else
 vec3 pat=texture2D(weather,wp.xz*.106+wp.yy*.055).rgb;
 float shade=visibility();
 #ifdef WORLD
 vec3 an=abs(n);
 bool horizontal=an.y>.68;
 vec2 uv=horizontal?wp.xz:(an.x>an.z?wp.zy:wp.xy);
 vec3 tex=texture2D(brick,uv*.19).rgb;
 if(k<.5){
  if(abs(wp.y)<.02 && horizontal){
    tex=texture2D(paving,uv*.153).rgb;
    wet=smoothstep(.32,.79,pat.x+.1*pat.y);
    vec2 p=wp.xz;
    float radial=length(p);
    if(radial<9.1){
     float a=atan(p.x,p.y);
     float mark=abs(radial-6.8);
     float rune=abs(fract(a*12.7324)-.5);
     float ring=min(min(abs(mark-.3),abs(mark-.394)),abs(radial-2.95));
     ring=min(ring,abs(radial-3.12));
     if(ring<.029 || (abs(mark-rune*.43)<.035 && rune<.38)) albedo=vec3(.91,.69,.37);
    }
  }
  vec2 b=tex.gb-.5;
  n=normalize(n+(horizontal?vec3(-b.x,0.,-b.y):(an.x>an.z?vec3(0.,-b.y,-b.x):vec3(-b.x,-b.y,0.)))*.89);
  albedo*=tex.r*1.39;
 }else if(k<1.5){albedo*=.81+.38*pat.g;}
 albedo*=.44+.48*pat.y+.54*pat.z;
 if(k<1.5)albedo=mix(albedo,albedo*vec3(.62,.68,.39),smoothstep(.65,.91,pat.r+.12*pat.b)*.87);
 shine=wet*.44+.055;
 #else
 vec3 noise=texture2D(weather,(local.xy+local.z*.68)*1.3).rgb;
 albedo*=.69+.29*noise.g+.25*noise.b;
 if(k>.5&&k<2.5){
  shine=k>1.5?.95:.82;
  n=normalize(n+.075*(noise-.5));
 }
 #endif
 float nd=dot(light,n);
 float rim=pow(1.-sat(dot(n,v)),3.);
 vec3 refl=reflect(-v,n);
 float spec=pow(sat(dot(light,refl)),24.)*shade;
 float skyLight=.5+.5*n.y;
 vec3 amb=mix(vec3(.205,.197,.218),vec3(.468,.562,.68),skyLight);
 result=albedo*(amb+vec3(.801,.688,.545)*max(nd,0.)*shade);
 result+=vec3(1.,.82,.58)*spec*shine;
 #ifdef WORLD
 result+=vec3(.195,.239,.279)*rim*wet;
 float ao=min(length((wp-hero)*vec3(.9,1.,.85)),length((wp-enemy)*vec3(.6,1.,.55)));
 result*=.32+.68*smoothstep(.0,1.03,ao);
 result*=1.-.32*wet;
 #else
 vec3 metal=k>1.5?vec3(1.,.68,.29):vec3(.76,.876,1.);
 float streak=smoothstep(.36,.68,refl.y)*(1.-smoothstep(.64,.95,refl.y));
 result+=metal*(.1*skyLight+.45*streak+.21*sat(refl.y)+rim*.57)*shine;
 result+=vec3(1.,.82,.56)*rim*(.22+.55*max(0.,nd));
 result+=vec3(.45,.53,.67)*pow(sat(dot(refl,normalize(vec3(1.,.34,.5)))),12.)*shine;
 #ifdef BOSS
 result+=wounds.y*vec3(1.,.5,.24);
 if(k>2.9)result+=amber*rage*.55;
 #else
 result+=wounds.x*vec3(.84,.51,.2);
 #endif
 #endif
 for(int i=0;i<8;i++){
   vec3 L=fires[i]-wp;
   float r2=dot(L,L);
   if(r2<35.){
    L=normalize(L);
    float flick=1.+.071*cos(time*10.+float(i)*5.);
    float hot=flick*max(0.,3.4/(.47+r2)-.10);
    result+=amber*hot*(albedo*(.13+max(dot(n,L),.0))+shine*1.33*pow(max(.0,dot(L,refl)),13.));
   }
 }
 vec3 flame=enemy+vec3(0.,1.35,0.)-wp;
 result+=amber*(.085+.52*rage)*max(0.,2./(.88+dot(flame,flame))-.09);
 if(k>2.8)result=col.xyz*(k-1.55)+result*.35;
 #endif
 float sunFacing=pow(sat(dot(-v,sun)),9.);
 float low=exp(-max(-1.2,wp.y)*.138);
 float fog=1.-exp(-max(0.,d-4.)*(.0135+.012*low));
 fog=max(fog,smoothstep(62.,192.,d));
 fog=max(fog,smoothstep(1.,16.,-wp.y)*.85);
 vec3 haze=mix(vec3(.32,.437,.55),vec3(.944,.833,.667),sunFacing*.52+smoothstep(25.,180.,d)*.28);
 haze+=.081*low;
 result=mix(result,haze,fog);
 result+=vec3(.092,.065,.041)*sunFacing*sat(d/33.);
 gl_FragColor=vec4(result,1.);
 }`
export const worldMat = shader(vs, fs, { defines: { WORLD: 1 } })
export const hillsMat = shader(vs, fs, { defines: { DISTANT: 1 } })
export const heroMat = shader(vs, fs)
export const bossMat = shader(vs, fs, { defines: { BOSS: 1 } })
const depth = new T.MeshDepthMaterial({ side: T.DoubleSide })
const sunCam = new T.OrthographicCamera(-21, 21, 21, -21, 1, 90)
sunCam.position.set(-23, 39, -27)
sunCam.lookAt(0, 0, 5)
sunCam.updateMatrixWorld()
const shadows = new T.WebGLRenderTarget(1536, 1536, { depthTexture: new T.DepthTexture(1536, 1536) })
U.shadow.value = shadows.depthTexture
U.shadowMatrix.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse)
sunCam.layers.enable(2)
let iteration = 0
export function draw() {
  if (software) {
    cpuDraw ??= rasterizer(canvas, U, fires)
    cpuDraw(scene, camera)
    return
  }
  if (scale > 0.8 || iteration++ % 2 === 0) {
    renderer.setRenderTarget(shadows)
    scene.overrideMaterial = depth
    renderer.render(scene, sunCam)
    scene.overrideMaterial = null
    renderer.setRenderTarget(null)
  }
  renderer.render(scene, camera)
}
