import type { AppState } from '../model/state'
import { degToRad } from '../model/units'
import { configToFraction, fractionToConfig } from '../view/cspaceView'
import { MARGIN, PLOT_SIZE } from '../view/layout'

export interface CspaceCallbacks {
  requestRender: () => void
}

export interface CspaceController {
  onPointerDown(e: PointerEvent, canvas: HTMLCanvasElement): void
  onPointerMove(e: PointerEvent, canvas: HTMLCanvasElement): void
  onPointerUp(canvas: HTMLCanvasElement): void
  onPointerLeave(canvas: HTMLCanvasElement): void
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const PATH_MIN_STEP = degToRad(1.5)
const AXIS_LOCK_THRESHOLD = 4
const GRAB_RADIUS = 16

function localPixel(e: MouseEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  return {
    x: (e.clientX - rect.left) * scaleX - MARGIN,
    y: (e.clientY - rect.top) * scaleY - MARGIN,
  }
}

export function createCspaceController(state: AppState, callbacks: CspaceCallbacks): CspaceController {
  let tracing = false
  let dragStart: { x: number; y: number } | null = null
  let lockAxis: 'x' | 'y' | null = null

  function setConfigFromPixel(p: { x: number; y: number }) {
    const fx = clamp(p.x, 0, PLOT_SIZE) / PLOT_SIZE
    const fy = clamp(p.y, 0, PLOT_SIZE) / PLOT_SIZE
    const next = fractionToConfig(fx, fy)
    state.t1 = next.t1
    state.t2 = next.t2

    const last = state.path[state.path.length - 1]
    if (!last || Math.hypot(next.t1 - last.t1, next.t2 - last.t2) >= PATH_MIN_STEP) {
      state.path.push(next)
    }
  }

  function pointPixel(): { x: number; y: number } {
    const { fx, fy } = configToFraction({ t1: state.t1, t2: state.t2 })
    return { x: fx * PLOT_SIZE, y: fy * PLOT_SIZE }
  }

  return {
    onPointerDown(e, canvas) {
      const p = localPixel(e, canvas)
      if (Math.hypot(p.x - pointPixel().x, p.y - pointPixel().y) > GRAB_RADIUS) return

      tracing = true
      canvas.setPointerCapture(e.pointerId)
      dragStart = p
      lockAxis = null
      canvas.style.cursor = 'grabbing'
      setConfigFromPixel(p)
      callbacks.requestRender()
    },
    onPointerMove(e, canvas) {
      if (!tracing) {
        const p = localPixel(e, canvas)
        canvas.style.cursor = Math.hypot(p.x - pointPixel().x, p.y - pointPixel().y) <= GRAB_RADIUS ? 'grab' : ''
        return
      }
      let p = localPixel(e, canvas)
      // Shift constrains the drag to a straight line (theta1-only or theta2-only) off the
      // point where the drag started. The axis is decided once - the first time the drag
      // clears a small threshold - and held for the rest of the drag; re-deciding it on every
      // move (based on that event's instantaneous dx/dy) let tiny jitter flip the lock back
      // and forth between axes, zig-zagging instead of holding a straight line.
      if (e.shiftKey && dragStart) {
        if (lockAxis === null) {
          const dx = p.x - dragStart.x
          const dy = p.y - dragStart.y
          if (Math.hypot(dx, dy) >= AXIS_LOCK_THRESHOLD) {
            lockAxis = Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x'
          }
        }
        if (lockAxis === 'y') p = { x: p.x, y: dragStart.y }
        else if (lockAxis === 'x') p = { x: dragStart.x, y: p.y }
        else p = dragStart
      } else {
        lockAxis = null
      }
      setConfigFromPixel(p)
      callbacks.requestRender()
    },
    onPointerUp(canvas) {
      tracing = false
      dragStart = null
      lockAxis = null
      canvas.style.cursor = 'grab'
    },

    onPointerLeave(canvas) {
      if (!tracing) canvas.style.cursor = ''
    },
  }
}
