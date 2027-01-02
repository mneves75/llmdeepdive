#!/usr/bin/env node
/**
 * Cross-platform Astro build launcher.
 *
 * Sets UV_THREADPOOL_SIZE=16 (unless already set by the caller) so sharp/libvips
 * OG card encoding can saturate multi-core CPUs on POSIX and Windows alike
 * without relying on shell-specific inline env syntax in package.json.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const astroPkgPath = require.resolve('astro/package.json')
const astroPkg = require(astroPkgPath)
const binRel = typeof astroPkg.bin === 'string' ? astroPkg.bin : astroPkg.bin?.astro
if (!binRel) throw new Error('Could not resolve Astro CLI binary from astro/package.json')
const astroBin = join(dirname(astroPkgPath), binRel)

const result = spawnSync(process.execPath, [astroBin, 'build', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || '16' },
})
if (result.error) throw result.error
process.exit(result.status ?? 1)
