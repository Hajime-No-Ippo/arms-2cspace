export function buildLegend(container: HTMLElement): void {
  const items: [string, string][] = [
    ['Collision region', 'var(--status-critical)'],
    ['Free space', 'var(--surface-1)'],
    ['Current configuration', 'var(--series-1)'],
    ['Explored path', 'var(--series-2)'],
    ['Safety margin', 'var(--margin)'],
  ]
  container.innerHTML = items
    .map(
      ([label, color]) =>
        `<span class="legend-item"><span class="swatch" style="background:${color};border:1px solid var(--border)"></span>${label}</span>`,
    )
    .join('')
}
