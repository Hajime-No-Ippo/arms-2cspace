const STORAGE_KEY = 'theme'

export type Theme = 'light' | 'dark'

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

/** Lets the day/night button override the OS color-scheme preference; the override persists across reloads. */
export function initTheme(button: HTMLButtonElement, onChange: () => void): void {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved
  applyIcon(button)

  button.addEventListener('click', () => {
    const next: Theme = effectiveTheme() === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    localStorage.setItem(STORAGE_KEY, next)
    applyIcon(button)
    onChange()
  })

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyIcon(button))
}
