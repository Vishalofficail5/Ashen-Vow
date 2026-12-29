import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Evaluate animation channels on the source hierarchy, independent of mesh topology.
// Read only embedded GLB data, without loading skins, textures or external URIs.
export async function readRoll(bytes,name){
  if(bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2) throw Error(name+': expected GLB 2')
  const end=20+bytes.readUInt32LE(12)
  const json=JSON.parse(bytes.toString('utf8',20,end))
  if(json.buffers.length!==1||json.buffers[0].uri||bytes.readUInt32LE(end+4)!==0x004e4942)
    throw Error(name+': expected one embedded buffer')
  json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(end+8).toString('base64')
  for(const k of ['materials','textures','images','skins','meshes','extensions','extensionsRequired','extensionsUsed']) delete json[k]
  for(const n of json.nodes){delete n.mesh; delete n.skin; delete n.extensions}
  json.animations.forEach(a=>a.channels=a.channels.filter(c=>c.target.path!=='weights'))
  globalThis.ProgressEvent ??= class { constructor(type,init){ Object.assign(this,init,{type}) } }
  const {scene,animations}=await new GLTFLoader().parseAsync(JSON.stringify(json),'')
  const clip=animations.find(c=>c.duration>0)
  if(!clip) throw Error(name+': missing motion')
  const mixer=new T.AnimationMixer(scene)
  mixer.clipAction(clip).setLoop(T.LoopOnce,1).play().clampWhenFinished=true
  const nodes=[]
  scene.traverse(n=>nodes.push(n))
  const norm=s=>s.toLowerCase().replace(/[^a-z]/g,'')
  function find(...names){
    for(const key of names){
      const n=nodes.find(n=>norm(n.name).endsWith(key))
      if(n) return n
    }
    throw Error(name+': cannot identify '+names.join('/')+' in '+nodes.map(n=>n.name).join(','))
  }
  const hips=find('hips','pelvis'), neck=find('neck','head')
  const sides=['left','right'].map(s=>{
    const a=s[0]
    return [
      find(s+'upleg',s+'thigh','thigh'+a,'upperleg'+a),
      find(s+'leg',s+'shin','calf'+a,'lowerleg'+a),
      find(s+'foot','foot'+a),
      find(s+'arm',s+'upperarm','upperarm'+a),
      find(s+'forearm',s+'lowerarm','lowerarm'+a),
      find(s+'hand','hand'+a)]
  })
  const pt=n=>n.getWorldPosition(new T.Vector3())
  const dir=(a,b)=>pt(b).sub(pt(a)).normalize()
  const basis=(j)=>{
    const x=dir(sides[0][j],sides[1][j])
    const z=x.clone().cross(dir(hips,neck)).normalize()
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z))
  }
  mixer.setTime(0)
  const inv=basis(0).invert()
  const origin=pt(hips)
  const len=pt(sides[0][0]).distanceTo(pt(sides[0][1]))+pt(sides[0][1]).distanceTo(pt(sides[0][2]))
  if(len<1e-5) throw Error(name+': zero leg length')
  return {frames:Math.max(61,Math.ceil(clip.duration*60)+1),apply({roll,body,arms,legs},p){
    mixer.setTime(clip.duration*p)
    roll.quaternion.copy(inv).multiply(basis(0))
    roll.position.y=T.MathUtils.clamp(.93+(pt(hips).y-origin.y)*.85/len,.28,1.18)
    const chest=inv.clone().multiply(basis(3))
    body.quaternion.copy(roll.quaternion).invert().multiply(chest)
    const align=(bone,a,b,parent)=>{
      const v=dir(a,b).applyQuaternion(inv).applyQuaternion(parent.clone().invert())
      bone.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),v)
      return parent.clone().multiply(bone.quaternion)
    }
    sides.forEach(([h,k,f,u,l,w],i)=>{
      const leg=legs[i],arm=arms[i]
      align(leg.knee,k,f,align(leg.hip,h,k,roll.quaternion))
      align(arm.fore,l,w,align(arm.arm,u,l,chest))
    })
  }}
}
