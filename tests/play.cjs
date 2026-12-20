const { chromium } = require('playwright')
const { strict: assert } = require('node:assert')
;(async () => {
  const browser = await chromium.launch({
    executablePath: require('node:fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 0.5 })
    page.setDefaultTimeout(120000)
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 2000))
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() => {
      window.sfx = []
      const play = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer.duration !== 2) sfx.push(Number(this.buffer.duration.toFixed(2)))
        return play.apply(this, args)
      }
    })
    const app = require('http')
      .createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html')
        res.end(require('fs').readFileSync('tests/test.html'))
      })
      .listen(0, '127.0.0.1')
      .unref()
    await new Promise((r) => app.once('listening', r))
    await page.goto('http://127.0.0.1:' + app.address().port)
    await page.waitForFunction(() => window.loaded, null, { timeout: 120000 })
    console.log('renderer', await page.evaluate(() => test.renderer.info.render))
    const step = (seconds) =>
      page.evaluate((t) => {
        test.step(t)
        return test.game
      }, seconds)
    const shot = (name) =>
      page.screenshot({ path: 'tests/' + name + '.jpg', quality: 92, timeout: 120000 })
    // Record the actual articulated weapon tip through idle and an attack.
    const tip = () =>
      page.evaluate(() => {
        const sword = test.player.blade
        sword.updateWorldMatrix(true, false)
        return sword.position.clone().set(0, 0, -1.54).applyMatrix4(sword.matrixWorld).toArray()
      })
    const delta = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
    const first = await tip()
    await step(0.54)
    assert(delta(first, await tip()) > 0.25)
    await page.keyboard.down('k')
    await step(0.2)
    await page.keyboard.up('k')
    await page.keyboard.press('j')
    const path = []
    for (let i = 0; i < 12; i++) {
      await step(1 / 24)
      path.push(await tip())
    }
    assert(Math.max(...path.map((v) => v[0])) - Math.min(...path.map((v) => v[0])) > 2)
    await page.evaluate(() => test.restart())
    await page.keyboard.down('w')
    let g = await step(2.65)
    console.log('engagement', g.boss.state, g.player.z, g.boss.z)
    await page.keyboard.up('w')
    assert(g.active && g.locked)
    await shot('fight')
    await page.mouse.down()
    g = await step(0.36)
    await page.mouse.up()
    console.log('cut', g.boss.hp, g.player.hp)
    assert(g.boss.hp < g.boss.maxHP)
    await shot('strike')
    g = await step(0.64)
    assert(g.player.hp < g.player.maxHP)
    await page.keyboard.press('r')
    g = await step(0.981)
    console.log('restored', g.player.hp, g.player.flasks)
    assert.equal(g.player.flasks, 2)
    await page.keyboard.press('Escape')
    assert(await page.locator('#overlay').isVisible())
    await page.click('#resume')
    await page.keyboard.press('Space')
    g = await step(0.405)
    assert.equal(g.player.state, 'roll')
    g = await step(23)
    console.log('result', g.ending)
    assert.equal(g.ending, 'lost')
    await page.click('#retry')
    g = await step(0.1)
    assert.equal(g.player.hp, g.player.maxHP)
    assert.equal(g.player.flasks, 3)
    assert(!g.active)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForFunction(() => document.querySelector('canvas').width === 195)
    await shot('phone')
    assert(await page.locator('#attackTouch').isVisible())
    await page.locator('#attackTouch').click()
    g = await step(0.13)
    assert.equal(g.player.state, 'swing')
    const samples = await page.evaluate(() => sfx)
    for (const length of [1.2, 1.63, 2.35]) assert(samples.includes(length), 'Missing sample ' + length)
    console.log('Verified sword motion and decoded sound playback', samples)
    assert.deepEqual(errors, [])
    console.log('Browser checks passed')
  } finally {
    await browser.close()
  }
})()
