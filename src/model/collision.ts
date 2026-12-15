import type { ArmParams, Config, Obstacle } from './types'
import { armCollidesAny, TWO_PI } from './kinematics'

/** Samples collision status over the full (t1, t2) torus into a resolution x resolution grid (1 = colliding). */
export function computeCollisionGrid(
  arm: ArmParams,
  obstacles: Obstacle[],
  resolution: number,
  extraClearance = 0,
): Uint8Array {
  const grid = new Uint8Array(resolution * resolution)
  for (let row = 0; row < resolution; row++) {
    // row 0 is the top of the canvas; t2 increases upward, so flip.
    const t2 = TWO_PI * (1 - row / (resolution - 1))
    for (let col = 0; col < resolution; col++) {
      const t1 = TWO_PI * (col / (resolution - 1))
      const cfg: Config = { t1, t2 }
      grid[row * resolution + col] = armCollidesAny(cfg, arm, obstacles, extraClearance) ? 1 : 0
    }
  }
  return grid
}

/** Cells where `inflated` collides but `base` doesn't: the safety-margin ring. */
export function ringGrid(base: Uint8Array, inflated: Uint8Array): Uint8Array {
  const out = new Uint8Array(base.length)
  for (let i = 0; i < base.length; i++) {
    out[i] = inflated[i] && !base[i] ? 1 : 0
  }
  return out
}
