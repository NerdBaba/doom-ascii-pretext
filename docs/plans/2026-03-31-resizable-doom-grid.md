# Resizable Doom ASCII Grid Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add drag-to-resize to Doom ASCII viewport - user drags edges/corners to resize, game runs at dynamic resolution calculated by Pretext.

**Architecture:** 
- Pretext calculates cols/rows from pixel dimensions (cached on init)
- WASM rebuilt with dynamic resolution setter
- Canvas renders at 60fps with requestAnimationFrame

**Tech Stack:** TypeScript, Pretext (@chenglou/pretext), Emscripten/WASM

---

## File Structure

```
src/
├── doom/
│   ├── asciiRenderer.ts      # Modify: add grid calculator
│   └── doomRunner.ts         # Modify: add resize handling  
├── style.css                 # Modify: add resize handles
wasm/
│   └── doomgeneric_wasm.c   # Modify: add setResolution export
scripts/
│   └── build-wasm.sh        # Modify: add new export
docs/
│   └── plans/
│       └── 2026-03-31-resizable-doom-grid.md
```

---

## Task 1: Modify doomgeneric_wasm.c to support dynamic resolution

**Files:**
- Modify: `wasm/doomgeneric_wasm.c`

- [ ] **Step 1: Add doom_wasm_set_resolution function**

Add this function before the closing brace of doomgeneric_wasm.c:

```c
EMSCRIPTEN_KEEPALIVE void doom_wasm_set_resolution(unsigned resx, unsigned resy)
{
    if (resx < 40 || resx > 200 || resy < 25 || resy > 150) {
        return; // bounds check
    }
    
    DOOMGENERIC_RESX = resx;
    DOOMGENERIC_RESY = resy;
    
    if (DG_ScreenBuffer) {
        free(DG_ScreenBuffer);
    }
    DG_ScreenBuffer = malloc((unsigned long)DOOMGENERIC_RESX * DOOMGENERIC_RESY * 4);
}
```

- [ ] **Step 2: Commit**

```bash
git add wasm/doomgeneric_wasm.c
git commit -m "feat: add doom_wasm_set_resolution for dynamic grid"
```

---

## Task 2: Update build script to export new function

**Files:**
- Modify: `scripts/build-wasm.sh`

- [ ] **Step 1: Add export for new function**

Find line 55 with EXPORTED_FUNCTIONS and add `_doom_wasm_set_resolution`:

```bash
# Change:
#   -s EXPORTED_FUNCTIONS=_main,_free,_malloc,_doom_wasm_key,_doom_wasm_screen_ptr,_doom_wasm_res_x,_doom_wasm_res_y
# To:
#   -s EXPORTED_FUNCTIONS=_main,_free,_malloc,_doom_wasm_key,_doom_wasm_screen_ptr,_doom_wasm_res_x,_doom_wasm_res_y,_doom_wasm_set_resolution
```

- [ ] **Step 2: Commit**

```bash
git add scripts/build-wasm.sh
git commit -m "build: export doom_wasm_set_resolution"
```

---

## Task 3: Add grid calculator to asciiRenderer.ts

**Files:**
- Modify: `src/doom/asciiRenderer.ts`

- [ ] **Step 1: Add Pretext-based grid calculator**

Add this function after the `computeAsciiFit` function:

```ts
/** Cached monospace measurements (computed once at init) */
let cachedMetrics: {
  charWidth: number
  lineHeight: number
  prepared: ReturnType<typeof prepareWithSegments>
} | null = null

const MONO_FONT = '600 14px "Courier New", Courier, monospace'

function getCharMetrics(): typeof cachedMetrics {
  if (cachedMetrics) return cachedMetrics
  
  const font = MONO_FONT
  const fontPx = 14
  const prepared = prepareWithSegments('@', font, { whiteSpace: 'pre-wrap' })
  const { lines } = layoutWithLines(prepared, 1e9, fontPx)
  const charWidth = lines[0]?.width ?? fontPx * 0.6
  const lineHeight = fontPx * 1.05
  
  cachedMetrics = { charWidth, lineHeight, prepared }
  return cachedMetrics
}

/**
 * Calculate grid cols/rows from pixel dimensions.
 * Uses Pretext for accurate character measurements.
 */
export function computeGridFromPixels(
  pixelWidth: number,
  pixelHeight: number,
): { cols: number; rows: number } {
  const { charWidth, lineHeight } = getCharMetrics()
  const cellWidth = charWidth * 2 // double-width for aspect ratio
  
  const cols = Math.max(40, Math.floor(pixelWidth / cellWidth))
  const rows = Math.max(25, Math.floor(pixelHeight / lineHeight))
  
  return { 
    cols: Math.min(200, cols), 
    rows: Math.min(150, rows) 
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/doom/asciiRenderer.ts
git commit -m "feat: add computeGridFromPixels using Pretext"
```

---

## Task 4: Update doomRunner.ts with resize handling

**Files:**
- Modify: `src/doom/doomRunner.ts`

- [ ] **Step 1: Add type for new WASM function**

Update the DoomModule type to include:

```ts
type DoomModule = {
  // ... existing fields ...
  _doom_wasm_set_resolution: (cols: number, rows: number) => void
}
```

- [ ] **Step 2: Add resize logic with debounce**

After the existing `applyFit()` function, add:

```ts
let currentCols = 0
let currentRows = 0

const applyDynamicFit = () => {
  const r = viewport.getBoundingClientRect()
  const { cols, rows } = computeGridFromPixels(r.width - 4, r.height - 4)
  
  if (cols !== currentCols || rows !== currentRows) {
    currentCols = cols
    currentRows = rows
    Module._doom_wasm_set_resolution(cols, rows)
    
    // Recalculate metrics for new grid
    const rx = Module._doom_wasm_res_x()
    const ry = Module._doom_wasm_res_y()
    metrics = computeAsciiFit(rx, ry, r.width - 4, r.height - 4)
    canvas.style.width = `${metrics.canvasCssWidth}px`
    canvas.style.height = `${metrics.canvasCssHeight}px`
  }
}
```

- [ ] **Step 3: Replace ResizeObserver to use new function**

Replace the existing ResizeObserver call:

```ts
// Replace:
const ro = new ResizeObserver(() => applyFit())
ro.observe(viewport)
applyFit()

// With:
const ro = new ResizeObserver(() => applyDynamicFit())
ro.observe(viewport)
applyDynamicFit()
```

- [ ] **Step 4: Import the new function**

Add import:

```ts
import {
  computeAsciiFit,
  computeGridFromPixels,  // NEW
  renderAsciiFrame,
  type AsciiRenderMetrics,
} from './asciiRenderer.ts'
```

- [ ] **Step 5: Commit**

```bash
git add src/doom/doomRunner.ts
git commit -m "feat: add dynamic resolution resize handling"
```

---

## Task 5: Add CSS resize handles

**Files:**
- Modify: `src/style.css`

- [ ] **Step 1: Add resize handle styles**

Add to style.css:

```css
.viewport {
  position: relative;
  resize: both;
  overflow: hidden;
  min-width: 320px;
  min-height: 200px;
}

.viewport::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 20px;
  height: 20px;
  cursor: se-resize;
  background: linear-gradient(135deg, transparent 50%, rgba(255,255,255,0.3) 50%);
}

.viewport:hover::after {
  background: linear-gradient(135deg, transparent 50%, rgba(255,255,255,0.5) 50%);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/style.css
git commit -m "feat: add CSS resize handles to viewport"
```

---

## Task 6: Rebuild WASM and test

**Files:**
- Run: `npm run build:wasm`

- [ ] **Step 1: Rebuild WASM**

```bash
npm run build:wasm
```

Expected: Build succeeds, outputs to public/wasm/

- [ ] **Step 2: Test in browser**

```bash
npm run dev
# Open http://localhost:5173
# Load doom1.wad
# Drag viewport corner to resize
# Verify game adapts to new grid size
```

- [ ] **Step 3: Commit WASM**

```bash
git add public/wasm/
git commit -m "build: rebuild WASM with dynamic resolution"
```

---

## Task 7: Final verification

- [ ] **Step 1: Run typecheck**

```bash
npm run build
# Or: npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 2: Verify resize works at 60fps**

Open devtools, resize viewport, confirm no jank

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: complete resizable Doom grid with Pretext"
```

---

## Summary

| Task | Description |
|------|-------------|
| 1 | Add `doom_wasm_set_resolution` to WASM |
| 2 | Update build script exports |
| 3 | Add `computeGridFromPixels` using Pretext |
| 4 | Wire up resize handling in doomRunner |
| 5 | Add CSS resize handles |
| 6 | Rebuild and test |
| 7 | Final verification |
