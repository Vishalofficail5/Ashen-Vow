import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Evaluate animation channels on the source hierarchy, independent of mesh topology.
// Read only embedded GLB data, without loading skins, textures or external URIs.
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { slotFor } from './slots.mjs'

async function source(bytes,name){
  if(/\.fbx$/i.test(name)){
    // Animation-only read. Never request textures or referenced local files.
    const manager=new T.LoadingManager()
    manager.addHandler(/.*/, {load:()=>new T.Texture(),setPath(){return this}})
    // r180 uses window for embedded image URLs and optional camera dimensions.
    const original=globalThis.window
    globalThis.window={URL:{createObjectURL:()=> 'blob:unused'},innerWidth:1920,innerHeight:1080}
    try {
      const scene=new FBXLoader(manager).parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
      return {scene,animations:scene.animations}
    } finally {
      if(original===undefined) delete globalThis.window
      else globalThis.window=original
    }
  }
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
  return new GLTFLoader().parseAsync(JSON.stringify(json),'')
}

export async function readTakes(bytes,name,overrides){
  const {scene,animations}=await source(bytes,name)
  if(!animations.length) throw Error(name+': no animation channels')
  return animations.map((clip,i)=>{
    if(!(clip.duration>0 && clip.duration<=600)) throw Error(name+': invalid duration')
    const label=name+' #'+(i+1)+' '+clip.name
    const option=overrides[label]??overrides[name]??{}
    const slot=option.slot??slotFor(animations.length>1?clip.name+' '+name:name+' '+clip.name)
    if(!Number.isInteger(slot)||slot< -1||slot>12) throw Error('Invalid motion slot: '+label)
    const take=sample(scene.clone(true),clip,label,slot)
    if(option.contact!=null){
      if(!(option.contact>0&&option.contact<1)) throw Error('Invalid contact fraction: '+label)
      take.contact=option.contact
    }
    return take
  })
}
function sample(scene,clip,name,slot){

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
  // Derive a stable facing from the unanimated bind pose, before sampling windups.
  const inv=basis(0).invert()
  const bindHead=find('head')
  const world=n=>n.getWorldQuaternion(new T.Quaternion())
  const headRest=world(bindHead).invert()
  const wrist=sides[1][5], wristRest=world(wrist).invert()
  mixer.setTime(0)
  const origin=pt(hips)
  const len=pt(sides[0][0]).distanceTo(pt(sides[0][1]))+pt(sides[0][1]).distanceTo(pt(sides[0][2]))
  if(len<1e-5) throw Error(name+': zero leg length')
  // Estimate the first hard contact from the fastest forward reach of the striking hand.
  let contact=.43
  if(slot>=7&&slot<=11){
    let best=-Infinity,prev
    for(let i=0;i<=100;i++){
      mixer.setTime(clip.duration*i/100)
      const now=pt(sides[slot===11?0:1][5]).sub(pt(hips)).applyQuaternion(inv)
      if(i>10&&i<89){
        const score=(-now.z+1.8*now.distanceTo(prev)-.42*Math.abs(now.x))/len-.17*i/100
        if(score>best){best=score;contact=i/100}
      }
      prev=now
    }
  }
  const relative=(node,rest)=>inv.clone().multiply(world(node)).multiply(rest).multiply(inv.clone().invert())
  return {name,slot,duration:clip.duration,contact,frames:Math.max(61,Math.ceil(clip.duration*60)+1),apply({roll,body,head,arms,legs},p){
    mixer.setTime(clip.duration*p)
    roll.quaternion.copy(inv).multiply(basis(0))
    roll.position.y=T.MathUtils.clamp(.93+(pt(hips).y-origin.y)*.85/len,.28,1.18)
    const chest=inv.clone().multiply(basis(3))
    body.quaternion.copy(roll.quaternion).invert().multiply(chest)
    head.quaternion.copy(chest).invert().multiply(relative(bindHead,headRest))
    const align=(bone,a,b,parent)=>{
      const v=dir(a,b).applyQuaternion(inv).applyQuaternion(parent.clone().invert())
      bone.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),v)
      return parent.clone().multiply(bone.quaternion)
    }
    sides.forEach(([h,k,f,u,l,w],i)=>{
      const leg=legs[i],arm=arms[i]
      align(leg.knee,k,f,align(leg.hip,h,k,roll.quaternion))
      const lower=align(arm.fore,l,w,align(arm.arm,u,l,chest))
      if(i===1){
        const blade=arm.hand.children.find(c=>c.isGroup)
        if(blade){
          const weapon=relative(wrist,wristRest)
          const neutral=new T.Vector3(0,1,0)
          if(slot>=7&&slot<=10){
            // Align at contact, retaining the clip's wrist action on either side.
            if(!this.atContact){
              mixer.setTime(clip.duration*contact)
              this.atContact=relative(wrist,wristRest).invert()
              mixer.setTime(clip.duration*p)
            }
            weapon.multiply(this.atContact)
            neutral.set(0,0,-1)
          }
          const target=neutral.applyQuaternion(weapon)
          blade.quaternion.copy(lower).invert().multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),target))
        }
      }
    })
  }}
}
