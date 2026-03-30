import {
  computeAsciiFit,
  renderAsciiFrame,
  type AsciiRenderMetrics,
} from './asciiRenderer.ts'
import {
  KEY_DOWNARROW,
  KEY_ESCAPE,
  KEY_LEFTARROW,
  KEY_RIGHTARROW,
  KEY_RSHIFT,
  KEY_UPARROW,
} from './doomkeys.ts'

type DoomModule = {
  FS: {
    writeFile(path: string, data: Uint8Array | string): void
  }
  callMain(args: string[]): void
  HEAPU32: Uint32Array
  _doom_wasm_key: (down: number, key: number) => void
  _doom_wasm_screen_ptr: () => number
  _doom_wasm_res_x: () => number
  _doom_wasm_res_y: () => number
}

declare global {
  interface Window {
    createDoomAsciiModule?: (cfg: Record<string, unknown>) => Promise<DoomModule>
  }
}

let doomWasmScriptPromise: Promise<void> | null = null

function loadDoomWasmScript(): Promise<void> {
  if (doomWasmScriptPromise) return doomWasmScriptPromise
  doomWasmScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-doom-wasm="doomAscii.js"]')
    if (existing) {
      resolve()
      return
    }

    const s = document.createElement('script')
    s.src = '/wasm/doomAscii.js'
    s.async = true
    s.dataset.doomWasm = 'doomAscii.js'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Failed to load /wasm/doomAscii.js'))
    document.body.appendChild(s)
  })
  return doomWasmScriptPromise
}

function mapBrowserKey(code: string): number | null {
  const m: Record<string, number> = {
    ArrowLeft: KEY_LEFTARROW,
    ArrowRight: KEY_RIGHTARROW,
    ArrowUp: KEY_UPARROW,
    ArrowDown: KEY_DOWNARROW,
    Space: ' '.charCodeAt(0),
    KeyE: 'e'.charCodeAt(0),
    Comma: ','.charCodeAt(0),
    Period: '.'.charCodeAt(0),
    ShiftLeft: KEY_RSHIFT,
    ShiftRight: KEY_RSHIFT,
    BracketRight: ']'.charCodeAt(0),
    Escape: KEY_ESCAPE,
    Enter: 13,
    Digit1: 49,
    Digit2: 50,
    Digit3: 51,
    Digit4: 52,
    Digit5: 53,
    Digit6: 54,
    Digit7: 55,
  }
  return m[code] ?? null
}

export type StartDoomOptions = {
  wadBytes: Uint8Array
  iwadVpath: string
  canvas: HTMLCanvasElement
  viewport: HTMLElement
  onStatus: (msg: string) => void
  fixGamma?: boolean
}

export async function startDoomAscii(opts: StartDoomOptions): Promise<void> {
  const { wadBytes, iwadVpath, canvas, viewport, onStatus, fixGamma = false } = opts

  onStatus('Loading WebAssembly…')

  await loadDoomWasmScript()

  const createModule = window.createDoomAsciiModule
  if (!createModule) {
    throw new Error('WASM loader failed: window.createDoomAsciiModule is missing. Rebuild with scripts/build-wasm.sh.')
  }

  const Module = await createModule({
    locateFile: (p: string) => `/wasm/${p}`,
    print: (t: string) => console.log('[doom]', t),
    printErr: (t: string) => console.error('[doom]', t),
  })

  const cfgText = await fetch('/default.cfg').then((r) => r.text())
  Module.FS.writeFile('/default.cfg', cfgText)
  Module.FS.writeFile(iwadVpath, wadBytes)

  onStatus('Starting…')

  const args = ['doom', '-iwad', iwadVpath]

  try {
    Module.callMain(args)
  } catch (e) {
    const s = String(e)
    if (s === 'unwind' || s.includes('ExitStatus')) {
      /* emscripten_set_main_loop(..., 1) ends main via unwind */
    } else {
      onStatus(`Start error: ${e instanceof Error ? e.message : s}`)
      throw e
    }
  }

  let metrics: AsciiRenderMetrics = {
    fontPx: 10,
    lineHeight: 11,
    cellWidth: 8,
    canvasCssWidth: 100,
    canvasCssHeight: 100,
  }

  const applyFit = () => {
    const r = viewport.getBoundingClientRect()
    const rx = Module._doom_wasm_res_x()
    const ry = Module._doom_wasm_res_y()
    metrics = computeAsciiFit(rx, ry, r.width - 2, r.height - 2)
    canvas.style.width = `${metrics.canvasCssWidth}px`
    canvas.style.height = `${metrics.canvasCssHeight}px`
  }

  const ro = new ResizeObserver(() => applyFit())
  ro.observe(viewport)
  applyFit()

  const draw = () => {
    const ptr = Module._doom_wasm_screen_ptr()
    if (!ptr) return
    const rx = Module._doom_wasm_res_x()
    const ry = Module._doom_wasm_res_y()
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    renderAsciiFrame(ctx, Module.HEAPU32, ptr, rx, ry, metrics, { fixGamma })
  }

  window.addEventListener('doom-frame', draw)

  const onKd = (ev: KeyboardEvent) => {
    const k = mapBrowserKey(ev.code)
    if (k !== null) {
      ev.preventDefault()
      Module._doom_wasm_key(1, k)
    }
  }
  const onKu = (ev: KeyboardEvent) => {
    const k = mapBrowserKey(ev.code)
    if (k !== null) {
      ev.preventDefault()
      Module._doom_wasm_key(0, k)
    }
  }

  canvas.tabIndex = 0
  canvas.addEventListener('keydown', onKd)
  canvas.addEventListener('keyup', onKu)
  canvas.addEventListener('click', () => canvas.focus())

  onStatus('Running — click the screen and use arrows, space, E, comma/period, shift, 1–7.')
}
