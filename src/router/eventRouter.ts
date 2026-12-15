import type { SliderHandles, SliderSpec } from '../view/sliderView'
import { syncSlider } from '../view/sliderView'
import type { WorkspaceController } from '../controller/workspaceController'
import type { CspaceController } from '../controller/cspaceController'
import type { ObstacleShape } from '../model/types'

export interface RouterDeps {
  workspaceCanvas: HTMLCanvasElement
  cspaceCanvas: HTMLCanvasElement
  workspaceController: WorkspaceController
  cspaceController: CspaceController
  sliderSpecs: SliderSpec[]
  sliderHandles: SliderHandles
  addObstacleBtn: HTMLButtonElement
  antiCollisionBtn: HTMLButtonElement
  resetBtn: HTMLButtonElement
  clearPathBtn: HTMLButtonElement
  shapePopup: HTMLElement
  shapeButtons: HTMLButtonElement[]
  onSliderChange: (spec: SliderSpec) => void
  onAddObstacleToggle: () => void
  onShapeSelect: (shape: ObstacleShape) => void
  onEscape: () => void
  onClosePopup: () => void
  onDeleteSelected: () => void
  onAntiCollisionToggle: () => void
  onReset: () => void
  onClearPath: () => void
}

/** Binds all DOM events to controller/orchestrator actions - the only place that calls addEventListener. */
export function wireEvents(deps: RouterDeps): void {
  const { workspaceCanvas, cspaceCanvas, workspaceController, cspaceController } = deps

  workspaceCanvas.addEventListener('pointerdown', (e) => workspaceController.onPointerDown(e, workspaceCanvas))
  workspaceCanvas.addEventListener('pointermove', (e) => workspaceController.onPointerMove(e, workspaceCanvas))
  workspaceCanvas.addEventListener('pointerup', () => workspaceController.onPointerUp())
  workspaceCanvas.addEventListener('pointerleave', () => workspaceController.onPointerLeave())
  workspaceCanvas.addEventListener('dblclick', (e) => workspaceController.onDblClick(e, workspaceCanvas))

  cspaceCanvas.addEventListener('pointerdown', (e) => cspaceController.onPointerDown(e, cspaceCanvas))
  cspaceCanvas.addEventListener('pointermove', (e) => cspaceController.onPointerMove(e, cspaceCanvas))
  cspaceCanvas.addEventListener('pointerup', () => cspaceController.onPointerUp(cspaceCanvas))
  cspaceCanvas.addEventListener('pointerleave', () => cspaceController.onPointerLeave(cspaceCanvas))

  for (const spec of deps.sliderSpecs) {
    const input = deps.sliderHandles.inputs.get(spec.id)!
    input.addEventListener('input', () => {
      spec.set(Number(input.value))
      syncSlider(spec, deps.sliderHandles)
      deps.onSliderChange(spec)
    })
  }

  deps.addObstacleBtn.addEventListener('click', deps.onAddObstacleToggle)
  deps.antiCollisionBtn.addEventListener('click', deps.onAntiCollisionToggle)
  deps.resetBtn.addEventListener('click', deps.onReset)
  deps.clearPathBtn.addEventListener('click', deps.onClearPath)

  for (const btn of deps.shapeButtons) {
    btn.addEventListener('click', () => deps.onShapeSelect(btn.dataset.shape as ObstacleShape))
  }

  document.addEventListener('pointerdown', (e) => {
    if (!deps.shapePopup.classList.contains('is-open')) return
    const target = e.target as Node
    if (!deps.shapePopup.contains(target) && !deps.addObstacleBtn.contains(target)) {
      deps.onClosePopup()
    }
  })

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') deps.onEscape()
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      deps.onDeleteSelected()
    }
    const key = e.key.toLowerCase()
    if ((e.ctrlKey || e.metaKey) && (key === 'c' || key === 'v')) {
      e.preventDefault()
      if (key === 'c') workspaceController.copySelected()
      else workspaceController.pasteCopied()
    }
  })
}
