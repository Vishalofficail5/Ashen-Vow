import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
const inline = (file, mime) => 'data:' + mime + ';base64,' + read(file).toString('base64')
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  loader: { '.jpg': 'dataurl', '.mp3': 'binary' },
  define: { __TEST__: String(process.argv.includes('--test')) },
})
const font = (face, w) =>
  inline(
    'node_modules/@fontsource/' + face + '/files/' + face + '-latin-' + w + '-normal.woff2',
    'font/woff2',
  )
const licenses = ['three', '@fontsource/cinzel', '@fontsource/crimson-pro']
  .map((n) => read('node_modules/' + n + '/LICENSE', 'utf8'))
  .join('\n')
const html = read('src/shell.html', 'utf8')
  .replace('@STYLE@', () => read('src/ui.css', 'utf8'))
  .replace('@ROMAN@', font('cinzel', 500))
  .replace('@TEXT@', font('crimson-pro', 500))
  .replace('@SCRIPT@', () => result.outputFiles[0].text)
  .replace('</html>', '<!--\n' + licenses.replaceAll('--', '—') + '\n-->\n</html>')
mkdirSync('dist', { recursive: true })
write(process.argv.includes('--test') ? 'tests/test.html' : 'dist/index.html', html)
console.log('Built ' + (html.length / 1048576).toFixed(1) + ' MB')
