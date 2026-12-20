const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch({
    executablePath: require('node:fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: Number(process.argv[2] || 1440), height: Number(process.argv[3] || 900) },
    })
    page.on('console', (m) => console.log(m.text().slice(0, 2000)))
    page.on('pageerror', (e) => console.log(e))
    const app = require('http')
      .createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html')
        res.end(require('fs').readFileSync('dist/index.html'))
      })
      .listen(0, '127.0.0.1')
      .unref()
    await new Promise((r) => app.once('listening', r))
    await page.goto('http://127.0.0.1:' + app.address().port)
    await page.waitForFunction(() => window.loaded === 1, null, { timeout: 45000 })
    await page.waitForTimeout(460)
    await page.screenshot({ path: 'tests/view.jpg', quality: 94, timeout: 45000 })
  } finally {
    await browser.close()
  }
})()
