import { expect, test, type Page } from '@playwright/test'

async function skipTransition(page: Page) {
  const skip = page.getByRole('button', { name: 'Skip' })
  await skip.waitFor({ state: 'visible', timeout: 1_000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
  }
  await expect(page.getByRole('status')).toHaveCount(0, { timeout: 8_000 })
}

test('master plan → tower → pool → promenade → 2BHK tour', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'The Artery' })).toBeVisible()

  await page.getByRole('button', { name: /Sunstone Tower 01/ }).click()
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore tower' })).toBeVisible()

  await page.getByRole('button', { name: 'Explore tower' }).click()
  await skipTransition(page)
  await expect(page).toHaveURL(/\/towers\/sunstone$/)
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()

  await page.getByRole('button', { name: /Pool deck in 360/ }).click()
  await skipTransition(page)
  await expect(page).toHaveURL(/\/towers\/sunstone\/amenities\/pool$/)
  await expect(page.locator('.psv-canvas')).toBeVisible()
  await expect(page.locator('.psv-marker--visible').first()).toBeAttached()

  await page.getByRole('button', { name: /360° Promenade/ }).click()
  await expect(page).toHaveURL(/\/towers\/sunstone\/amenities\/promenade$/)
  await expect(page.locator('.psv-canvas')).toBeVisible()

  await page.getByRole('button', { name: /2BHK Type 1A Virtual tour/ }).click()
  await expect(page).toHaveURL(/\/units\/unit-2br-1a-1504\/tour\/2bhk-01$/)

  const hint = page.getByRole('dialog', { name: 'How to navigate' })
  await hint.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined)
  if (await hint.isVisible().catch(() => false)) {
    await hint.getByRole('button', { name: 'Start exploring' }).click()
  }

  await page.getByRole('button', { name: 'Floor plan' }).click()
  await expect(page.getByRole('dialog')).toContainText('2BR Type 1A floor plan')
  await page.getByRole('button', { name: 'Open Master bedroom' }).click()
  await expect(page).toHaveURL(/2bhk-09$/)
  await expect(page.locator('.psv-marker--visible').first()).toBeAttached()
})

test('reduced motion skips the transition video', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('video')).toHaveCount(0)
  await page.goto('/?tower=sunstone')
  await page.getByRole('button', { name: 'Explore tower' }).click()
  await expect(page).toHaveURL(/\/towers\/sunstone$/)
  await expect(page.locator('video')).toHaveCount(0)
})

test('transition controls are hidden by default', async ({ page }) => {
  await page.goto('/?tower=sunstone')
  await page.getByRole('button', { name: 'Explore tower' }).click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay.locator('img')).toHaveAttribute('src', /master-to-tower\.webp/)
  await expect(overlay.getByRole('button', { name: 'Skip' })).toHaveCount(0)
  await expect(overlay.locator('.h-px')).toHaveCount(0)
  await expect(overlay).toHaveCount(0, { timeout: 8_000 })
})

test('tower back to master plan plays the reverse transition', async ({ page }) => {
  await page.goto('/towers/sunstone')
  await page.locator('section').getByRole('button', { name: 'Master plan' }).click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay.locator('img')).toHaveAttribute('src', /master-to-tower-reverse\.webp/)
  await expect(overlay.locator('video')).toHaveAttribute('src', /master-to-tower-reverse-1080\.mp4/)
  await expect(page).toHaveURL(/\/\?tower=sunstone$/)
  await expect(overlay).toHaveCount(0, { timeout: 8_000 })
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()
})

test('mobile master plan stays within the viewport and opens the tower sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Master plan The Artery/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  await page.getByRole('button', { name: /Master plan The Artery/ }).click()
  await page.getByRole('button', { name: /Sunstone Tower 01/ }).click()
  await expect(page.getByRole('button', { name: 'Explore tower' })).toBeVisible()
})

test('master plan fills the viewport without the vignette overlay', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  const stage = page.locator('.relative.shrink-0.overflow-hidden').first()
  const box = await stage.boundingBox()
  expect(box).not.toBeNull()
  expect(box?.width).toBeGreaterThanOrEqual(1440)
  expect(box?.height).toBeGreaterThanOrEqual(900)
  await expect(page.locator('div[class*="radial-gradient"]')).toHaveCount(0)
})

test('master plan uses the looping video and the reference hover outline', async ({ page }) => {
  await page.goto('/')
  const video = page.locator('video')
  await expect(video).toHaveCount(1)
  await expect
    .poll(() => video.evaluate((element) => (element as HTMLVideoElement).readyState), { timeout: 15_000 })
    .toBeGreaterThan(2)
  await expect.poll(() => video.evaluate((element) => !(element as HTMLVideoElement).paused)).toBe(true)

  const hotspot = page.locator('.hotspot-group').first()
  await hotspot.hover()
  await page.waitForTimeout(400)
  const fillOpacity = await hotspot
    .locator('.hotspot-shape')
    .evaluate((element) => getComputedStyle(element).fillOpacity)
  const strokeOpacity = await hotspot
    .locator('.hotspot-shape')
    .evaluate((element) => getComputedStyle(element).strokeOpacity)
  expect(fillOpacity).toBe('0.5')
  expect(strokeOpacity).toBe('1')
})

test('a selected tower keeps the only hover outline', async ({ page }) => {
  await page.goto('/?tower=sunstone')
  const selected = page.locator('[aria-label="Sunstone"]')
  const other = page.locator('[aria-label="Pixel District"]')

  await expect
    .poll(() => selected.locator('.hotspot-shape').evaluate((element) => getComputedStyle(element).fillOpacity))
    .toBe('0.5')

  await other.hover({ force: true })
  await page.waitForTimeout(400)
  expect(await other.evaluate((element) => element.matches(':hover'))).toBe(true)
  expect(
    await other.locator('.hotspot-shape').evaluate((element) => getComputedStyle(element).fillOpacity),
  ).toBe('0')
  expect(
    await selected.locator('.hotspot-shape').evaluate((element) => getComputedStyle(element).fillOpacity),
  ).toBe('0.5')
  await expect(page.getByTestId('tower-label')).toContainText('Sunstone')
})

test('pixel district links to its website instead of a tower view', async ({ page }) => {
  await page.goto('/?tower=pixel-district')

  const visit = page.getByRole('link', { name: 'Visit website' })
  await expect(visit).toBeVisible()
  await expect(visit).toHaveAttribute('href', 'https://www.imkan.ae/projects/pixel')
  await expect(page.getByRole('link', { name: /imkan\.ae\/projects\/pixel/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore tower' })).toHaveCount(0)

  await page.goto('/towers/pixel-district')
  await expect(page).toHaveURL(/\/\?tower=pixel-district$/)
})

test('room view opens at maximum zoom-out with a working Unit Navigator', async ({ page }) => {
  await page.goto('/units/unit-2br-1a-1504/tour/2bhk-09')
  await expect(page.getByText('Unit navigator')).toBeVisible()

  const hint = page.getByRole('dialog', { name: 'How to navigate' })
  await hint.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined)
  if (await hint.isVisible().catch(() => false)) {
    await hint.getByRole('button', { name: 'Start exploring' }).click()
  }

  await expect
    .poll(() =>
      page.evaluate(() => {
        const viewer = (window as Window & { __psv?: { getZoomLevel?: () => number } }).__psv
        return viewer?.getZoomLevel?.()
      }),
    )
    .toBe(0)

  await page.getByRole('button', { name: 'Go to Living' }).click()
  await expect(page).toHaveURL(/2bhk-01$/)
  await expect(page.getByText('Unit navigator')).toBeVisible()
})
