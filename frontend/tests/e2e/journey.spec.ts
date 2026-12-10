import { expect, test, type Page } from '@playwright/test'

const PROJECT_URL = '/abu-dhabi/makers-district?lang=en'

async function selectTower(page: Page, name: RegExp) {
  const plan = page.getByRole('group', { name: 'Select a tower on the master plan' })
  await plan.getByRole('button', { name }).click()
}

/**
 * Records the order the player decodes frames in — which is the order it draws
 * them. Request order cannot be trusted: a warm-up may have already fetched the
 * frames, and a cached response raises no request at all.
 */
async function trackDecodedFrames(page: Page) {
  await page.addInitScript(() => {
    const drawn: string[] = []
    ;(window as unknown as { __drawnFrames: string[] }).__drawnFrames = drawn
    // Decoding is parallel, so completion order is not playback order — only the
    // order bitmaps are painted to the canvas is.
    const numbers = new WeakMap<ImageBitmap, string>()
    const originals = new Map<Blob, string>()
    const originalBlob = Response.prototype.blob
    Response.prototype.blob = async function (this: Response) {
      const blob = await originalBlob.call(this)
      const match = this.url.match(/-frames\/(\d{3})\.webp/)
      if (match) originals.set(blob, match[1])
      return blob
    }
    const createBitmap = window.createImageBitmap
    window.createImageBitmap = async function (this: unknown, source: ImageBitmapSource, ...rest: []) {
      const bitmap = await createBitmap.call(this, source, ...rest)
      const number = originals.get(source as Blob)
      if (number) numbers.set(bitmap, number)
      return bitmap
    }
    const proto = CanvasRenderingContext2D.prototype
    const drawImage = proto.drawImage
    proto.drawImage = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof drawImage>) {
      const bitmap = args[0] as ImageBitmap
      const number = numbers.get(bitmap)
      const overlay = (this.canvas as HTMLCanvasElement | undefined)?.closest('[role="status"]')
      if (number && overlay) drawn.push(number)
      return drawImage.apply(this, args as never)
    } as typeof drawImage
  })
}

async function decodedFrames(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { __drawnFrames?: string[] }).__drawnFrames ?? [],
  )
}

async function selectTowerBox(page: Page, name: RegExp) {
  const plan = page.getByRole('group', { name: 'Select a tower on the master plan' })
  return plan.getByRole('button', { name }).boundingBox()
}

async function skipTransition(page: Page) {
  const skip = page.getByRole('button', { name: 'Skip' })
  await skip.waitFor({ state: 'visible', timeout: 1_000 }).catch(() => undefined)
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
  }
  await expect(page.getByRole('status')).toHaveCount(0, { timeout: 8_000 })
}

test('globe landing renders the map or its token fallback', async ({ page }) => {
  await page.goto('/')
  const fallback = page.getByTestId('globe-fallback')
  const globe = page.getByTestId('mapbox-globe')
  await expect(fallback.or(globe).first()).toBeVisible()

  if (await fallback.isVisible().catch(() => false)) {
    await expect(page.getByRole('link', { name: 'Open Makers District project' })).toHaveAttribute(
      'href',
      PROJECT_URL,
    )
  }
})

test('globe map reaches the Makers District project popup and project page', async ({ page }) => {
  test.slow()
  await page.goto('/')

  const flag = page.getByRole('button', { name: /Explore United Arab Emirates/i })
  const fallback = page.getByTestId('globe-fallback')
  await expect(fallback.or(flag).first()).toBeVisible({ timeout: 15_000 })
  if (await fallback.isVisible().catch(() => false)) test.skip(true, 'Mapbox token is not configured')

  const breadcrumb = page.getByTestId('globe-breadcrumb')
  await expect(breadcrumb).toBeVisible()
  await expect(breadcrumb.getByRole('button', { name: 'Global projects' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  // Level 1 is the country list; a project crumb only appears inside a country.
  await expect(page.getByTestId('globe-country-list')).toContainText('United Arab Emirates')

  await flag.click()
  await expect(breadcrumb.getByRole('button', { name: 'United Arab Emirates' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  const marker = page.getByRole('button', { name: /Open Makers District project/i })
  await expect(marker).toBeVisible({ timeout: 15_000 })
  await marker.click()

  const popup = page.getByTestId('project-popup')
  await expect(popup).toBeVisible()
  await expect(popup).toContainText('Makers District')
  await expect(popup).toContainText('Makers District Al Reem Island, Abu Dhabi, UAE')
  await expect(breadcrumb.getByRole('button', { name: 'Makers District' })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await breadcrumb.getByRole('button', { name: 'Global projects' }).click()
  await expect(popup).toHaveCount(0)
  await expect(breadcrumb.getByRole('button', { name: 'Global projects' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByTestId('globe-country-list')).toBeVisible()

  // Going back in from the country list must land on the same project.
  await page.getByTestId('globe-country-list').getByRole('button').first().click()
  await expect(breadcrumb.getByRole('button', { name: 'United Arab Emirates' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(marker).toBeVisible({ timeout: 15_000 })
  await marker.click()
  await expect(popup).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('link', { name: 'Explore Project' })).toHaveAttribute('href', PROJECT_URL)
  await page.getByRole('link', { name: 'Explore Project' }).click()

  await expect(page).toHaveURL(/\/abu-dhabi\/makers-district\?lang=en$/)
  // No project card any more: the plan itself is the page, and its markers are
  // the way into a tower.
  await expect(
    page.getByRole('group', { name: 'Select a tower on the master plan' }),
  ).toBeVisible()
})

test('an amenity point on the plan enters its 360° with the transition', async ({ page }) => {
  await page.goto(PROJECT_URL)

  const marker = page.getByTestId('plan-marker').filter({ hasText: 'Promenade' })
  await expect(marker).toBeVisible()

  await marker.click()
  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('Walking the promenade')

  await skipTransition(page)
  await expect(page).toHaveURL(/\/amenities\/promenade\?lang=en$/)
})

test('collapsing the amenities panel takes its points off the plan', async ({ page }) => {
  await page.goto(PROJECT_URL)
  const markers = page.getByTestId('plan-marker')
  await expect(markers.first()).toBeVisible()

  const summary = page.locator('aside details > summary').first()
  await summary.click()
  await expect(markers).toHaveCount(0)

  await summary.click()
  await expect(markers.first()).toBeVisible()
})

test('the master plan offers the exterior views that have a transition', async ({ page }) => {
  await page.goto(PROJECT_URL)

  // The panel nests amenities under their group, as the brand site does.
  const walkPromenade = page
    .locator('aside details details', { hasText: 'Promenade' })
    .getByRole('button', { name: 'View Promenade' })
    .first()
  await expect(walkPromenade).toBeVisible()
  // The pool deck is a real 360°, but no masterplan → amenity clip enters it yet,
  // so the panel does not offer a journey that would jump without a transition.
  await expect(page.getByRole('button', { name: 'View Pool deck' })).toHaveCount(0)

  await walkPromenade.click()
  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('Walking the promenade')

  await skipTransition(page)
  // A project-wide 360° opens on the project, not under a tower it does not belong to.
  await expect(page).toHaveURL(/\/abu-dhabi\/makers-district\/amenities\/promenade\?lang=en$/)
  await expect(page.locator('.psv-canvas')).toBeVisible()
  const crumbs = page.locator('nav[aria-label="Breadcrumb"]')
  await expect(crumbs).toContainText('Makers District')
  await expect(crumbs).toContainText('Promenade')
  await expect(crumbs).not.toContainText('Sunstone')
})

test('the selected tower card points at the tower from beside it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(PROJECT_URL)
  await selectTower(page, /Sunstone/)

  const card = page.getByTestId('tower-anchored-card')
  await expect(card).toBeVisible()
  await expect(card.getByRole('heading', { name: 'Sunstone' })).toBeVisible()
  // The pointer sits between the tower and the card.
  await expect(card.locator('svg polygon')).toBeVisible()

  const cardBox = await card.boundingBox()
  const towerBox = await selectTowerBox(page, /Sunstone/)
  expect(cardBox && towerBox).toBeTruthy()
  // Beside the tower, not on it: the card clears the footprint with a small gap.
  const overlap = Math.min(cardBox!.x + cardBox!.width, towerBox!.x + towerBox!.width) -
    Math.max(cardBox!.x, towerBox!.x)
  expect(overlap).toBeLessThan(0)
  const gap = Math.min(
    Math.abs(cardBox!.x - (towerBox!.x + towerBox!.width)),
    Math.abs(cardBox!.x + cardBox!.width - towerBox!.x),
  )
  expect(gap).toBeLessThan(40)
  // The plan's own panel stays on screen while a tower is open.
  await expect(page.getByText('Amenities').first()).toBeVisible()
})

test('a selected tower offers one action: open the building', async ({ page }) => {
  await page.goto(PROJECT_URL)
  await selectTower(page, /Sunstone/)

  await expect(page.getByRole('button', { name: 'Explore Project' })).toBeVisible()
  // The building's 360°s live on the tower page, not on the master-plan panel.
  await expect(page.getByRole('button', { name: /^Walk the/ })).toHaveCount(0)
})

test('the master plan zoom control scales the plan from its slider', async ({ page }) => {
  await page.goto(PROJECT_URL)

  const slider = page.getByRole('slider', { name: 'Zoom level' })
  const stage = page.locator('.relative.shrink-0.overflow-hidden').first()
  await expect(slider).toHaveAttribute('aria-valuenow', '1')
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled()

  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(slider).toHaveAttribute('aria-valuenow', '1.5')
  await expect.poll(() => stage.evaluate((element) => getComputedStyle(element).transform)).toContain('1.5')

  await page.getByRole('button', { name: 'Zoom out' }).click()
  await expect(slider).toHaveAttribute('aria-valuenow', '1')
  await expect.poll(() => stage.evaluate((element) => getComputedStyle(element).transform)).toBe('none')
})

test('project URL is directly accessible and browser back returns to discovery', async ({ page }) => {
  await page.goto('/')
  await page.goto(PROJECT_URL)
  // No project card any more: the plan itself is the page, and its markers are
  // the way into a tower.
  await expect(
    page.getByRole('group', { name: 'Select a tower on the master plan' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Projects Portfolio' })).toHaveAttribute('href', '/?lang=en')

  await page.goBack()
  await expect(page).toHaveURL('/')
})

test('master plan → tower → pool → promenade → 2BHK tour', async ({ page }) => {
  await page.goto(PROJECT_URL)
  // No project card any more: the plan itself is the page, and its markers are
  // the way into a tower.
  await expect(
    page.getByRole('group', { name: 'Select a tower on the master plan' }),
  ).toBeVisible()

  await selectTower(page, /Sunstone/)
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore Project' })).toBeVisible()

  await page.getByRole('button', { name: 'Explore Project' }).click()
  await skipTransition(page)
  await expect(page).toHaveURL(/\/towers\/sunstone\?lang=en$/)
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()

  await page.getByRole('button', { name: /Pool deck in 360/ }).click()
  await skipTransition(page)
  await expect(page).toHaveURL(/\/towers\/sunstone\/amenities\/pool\?lang=en$/)
  await expect(page.locator('.psv-canvas')).toBeVisible()
  await expect(page.locator('.psv-marker--visible').first()).toBeAttached()

  await page.getByRole('button', { name: /360° Promenade/ }).click()
  await expect(page).toHaveURL(/\/towers\/sunstone\/amenities\/promenade\?lang=en$/)
  await expect(page.locator('.psv-canvas')).toBeVisible()

  await page.getByRole('button', { name: /2BHK Type 1A Virtual tour/ }).click()
  await expect(page).toHaveURL(/\/units\/unit-2br-1a-1504\/tour\/2bhk-01\?lang=en$/)

  const hint = page.getByRole('dialog', { name: 'How to navigate' })
  await hint.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined)
  if (await hint.isVisible().catch(() => false)) {
    await hint.getByRole('button', { name: 'Start exploring' }).click()
  }

  await page.getByRole('button', { name: 'Floor plan' }).click()
  await expect(page.getByRole('dialog')).toContainText('2BR Type 1A floor plan')
  await page.getByRole('button', { name: 'Open Master bedroom' }).click()
  await expect(page).toHaveURL(/2bhk-09\?lang=en$/)
  await expect(page.locator('.psv-marker--visible').first()).toBeAttached()
})

test('tower page lists every residence and explains a missing tour', async ({ page }) => {
  await page.goto('/towers/sunstone?lang=en')

  await expect(page.getByRole('button', { name: 'Explore 2BR Type 1A · F15' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore 2BR Type 1B · F14' })).toBeVisible()

  await page.getByRole('button', { name: 'Explore 2BR Type 1B · F14' }).click()
  await expect(page).toHaveURL(/\/units\/unit-2br-1a-1506\?lang=en$/)
  await expect(page.getByRole('heading', { name: 'No 360° tour yet' })).toBeVisible()
})

test('reduced motion skips the transition video', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(PROJECT_URL)
  await expect(page.locator('video')).toHaveCount(0)
  await page.goto(`${PROJECT_URL}&tower=sunstone`)
  await page.getByRole('button', { name: 'Explore Project' }).click()
  await expect(page).toHaveURL(/\/towers\/sunstone\?lang=en$/)
  await expect(page.locator('video')).toHaveCount(0)
})

test('transition controls are hidden by default', async ({ page }) => {
  await page.goto(`${PROJECT_URL}&tower=sunstone`)
  await page.getByRole('button', { name: 'Explore Project' }).click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay.locator('img')).toHaveAttribute('src', /master-to-tower\.webp/)
  await expect(overlay.getByRole('button', { name: 'Skip' })).toHaveCount(0)
  await expect(overlay.locator('.h-px')).toHaveCount(0)
  await expect(overlay).toHaveCount(0, { timeout: 8_000 })
})

test('a slow frame does not cut the transition short', async ({ page }) => {
  await page.goto('/towers/sunstone?lang=en')
  await page.getByRole('button', { name: /Pool deck in 360/ }).click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  // The clip plays as a pre-decoded frame sequence drawn on a canvas.
  const canvas = overlay.locator('canvas')
  await expect(canvas).toBeVisible()

  // The full clip must survive well past the old 3s cut-off.
  await page.waitForTimeout(2600)
  await expect(overlay).toBeVisible()

  await expect(overlay).toHaveCount(0, { timeout: 8_000 })
  await expect(page).toHaveURL(/\/towers\/sunstone\/amenities\/pool\?lang=en$/)
})

test('a tower-scoped entry clip plays for its tower', async ({ page }) => {
  await page.goto(PROJECT_URL)
  await selectTower(page, /Sunstone/)
  await page.getByRole('button', { name: 'Explore Project' }).click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('Entering Sunstone')
  await expect(overlay.locator('canvas')).toBeVisible()

  await skipTransition(page)
  await expect(page).toHaveURL(/\/towers\/sunstone\?lang=en$/)
})

test('the departing screen reacts to the tap before the clip arrives', async ({ page }) => {
  await page.goto(PROJECT_URL)
  await selectTower(page, /Sunstone/)

  await page.getByRole('button', { name: 'Explore Project' }).click()
  // Either the cover is already up, or the page behind it acknowledges the tap.
  const reacting = await page.evaluate(
    () =>
      Boolean(document.querySelector('[role="status"]')) ||
      document.documentElement.dataset.transitionPending !== undefined,
  )
  expect(reacting || (await page.getByRole('status').count()) > 0).toBe(true)
  await skipTransition(page)
})

test('the transition cover is opaque before the clip starts', async ({ page }) => {
  await page.goto('/abu-dhabi/makers-district/amenities/promenade?lang=en')
  await expect(page.locator('.psv-canvas')).toBeVisible()

  await page.locator('aside button').first().click()
  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  // The destination page is already mounted underneath; a transparent cover let
  // it show through while the poster decoded (the "master plan flashes first" bug).
  const background = await overlay.evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(background).not.toBe('rgba(0, 0, 0, 0)')

  await skipTransition(page)
  await expect(page).toHaveURL(/\/abu-dhabi\/makers-district\?lang=en$/)
})

test('tower back to master plan plays the reverse transition', async ({ page }) => {
  // The reverse clip is its own row, so this journey passes `reverse: false`; the
  // frames still have to be drawn from the end of the forward sequence.
  await trackDecodedFrames(page)
  await page.goto('/towers/sunstone')
  await page.locator('section').getByRole('button', { name: 'Master plan' }).click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay.locator('img')).toHaveAttribute('src', /master-to-tower-reverse\.webp/)
  await expect(overlay.locator('canvas')).toBeVisible()
  await expect.poll(async () => (await decodedFrames(page)).length, { timeout: 8_000 }).toBeGreaterThan(6)
  // The return leg opens on frame 076 and counts down; the entry film would open
  // on 001 and count up. A frame may be skipped when one arrives late, so the
  // order is asserted by direction, not by consecutive numbers.
  const drawn = (await decodedFrames(page)).map(Number)
  expect(drawn[0]).toBe(76)
  expect(drawn.slice(0, 6).every((frame) => frame > 60)).toBe(true)
  expect(drawn.at(-1)!).toBeLessThan(drawn[0])
  await expect(page).toHaveURL(/\/abu-dhabi\/makers-district\?lang=en&tower=sunstone$/)
  await expect(overlay).toHaveCount(0, { timeout: 8_000 })
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()
})

test('amenity back to the tower plays the reverse amenity clip', async ({ page }) => {
  await page.goto('/towers/sunstone/amenities/pool?lang=en')
  await expect(page.locator('.psv-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Tower', exact: true }).first().click()

  const overlay = page.getByRole('status')
  await expect(overlay).toBeVisible()
  await expect(overlay.locator('img')).toHaveAttribute('src', /tower-to-pool-reverse\.webp/)
  await expect(overlay.locator('canvas')).toBeVisible()
  await expect(page).toHaveURL(/\/towers\/sunstone\?lang=en$/)
  await expect(overlay).toHaveCount(0, { timeout: 8_000 })
  await expect(page.getByRole('heading', { name: 'Sunstone' })).toBeVisible()
})

test('mobile master plan stays within the viewport and opens the tower sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(PROJECT_URL)
  await expect(page.getByRole('button', { name: /Master plan The Artery/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  // Selecting a tower on the plan opens the sheet by itself — the card lives in it.
  await selectTower(page, /Sunstone/)
  const sheet = page.getByRole('button', { name: /Master plan Sunstone/ })
  await expect(sheet).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('button', { name: 'Explore Project' })).toBeVisible()
})

test('master plan fills the viewport without the vignette overlay', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(PROJECT_URL)

  const stage = page.locator('.relative.shrink-0.overflow-hidden').first()
  const box = await stage.boundingBox()
  expect(box).not.toBeNull()
  expect(box?.width).toBeGreaterThanOrEqual(1440)
  expect(box?.height).toBeGreaterThanOrEqual(900)
  await expect(page.locator('div[class*="radial-gradient"]')).toHaveCount(0)
})

test('master plan uses the looping video and the reference hover outline', async ({ page }) => {
  await page.goto(PROJECT_URL)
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
  await page.goto(`${PROJECT_URL}&tower=sunstone`)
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
  // The card beside the tower carries the name the floating label used to.
  await expect(page.getByTestId('tower-anchored-card')).toContainText('Sunstone')
})

test('pixel district links to its website instead of a tower view', async ({ page }) => {
  await page.goto(`${PROJECT_URL}&tower=pixel-district`)

  const visit = page.getByRole('link', { name: 'Visit website' })
  await expect(visit).toBeVisible()
  await expect(visit).toHaveAttribute('href', 'https://www.imkan.ae/projects/pixel')
  await expect(page.getByRole('link', { name: /imkan\.ae\/projects\/pixel/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explore Project' })).toHaveCount(0)

  await page.goto('/towers/pixel-district')
  await expect(page).toHaveURL(/\/abu-dhabi\/makers-district\?lang=en&tower=pixel-district$/)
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
  await expect(page).toHaveURL(/2bhk-01\?lang=en$/)
  await expect(page.getByText('Unit navigator')).toBeVisible()
})
