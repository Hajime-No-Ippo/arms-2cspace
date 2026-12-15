import type { Config } from '../model/types'
import { TWO_PI } from '../model/kinematics'

/** Maps a configuration to a fractional (0..1, 0..1) position in the C-space panel. */
export function configToFraction(cfg: Config): { fx: number; fy: number } {
  const fx = cfg.t1 / TWO_PI
  const fy = 1 - cfg.t2 / TWO_PI
  return { fx, fy }
}

/** Inverse of configToFraction, clamped to [0, 2π). */
export function fractionToConfig(fx: number, fy: number): Config {
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
  return {
    t1: clamp01(fx) * TWO_PI,
    t2: (1 - clamp01(fy)) * TWO_PI,
  }
}

export interface CspaceColors {
  surface: string
  grid: string
  axis: string
  textSecondary: string
  current: string
  critical: string
  path: string
}

const TICKS = ['0', 'π/2', 'π', '3π/2', '2π']

export function drawCspace(
  ctx: CanvasRenderingContext2D,
  size: number,
  mask: HTMLCanvasElement,
  marginMask: HTMLCanvasElement | null,
  cfg: Config,
  path: Config[],
  colors: CspaceColors,
  colliding: boolean,
): void {
  // Collision mask, composited with partial alpha so gridlines read through it.
  ctx.globalAlpha = 0.5
  ctx.drawImage(mask, 0, 0, size, size)
  ctx.globalAlpha = 1

  // Gridlines at multiples of π/2
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1
  for (let i = 0; i <= 4; i++) {
    const v = Math.round((i / 4) * size)
    ctx.beginPath()
    ctx.moveTo(v + 0.5, 0)
    ctx.lineTo(v + 0.5, size)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, v + 0.5)
    ctx.lineTo(size, v + 0.5)
    ctx.stroke()
  }

  // Anti-collision safety-margin ring: a hatched texture so it reads as distinct from the solid collision fill
  if (marginMask) {
    ctx.drawImage(marginMask, 0, 0, size, size)
  }

  // Axis border
  ctx.strokeStyle = colors.axis
  ctx.lineWidth = 1.5
  ctx.strokeRect(0.75, 0.75, size - 1.5, size - 1.5)

  ctx.fillStyle = colors.textSecondary
  ctx.font = '12px system-ui, sans-serif'
  ctx.textBaseline = 'top'
  for (let i = 0; i <= 4; i++) {
    const v = Math.round((i / 4) * size)
    ctx.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center'
    ctx.fillText(TICKS[i], v, size + 6)
  }
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= 4; i++) {
    const v = Math.round(size - (i / 4) * size)
    ctx.fillText(TICKS[i], -6, v)
  }
  ctx.textAlign = 'left'
  ctx.fillText('θ₁', size / 2 - 8, size + 24)
  ctx.save()
  ctx.translate(-28, size / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.textAlign = 'center'
  ctx.fillText('θ₂', 0, 0)
  ctx.restore()

  // Explored-configuration trail
  if (path.length > 1) {
    ctx.strokeStyle = colors.path
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    path.forEach((p, i) => {
      const { fx, fy } = configToFraction(p)
      const x = fx * size
      const y = fy * size
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
  }

  // Current configuration marker
  const { fx, fy } = configToFraction(cfg)
  const cx = fx * size
  const cy = fy * size
  ctx.fillStyle = colors.surface
  ctx.beginPath()
  ctx.arc(cx, cy, 8, 0, TWO_PI)
  ctx.fill()
  ctx.fillStyle = colliding ? colors.critical : colors.current
  ctx.beginPath()
  ctx.arc(cx, cy, 6, 0, TWO_PI)
  ctx.fill()
}
