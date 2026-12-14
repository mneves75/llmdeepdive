/** Appends a single deduplicated stylesheet link and settles once loaded or failed. */
export function ensureStylesheet(href: string): Promise<void> {
  if (!href || typeof document === 'undefined') return Promise.resolve()
  const existing = document.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href="${href}"]`)
  if (existing) return Promise.resolve()
  return new Promise((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.addEventListener('load', () => resolve(), { once: true })
    link.addEventListener('error', () => resolve(), { once: true })
    document.head.append(link)
  })
}
