import skyCssUrl from '../styles/sky-chart.css?url'
import { ensureStylesheet } from './lazy-css'
import { driveWebGLStage } from './machines/stage-driver'
import { isWebGLAvailable } from './three/webgl'

/**
 * Boot for the 3D curriculum sky (`SkyChart.astro`, home and tracks index).
 *
 * This file is the only sky code on the initial page, and it stays tiny: no
 * three.js, no scene. The scene is imported only after
 *  1. an IntersectionObserver sees the chart,
 *  2. WebGL is confirmed,
 *  3. the page has finished loading and the browser is idle — the chart sits
 *     above the fold, so fetching three.js at once would compete with the
 *     page's own first paint.
 * The SVG poster stays until the first WebGL frame exists; then the two
 * cross-fade (they are drawn identically) and the chart lifts onto its sphere.
 * Any failure leaves the poster exactly as it was.
 *
 * Speculative prerendering is gated inside stage-driver.ts so a page
 * hovered via Speculation Rules never probes WebGL or fetches Three.js.
 */

type Controller = import('./three/scenes/sky').SkyController

/** Resolves once the page has loaded and the main thread is idle. */
function whenIdle(): Promise<void> {
  const loaded = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise<void>((resolve) => addEventListener('load', () => resolve(), { once: true }))
  return loaded.then(() => new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 1500 })
    else setTimeout(resolve, 200)
  }))
}

/** The poster's own arrival (lines drawing, stars igniting) finishes first. */
async function posterSettled(poster: Element): Promise<void> {
  const finite = poster.getAnimations({ subtree: true }).filter((animation) => {
    const iterations = animation.effect?.getComputedTiming().iterations
    return typeof iterations === 'number' && Number.isFinite(iterations)
  })
  const cap = new Promise<void>((resolve) => setTimeout(resolve, 4000))
  await Promise.race([Promise.all(finite.map((animation) => animation.finished.catch(() => undefined))), cap])
}

function mountSkyStage(figure: HTMLElement): () => void {
  const canvas = figure.querySelector<HTMLCanvasElement>('[data-sky-canvas]')
  const poster = figure.querySelector<HTMLElement>('.sky__poster')
  const svg = figure.querySelector<SVGSVGElement>('.sky__chart')
  const toggle = figure.querySelector<HTMLInputElement>('[data-motion-toggle]')
  const labels = [...figure.querySelectorAll<HTMLElement>('[data-constellation-label]')]
  if (!canvas || !poster || !svg) return () => {}

  const comet = svg.querySelector<SVGPathElement>('.sky__comet')
  if (comet && !comet.getAttribute('d')) {
    const route = [...svg.querySelectorAll<SVGPathElement>('[data-constellation-path]')]
      .map((p) => p.getAttribute('d') ?? '')
      .filter(Boolean)
      .join(' ')
      .replace(/ M/gu, ' ')
    if (route) comet.setAttribute('d', route)
  }

  let controller: Controller | null = null
  let disposed = false

  /** Back to the server-rendered chart, as if no script had run. */
  const restorePoster = (): void => {
    controller?.dispose()
    controller = null
    canvas.hidden = true
    poster.hidden = false
    delete figure.dataset.skyState
  }

  const driver = driveWebGLStage({
    observeTarget: figure,
    sizeTarget: figure,
    canvas,
    isWebGLAvailable,
    initialPaused: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    loadModules: async () => {
      await whenIdle()
      const mod = await import('./three/scenes/sky')
      await posterSettled(poster)
      return mod
    },
    mount: ({ mountSky }) => {
      figure.dataset.skyState = 'booting'
      canvas.hidden = false
      let revealTimer: ReturnType<typeof setTimeout> | undefined
      let onPosterEnd: ((ev: TransitionEvent) => void) | null = null
      const clearReveal = (): void => {
        if (revealTimer !== undefined) {
          clearTimeout(revealTimer)
          revealTimer = undefined
        }
        if (onPosterEnd) {
          poster.removeEventListener('transitionend', onPosterEnd)
          onPosterEnd = null
        }
      }
      const mounted = mountSky({
        figure,
        canvas,
        svg,
        labels,
        toggle,
        onLost: restorePoster,
        onFirstFrame: () => {
          figure.dataset.skyState = 'live'
          const done = (): void => {
            clearReveal()
            if (disposed || figure.dataset.skyState !== 'live') return
            poster.hidden = true
            mounted.begin()
          }
          const duration = Number.parseFloat(getComputedStyle(poster).transitionDuration) || 0
          if (duration <= 0) {
            queueMicrotask(done)
            return
          }
          onPosterEnd = (ev: TransitionEvent) => {
            if (ev.target === poster && ev.propertyName === 'opacity') done()
          }
          poster.addEventListener('transitionend', onPosterEnd)
          revealTimer = setTimeout(done, duration * 1000 + 100)
        },
      })
      controller = mounted
      return {
        dispose: () => {
          disposed = true
          clearReveal()
          mounted.dispose()
          controller = null
          canvas.hidden = true
          poster.hidden = false
          delete figure.dataset.skyState
        },
      }
    },
    onRestorePoster: restorePoster,
    onNoWebgl: () => {},
    onError: (error) => {
      console.error('[sky] 3D sky failed to start:', error)
    },
  })

  return () => {
    disposed = true
    driver.dispose()
  }
}

export function preloadSkyCss(): Promise<void> {
  return ensureStylesheet(skyCssUrl)
}

/** Ensures sky-chart.css is loaded before measuring poster transition/animations and mounts the 3D sky. */
export async function mountSky(figure: HTMLElement | null = document.querySelector<HTMLElement>('[data-sky-stage]')): Promise<() => void> {
  if (!figure) return () => {}
  await preloadSkyCss()
  return mountSkyStage(figure)
}
