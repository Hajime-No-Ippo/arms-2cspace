import { armOf, configOf, createInitialState, resetState } from './model/state'
import type { AppState } from './model/state'
import type { ObstacleShape } from './model/types'
import { armCollidesAny, armLinkCollisions } from './model/kinematics'
import { computeCollisionGrid, ringGrid } from './model/collision'
import { CANVAS_SIZE, MARGIN, PLOT_SIZE } from './view/layout'
import { hexToRgb, hexToRgba, rasterizeGrid, rasterizeGridHatched } from './view/raster'
import { drawCspace } from './view/cspaceView'
import { drawWorkspace } from './view/workspaceView'
import { renderSliders, syncAllSliders } from './view/sliderView'
import { buildLegend } from './view/legendView'
import { renderCollisionFormula, renderKinematicsFormula } from './view/formulaView'
import { createWorkspaceController } from './controller/workspaceController'
import { createCspaceController } from './controller/cspaceController'
import { createSliderSpecs } from './controller/sliderController'
import { wireEvents } from './router/eventRouter'
import { initTheme } from './theme'

function cssVar(el: HTMLElement, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim()
}

export function startApp(): void {
  const app = document.getElementById('app')!
  const workspaceCanvas = document.getElementById('workspace-canvas') as HTMLCanvasElement
  const cspaceCanvas = document.getElementById('cspace-canvas') as HTMLCanvasElement
  const collisionReadout = document.getElementById('collision-readout')!
  const legendEl = document.getElementById('legend')!
  const kinematicsFormulaEl = document.getElementById('kinematics-formula')!
  const collisionFormulaEl = document.getElementById('collision-formula')!
  const slidersEl = document.getElementById('sliders')!
  const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement
  const clearPathBtn = document.getElementById('clear-path-btn') as HTMLButtonElement
  const addObstacleBtn = document.getElementById('add-obstacle-btn') as HTMLButtonElement
  const antiCollisionBtn = document.getElementById('anti-collision-btn') as HTMLButtonElement
  const shapePopup = document.getElementById('shape-popup') as HTMLElement
  const shapeButtons = Array.from(shapePopup.querySelectorAll('button')) as HTMLButtonElement[]
  const collisionRulePanel = document.getElementById('collision-rule-panel')!
  const themeToggleBtn = document.getElementById('theme-toggle-btn') as HTMLButtonElement

  workspaceCanvas.width = CANVAS_SIZE
  workspaceCanvas.height = CANVAS_SIZE
  cspaceCanvas.width = CANVAS_SIZE
  cspaceCanvas.height = CANVAS_SIZE

  const state: AppState = createInitialState()

  let mask: HTMLCanvasElement | null = null
  let marginMask: HTMLCanvasElement | null = null
  let maskDirty = true
  const markMaskDirty = () => {
    maskDirty = true
  }

  let renderScheduled = false
  function requestRender() {
    if (renderScheduled) return
    renderScheduled = true
    requestAnimationFrame(() => {
      renderScheduled = false
      renderAll()
    })
  }

  const workspaceController = createWorkspaceController(state, { requestRender, markMaskDirty })
  const cspaceController = createCspaceController(state, { requestRender })
  const sliderSpecs = createSliderSpecs(state)
  const sliderHandles = renderSliders(slidersEl, sliderSpecs)
  buildLegend(legendEl)
  renderCollisionFormula(collisionFormulaEl)

  function setShapePopupOpen(open: boolean) {
    shapePopup.classList.toggle('is-open', open)
    syncAddButton()
  }

  // Add mode can also end on its own - placing an obstacle exits it without going through
  // setShapePopupOpen - so the button's active state is re-synced on every render instead of
  // only from the handlers that happen to call setShapePopupOpen.
  function syncAddButton() {
    const popupOpen = shapePopup.classList.contains('is-open')
    addObstacleBtn.classList.toggle('is-active', popupOpen || workspaceController.isAddMode())
  }

  // The collision-rule explainer only matters once anti-collision is on (that's what the
  // clearance margin it describes actually previews), so it stays collapsed until then.
  function syncCollisionRulePanel() {
    collisionRulePanel.classList.toggle('is-hidden', !state.antiCollisionEnabled)
  }
  syncCollisionRulePanel()

  wireEvents({
    workspaceCanvas,
    cspaceCanvas,
    workspaceController,
    cspaceController,
    sliderSpecs,
    sliderHandles,
    addObstacleBtn,
    antiCollisionBtn,
    resetBtn,
    clearPathBtn,
    shapePopup,
    shapeButtons,
    onSliderChange: (spec) => {
      if (spec.affectsMask) markMaskDirty()
      requestRender()
    },
    onAddObstacleToggle: () => {
      if (workspaceController.isAddMode()) {
        workspaceController.cancelAddMode(workspaceCanvas)
        setShapePopupOpen(false)
      } else {
        setShapePopupOpen(!shapePopup.classList.contains('is-open'))
      }
    },
    onShapeSelect: (shape: ObstacleShape) => {
      workspaceController.enterAddMode(workspaceCanvas, shape)
      setShapePopupOpen(false)
    },
    onEscape: () => {
      if (workspaceController.isAddMode()) workspaceController.cancelAddMode(workspaceCanvas)
      setShapePopupOpen(false)
    },
    onClosePopup: () => setShapePopupOpen(false),
    onDeleteSelected: () => workspaceController.deleteSelected(),
    onAntiCollisionToggle: () => {
      state.antiCollisionEnabled = !state.antiCollisionEnabled
      antiCollisionBtn.classList.toggle('is-active', state.antiCollisionEnabled)
      syncCollisionRulePanel()
      markMaskDirty()
      requestRender()
    },
    onReset: () => {
      resetState(state)
      workspaceController.cancelAddMode(workspaceCanvas)
      setShapePopupOpen(false)
      antiCollisionBtn.classList.remove('is-active')
      syncCollisionRulePanel()
      markMaskDirty()
      requestRender()
    },
    onClearPath: () => {
      state.path = []
      requestRender()
    },
  })

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', requestRender)
  initTheme(themeToggleBtn, requestRender)

  function renderAll() {
    syncAddButton()
    const colors = {
      surface: cssVar(app, '--surface-1'),
      grid: cssVar(app, '--gridline'),
      axis: cssVar(app, '--axis'),
      text: cssVar(app, '--text-primary'),
      textSecondary: cssVar(app, '--text-secondary'),
      current: cssVar(app, '--series-1'),
      path: cssVar(app, '--series-2'),
      critical: cssVar(app, '--status-critical'),
      margin: cssVar(app, '--margin'),
    }

    if (maskDirty || !mask) {
      const arm = armOf(state)
      const baseGrid = computeCollisionGrid(arm, state.obstacles, PLOT_SIZE)
      mask = rasterizeGrid(baseGrid, PLOT_SIZE, hexToRgb(colors.critical))

      if (state.antiCollisionEnabled && state.clearance > 0) {
        const inflatedGrid = computeCollisionGrid(arm, state.obstacles, PLOT_SIZE, state.clearance)
        const ring = ringGrid(baseGrid, inflatedGrid)
        marginMask = rasterizeGridHatched(ring, PLOT_SIZE, colors.margin)
      } else {
        marginMask = null
      }
      maskDirty = false
    }

    const linkCollisions = armLinkCollisions(configOf(state), armOf(state), state.obstacles)
    const collides = linkCollisions.link1 || linkCollisions.link2

    const wsCtx = workspaceCanvas.getContext('2d')!
    wsCtx.save()
    wsCtx.fillStyle = colors.surface
    wsCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
    wsCtx.translate(MARGIN, MARGIN)
    drawWorkspace(
      wsCtx,
      PLOT_SIZE,
      armOf(state),
      state.obstacles,
      state.selectedObstacleIndex,
      configOf(state),
      state.path,
      {
        surface: colors.surface,
        grid: colors.grid,
        axis: colors.axis,
        text: colors.text,
        textSecondary: colors.textSecondary,
        arm: colors.current,
        critical: colors.critical,
        obstacleFill: hexToRgba(colors.critical, 0.45),
        selection: colors.current,
        path: colors.path,
        margin: colors.margin,
      },
      workspaceController.getGhost(),
      { enabled: state.antiCollisionEnabled, clearance: state.clearance },
      linkCollisions,
    )
    wsCtx.restore()

    const csCtx = cspaceCanvas.getContext('2d')!
    csCtx.save()
    csCtx.fillStyle = colors.surface
    csCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
    csCtx.translate(MARGIN, MARGIN)
    drawCspace(
      csCtx,
      PLOT_SIZE,
      mask,
      marginMask,
      configOf(state),
      state.path,
      {
        surface: colors.surface,
        grid: colors.grid,
        axis: colors.axis,
        textSecondary: colors.textSecondary,
        current: colors.current,
        critical: colors.critical,
        path: colors.path,
      },
      collides,
    )
    csCtx.restore()

    syncAllSliders(sliderSpecs, sliderHandles)
    renderKinematicsFormula(kinematicsFormulaEl, configOf(state), armOf(state))
    updateReadouts(collides)
  }

  function updateReadouts(collides: boolean) {
    const withinMargin =
      !collides &&
      state.antiCollisionEnabled &&
      state.clearance > 0 &&
      armCollidesAny(configOf(state), armOf(state), state.obstacles, state.clearance)

    collisionReadout.classList.toggle('is-collision', collides)
    collisionReadout.classList.toggle('is-margin', withinMargin)
    collisionReadout.classList.toggle('is-free', !collides && !withinMargin)
    collisionReadout.textContent = collides ? '✕ Collision' : withinMargin ? '⚠ Within safety margin' : '✓ Collision-free'
  }

  requestRender()
}
