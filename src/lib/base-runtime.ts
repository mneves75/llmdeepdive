import { mountCoreRuntime } from './core-runtime'
import { mountProgress } from './home-progress-client'

mountCoreRuntime()
mountProgress()

if (document.querySelector('[data-sampling-preview]')) {
  void import('./sampling-preview').then((m) => m.mountSamplingPreview()).catch(() => {})
}

const sky = document.querySelector<HTMLElement>('[data-sky-stage]')
if (sky) {
  const details = sky.closest('details')
  const mount = (): void => {
    void import('./sky-client').then((m) => m.mountSky(sky)).catch(() => {})
  }
  if (details && !details.open) {
    const warm = (): void => {
      void import('./sky-client').then((m) => m.preloadSkyCss()).catch(() => {})
    }
    const summary = details.querySelector(':scope > summary')
    summary?.addEventListener('pointerenter', warm, { once: true })
    summary?.addEventListener('focusin', warm, { once: true })
    details.addEventListener('toggle', () => { if (details.open) mount() }, { once: true })
  } else {
    mount()
  }
}
