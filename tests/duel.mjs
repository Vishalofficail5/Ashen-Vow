import { strict as assert } from 'node:assert'
import { Duel } from '../src/duel.js'
const events = []
const game = new Duel([], (event) => events.push(event))
const dt = 1 / 90
const idle = { x: 0, y: 0 }
function advance(t, input = idle) {
  for (let i = 0; i < Math.round(t / dt); i++) game.tick(dt, input)
}
function faceGuard() {
  game.reset()
  game.player.z = 2
  game.boss.cooldown = 0
  advance(0.023)
  assert(game.active && game.locked)
  assert.equal(game.boss.state, 'swing')
}
faceGuard()
advance(0.52)
advance(0.35, { ...idle, guard: true })
assert.equal(game.player.hp, 110)
assert.equal(game.boss.state, 'hit')
assert(events.includes('parry'))
faceGuard()
advance(0.93, { ...idle, guard: true })
assert.equal(game.player.hp, 110)
assert(game.player.sp < 100)
assert(events.includes('block'))
faceGuard()
advance(0.54)
game.push('roll')
advance(0.42)
assert.equal(game.player.hp, 110)
assert(events.includes('evade'))
faceGuard()
advance(1.2)
assert.equal(game.player.hp, 83)
game.push('heal')
advance(0.78)
assert.equal(game.player.hp, 110)
assert.equal(game.player.flasks, 2)
advance(30)
assert.equal(game.ending, 'lost')
game.reset()
assert.equal(game.player.flasks, 3)
game.player.sp = 1
game.push('attack')
advance(0.12)
assert.equal(game.player.state, 'idle')
assert(events.includes('tired'))
advance(4)
assert.equal(game.player.sp, 100)
game.player.z = 2
game.reset()
for (let i = 0; i < 2700 && !game.ending; i++) {
  const a = game.player,
    b = game.boss,
    d = Math.hypot(a.z - b.z, a.x - b.x)
  const left = b.state === 'swing' ? b.impact - b.age : 10
  const guard = left < 0.14 && left >= -dt
  const attack = (b.state === 'hit' || left < -0.2) && d < 2.7 && a.sp > 31
  game.tick(dt, { x: 0, y: d > 2.1 ? 1 : 0, guard, attack })
}
assert.equal(game.ending, 'won')
assert.equal(game.player.hp, 110)
assert.equal(game.boss.hp, 0)
console.log(
  'Passed stamina, lock, parry, block, evade, damage, healing, loss, reset, dash and victory checks.',
)
game.reset()
game.player.z = 4.3
game.push('attack')
advance(0.41, { ...idle, y: 1, sprint: true })
assert.equal(game.player.combo, 3)
assert(game.boss.hp < game.boss.maxHP)
game.reset()
game.player.z = 1.65
game.push('attack')
advance(0.35, { ...idle, guard: true })
assert.equal(game.player.combo, 4)
assert.equal(game.boss.state, 'hit')
game.reset()
game.push('roll')
advance(0.55, { x: 1, y: 0 })
assert(game.player.x > 2 && game.player.x < 3.5)
game.reset()
game.player.z = 2
game.player.yaw = Math.PI
game.manual = true
game.push('attack')
advance(0.4)
assert.equal(game.boss.hp, game.boss.maxHP)
