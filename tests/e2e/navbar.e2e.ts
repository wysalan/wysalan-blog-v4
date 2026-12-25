import { expect, type Page, test } from '@playwright/test'

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

async function expectMenuWorks(page: Page) {
	const menu = page.locator('#mobile-menu')
	const openButton = page.locator('#nav-open-btn')
	const closeButton = page.locator('#nav-close-btn')
	await openButton.tap()
	await expect(menu).toHaveJSProperty('inert', false)
	await expect(menu).toBeInViewport()
	await expect(openButton).toHaveAttribute('aria-expanded', 'true')
	await expect(closeButton).toBeFocused()
	await page.keyboard.press('Escape')
	await expect(menu).toHaveJSProperty('inert', true)
	await expect(openButton).toHaveAttribute('aria-expanded', 'false')
	await expect(openButton).toBeFocused()
}

test('圖片尚未載入完成時，手機選單就能操作', async ({ page }) => {
	// 保留圖片請求不回應，讓瀏覽器停在 load 事件之前
	await page.route('**/slow-image.webp', () => {})
	await page.goto('/tests/navbar/', { waitUntil: 'domcontentloaded' })
	await expectMenuWorks(page)
	expect(await page.evaluate(() => document.readyState)).toBe('interactive')
})

test('切換頁面後，手機選單仍可正常操作', async ({ page }) => {
	await page.route('**/slow-image.webp', (route) => route.fulfill({ status: 204 }))
	await page.goto('/tests/navbar/')
	await page.evaluate(() => Object.assign(window, { samePage: true }))
	await page.getByRole('link', { name: '下一頁' }).tap()
	await expect(page).toHaveURL(/\?next$/)
	await expectMenuWorks(page)
	// 確認是由 ClientRouter 切換頁面，而不是重新載入
	expect(await page.evaluate(() => 'samePage' in window)).toBe(true)
})
