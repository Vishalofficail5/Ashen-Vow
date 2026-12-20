const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: require('node:fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text())
    })
    await page.goto('http://127.0.0.1:3000/')
    await page.waitForFunction(() => window.loaded === 1, null, { timeout: 60000 })
    await page.keyboard.down('w')
    const begin = Date.now()
    await page.waitForSelector('#boss', { state: 'visible', timeout: 75000 })
    console.log(
      'Engaged on live build after ' +
        ((Date.now() - begin) / 1000).toFixed(2) +
        's of software rendering',
    )
    await page.keyboard.up('w')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#overlay', { state: 'visible', timeout: 30000 })
    console.log('Controls opened, gameplay paused')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
