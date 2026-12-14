#!/usr/bin/env node
/** Test the built pages, including frames hidden on first paint. */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { ratio } from './palette-tokens.mjs'
import { figureIds, lessonRoutePath, readLessons } from './content-utils.mjs'
import { serveDist } from './serve-dist.mjs'

function inspectFrames() {
  const failures = []
  let frames = 0
  const ids = []
  for (const figure of document.querySelectorAll('figure.figure')) {
    ids.push(figure.id)
    const radios = figure.querySelectorAll('.figure__radio')
    const panels = [...figure.querySelectorAll('.figure__panel')]
    if (!panels.length) failures.push(`${figure.id} has no panels`)
    const height = figure.offsetHeight
    for (const [i, panel] of panels.entries()) {
      if (radios.length) radios[i].checked = true
      frames++
      const fail = message => failures.push(`${figure.id} frame ${i + 1} · ${message}`)
      const shown = panels.filter(el => el.checkVisibility({ visibilityProperty: true }))
      if (shown.length !== 1 || shown[0] !== panel) fail('wrong panel visible')
      if (height !== figure.offsetHeight) fail('height changed')
      for (const el of panel.querySelectorAll('.fig-flow__step, .fig-trace__body, .fig-stack__band, .fig-plot')) {
        if (el.scrollWidth > el.clientWidth + 2) fail(`overflow in ${el.className}`)
      }
      const labels = [...panel.querySelectorAll('.fig-plot__area .fig-plot__mark, .fig-plot__xticks span, .fig-plot__yticks span, .fig-plot__axis')]
      for (const [j, label] of labels.entries()) {
        const a = label.getBoundingClientRect()
        for (const other of labels.slice(j + 1)) {
          const b = other.getBoundingClientRect()
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) {
            fail(`overlap between “${label.textContent}” and “${other.textContent}”`)
          }
        }
      }
    }
    if (radios.length) radios[0].checked = true
  }
  return { frames, failures, ids }
}

async function inspectModel(page, base, prefix) {
  await page.goto(base + prefix + '/')
  const home = page.locator('.pipeline')
  assert.deepEqual(await home.locator('.pipeline__panel').first().locator('dd').allTextContents(),
    ['ID 727', 'ID 15336', 'ID 1393', 'ID 1590', 'ID 460'])
  await home.locator('label[for="pipeline-embed"]').click()
  assert.equal(await home.locator('.pipeline__vectors svg rect').count(), 40)
  const [ink, ground] = await home.locator('.pipeline__vectors dt').first().evaluate(el =>
    [getComputedStyle(el).color, getComputedStyle(el.closest('.pipeline__trace')).backgroundColor])
  const hex = rgb => '#' + rgb.match(/\d+/g).map(n => Number(n).toString(16).padStart(2, '0')).join('')
  assert.ok(ratio(hex(ink), hex(ground)) >= 4.5, `embedding contrast: ${ink} on ${ground}`)
  await home.locator('.pipeline__vectors summary').first().click()
  assert.match(await home.locator('.pipeline__vectors details[open] [data-numeric]').innerText(), /-0[.,]006653/)
  await home.locator('label[for="pipeline-layers"]').click()
  await home.locator('a[href$="#qwen-layers"]').click()
  const map = page.locator('#qwen-layers')
  const slider = map.getByRole('slider')
  await slider.waitFor()
  assert.equal(await map.locator('[data-sheet]').count(), 64)
  assert.equal(await map.locator('[data-full]').count(), 16)
  await slider.press('Home')
  for (let layer = 1; layer <= 64; layer++) {
    const selected = map.locator('[data-sheet][data-selected]')
    assert.equal(await selected.count(), 1)
    assert.equal(await selected.evaluate(el => el.hasAttribute('data-full')), layer % 4 === 0)
    assert.equal(await map.locator('[data-mode]:visible').getAttribute('data-mode'), layer % 4 ? 'state' : 'kv')
    assert.equal(await slider.inputValue(), String(layer))
    await slider.press('ArrowRight')
  }
  assert.equal(await slider.inputValue(), '64')
  assert.ok(await map.locator('[data-move="1"]').isDisabled())
  await map.locator('[data-move="-1"]').click()
  assert.equal(await slider.inputValue(), '63')
  for (const [i, expected] of [64, 128, 144, 512, 16384].entries()) {
    await map.locator('.choices label').nth(i).click()
    const values = await map.locator('.readout:visible strong').allTextContents()
    assert.deepEqual(values.map(text => Number(text.replace(/\D/g, ''))), [144, expected, 144 + expected])
  }
}

const lessons = readLessons().map(lesson => ({
  path: '/' + lessonRoutePath(lesson) + '/',
  expected: figureIds(lesson.body).map(id => 'fig-' + id),
}))
const CONCURRENCY = Math.min(8, Math.max(1, lessons.length))

async function checkWidth(width) {
  const options = { viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: width === 320 ? 'dark' : 'light' }
  const context = await browser.newContext({ ...options, javaScriptEnabled: false })
  let widthFrames = 0
  const widthFailures = []
  let nextIndex = 0
  try {
    const workerCount = Math.min(CONCURRENCY, lessons.length)
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        const page = await context.newPage()
        try {
          while (nextIndex < lessons.length) {
            const entry = lessons[nextIndex++]
            if (!entry) break
            const { path, expected } = entry
            assert.ok((await page.goto(base + path)).ok(), path)
            await page.evaluate(() => document.fonts.ready)
            const result = await page.evaluate(inspectFrames)
            assert.deepEqual(result.ids, expected, path)
            widthFrames += result.frames
            widthFailures.push(...result.failures.map((message) => `${width} ${path} ${message}`))
          }
        } finally {
          await page.close()
        }
      }),
    )

    const explorePage = await context.newPage()
    try {
      await explorePage.goto(base + '/pt-br/explore/')
      assert.equal(await explorePage.locator('#qwen-layers [data-mode]:visible').count(), 2)
      assert.equal(await explorePage.locator('#qwen-layers input[type="range"]:visible').count(), 0)
      await explorePage.locator('#qwen-layers .choices label').nth(2).click()
      assert.deepEqual(await explorePage.locator('.readout:visible strong').allTextContents(), ['144 MiB', '144 MiB', '288 MiB'])
    } finally {
      await explorePage.close()
    }
  } finally {
    await context.close()
  }

  const interactive = await browser.newPage(options)
  try {
    for (const prefix of ['', '/pt-br']) await inspectModel(interactive, base, prefix)
  } finally {
    await interactive.close()
  }
  return { widthFrames, widthFailures }
}

const browser = await chromium.launch()
const server = await serveDist()
const base = `http://127.0.0.1:${server.address().port}`
try {
  const widthResults = await Promise.all([320, 1280].map(checkWidth))
  const frames = widthResults.reduce((sum, r) => sum + r.widthFrames, 0)
  const failures = widthResults.flatMap((r) => r.widthFailures)
  assert.ok(frames > 0, 'no rendered frames found')
  assert.deepEqual(failures, [])
  console.log(`graphics OK · ${lessons.length} lesson routes × 2 widths · ${frames} frame checks · 64 layers and 5 contexts in both languages`)
} finally {
  await browser.close()
  server.close()
}
