export interface SliderSpec {
  id: string
  label: string
  group: string
  min: number
  max: number
  step: number
  get: () => number
  set: (v: number) => void
  format: (v: number) => string
  affectsMask: boolean
  isDisabled?: () => boolean
}

export interface SliderHandles {
  inputs: Map<string, HTMLInputElement>
  valueEls: Map<string, HTMLSpanElement>
  rows: Map<string, HTMLElement>
}

/** Builds the slider DOM, grouped into labeled panels by `spec.group` (no listeners - that's the router's job). */
export function renderSliders(container: HTMLElement, specs: SliderSpec[]): SliderHandles {
  container.innerHTML = ''
  const inputs = new Map<string, HTMLInputElement>()
  const valueEls = new Map<string, HTMLSpanElement>()
  const rows = new Map<string, HTMLElement>()
  const groupBodies = new Map<string, HTMLElement>()

  for (const spec of specs) {
    let groupBody = groupBodies.get(spec.group)
    if (!groupBody) {
      const group = document.createElement('div')
      group.className = 'slider-group'
      const title = document.createElement('h3')
      title.className = 'slider-group-title'
      title.textContent = spec.group
      groupBody = document.createElement('div')
      groupBody.className = 'slider-group-body'
      group.append(title, groupBody)
      container.appendChild(group)
      groupBodies.set(spec.group, groupBody)
    }

    const row = document.createElement('div')
    row.className = 'slider-row'

    const label = document.createElement('label')
    label.htmlFor = `slider-${spec.id}`
    const labelText = document.createElement('span')
    labelText.textContent = spec.label
    const valueText = document.createElement('span')
    valueText.className = 'slider-value'
    label.append(labelText, valueText)

    const input = document.createElement('input')
    input.type = 'range'
    input.id = `slider-${spec.id}`
    input.min = String(spec.min)
    input.max = String(spec.max)
    input.step = String(spec.step)

    row.append(label, input)
    groupBody.appendChild(row)
    inputs.set(spec.id, input)
    valueEls.set(spec.id, valueText)
    rows.set(spec.id, row)
  }

  const handles = { inputs, valueEls, rows }
  syncAllSliders(specs, handles)
  return handles
}

export function syncSlider(spec: SliderSpec, handles: SliderHandles): void {
  const v = spec.get()
  const disabled = spec.isDisabled ? spec.isDisabled() : false
  handles.valueEls.get(spec.id)!.textContent = spec.format(v)
  const input = handles.inputs.get(spec.id)!
  if (Number(input.value) !== v) input.value = String(v)
  input.disabled = disabled
  handles.rows.get(spec.id)!.classList.toggle('is-disabled', disabled)
}

export function syncAllSliders(specs: SliderSpec[], handles: SliderHandles): void {
  for (const spec of specs) syncSlider(spec, handles)
}
