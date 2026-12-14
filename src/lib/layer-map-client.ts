import { initialExplorerUIState, qwenLayerKind, transitionExplorerUI } from './machines/explorer-ui-machine'

export function mountLayerMap(): void {
  const map = document.querySelector<HTMLElement>('#qwen-layers')
  if (!map) return
  const slider = map.querySelector<HTMLInputElement>('input[type="range"]')
  const sheets = [...map.querySelectorAll<SVGGElement>('[data-sheet]')]
  const layer = map.querySelector<HTMLElement>('[data-layer-label]')
  const selector = map.querySelector<HTMLElement>('.selector')
  const inspectPanel = map.querySelector<HTMLElement>('.inspect')
  if (!slider || !layer || !selector || !inspectPanel) return
  const buttons = map.querySelectorAll<HTMLButtonElement>('[data-move]')
  const choices = [...map.querySelectorAll<HTMLInputElement>('.choices input[name="qwen-context"]')]
  let uiState = initialExplorerUIState({ layer: slider.valueAsNumber - 1 })

  function inspect(): void {
    if (!slider || !layer) return
    const index = uiState.layer
    const mode = qwenLayerKind(index) === 'attention' ? 'kv' : 'state'
    slider.value = String(index + 1)
    sheets.forEach((sheet, i) => sheet.toggleAttribute('data-selected', i === index))
    const badge = layer.querySelector('b')
    if (badge) badge.textContent = slider.value
    for (const panel of map?.querySelectorAll<HTMLElement>('[data-mode]') ?? []) {
      panel.hidden = panel.dataset.mode !== mode
      if (!panel.hidden) {
        const heading = panel.querySelector('h3')?.textContent ?? ''
        slider.setAttribute('aria-valuetext', `${layer.dataset.layerLabel ?? ''} ${slider.value}, ${heading}`)
      }
    }
    for (const button of buttons) button.disabled = !sheets[index + Number(button.dataset.move)]
  }

  choices.forEach((choice, idx) => choice.addEventListener('change', () => {
    if (choice.checked) uiState = transitionExplorerUI(uiState, { type: 'SET_CONTEXT_IDX', contextIdx: idx })
  }))
  slider.addEventListener('input', () => {
    uiState = transitionExplorerUI(uiState, { type: 'SET_LAYER', layer: slider.valueAsNumber - 1 })
    inspect()
  })
  sheets.forEach((sheet, index) => sheet.addEventListener('click', () => {
    uiState = transitionExplorerUI(uiState, { type: 'SET_LAYER', layer: index })
    inspect()
  }))
  for (const button of buttons) button.addEventListener('click', () => {
    uiState = transitionExplorerUI(uiState, { type: 'SET_LAYER', layer: uiState.layer + Number(button.dataset.move) })
    inspect()
  })
  inspect()
  layer.hidden = false
  selector.hidden = false
  inspectPanel.setAttribute('aria-live', 'polite')
}
