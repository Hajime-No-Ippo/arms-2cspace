import type { ArmParams, Config, Obstacle, ObstacleShape, Point } from '../model/types'
import type { LinkCollisionState } from '../model/kinematics'
import { LINK_RADIUS, TWO_PI, forwardKinematics, viewExtent } from '../model/kinematics'

export interface WorkspaceColors {
  surface: string
  grid: string
  axis: string
  text: string
  textSecondary: string
  arm: string
  critical: string
  obstacleFill: string
  selection: string
  path: string
  margin: string
}

/** Traces a regular polygon (in pixel space) centered at (cx, cy) with circumradius r. */
function tracePolygon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, sides: number, rotation: number): void {
  ctx.beginPath()
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i * TWO_PI) / sides
    const x = cx + r * Math.cos(a)
    const y = cy + r * Math.sin(a)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

/**
 * Traces an obstacle's body shape. Every shape shares the same circumradius `r` - the radius
 * collision detection actually uses - so a square or triangle obstacle is exactly as hazardous
 * as a circle of the same `r` would be; only the rendered body differs.
 */
function traceObstacleShape(ctx: CanvasRenderingContext2D, shape: ObstacleShape, cx: number, cy: number, r: number): void {
  if (shape === 'square') {
    tracePolygon(ctx, cx, cy, r, 4, Math.PI / 4)
  } else if (shape === 'triangle') {
    tracePolygon(ctx, cx, cy, r, 3, -Math.PI / 2)
  } else {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, TWO_PI)
  }
}

function perpOffset(a: Point, b: Point, dist: number): Point {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  return { x: (-dy / len) * dist, y: (dx / len) * dist }
}

// Traces a small arc in world space around `vertex`, from `fromAngle` to `toAngle` (standard
// math convention, radians), then labels its midpoint - used for the theta1/theta2 annotations.
function drawAngleArc(
  ctx: CanvasRenderingContext2D,
  toPx: (p: Point) => Point,
  vertex: Point,
  radiusWorld: number,
  fromAngle: number,
  toAngle: number,
  color: string,
  label: string,
): void {
  const steps = 24
  ctx.beginPath()
  for (let i = 0; i <= steps; i++) {
    const a = fromAngle + (toAngle - fromAngle) * (i / steps)
    const p = toPx({
      x: vertex.x + radiusWorld * Math.cos(a),
      y: vertex.y + radiusWorld * Math.sin(a),
    })
    if (i === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.stroke()

  const midAngle = (fromAngle + toAngle) / 2
  const labelR = radiusWorld * 1.85
  const lp = toPx({
    x: vertex.x + labelR * Math.cos(midAngle),
    y: vertex.y + labelR * Math.sin(midAngle),
  })
  ctx.fillStyle = color
  ctx.font = '13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, lp.x, lp.y)
  ctx.textAlign = 'left'
}

export interface MarginView {
  enabled: boolean
  clearance: number
}

export function worldToPixel(p: Point, size: number, extent: number): Point {
  return {
    x: size / 2 + (p.x / extent) * (size / 2),
    y: size / 2 - (p.y / extent) * (size / 2),
  }
}

export function pixelToWorld(px: number, py: number, size: number, extent: number): Point {
  return {
    x: ((px - size / 2) / (size / 2)) * extent,
    y: ((size / 2 - py) / (size / 2)) * extent,
  }
}

function niceStep(extent: number): number {
  // Grid lines roughly every unit, coarser for a larger view.
  if (extent <= 4) return 1
  if (extent <= 8) return 2
  return 5
}

const OBSTACLE_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function drawWorkspace(
  ctx: CanvasRenderingContext2D,
  size: number,
  arm: ArmParams,
  obstacles: Obstacle[],
  selectedIndex: number | null,
  cfg: Config,
  path: Config[],
  colors: WorkspaceColors,
  ghost: Obstacle | null,
  margin: MarginView,
  collision: LinkCollisionState,
): void {
  const extent = viewExtent(arm)
  const toPx = (p: Point) => worldToPixel(p, size, extent)
  const pxPerUnit = size / 2 / extent

  // Gridlines
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1
  const step = niceStep(extent)
  for (let v = -Math.floor(extent / step) * step; v <= extent; v += step) {
    const a = toPx({ x: v, y: -extent })
    const b = toPx({ x: v, y: extent })
    ctx.beginPath()
    ctx.moveTo(Math.round(a.x) + 0.5, a.y)
    ctx.lineTo(Math.round(b.x) + 0.5, b.y)
    ctx.stroke()

    const c = toPx({ x: -extent, y: v })
    const d = toPx({ x: extent, y: v })
    ctx.beginPath()
    ctx.moveTo(c.x, Math.round(c.y) + 0.5)
    ctx.lineTo(d.x, Math.round(d.y) + 0.5)
    ctx.stroke()
  }

  // Axes through the origin
  ctx.strokeStyle = colors.axis
  ctx.lineWidth = 1.5
  const origin = toPx({ x: 0, y: 0 })
  ctx.beginPath()
  ctx.moveTo(0, origin.y)
  ctx.lineTo(size, origin.y)
  ctx.moveTo(origin.x, 0)
  ctx.lineTo(origin.x, size)
  ctx.stroke()

  ctx.fillStyle = colors.textSecondary
  ctx.font = '13px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('x', size - 14, origin.y - 10)
  ctx.fillText('y', origin.x + 10, 12)

  // End-effector trace
  if (path.length > 1) {
    ctx.strokeStyle = colors.path
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    path.forEach((p, i) => {
      const ee = forwardKinematics(p, arm).ee
      const px = toPx(ee)
      if (i === 0) ctx.moveTo(px.x, px.y)
      else ctx.lineTo(px.x, px.y)
    })
    ctx.stroke()
  }

  // Obstacles. The safety margin is split evenly between the obstacle's own halo and the
  // arm's halo below, so where the two just touch is exactly where the hard collision starts.
  const halfClearance = margin.enabled ? margin.clearance / 2 : 0
  obstacles.forEach((obstacle, i) => {
    const obsCenter = toPx({ x: obstacle.x, y: obstacle.y })
    const obsRadiusPx = obstacle.r * pxPerUnit

    if (halfClearance > 0) {
      // Follows the obstacle's actual edge (circle, square or triangle) and grows it outward by
      // the clearance, rounding the corners - the same stroke-a-path trick used for the arm halo
      // below - rather than always inflating a circle regardless of the obstacle's drawn shape.
      const marginRadiusPx = halfClearance * pxPerUnit
      ctx.save()
      ctx.globalAlpha = 0.32
      ctx.fillStyle = colors.margin
      ctx.strokeStyle = colors.margin
      ctx.lineWidth = marginRadiusPx * 2
      ctx.lineJoin = 'round'
      traceObstacleShape(ctx, obstacle.shape, obsCenter.x, obsCenter.y, obsRadiusPx)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }

    ctx.fillStyle = colors.obstacleFill
    traceObstacleShape(ctx, obstacle.shape, obsCenter.x, obsCenter.y, obsRadiusPx)
    ctx.fill()

    if (i === selectedIndex) {
      ctx.strokeStyle = colors.selection
      ctx.lineWidth = 2
      ctx.setLineDash([5, 4])
      traceObstacleShape(ctx, obstacle.shape, obsCenter.x, obsCenter.y, obsRadiusPx + 5)
      ctx.stroke()
      ctx.setLineDash([])
    }

    ctx.fillStyle = colors.text
    ctx.font = '14px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(OBSTACLE_LABELS[i % OBSTACLE_LABELS.length], obsCenter.x, obsCenter.y)
  })
  ctx.textAlign = 'left'

  // Placement preview ("ghost") for a not-yet-committed obstacle
  if (ghost) {
    const gCenter = toPx({ x: ghost.x, y: ghost.y })
    const gRadiusPx = ghost.r * pxPerUnit
    ctx.save()
    ctx.globalAlpha = 0.55
    ctx.fillStyle = colors.obstacleFill
    traceObstacleShape(ctx, ghost.shape, gCenter.x, gCenter.y, gRadiusPx)
    ctx.fill()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = colors.text
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()
  }

  // Arm
  const { origin: o, joint: j, ee } = forwardKinematics(cfg, arm)
  const oPx = toPx(o)
  const jPx = toPx(j)
  const eePx = toPx(ee)

  // Anti-collision safety margin: a halo of (link radius + clearance) around each link
  if (halfClearance > 0) {
    const haloRadiusPx = (LINK_RADIUS + halfClearance) * pxPerUnit
    ctx.save()
    ctx.globalAlpha = 0.32
    ctx.strokeStyle = colors.margin
    ctx.lineWidth = haloRadiusPx * 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(oPx.x, oPx.y)
    ctx.lineTo(jPx.x, jPx.y)
    ctx.lineTo(eePx.x, eePx.y)
    ctx.stroke()
    ctx.restore()
  }

  // Each link (and its own joints) is colored independently, so only the segment that is
  // actually colliding turns red rather than the whole arm.
  const link1Color = collision.link1 ? colors.critical : colors.arm
  const link2Color = collision.link2 ? colors.critical : colors.arm
  const jointColor = collision.link1 || collision.link2 ? colors.critical : colors.arm

  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.strokeStyle = link1Color
  ctx.beginPath()
  ctx.moveTo(oPx.x, oPx.y)
  ctx.lineTo(jPx.x, jPx.y)
  ctx.stroke()

  ctx.strokeStyle = link2Color
  ctx.beginPath()
  ctx.moveTo(jPx.x, jPx.y)
  ctx.lineTo(eePx.x, eePx.y)
  ctx.stroke()

  const drawJoint = (p: Point, radius: number, color: string) => {
    ctx.fillStyle = colors.surface
    ctx.beginPath()
    ctx.arc(p.x, p.y, radius + 2, 0, TWO_PI)
    ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(p.x, p.y, radius, 0, TWO_PI)
    ctx.fill()
  }
  drawJoint(oPx, 6, link1Color)
  drawJoint(jPx, 6, jointColor)
  drawJoint(eePx, 6, link2Color)

  // Joint-angle annotations: theta1 at the origin (from the +x axis to link 1), theta2 at the
  // joint (from link 1's own heading, extended as a dashed guide, to link 2) - so each angle in
  // the kinematics formula above can be matched directly to the picture.
  ctx.save()
  ctx.globalAlpha = 0.85
  const r1 = Math.min(0.35, arm.l1 * 0.35)
  drawAngleArc(ctx, toPx, o, r1, 0, cfg.t1, colors.textSecondary, 'θ₁')

  const extLen = Math.max(0.3, arm.l2 * 0.4)
  const extPx = toPx({ x: j.x + extLen * Math.cos(cfg.t1), y: j.y + extLen * Math.sin(cfg.t1) })
  ctx.strokeStyle = colors.textSecondary
  ctx.lineWidth = 1
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(jPx.x, jPx.y)
  ctx.lineTo(extPx.x, extPx.y)
  ctx.stroke()
  ctx.setLineDash([])

  const r2 = Math.min(0.3, Math.min(arm.l1, arm.l2) * 0.35)
  drawAngleArc(ctx, toPx, j, r2, cfg.t1, cfg.t1 + cfg.t2, colors.textSecondary, 'θ₂')
  ctx.restore()

  // Link-length labels (L1, L2), offset to the outside of the bend so they read cleanly
  // against the formula above (x1 = L1 cos theta1, etc.).
  ctx.fillStyle = colors.textSecondary
  ctx.font = '13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const l1Mid = { x: (oPx.x + jPx.x) / 2, y: (oPx.y + jPx.y) / 2 }
  const l1Off = perpOffset(oPx, jPx, -18)
  ctx.fillText('L₁', l1Mid.x + l1Off.x, l1Mid.y + l1Off.y)

  const l2Mid = { x: (jPx.x + eePx.x) / 2, y: (jPx.y + eePx.y) / 2 }
  const l2Off = perpOffset(jPx, eePx, -18)
  ctx.fillText('L₂', l2Mid.x + l2Off.x, l2Mid.y + l2Off.y)

  ctx.textAlign = 'left'
  ctx.fillStyle = colors.text
  ctx.fillText('EE', eePx.x + 10, eePx.y - 8)
}
