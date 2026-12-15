import type { AppState } from '../model/state'
import { DEFAULT_OBSTACLE_RADIUS, armOf } from '../model/state'
import type { Obstacle, ObstacleShape, Point } from '../model/types'
import { viewExtent } from '../model/kinematics'
import { pixelToWorld } from '../view/workspaceView'
import { MARGIN, PLOT_SIZE } from '../view/layout'

export interface WorkspaceCallbacks {
  requestRender: () => void
  markMaskDirty: () => void
}

export interface WorkspaceController {
  onPointerDown(e: PointerEvent, canvas: HTMLCanvasElement): void
  onPointerMove(e: PointerEvent, canvas: HTMLCanvasElement): void
  onPointerUp(): void
  onPointerLeave(): void
  onDblClick(e: MouseEvent, canvas: HTMLCanvasElement): void
  isAddMode(): boolean
  getGhost(): Obstacle | null
  enterAddMode(canvas: HTMLCanvasElement, shape: ObstacleShape): void
  cancelAddMode(canvas: HTMLCanvasElement): void
  deleteSelected(): void
  copySelected(): void
  pasteCopied(): void
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function localPixel(e: MouseEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  return {
    x: (e.clientX - rect.left) * scaleX - MARGIN,
    y: (e.clientY - rect.top) * scaleY - MARGIN,
  }
}

export function createWorkspaceController(state: AppState, callbacks: WorkspaceCallbacks): WorkspaceController {
  let addMode = false
  let ghost: Obstacle | null = null
  let draggingIndex: number | null = null
  let pendingShape: ObstacleShape = 'circle'
  let clipboard: Obstacle | null = null

  function hitTest(p: Point): number {
    let best = -1
    let bestDist = Infinity
    state.obstacles.forEach((o, i) => {
      const d = Math.hypot(p.x - o.x, p.y - o.y)
      if (d <= o.r + 0.2 && d < bestDist) {
        bestDist = d
        best = i
      }
    })
    return best
  }

  function setAddMode(on: boolean, canvas: HTMLCanvasElement, shape?: ObstacleShape) {
    addMode = on
    ghost = null
    if (on && shape) pendingShape = shape
    canvas.style.cursor = on ? 'grab' : ''
    callbacks.requestRender()
  }

  function deleteObstacleAt(index: number) {
    state.obstacles.splice(index, 1)
    if (state.selectedObstacleIndex === index) {
      state.selectedObstacleIndex = null
    } else if (state.selectedObstacleIndex !== null && state.selectedObstacleIndex > index) {
      state.selectedObstacleIndex -= 1
    }
    callbacks.markMaskDirty()
    callbacks.requestRender()
  }

  return {
    isAddMode: () => addMode,
    getGhost: () => ghost,
    enterAddMode: (canvas, shape) => setAddMode(true, canvas, shape),
    cancelAddMode: (canvas) => setAddMode(false, canvas),

    deleteSelected() {
      if (state.selectedObstacleIndex !== null) {
        deleteObstacleAt(state.selectedObstacleIndex)
      }
    },

    copySelected() {
      if (state.selectedObstacleIndex !== null) {
        clipboard = { ...state.obstacles[state.selectedObstacleIndex] }
      }
    },

    pasteCopied() {
      if (!clipboard) return
      const extent = viewExtent(armOf(state))
      const gap = clipboard.r * 2 + 0.3
      let x = clipboard.x + gap
      let y = clipboard.y
      if (x > extent) {
        // Flipping to the other side alone can echo a spot an earlier paste already landed on
        // (bouncing x back and forth between the same two values) - nudging y too breaks that cycle.
        x = clipboard.x - gap
        y = clipboard.y + gap * 0.5
      }
      const pasted: Obstacle = {
        x: clamp(x, -extent, extent),
        y: clamp(y, -extent, extent),
        r: clipboard.r,
        shape: clipboard.shape,
      }
      state.obstacles.push(pasted)
      state.selectedObstacleIndex = state.obstacles.length - 1
      clipboard = { ...pasted }
      callbacks.markMaskDirty()
      callbacks.requestRender()
    },

    onPointerDown(e, canvas) {
      const p = localPixel(e, canvas)
      const extent = viewExtent(armOf(state))
      const world = pixelToWorld(p.x, p.y, PLOT_SIZE, extent)

      if (addMode) {
        const obstacle: Obstacle = {
          x: clamp(world.x, -extent, extent),
          y: clamp(world.y, -extent, extent),
          r: DEFAULT_OBSTACLE_RADIUS,
          shape: pendingShape,
        }
        state.obstacles.push(obstacle)
        state.selectedObstacleIndex = state.obstacles.length - 1
        setAddMode(false, canvas)
        callbacks.markMaskDirty()
        callbacks.requestRender()
        return
      }

      const hit = hitTest(world)
      state.selectedObstacleIndex = hit >= 0 ? hit : null
      if (hit >= 0) {
        draggingIndex = hit
        canvas.setPointerCapture(e.pointerId)
      }
      callbacks.requestRender()
    },

    onPointerMove(e, canvas) {
      const p = localPixel(e, canvas)
      const extent = viewExtent(armOf(state))
      const world = pixelToWorld(p.x, p.y, PLOT_SIZE, extent)

      if (addMode) {
        ghost = {
          x: clamp(world.x, -extent, extent),
          y: clamp(world.y, -extent, extent),
          r: DEFAULT_OBSTACLE_RADIUS,
          shape: pendingShape,
        }
        callbacks.requestRender()
        return
      }

      if (draggingIndex !== null) {
        const o = state.obstacles[draggingIndex]
        o.x = clamp(world.x, -extent, extent)
        o.y = clamp(world.y, -extent, extent)
        callbacks.markMaskDirty()
        callbacks.requestRender()
      }
    },

    onPointerUp() {
      draggingIndex = null
    },

    onPointerLeave() {
      if (addMode) {
        ghost = null
        callbacks.requestRender()
      }
    },

    onDblClick(e, canvas) {
      const p = localPixel(e, canvas)
      const extent = viewExtent(armOf(state))
      const world = pixelToWorld(p.x, p.y, PLOT_SIZE, extent)
      const hit = hitTest(world)
      if (hit >= 0) deleteObstacleAt(hit)
    },
  }
}
