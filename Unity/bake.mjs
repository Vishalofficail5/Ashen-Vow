// Offline bridge. Three is only used at export time. No JS runs inside Unity.
import * as T from 'three'
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { architecture, obstacles } from '../src/world.js'
import { knight } from '../src/knight.js'
import { scene, fires } from '../src/render.js'
import { check } from './contracts.mjs'
import { readTakes } from './roll.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const out = join(root,'Assets/Resources/Keep')
const assets = resolve(root,'../assets')
mkdirSync(out,{recursive:true})
for(const name of readdirSync(assets)){
  if(name.endsWith('.mp3')) copyFileSync(join(assets,name),join(out,name.split(/[-_]/)[0]+'.mp3'))
  if(['brick.jpg','paving.jpg','weather.jpg'].includes(name)) copyFileSync(join(assets,name),join(out,name))
}
const json=name=>JSON.parse(readFileSync(join(assets,name+'.json'),'utf8'))
console.log(check(json('motions'),json('mercenary'),readFileSync(join(root,'Assets/Ashen/Combat.cs'),'utf8')))
const takes=[],seen=new Set(),duplicates=[]
if(process.argv[2]){
  const dir=resolve(process.argv[2])
  const files=readdirSync(dir,{recursive:true}).map(n=>n.replaceAll('\\','/')).sort()
  const overrides=files.includes('motions.json')?JSON.parse(readFileSync(join(dir,'motions.json'),'utf8')):{}
  for(const name of files){
    if(!/\.(glb|fbx)$/i.test(name)||/(^|\/)__MACOSX\/|(^|\/)\._/.test(name)) continue
    const bytes=readFileSync(join(dir,name))
    const id=createHash('sha256').update(bytes).digest('hex')
    if(seen.has(id)){duplicates.push(name);continue}
    const imported=await readTakes(bytes,name,overrides)
    for(const item of imported) console.log(item.name, 'slot',item.slot,'seconds',item.duration.toFixed(2))
    takes.push(...imported)
    seen.add(id)
  }
  if(!takes.length) throw Error('No skeletal GLB or FBX clips in '+dir)
}
const chunks=[]
function ints(...v){chunks.push(Buffer.from(Int32Array.from(v).buffer))}
function floats(...v){
  if(!v.every(Number.isFinite)) throw Error('Invalid joint or vertex')
  chunks.push(Buffer.from(Float32Array.from(v).buffer))
}
function position(p){ floats(p.x,p.y,-p.z) }
function transform(o){
  const q=o.quaternion
  position(o.position)
  floats(-q.x,-q.y,q.z,q.w)
}
function mesh(m){
  const {position:p,tint:c}=m.geometry.attributes, idx=m.geometry.index.array
  ints(p.count,idx.length)
  const v=new Float32Array(p.count*7)
  for(let i=0;i<p.count;i++){
    v.set([p.getX(i),p.getY(i),-p.getZ(i),c.getX(i),c.getY(i),c.getZ(i),c.getW(i)],i*7)
  }
  if(!v.every(Number.isFinite)) throw Error('Nonfinite mesh')
  chunks.push(Buffer.from(v.buffer))
  const t=Int32Array.from(idx)
  for(let i=0;i<t.length;i+=3) [t[i+1],t[i+2]]=[t[i+2],t[i+1]]
  chunks.push(Buffer.from(t.buffer))
}
architecture(true)
ints(103,scene.children.length)
for(const m of scene.children) mesh(m)
ints(obstacles.length)
for(const [x,z,r] of obstacles) floats(x,-z,r)
ints(fires.length)
fires.forEach(position)

function rig(enemy){
  const k=knight(enemy)
  const {roll,body,head,arms,legs,shield}=k.bones
  const bones=[k.root,roll,body,head,...legs.flatMap(l=>[l.hip,l.knee]),
    ...arms.flatMap(a=>[a.arm,a.fore,a.hand]),k.blade]
  if(shield) bones.push(shield)
  ints(bones.length)
  for(const b of bones){
    const meshes=b.children.filter(x=>x.isMesh)
    ints(bones.indexOf(b.parent),meshes.length)
    for(const m of meshes){
      ints(m.frustumCulled===false?1:0)
      mesh(m)
    }
  }
  // The runtime remaps frame 0.43 to each move's exact impact time.
  const list=['idle','jog','sprint','guard','heal','hit','dead','swing','swing','swing','swing','swing','roll',...(enemy?[]:takes)]
  ints(list.length)
  for(let j=0;j<list.length;j++){
    const custom=j>=13, state=j===1||j===2?'idle':custom?list[j].slot===12?'roll':list[j].slot===3?'guard':'idle':list[j]
    const frames=custom?list[j].frames:state==='idle'?91:61
    ints(frames)
    for(let i=0;i<frames;i++){
      const p=i/(frames-1)
      k.pose(p*(j===0?2.5:1),1,{
        baking:true, move:j===1 ? .75 : j===2 ? 1 : 0,state,combo:state==='swing'?j-7:0,
        age:p,progress:p,stride:p,duration:1,impact:.43,yaw:0,dodgeYaw:0
      })
      if(custom){
        list[j].apply(k.bones,p)
        if(shield) {
          // Shield faces left at rest and follows the forearm toward the opponent in defence.
          k.root.updateMatrixWorld(true)
          const target=new T.Vector3(-1,0,-.14)
          if(list[j].slot===3||list[j].slot===11) target.set(-.14,.04,-1)
          target.normalize().applyQuaternion(shield.parent.getWorldQuaternion(new T.Quaternion()).invert())
          shield.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),target)
        }
      }
      else if(j===12){
        // Retain the full somersault when no external take has been imported.
        roll.rotation.x=-2*Math.PI*p*p*(3-2*p)
        roll.position.y=.93-.49*Math.sin(p*Math.PI)
      }
      for(const b of bones) transform(b)
    }
  }
}
rig(false)
rig(true)
writeFileSync(join(out,'keep.bytes'),Buffer.concat(chunks))
const manifest={takes:takes.map(({name,slot,duration,contact})=>({name,slot,duration,contact})),duplicates}
writeFileSync(join(out,'takes.json'),JSON.stringify(manifest,null,2))
console.log('Exported Keep, both rigs and',takes.length,'takes. Duplicate files:',duplicates.length)
if(takes.some(t=>t.slot<0)) console.warn('Unassigned takes are review-only. Set their slots in motions.json before gameplay testing.')
