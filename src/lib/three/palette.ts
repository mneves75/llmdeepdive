/**
 * Scene colours come from the design tokens, never from literals in a scene.
 *
 * `getPropertyValue('--accent')` returns the raw `light-dark(…)` text, not a
 * colour, so each token is resolved by painting it: a probe element inside the
 * surface takes `color: var(--token)` and the computed `color` is read back.
 * That resolves `light-dark()` under the probe's own `color-scheme`, which is
 * how a night plate gets night pigments while the page is in the desk edition.
 *
 * No Three.js import: the boot modules that call `readPalette` stay small
 * enough for the critical path. Scenes convert the hex numbers themselves.
 */

export interface ScenePalette {
  /** The plate the scene is drawn on. */
  plate: number
  /** Primary ink: stars, porcelain, numerals. */
  ink: number
  inkMuted: number
  inkFaint: number
  /** Graticule hairlines. */
  grid: number
  /** Chart blue: paths and active state. */
  accent: number
  /** Where you are; also focus. */
  reticle: number
  tierFoundations: number
  tierCore: number
  tierAdvanced: number
  tierFrontier: number
}

export type PaletteToken = keyof ScenePalette

const TOKENS: Record<PaletteToken, string> = {
  plate: '--plate',
  ink: '--ink',
  inkMuted: '--ink-muted',
  inkFaint: '--ink-faint',
  grid: '--grid',
  accent: '--accent',
  reticle: '--reticle',
  tierFoundations: '--tier-foundations',
  tierCore: '--tier-core',
  tierAdvanced: '--tier-advanced',
  tierFrontier: '--tier-frontier',
}

/**
 * The field edition (night plate), as published in tokens.css. Used when no
 * document exists (tests) and as the fallback for any token that fails to
 * resolve. tests/palette-sync.test.mjs keeps it equal to the tokens.
 */
export const FIELD_PALETTE: Readonly<ScenePalette> = {
  plate: 0x121212,
  ink: 0xe8e8e8,
  inkMuted: 0xb7b7b7,
  inkFaint: 0x989898,
  grid: 0x96acff,
  accent: 0x9db0ff,
  reticle: 0xff6b81,
  tierFoundations: 0x72c8f2,
  tierCore: 0xf1cd6b,
  tierAdvanced: 0xff9b57,
  tierFrontier: 0xe59cf3,
}

/** `rgb(…)`/`rgba(…)` or `#rrggbb` to a 24-bit number; null when unparseable. */
export function parseCssColor(value: string): number | null {
  const text = value.trim()
  const hex = /^#([0-9a-f]{6})$/iu.exec(text)
  if (hex?.[1]) return Number.parseInt(hex[1], 16)
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/iu.exec(text)
  if (rgb) {
    const channel = (part: string | undefined): number => Math.max(0, Math.min(255, Math.round(Number(part))))
    return (channel(rgb[1]) << 16) | (channel(rgb[2]) << 8) | channel(rgb[3])
  }
  // `color(srgb r g b)`, which some engines report for computed colours.
  const srgb = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/iu.exec(text)
  if (srgb) {
    const channel = (part: string | undefined): number => Math.max(0, Math.min(255, Math.round(Number(part) * 255)))
    return (channel(srgb[1]) << 16) | (channel(srgb[2]) << 8) | channel(srgb[3])
  }
  return null
}

/**
 * Resolve a batch of CSS colour tokens inside `surface` in a single style flush.
 *
 * Transitions are switched off on each probe with `!important`: under reduced
 * motion global.css sets `transition-duration: 0.01ms !important` on every
 * element, and an inline `!important` declaration outranks the stylesheet's.
 * Attaching one probe per token under a single hidden wrapper avoids interleaving
 * style writes and `getComputedStyle` reads across tokens.
 */
function resolveTokens(surface: Element, tokens: readonly string[]): string[] {
  const wrapper = document.createElement('span')
  wrapper.setAttribute('aria-hidden', 'true')
  wrapper.style.setProperty('position', 'absolute')
  wrapper.style.setProperty('visibility', 'hidden')
  wrapper.style.setProperty('transition', 'none', 'important')
  const probes: HTMLElement[] = []
  for (const token of tokens) {
    const probe = document.createElement('span')
    probe.style.setProperty('transition', 'none', 'important')
    probe.style.setProperty('color', `var(${token})`)
    probes.push(probe)
  }
  wrapper.append(...probes)
  surface.append(wrapper)
  try {
    return probes.map((probe) => getComputedStyle(probe).color)
  } finally {
    wrapper.remove()
  }
}

const PALETTE_KEYS = Object.keys(TOKENS) as PaletteToken[]
const PALETTE_TOKEN_NAMES = PALETTE_KEYS.map((key) => TOKENS[key])

/** Resolve every token as it paints inside `surface`. */
export function readPalette(surface: Element, fallback: Readonly<ScenePalette> = FIELD_PALETTE): ScenePalette {
  const values = resolveTokens(surface, PALETTE_TOKEN_NAMES)
  const palette = { ...fallback }
  for (let i = 0; i < PALETTE_KEYS.length; i += 1) {
    const resolved = parseCssColor(values[i] ?? '')
    if (resolved !== null) palette[PALETTE_KEYS[i]!] = resolved
  }
  return palette
}

/** A token that carries its own alpha (hairlines: `--grid`, `--rule-strong`). */
export interface TokenColor {
  color: number
  alpha: number
}

/** `rgba(…)` alpha, 1 when absent. */
function parseCssAlpha(value: string): number {
  const rgba = /^rgba\(\s*[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+[\s,/]+([\d.]+)/iu.exec(value.trim())
  const srgb = /^color\(\s*srgb\s+[\d.]+\s+[\d.]+\s+[\d.]+\s*\/\s*([\d.]+)/iu.exec(value.trim())
  const alpha = Number(rgba?.[1] ?? srgb?.[1] ?? 1)
  return Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1
}

/**
 * Resolve several tokens, alpha included, as they paint inside `surface`.
 * Tokens that do not resolve are left out of the result.
 */
export function readTokens(surface: Element, tokens: readonly string[]): Map<string, TokenColor> {
  const values = resolveTokens(surface, tokens)
  const out = new Map<string, TokenColor>()
  for (let i = 0; i < tokens.length; i += 1) {
    const value = values[i] ?? ''
    const color = parseCssColor(value)
    if (color !== null) out.set(tokens[i]!, { color, alpha: parseCssAlpha(value) })
  }
  return out
}

/** The font a scene should draw numerals with: the display face, as resolved. */
export function readDisplayFont(surface: Element): string {
  const family = getComputedStyle(surface).getPropertyValue('--font-display').trim()
  return family || 'system-ui, sans-serif'
}
