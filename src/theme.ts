const STORAGE_KEY = 'theme'

export type Theme = 'light' | 'dark'

const DURATION_MS = 750
const BLOB_POINTS = 10
const BASE_WOBBLE = 0.75 // fraction of radius the edge bulges/dips by, at its most organic
const WOBBLE_SPEED = 0.0035 // radians per ms
const KEYFRAME_STEPS = 24

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function effectiveTheme(): Theme {
  return (document.documentElement.dataset.theme as Theme | undefined) ?? systemTheme()
}

function applyIcon(button: HTMLButtonElement): void {
  const theme = effectiveTheme()
  const sun = button.querySelector<HTMLElement>('[data-icon="sun"]')!
  const moon = button.querySelector<HTMLElement>('[data-icon="moon"]')!
  // `hidden` on an inline <svg> doesn't reliably compute to display:none across browsers, so
  // toggle the style directly instead of relying on the [hidden] UA rule.
  sun.style.display = theme === 'dark' ? 'none' : ''
  moon.style.display = theme === 'dark' ? '' : 'none'
}

function easeOutCubic(p: number): number {
  return 1 - (1 - p) ** 3
}

/**
 * A closed blob outline around (cx, cy): `radius` points perturbed by two overlaid sine waves
 * (so the bulges don't look like a simple N-pointed star), then smoothed into quadratic-bezier
 * curves through each edge's midpoint. `amplitude` is the wobble as a fraction of radius, and
 * `phase` advances it over time so the edge writhes like liquid instead of holding still.
 */
function blobPath(cx: number, cy: number, radius: number, amplitude: number, phase: number): string {
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < BLOB_POINTS; i++) {
    const angle = (i / BLOB_POINTS) * Math.PI * 2
    const wobble = Math.sin(angle * 3 + phase) * 0.6 + Math.sin(angle * 5 - phase * 1.3) * 0.4
    const r = radius * (1 + amplitude * wobble * 0.5)
    pts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) })
  }

  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  })

  const start = mid(pts[BLOB_POINTS - 1], pts[0])
  let d = `M ${start.x} ${start.y} `
  for (let i = 0; i < BLOB_POINTS; i++) {
    const next = pts[(i + 1) % BLOB_POINTS]
    const m = mid(pts[i], next)
    d += `Q ${pts[i].x} ${pts[i].y} ${m.x} ${m.y} `
  }
  return d + 'Z'
}

/**
 * View Transitions can't reference JS-computed values through CSS vars inside `path()`, so instead
 * the whole keyframe animation - one `clip-path` step per percentage, with its own literal blob
 * path baked in - is generated as plain CSS text for this specific click (button position, viewport
 * size) and injected as a one-off <style>, then removed once the transition finishes.
 */
function buildRevealKeyframes(name: string, cx: number, cy: number, maxRadius: number): string {
  let body = ''
  for (let i = 0; i <= KEYFRAME_STEPS; i++) {
    const p = i / KEYFRAME_STEPS
    const eased = easeOutCubic(p)
    const radius = maxRadius * eased
    const amplitude = BASE_WOBBLE * (1 - p) // settles to a true circle right as it finishes
    const phase = p * DURATION_MS * WOBBLE_SPEED
    body += `${(p * 100).toFixed(2)}% { clip-path: path("${blobPath(cx, cy, radius, amplitude, phase)}"); }\n`
  }
  return `@keyframes ${name} {\n${body}}`
}

/** Lets the day/night button override the OS color-scheme preference; the override persists across reloads. */
export function initTheme(button: HTMLButtonElement, onChange: () => void): void {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved
  applyIcon(button)

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let animating = false

  function applyTheme(next: Theme) {
    document.documentElement.dataset.theme = next
    localStorage.setItem(STORAGE_KEY, next)
    applyIcon(button)
    onChange()
  }

  button.addEventListener('click', () => {
    if (animating) return
    const next: Theme = effectiveTheme() === 'dark' ? 'light' : 'dark'

    if (reduceMotion || typeof document.startViewTransition !== 'function') {
      applyTheme(next)
      return
    }

    const rect = button.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    // Distance to the viewport's farthest corner, so the blob is guaranteed to cover it fully
    // once its wobble has settled back to a plain circle at the end of the animation.
    const maxRadius = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy))

    const name = `theme-reveal-${Date.now()}`
    const style = document.createElement('style')
    style.textContent = `
${buildRevealKeyframes(name, cx, cy, maxRadius)}
::view-transition-old(root) { animation: none; }
::view-transition-new(root) { animation: ${name} ${DURATION_MS}ms linear forwards; }
`
    document.head.appendChild(style)

    animating = true
    const transition = document.startViewTransition(() => applyTheme(next))
    transition.finished.finally(() => {
      style.remove()
      animating = false
    })
  })

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyIcon(button))
}
