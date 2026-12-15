import type { Config, Obstacle } from './types'
import { degToRad } from './units'

export const DEFAULT_OBSTACLE_RADIUS = 0.45
export const DEFAULT_CLEARANCE = 0.15

export interface AppState {
  t1: number
  t2: number
  l1: number
  l2: number
  obstacles: Obstacle[]
  selectedObstacleIndex: number | null
  antiCollisionEnabled: boolean
  clearance: number
  path: Config[]
}

export const DEFAULTS = {
  t1: degToRad(50),
  t2: degToRad(60),
  l1: 1.2,
  l2: 1.0,
  obstacles: [{ x: 1.1, y: 1.0, r: 0.45, shape: 'circle' }] as Obstacle[],
  clearance: DEFAULT_CLEARANCE,
}

export function createInitialState(): AppState {
  return {
    t1: DEFAULTS.t1,
    t2: DEFAULTS.t2,
    l1: DEFAULTS.l1,
    l2: DEFAULTS.l2,
    obstacles: DEFAULTS.obstacles.map((o) => ({ ...o })),
    selectedObstacleIndex: null,
    antiCollisionEnabled: false,
    clearance: DEFAULTS.clearance,
    path: [],
  }
}

export function resetState(state: AppState): void {
  state.t1 = DEFAULTS.t1
  state.t2 = DEFAULTS.t2
  state.l1 = DEFAULTS.l1
  state.l2 = DEFAULTS.l2
  state.obstacles = DEFAULTS.obstacles.map((o) => ({ ...o }))
  state.selectedObstacleIndex = null
  state.antiCollisionEnabled = false
  state.clearance = DEFAULTS.clearance
  state.path = []
}

export function armOf(state: AppState): { l1: number; l2: number } {
  return { l1: state.l1, l2: state.l2 }
}

export function configOf(state: AppState): Config {
  return { t1: state.t1, t2: state.t2 }
}
