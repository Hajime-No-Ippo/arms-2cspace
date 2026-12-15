import type { ArmParams, Config, Obstacle, Point } from './types'

export const TWO_PI = Math.PI * 2

/** Radius of the (massless) link, for collision clearance against obstacles. */
export const LINK_RADIUS = 0.06

export interface ArmPose {
  origin: Point
  joint: Point
  ee: Point
}

/** Forward kinematics for a planar 2R arm. t2 is relative to link 1's heading. */
export function forwardKinematics(cfg: Config, arm: ArmParams): ArmPose {
  const origin: Point = { x: 0, y: 0 }
  const joint: Point = {
    x: arm.l1 * Math.cos(cfg.t1),
    y: arm.l1 * Math.sin(cfg.t1),
  }
  const heading2 = cfg.t1 + cfg.t2
  const ee: Point = {
    x: joint.x + arm.l2 * Math.cos(heading2),
    y: joint.y + arm.l2 * Math.sin(heading2),
  }
  return { origin, joint, ee }
}

function pointSegmentDistance(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const lenSq = abx * abx + aby * aby
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq))
  const cx = a.x + t * abx
  const cy = a.y + t * aby
  const dx = p.x - cx
  const dy = p.y - cy
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * Whether the arm, at this configuration, intersects the circular obstacle.
 * `extraClearance` inflates the safety margin beyond the link's own radius -
 * used to preview how large a safety buffer the arm can keep and stay collision-free.
 */
export function armCollides(cfg: Config, arm: ArmParams, obstacle: Obstacle, extraClearance = 0): boolean {
  const { origin, joint, ee } = forwardKinematics(cfg, arm)
  const clearance = obstacle.r + LINK_RADIUS + extraClearance
  const obsPoint: Point = { x: obstacle.x, y: obstacle.y }
  if (pointSegmentDistance(obsPoint, origin, joint) <= clearance) return true
  return pointSegmentDistance(obsPoint, joint, ee) <= clearance
}

/** Whether the arm, at this configuration, intersects any of the circular obstacles. */
export function armCollidesAny(cfg: Config, arm: ArmParams, obstacles: Obstacle[], extraClearance = 0): boolean {
  for (const obstacle of obstacles) {
    if (armCollides(cfg, arm, obstacle, extraClearance)) return true
  }
  return false
}

export interface LinkCollisionState {
  link1: boolean
  link2: boolean
}

/** Per-link collision state, so each segment (and its own joints) can be colored independently. */
export function armLinkCollisions(
  cfg: Config,
  arm: ArmParams,
  obstacles: Obstacle[],
  extraClearance = 0,
): LinkCollisionState {
  const { origin, joint, ee } = forwardKinematics(cfg, arm)
  let link1 = false
  let link2 = false
  for (const obstacle of obstacles) {
    const clearance = obstacle.r + LINK_RADIUS + extraClearance
    const obsPoint: Point = { x: obstacle.x, y: obstacle.y }
    if (!link1 && pointSegmentDistance(obsPoint, origin, joint) <= clearance) link1 = true
    if (!link2 && pointSegmentDistance(obsPoint, joint, ee) <= clearance) link2 = true
    if (link1 && link2) break
  }
  return { link1, link2 }
}

/** Half-extent of a square world view that comfortably fits the arm's full reach. */
export function viewExtent(arm: ArmParams): number {
  return Math.max(3, (arm.l1 + arm.l2) * 1.15)
}
