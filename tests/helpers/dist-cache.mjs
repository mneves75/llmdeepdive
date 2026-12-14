import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const pageCache = new Map()
const cssCache = new Map()

/** Cache all built HTML routes per dist root within a test worker process. */
export function distPages(dist = 'dist') {
  const key = join(process.cwd(), dist)
  const hit = pageCache.get(key)
  if (hit) return hit

  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (name === 'index.html') {
        const rel = relative(dist, dir).split(sep).join('/')
        out.push({ route: rel ? `/${rel}/` : '/', html: readFileSync(full, 'utf8'), file: full })
      }
    }
  }
  walk(dist)
  pageCache.set(key, out)
  return out
}

/** Cache concatenated stylesheet contents per dist root within a test worker process. */
export function distCss(dist = 'dist') {
  const key = join(process.cwd(), dist)
  const hit = cssCache.get(key)
  if (hit !== undefined) return hit

  const astro = join(dist, '_astro')
  const css = readdirSync(astro)
    .filter((name) => name.endsWith('.css'))
    .map((name) => readFileSync(join(astro, name), 'utf8'))
    .join('\n')
  cssCache.set(key, css)
  return css
}
