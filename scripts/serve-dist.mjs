/**
 * Serves the built `dist/` tree on an ephemeral port, 404 page included, for
 * checks that drive real engines: `render:check` and `learning-state-check`.
 */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { DIST_ROOT } from './content-utils.mjs'

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp',
  '.pf_meta': 'application/octet-stream', '.pf_index': 'application/octet-stream', '.pf_fragment': 'application/octet-stream',
}

export function serveDist() {
  const server = createServer((request, response) => {
    let path
    try {
      path = decodeURIComponent(new URL(request.url ?? '/', 'http://local').pathname)
    } catch {
      response.writeHead(400).end()
      return
    }
    let file = normalize(join(DIST_ROOT, path))
    if (!file.startsWith(DIST_ROOT + sep) && file !== DIST_ROOT) {
      response.writeHead(403).end()
      return
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    const found = existsSync(file) && statSync(file).isFile()
    if (!found) file = join(DIST_ROOT, '404.html')
    const ext = extname(file)
    const headers = {
      'content-type': path === '/speculation.json'
        ? 'application/speculationrules+json'
        : (TYPES[ext] ?? 'application/octet-stream'),
    }
    if (found && ext === '.html') headers['speculation-rules'] = '"/speculation.json"'
    response.writeHead(found ? 200 : 404, headers)
    createReadStream(file).pipe(response)
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}
