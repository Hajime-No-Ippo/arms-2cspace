import type { AppState } from '../model/state'
import { degToRad, radToDeg } from '../model/units'
import type { SliderSpec } from '../view/sliderView'

/** Defines what each slider controls. Pure wiring to AppState - no DOM here (that's view/sliderView). */
export function createSliderSpecs(state: AppState): SliderSpec[] {
  return [
    {
      id: 't1',
      label: 'Joint angle θ₁',
      group: 'Angles',
      min: 0,
      max: 359,
      step: 1,
      get: () => Math.round(radToDeg(state.t1)),
      set: (v) => (state.t1 = degToRad(v)),
      format: (v) => `${v}°`,
      affectsMask: false,
    },
    {
      id: 't2',
      label: 'Joint angle θ₂',
      group: 'Angles',
      min: 0,
      max: 359,
      step: 1,
      get: () => Math.round(radToDeg(state.t2)),
      set: (v) => (state.t2 = degToRad(v)),
      format: (v) => `${v}°`,
      affectsMask: false,
    },
    {
      id: 'l1',
      label: 'Link length L₁',
      group: 'Lengths',
      min: 0.3,
      max: 2.5,
      step: 0.01,
      get: () => state.l1,
      set: (v) => (state.l1 = v),
      format: (v) => v.toFixed(2),
      affectsMask: true,
    },
    {
      id: 'l2',
      label: 'Link length L₂',
      group: 'Lengths',
      min: 0.3,
      max: 2.5,
      step: 0.01,
      get: () => state.l2,
      set: (v) => (state.l2 = v),
      format: (v) => v.toFixed(2),
      affectsMask: true,
    },
    {
      id: 'size',
      label: 'Selected obstacle size',
      group: 'Size',
      min: 0.1,
      max: 1,
      step: 0.01,
      get: () => (state.selectedObstacleIndex !== null ? state.obstacles[state.selectedObstacleIndex].r : 0),
      set: (v) => {
        if (state.selectedObstacleIndex !== null) state.obstacles[state.selectedObstacleIndex].r = v
      },
      format: (v) => (state.selectedObstacleIndex !== null ? v.toFixed(2) : 'select an obstacle'),
      affectsMask: true,
      isDisabled: () => state.selectedObstacleIndex === null,
    },
    {
      id: 'clearance',
      label: 'Clearance radius',
      group: 'Size',
      min: 0,
      max: 0.8,
      step: 0.01,
      get: () => state.clearance,
      set: (v) => (state.clearance = v),
      format: (v) => (state.antiCollisionEnabled ? v.toFixed(2) : 'enable anti-collision'),
      affectsMask: true,
      isDisabled: () => !state.antiCollisionEnabled,
    },
  ]
}
