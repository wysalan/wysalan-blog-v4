import { expect, type Page, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
	await page.goto('/tests/spoiler-lightbox/', { waitUntil: 'networkidle' })
	await page.evaluate(() => customElements.whenDefined('post-spoiler').then(() => true))
})

/** 從指定圖片開啟燈箱，依序切換到下一張，回傳直到繞回第一張為止看到的所有圖片 */
async function browseLightbox(page: Page, name: string) {
	await page.getByRole('link', { name }).click()
	const lightbox = page.locator('.pswp--open')
	await expect(lightbox).toBeVisible()
	const total = await page.evaluate(() => (window as unknown as { pswp: { getNumItems(): number } }).pswp.getNumItems())
	const current = page.locator('.pswp__item[aria-hidden="false"] img.pswp__img:not(.pswp__img--placeholder)')
	const images: string[] = []
	for (let index = 0; index < total; index++) {
		if (index) await page.keyboard.press('ArrowRight')
		const previous = images.at(-1)
		if (previous) await expect(current).not.toHaveAttribute('src', new RegExp(`\\?${previous}$`))
		images.push(((await current.getAttribute('src')) ?? '').split('?')[1])
	}
	await page.keyboard.press('Escape')
	await expect(page.locator('.pswp')).toHaveCount(0)
	return images
}

test('燈箱略過尚未顯示的防劇透圖片，展開後才能瀏覽，重新收合後再次略過', async ({ page }) => {
	expect(await browseLightbox(page, '一般圖片')).toEqual(['normal'])

	const button = page.getByRole('button', { name: '顯示劇透內容' })
	await button.click()
	expect(await browseLightbox(page, '收合的防劇透圖片')).toEqual(['collapsed', 'normal'])

	await page.getByRole('button', { name: '隱藏劇透內容' }).click()
	expect(await browseLightbox(page, '一般圖片')).toEqual(['normal'])
})

test('滑鼠移入模糊區塊後，可以開啟其中的圖片', async ({ page }) => {
	await page.getByRole('group').hover()
	expect(await browseLightbox(page, '模糊的防劇透圖片')).toEqual(['blurred', 'normal'])
})
