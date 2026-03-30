# Doom ASCII (Pretext)

Runs [doom-ascii](https://github.com/wojciech-graj/doom-ascii) in the browser as **WebAssembly**, with the same ASCII gradient rendering as the terminal port. **[@chenglou/pretext](https://github.com/chenglou/pretext)** picks a monospace size so the logical `RES×`×`RESY` grid fits the viewport (no reflow guessing).

You must supply a legal **IWAD** (e.g. Doom shareware `doom1.wad`).

## Setup

```sh
npm install
npm run build:wasm   # needs Emscripten (emcc) on PATH — see below
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`), choose your IWAD, click the canvas, play.

## Scripts

- `npm run dev` — Vite dev server
- `npm run build` — typecheck + production bundle to `dist/` (copy `public/wasm/` into `dist/` automatically)
- `npm run build:wasm` — clone `third_party/doom-ascii` if needed, patch `d_main.c`, compile to `public/wasm/doomAscii.{js,wasm}`
- `npm run preview` — serve `dist/`

## Emscripten

Install [Emscripten](https://emscripten.org/docs/getting_started/downloads.html) so `emcc` is on your `PATH` (e.g. `brew install emscripten` on macOS).

## Layout

- **Game** — framebuffer from WASM; canvas draws doubled gradient characters like `doomgeneric_ascii.c`.
- **HUD** — Pretext `prepareWithSegments` + `layoutWithLines` with `{ whiteSpace: 'pre-wrap' }`.

Use a named monospace stack in both CSS and Pretext (avoid `system-ui` for Pretext on macOS; see upstream Pretext README).
