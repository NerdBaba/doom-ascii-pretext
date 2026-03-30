import './style.css'
import { prepareWithSegments, layoutWithLines } from '@chenglou/pretext'
import { startDoomAscii } from './doom/doomRunner.ts'

const MONO_FONT = '500 14px "Courier New", Courier, monospace'
const MONO_LINE_HEIGHT = 16

const HUD_HELP = `Pretext sizes the ASCII cells to your viewport; the game runs as WebAssembly (doom-ascii).

Provide a legal IWAD (e.g. doom1.wad shareware). Build WASM: npm run build:wasm

Controls (with bundled default.cfg): arrows, space fire, E use, , . strafe, shift run, 1–7 weapons, Esc menu.
`

const preparedHud = prepareWithSegments(HUD_HELP, MONO_FONT, {
  whiteSpace: 'pre-wrap',
})

function layoutHudLines(container: HTMLElement): void {
  const width = Math.max(0, container.clientWidth)
  const { lines, height } = layoutWithLines(preparedHud, width, MONO_LINE_HEIGHT)
  container.style.minHeight = `${height}px`
  container.replaceChildren(
    ...lines.map((line) => {
      const row = document.createElement('div')
      row.className = 'hud-line'
      row.textContent = line.text
      return row
    }),
  )
}

function mount(): void {
  const root = document.querySelector<HTMLDivElement>('#app')
  if (!root) return

  root.innerHTML = `
    <header class="topbar">
      <h1 class="title">Doom ASCII + Pretext</h1>
      <p class="tagline">doom-ascii in the browser — monospace layout via @chenglou/pretext</p>
    </header>
    <main class="main">
      <section class="controls">
        <label class="file-label">
          <span>IWAD file</span>
          <input type="file" id="wad-input" accept=".wad,.WAD" />
        </label>
        <label class="check">
          <input type="checkbox" id="fix-gamma" />
          <span>-fixgamma (brighter; distorts colors)</span>
        </label>
        <p class="status" id="status" role="status"></p>
      </section>
      <section class="viewport" id="viewport" aria-label="Doom viewport">
        <canvas id="doom-canvas" width="320" height="200"></canvas>
      </section>
      <section class="hud" aria-label="Notes">
        <div class="hud-lines"></div>
      </section>
    </main>
  `

  const statusEl = root.querySelector<HTMLElement>('#status')!
  const viewport = root.querySelector<HTMLElement>('#viewport')!
  const canvas = root.querySelector<HTMLCanvasElement>('#doom-canvas')!
  const wadInput = root.querySelector<HTMLInputElement>('#wad-input')!
  const fixGammaEl = root.querySelector<HTMLInputElement>('#fix-gamma')!

  const setStatus = (msg: string) => {
    statusEl.textContent = msg
  }

  const linesEl = root.querySelector<HTMLDivElement>('.hud-lines')
  if (linesEl) {
    const ro = new ResizeObserver(() => layoutHudLines(linesEl))
    ro.observe(linesEl)
    layoutHudLines(linesEl)
  }

  let running = false
  wadInput.addEventListener('change', async () => {
    const f = wadInput.files?.[0]
    if (!f || running) return
    running = true
    setStatus('Reading WAD…')
    const buf = new Uint8Array(await f.arrayBuffer())
    const vpath = '/iwad.wad'

    try {
      await startDoomAscii({
        wadBytes: buf,
        iwadVpath: vpath,
        canvas,
        viewport,
        onStatus: setStatus,
        fixGamma: fixGammaEl.checked,
      })
    } catch {
      setStatus('Failed to start — see console. If WASM is missing, run: npm run build:wasm')
      running = false
    }
  })

  setStatus('Select an IWAD. If the page errors, run npm run build:wasm first.')
}

mount()
