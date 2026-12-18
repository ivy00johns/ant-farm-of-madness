import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline'
const browser = await chromium.launch({
  channel: 'chromium',
  args: [
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
})
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('requestfailed', (r) => {
    if (r.failure().errorText !== 'net::ERR_ABORTED') errors.push(r.url())
  })
  page.setDefaultTimeout(16000)
  await page.route('**/{turn,banter,plan}', (r) => {
    errors.push('provider call')
    return r.abort()
  })
  await page.addInitScript(() => {
    localStorage.ai = 'off'
    let seed = 7
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  })
  const url = 'http://127.0.0.1:' + (process.env.PORT || 4187)
  const go = async () => {
    await page.goto(url)
    await page.waitForSelector('#events button')
    assert.deepEqual(errors, [])
  }
  await go()
  const check = async (mode) => {
    const baseline = errors.length
    const dir = 'captures/' + Date.now()
    console.log('run', dir, mode)
    mkdirSync(dir, { recursive: true })
    const snap = async (name) =>
      await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })
    const click = (sel) => page.locator(sel).click()
    const text = (sel) => page.locator(sel).innerText()
    const pause = () => click('#speeds button:first-child')
    const fast = () => click('#speeds button:last-child')
    const restart = async () => {
      await click('#town')
      await click('#reset')
      await Promise.all([page.waitForEvent('load'), click('#yes')])
      await page.waitForSelector('#events button')
      assert.equal(await text('#pop'), '8 people')
    }
    try {
      if (mode === 'run') {
        await page.setViewportSize({ width: 1280, height: 800 })
        await restart()
        await restart()
        await snap('opening')
        await click('#director')
        await fast()
        await page.waitForSelector('#journey')
        await pause()
        await page.waitForTimeout(1200)
        const now = await text('#clock'),
          pop = await text('#pop')
        await snap('departure')
        await page.waitForTimeout(600)
        assert.equal(await text('#clock'), now)
        assert.equal(await text('#pop'), pop)
        await click('#center')
        await page.waitForSelector('#journey', { state: 'hidden' })
        await page.locator('#events button').filter({ hasText: 'to found' }).first().click()
        await page.waitForSelector('#journey')
        await fast()
        await page.waitForTimeout(1700)
        await snap('road')
        await page.waitForFunction(() =>
          document.querySelector('#atlas span').textContent.startsWith('1 town'),
        )
        await pause()
        await page.waitForTimeout(1100)
        await snap('arrival')
        const clock = await text('#clock')
        await page.keyboard.press('r')
        await page.locator('[data-clip]').filter({ hasText: 'founded' }).first().click()
        await page.waitForTimeout(1000)
        await snap('replay')
        await click('#playclip')
        const val = await page.locator('#scrub').inputValue()
        await page.waitForTimeout(410)
        assert.equal(await page.locator('#scrub').inputValue(), val)
        await click('#rewatch')
        await page.waitForFunction(() =>
          document.querySelector('#subtitles').textContent.includes('founded'),
        )
        await click('#return')
        assert.equal(await text('#clock'), clock)
        await snap('return')
      } else if (mode === 'layouts') {
        await pause()
        for (const [width, height] of [
          [390, 844],
          [844, 390],
          [1024, 600],
        ]) {
          await page.setViewportSize({ width, height })
          await page.locator('#valley').tap()
          await page.waitForTimeout(1200)
          await snap('map' + width)
          for (const sel of ['#director', '#atlas', '#valley', '#center']) {
            assert(
              await page.locator(sel).evaluate((b) => {
                const r = b.getBoundingClientRect()
                return (
                  r.top >= 0 &&
                  r.bottom <= innerHeight &&
                  b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
                )
              }),
              sel + ' covered',
            )
          }
          await page.locator('#atlas').tap()
          await page.locator('[data-town]').first().tap()
          await page.locator('#tourTown').tap()
          await page.waitForTimeout(900)
          await snap('visit' + width)
        }
      }
      assert.deepEqual(errors.slice(baseline), [])
      console.log('PASS', mode)
    } catch (e) {
      await snap('error')
      throw e
    }
  }
  if (process.env.INTERACTIVE) {
    for await (const mode of createInterface({ input: process.stdin })) {
      if (mode === 'done') break
      try {
        await check(mode)
      } catch (e) {
        console.error(e, errors)
      }
    }
  } else {
    await check('run')
    await check('layouts')
  }
} finally {
  await browser.close()
}
