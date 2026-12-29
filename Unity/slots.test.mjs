import {strict as assert} from 'node:assert'
import {slotFor} from './slots.mjs'
const cases={
  "Dodge_-_roll (2).glb": 12,
  "Idle_-_with_a_shield.glb": 0,
  "Run_-_sprint.glb": 2,
  "Shield_-_bash.glb": 11,
  "Sword_-_dash_slash_Sword_Enter.glb": 10,
  "Sword_-_heavy_slash_A.glb": 9,
  "Sword_-_dash_slash.glb": 10,
  "Sword_-_slash.glb": 7,
  "Sword_-_slash_combo.glb": 8,
  "Block_-_with_the_sword.glb": 3,
  "Dodge_-_right.glb": 12,
  "Walk_Bwd.fbx": 1,
  "magical.fbx": -1
}
for(const [file,slot] of Object.entries(cases)) assert.equal(slotFor(file),slot,file)
console.log('Passed',Object.keys(cases).length,'animation routing checks')
