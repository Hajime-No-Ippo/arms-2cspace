import katex from 'katex'
import type { ArmParams, Config } from '../model/types'
import { forwardKinematics } from '../model/kinematics'
import { radToDeg } from '../model/units'

const fmt = (v: number) => v.toFixed(2)

const KINEMATICS_STEPS_HTML = `
  <div class="kstep">
    <div class="kstep-title kstep-title-1">Step 1 &mdash; First link position</div>
    <div class="kstep-row" data-k="phi1"></div>
    <div class="kstep-row" data-k="x1"></div>
    <div class="kstep-row" data-k="y1"></div>
  </div>
  <div class="kstep">
    <div class="kstep-title kstep-title-2">Step 2 &mdash; End-effector displacement</div>
    <div class="kstep-row" data-k="phi2"></div>
    <div class="kstep-row" data-k="dx2"></div>
    <div class="kstep-row" data-k="dy2"></div>
  </div>
  <div class="kstep">
    <div class="kstep-title kstep-title-3">Step 3 &mdash; Combine both displacements</div>
    <div class="kstep-row" data-k="x2"></div>
    <div class="kstep-row" data-k="y2"></div>
  </div>
  <div class="kstep-result">
    <div class="kstep-result-label">End-effector position</div>
    <div class="kstep-result-value" data-k="ee"></div>
  </div>
`

/**
 * Live forward-kinematics explainer, worked one step at a time (first link, then the
 * end-effector's displacement off that joint, then the sum) with the current joint angles/link
 * lengths substituted in at each step - so the reader can follow where a given (θ1, θ2, L1, L2)
 * places the end effector, rather than parsing one dense multi-column equation.
 */
export function renderKinematicsFormula(container: HTMLElement, cfg: Config, arm: ArmParams): void {
  if (!container.dataset.built) {
    container.innerHTML = KINEMATICS_STEPS_HTML
    container.dataset.built = 'true'
  }

  const { joint, ee } = forwardKinematics(cfg, arm)
  const t1Deg = radToDeg(cfg.t1)
  const t2Deg = radToDeg(cfg.t2)
  const sumDeg = t1Deg + t2Deg
  const dx2 = ee.x - joint.x
  const dy2 = ee.y - joint.y

  const renderRow = (key: string, tex: string) => {
    const el = container.querySelector<HTMLElement>(`[data-k="${key}"]`)
    if (el) katex.render(tex, el, { displayMode: true, throwOnError: false })
  }

  renderRow('phi1', String.raw`\phi_1 = \theta_1 = ${fmt(t1Deg)}^\circ`)
  renderRow('x1', String.raw`x_1 = ${fmt(arm.l1)} \cos(\phi_1) = ${fmt(arm.l1)} \cos(${fmt(t1Deg)}^\circ) = ${fmt(joint.x)}`)
  renderRow('y1', String.raw`y_1 = ${fmt(arm.l1)} \sin(\phi_1) = ${fmt(arm.l1)} \sin(${fmt(t1Deg)}^\circ) = ${fmt(joint.y)}`)
  renderRow(
    'phi2',
    String.raw`\phi_2 = \theta_1 + \theta_2 = ${fmt(t1Deg)}^\circ + ${fmt(t2Deg)}^\circ = ${fmt(sumDeg)}^\circ`,
  )
  renderRow('dx2', String.raw`\Delta x_2 = ${fmt(arm.l2)} \cos(\phi_2) = ${fmt(arm.l2)} \cos(${fmt(sumDeg)}^\circ) = ${fmt(dx2)}`)
  renderRow('dy2', String.raw`\Delta y_2 = ${fmt(arm.l2)} \sin(\phi_2) = ${fmt(arm.l2)} \sin(${fmt(sumDeg)}^\circ) = ${fmt(dy2)}`)
  renderRow('x2', String.raw`x_2 = ${fmt(joint.x)} + (${fmt(dx2)}) = ${fmt(ee.x)}`)
  renderRow('y2', String.raw`y_2 = ${fmt(joint.y)} + (${fmt(dy2)}) = ${fmt(ee.y)}`)

  const resultEl = container.querySelector<HTMLElement>('[data-k="ee"]')
  if (resultEl) resultEl.textContent = `(${fmt(ee.x)}, ${fmt(ee.y)})`
}

/**
 * Static LaTeX explainer for the collision rule: the signed clearance between each link
 * segment and each obstacle is the (capsule-to-circle) distance minus the summed radii;
 * the arm collides as soon as any pair's clearance reaches zero.
 */
export function renderCollisionFormula(container: HTMLElement): void {
  const tex = String.raw`
    d(q,\mathcal{B}) \;=\; \min_{i,\,j}\; \Big(\, \lVert \mathbf{s}_i(q) - \mathbf{o}_j \rVert - \big(r_{\text{link}} + r_j\big) \Big)
    \qquad
    \begin{cases}
      > 0 & \text{free} \\[2pt]
      \le 0 & \text{collision}
    \end{cases}
  `
  katex.render(tex, container, { displayMode: true, throwOnError: false })
}
