// Browser actions for the layout stability audit. Rectangles use document coordinates.
export async function measureMainFlows(page, base, prefix, width, rows) {
  const wait = () => page.waitForTimeout(1250)
  const go = async (route) => {
    const expected = base + prefix + route
    const response = await page.goto(expected, { waitUntil: 'networkidle' })
    if (response?.status() !== 200 || page.url() !== expected) throw new Error('Could not open ' + expected)
  }
  const at = (selector) => page.locator(selector)
  const measure = async (flow, action, selectors = []) => {
    const coords = () => page.evaluate((selectors) => Object.fromEntries(selectors.map((selector) => {
      const r = document.querySelector(selector).getBoundingClientRect()
      return [selector, [r.x + scrollX, r.y + scrollY, r.width, r.height]]
    })), selectors)
    const before = await coords()
    const checkpoints = []
    const start = await page.evaluate(() => performance.now())
    await action(async () => checkpoints.push(await coords()))
    await wait()
    const entries = await page.evaluate((start) => window.layoutShifts.filter((entry) => entry.time >= start), start)
    const after = await coords()
    const delta = Object.fromEntries(selectors.map((selector) => [selector, after[selector].map((value, i) => value - before[selector][i])]))
    rows.push({ prefix, width, flow, entries, delta, ...(checkpoints.length ? { checkpoints } : {}) })
  }
  const step = (locator) => async (checkpoint) => {
    for (const label of await locator.all()) {
      await label.click()
      await page.waitForTimeout(180)
      await checkpoint()
    }
  }
  await go('/')
  await at('.pipeline__tab').first().scrollIntoViewIfNeeded()
  await measure('pipeline', step(at('.pipeline__tab')), ['.pipeline__frame', '.pipeline__panels', '.mechanics'])
  await at('.mechanics__tab').first().scrollIntoViewIfNeeded()
  await measure('mechanics', step(at('.mechanics__tab')), ['.mechanics__frame', '.mechanics__panels', '.catalog'])
  const slider = at('[data-sampling-preview] input[type=range]')
  await slider.scrollIntoViewIfNeeded()
  await measure('home temperature', async () => { await slider.press('End') }, ['[data-sampling-preview] output', '[data-sampling-preview] input', '.study-paths'])
  await at('[data-search-open]').click()
  await wait()
  await measure('search results', async () => {
    await at('[data-search-input]').fill(prefix ? 'atenção' : 'attention')
    await at('[data-search-results] a').first().waitFor()
  }, ['[data-search-input]'])
  await page.keyboard.press('Escape')
  await at('[data-continue-link]').click()
  await page.waitForURL('**/7.4-sampling/')
  rows.push({ prefix, width, flow: 'resume', destination: new URL(page.url()).pathname })
  await page.waitForLoadState('networkidle')
  const temperature = at('[data-lab="token-sampling"] input[name=temperature]')
  await temperature.scrollIntoViewIfNeeded()
  await measure('sampling valid value', () => temperature.fill(prefix ? '1,9' : '1.9'), ['[data-lab="token-sampling"] .lab__out', '[data-sampling-table]'])
  await measure('sampling invalid and recovery', async () => {
    await temperature.fill('invalid')
    await wait()
    await temperature.fill(prefix ? '0,7' : '0.7')
  })
  await go('/lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/')
  await at('#fig-exec-next-token-forward .figure__step-label').first().scrollIntoViewIfNeeded()
  await measure('trace stepper', step(at('#fig-exec-next-token-forward .figure__step-label')), ['#fig-exec-next-token-forward .figure__frame', '#fig-exec-next-token-forward figcaption'])
  const textarea = at('[data-teach-back] textarea')
  await textarea.scrollIntoViewIfNeeded()
  await measure('teach-back counts and save', async () => {
    await textarea.fill('one')
    await wait()
    await textarea.fill('A useful worked example changes the temperature and checks how the probability distribution shifts across several plausible tokens.')
  }, ['[data-teach-back] textarea', '[data-teach-back-clear]', '[data-teach-back] summary'])
  const quiz = at('[data-lesson-quiz]')
  const answers = JSON.parse(await quiz.getAttribute('data-correct'))
  for (const [index, answer] of answers.entries()) {
    await quiz.locator('fieldset').nth(index).locator('label').nth((answer + 1) % 4).click()
  }
  await measure('quiz incorrect feedback', () => quiz.locator('button').click(), ['[data-quiz-check]'])
  for (const [index, answer] of answers.entries()) {
    await quiz.locator('fieldset').nth(index).locator('label').nth(answer).click()
  }
  await measure('quiz correct explanations', () => quiz.locator('button').click())
  if (await quiz.getAttribute('data-complete') !== 'true') throw new Error('Quiz did not persist completion')
  await go('/explore/')
  const journey = at('[data-token-journey]')
  await journey.locator('label').first().evaluate((label) => label.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await measure('token journey', step(journey.locator('label')), ['[data-token-journey]', '[data-explorer]'])
  await at('.stage__canvas-wrap').scrollIntoViewIfNeeded()
  await at('[data-stage-canvas]').waitFor({ timeout: 30_000 })
  const rotation = at('[data-tool="motion"]')
  if (await rotation.isChecked()) await rotation.uncheck()
  const port = at('button.index__item[data-component]').nth(3)
  await port.scrollIntoViewIfNeeded()
  await measure('explorer port', async () => {
    await port.click()
    if (await port.getAttribute('aria-current') !== 'true') throw new Error('Port did not select')
  }, ['.stage__canvas-wrap', '.detail__cta'])
}
