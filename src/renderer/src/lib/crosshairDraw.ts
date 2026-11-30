import { profileColor, type AimProfile, type Crosshair, type LineSet } from '../../../core/crosshair/code'

export type PreviewMode = 'primary' | 'ads' | 'sniper'

interface Rect {
  x: number
  y: number
  w: number
  h: number
  alpha: number
}

/**
 * Draw a crosshair at 1:1 game pixels onto a square canvas (the canvas is scaled up with CSS).
 * `spread` simulates firing/movement error in pixels for lines that have the error enabled.
 */
export function drawCrosshair(canvas: HTMLCanvasElement, ch: Crosshair, mode: PreviewMode, spread = 0): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const c = Math.floor(canvas.width / 2)

  if (mode === 'sniper') {
    const s = ch.sniper
    // the scope's own black reticle
    ctx.globalAlpha = 0.6
    ctx.fillStyle = '#000'
    ctx.fillRect(0, c - 1, canvas.width, 1)
    ctx.fillRect(c - 1, 0, 1, canvas.height)
    if (s.dot.enabled && s.dot.width > 0) {
      ctx.globalAlpha = s.dot.alpha
      ctx.fillStyle = profileColor(s)
      ctx.beginPath()
      ctx.arc(c - 0.5, c - 0.5, Math.max(0.5, s.dot.width * 1.5), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    return
  }

  const p: AimProfile = mode === 'ads' && !ch.general.adsUsePrimary ? ch.ads : ch.primary
  const rects: Rect[] = []

  const addLines = (ls: LineSet) => {
    if (!ls.enabled || ls.width <= 0) return
    let off = ls.offset
    if (spread > 0) {
      if (ls.fireMul.enabled && !p.overwriteFireMul) off += spread * ls.fireMul.mul
      if (ls.moveMul.enabled) off += spread * 0.5 * ls.moveMul.mul
    }
    off = Math.round(off)
    const w = ls.width
    const odd = w % 2
    const across = Math.floor(c - w / 2)
    const hLen = ls.length
    const vLen = ls.vertical.enabled ? ls.vertical.length : ls.length
    if (hLen > 0) {
      rects.push({ x: c + off, y: across, w: hLen, h: w, alpha: ls.alpha }) // right
      rects.push({ x: c - off - hLen - odd, y: across, w: hLen, h: w, alpha: ls.alpha }) // left
    }
    if (vLen > 0) {
      rects.push({ x: across, y: c + off, w: w, h: vLen, alpha: ls.alpha }) // bottom
      rects.push({ x: across, y: c - off - vLen - odd, w: w, h: vLen, alpha: ls.alpha }) // top
    }
  }
  addLines(p.inner)
  addLines(p.outer)
  if (p.dot.enabled && p.dot.width > 0) {
    const d = p.dot.width
    const a = c - Math.ceil(d / 2)
    rects.push({ x: a, y: a, w: d, h: d, alpha: p.dot.alpha })
  }

  // outlines first (so a neighbouring line's outline never covers a line), then the fills
  if (p.outlines.enabled && p.outlines.width > 0) {
    const t = p.outlines.width
    ctx.fillStyle = '#000'
    ctx.globalAlpha = p.outlines.alpha
    for (const r of rects) ctx.fillRect(r.x - t, r.y - t, r.w + 2 * t, r.h + 2 * t)
  }
  ctx.fillStyle = profileColor(p)
  for (const r of rects) {
    ctx.globalAlpha = r.alpha
    ctx.fillRect(r.x, r.y, r.w, r.h)
  }
  ctx.globalAlpha = 1
}
