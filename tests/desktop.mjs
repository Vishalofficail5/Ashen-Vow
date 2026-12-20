process.env.SDL_VIDEODRIVER = 'dummy'
process.env.SDL_AUDIODRIVER = 'dummy'
process.argv.push('--smoke')
await import('../src/main.js')
