import './style.css'
import { startDoomAscii } from './doom/doomRunner.ts'

function mount(): void {
  const root = document.querySelector<HTMLDivElement>('#app')
  if (!root) return

  root.innerHTML = `
    <main class="main">
      <p class="status" id="status" role="status"></p>
      <section class="viewport" id="viewport" aria-label="Doom viewport">
        <canvas id="doom-canvas" width="320" height="200"></canvas>
      </section>
      <section class="controls">
        <p class="hint">Arrows: move | Space: fire | E: use | ,.: strafe | Shift: run | 1-7: weapons | Esc: menu</p>
      </section>
    </main>
  `

  const statusEl = root.querySelector<HTMLElement>('#status')!
  const viewport = root.querySelector<HTMLElement>('#viewport')!
  const canvas = root.querySelector<HTMLCanvasElement>('#doom-canvas')!

  const setStatus = (msg: string) => {
    statusEl.textContent = msg
  }

  async function loadWad() {
    try {
      setStatus('Loading WAD...')
      const resp = await fetch('/doom1.wad')
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const buf = new Uint8Array(await resp.arrayBuffer())

      await startDoomAscii({
        wadBytes: buf,
        iwadVpath: '/iwad.wad',
        canvas,
        viewport,
        onStatus: setStatus,
        fixGamma: false,
      })
    } catch (e) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  loadWad()
}

mount()
