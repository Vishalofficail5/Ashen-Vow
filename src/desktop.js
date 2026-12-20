import koffi from 'koffi'
const lib = koffi.load(
  process.platform === 'win32'
    ? 'SDL2.dll'
    : process.platform === 'darwin'
      ? 'libSDL2.dylib'
      : 'libSDL2-2.0.so.0',
)
const fn = (name, type, ...args) => lib.func('SDL_' + name, type, args)
const ptr = 'void *',
  int = 'int'
const error = fn('GetError', 'str')
function check(value) {
  if (value === null || value < 0) throw Error(error())
  return value
}
check(fn('Init', int, 'uint32')(32))
const window = check(
  fn(
    'CreateWindow',
    ptr,
    'str',
    int,
    int,
    int,
    int,
    int,
  )('Ashen Vow  •  Cinderfall Keep', 0x2fff0000, 0x2fff0000, 960, 540, 36),
)
const renderer = check(fn('CreateRenderer', ptr, ptr, int, int)(window, -1, 0))
check(fn('RenderSetLogicalSize', int, ptr, int, int)(renderer, 960, 540))
// SDL_PIXELFORMAT_ABGR8888 stores RGBA bytes on little endian systems.
const texture = check(
  fn('CreateTexture', ptr, ptr, 'uint32', int, int, int)(renderer, 0x16762004, 1, 960, 540),
)
const update = fn('UpdateTexture', int, ptr, ptr, ptr, int),
  copy = fn('RenderCopy', int, ptr, ptr, ptr, ptr),
  present = fn('RenderPresent', 'void', ptr),
  clear = fn('RenderClear', int, ptr)
export function display(canvas) {
  check(update(texture, null, canvas.data(), 3840))
  clear(renderer)
  check(copy(renderer, texture, null, null))
  present(renderer)
}
const poll = fn('PollEvent', int, ptr),
  buf = Buffer.alloc(64)
const buttons = { 1: 13, 2: 20, 3: 14 }
export function events(key, blur) {
  while (poll(buf)) {
    const type = buf.readUInt32LE()
    if (type === 256 || (type === 512 && buf[12] === 14)) return false
    if (type === 512 && buf[12] === 13) blur()
    if ((type === 768 || type === 769) && !buf[13]) key(buf.readInt32LE(16), type === 768)
    if (type === 1025 || type === 1026) key(buttons[buf[16]], type === 1025)
  }
  return true
}
export const quit = fn('Quit', 'void')
export function audio() {
  if (fn('InitSubSystem', int, int)(16) < 0) return
  const spec = Buffer.alloc(32)
  spec.writeInt32LE(44100)
  spec.writeUInt16LE(0x8120, 4)
  spec[6] = 1
  spec.writeUInt16LE(512, 8)
  const device = fn('OpenAudioDevice', int, ptr, int, ptr, ptr, int)(null, 0, spec, null, 0)
  if (!device) return
  const queue = fn('QueueAudio', int, int, ptr, int),
    size = fn('GetQueuedAudioSize', int, int)
  fn('PauseAudioDevice', 'void', int, int)(device, 0)
  return { size: () => size(device), push: (data) => queue(device, data, data.byteLength) }
}
