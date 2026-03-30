import { layoutWithLines, prepareWithSegments } from '@chenglou/pretext'

/** Same gradient string as `doomgeneric_ascii.c` */
export const ASCII_GRAD =
  " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"

const RGB_SUM_MAX = 776

/** Matches `byte_sqrt[]` in doomgeneric_ascii.c (sqrt gamma). */
const BYTE_SQRT = new Uint8Array(256)
for (let i = 0; i < 256; i++) {
  BYTE_SQRT[i] = Math.min(255, Math.floor(Math.sqrt(i / 255) * 255))
}

const MONO_FAMILY = '"Courier New", Courier, monospace'

export type AsciiRenderMetrics = {
  fontPx: number
  lineHeight: number
  cellWidth: number
  canvasCssWidth: number
  canvasCssHeight: number
}

let baseCharWidth = 0
const BASE_FONT_PX = 20

function ensureBaseMetrics(): void {
  if (baseCharWidth > 0) return
  const font = `600 ${BASE_FONT_PX}px ${MONO_FAMILY}`
  const prepared = prepareWithSegments('@', font, { whiteSpace: 'pre-wrap' })
  const { lines } = layoutWithLines(prepared, 1e9, BASE_FONT_PX)
  baseCharWidth = lines[0]?.width ?? BASE_FONT_PX * 0.6
}

/** Compute font size to fit game grid into container (no resolution change) */
export function computeAsciiFit(
  resX: number,
  resY: number,
  containerCssWidth: number,
  containerCssHeight: number,
): AsciiRenderMetrics {
  ensureBaseMetrics()
  const cellW = Math.ceil(baseCharWidth * 2)

  // Font size that makes (resX * cellW) fit width
  const fontForWidth = (containerCssWidth / (resX * cellW)) * BASE_FONT_PX
  // Font size that makes (resY * fontPx) fit height
  const fontForHeight = (containerCssHeight / resY) * (BASE_FONT_PX / BASE_FONT_PX)
  const fontPx = Math.min(fontForWidth, fontForHeight)

  // Measure at computed font size for exact dimensions
  const font = `600 ${fontPx}px ${MONO_FAMILY}`
  const prepared = prepareWithSegments('@', font, { whiteSpace: 'pre-wrap' })
  const { lines } = layoutWithLines(prepared, 1e9, fontPx)
  const charW = lines[0]?.width ?? fontPx * 0.6
  const cellWidth = charW * 2
  const lineH = fontPx

  return {
    fontPx,
    lineHeight: lineH,
    cellWidth: cellWidth,
    canvasCssWidth: cellWidth * resX,
    canvasCssHeight: lineH * resY,
  }
}

export type AsciiRenderOptions = {
  fixGamma?: boolean
}

export function renderAsciiFrame(
  ctx: CanvasRenderingContext2D,
  heapU32: Uint32Array,
  bufferPtr: number,
  resX: number,
  resY: number,
  m: AsciiRenderMetrics,
  opts: AsciiRenderOptions = {},
): void {
  const dpr = window.devicePixelRatio || 1
  const wPx = Math.max(1, Math.round(m.canvasCssWidth * dpr))
  const hPx = Math.max(1, Math.round(m.canvasCssHeight * dpr))
  if (ctx.canvas.width !== wPx) ctx.canvas.width = wPx
  if (ctx.canvas.height !== hPx) ctx.canvas.height = hPx
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, m.canvasCssWidth, m.canvasCssHeight)
  ctx.textBaseline = 'top'
  ctx.font = `600 ${m.fontPx}px ${MONO_FAMILY}`

  const base = bufferPtr >>> 2
  const gradLen = ASCII_GRAD.length
  const cellW = m.cellWidth

  for (let row = 0; row < resY; row++) {
    const y = Math.round(row * m.lineHeight)
    for (let col = 0; col < resX; col++) {
      const v = heapU32[base + row * resX + col]
      let b = v & 0xff
      let g = (v >>> 8) & 0xff
      let r = (v >>> 16) & 0xff
      if (opts.fixGamma) {
        r = BYTE_SQRT[r]!
        g = BYTE_SQRT[g]!
        b = BYTE_SQRT[b]!
      }
      const sum = r + g + b
      const ch = ASCII_GRAD[Math.min(gradLen - 1, Math.floor((sum * gradLen) / RGB_SUM_MAX))]!
      const x = Math.round(col * cellW)
      ctx.fillStyle = `rgb(${r},${g},${b})`
      const pair = ch + ch
      ctx.fillText(pair, x, y)
    }
  }
}
