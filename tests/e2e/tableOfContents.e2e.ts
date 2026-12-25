import { expect, type Page, test } from '@playwright/test'

const url = '/tests/table-of-contents/'

async function expectCurrent(page: Page, name: string) {
	await expect(page.locator('.toc-highlight')).toHaveText(name)
}

/** 直接跳到指定位置，並等待 ClientRouter 記錄捲動位置 */
async function scrollTo(page: Page, top: number) {
	await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), top)
	await expect.poll(() => page.evaluate(() => history.state.scrollY)).toBe(top)
}

const getScrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY))

test('開啟帶有錨點的網址時，定位並標示指定章節', async ({ page }) => {
	await page.goto(`${url}#第三節`)
	await expect(page.getByRole('heading', { name: '第三節' })).toBeInViewport()
	await expectCurrent(page, '第三節')
})

test('一次捲動多個章節時，標示目前閱讀的章節', async ({ page }) => {
	await page.goto(url)
	await expectCurrent(page, '第一節')
	await scrollTo(page, 5000)
	await expectCurrent(page, '第四節')
	await scrollTo(page, 2000)
	await expectCurrent(page, '第二節')
})

for (const [position, top, name] of [
	['頁首', 0, '第一節'],
	['其他章節', 5000, '第四節'],
] as const) {
	test(`網址帶有錨點時，重新整理及返回上一頁都保留在${position}`, async ({ page }) => {
		await page.goto(`${url}#第二節`)
		await expectCurrent(page, '第二節')
		await scrollTo(page, top)
		await expectCurrent(page, name)

		await page.reload()
		await expect.poll(() => getScrollY(page)).toBe(top)
		await expectCurrent(page, name)

		await page.getByRole('link', { name: '離開文章' }).evaluate((link: HTMLAnchorElement) => link.click())
		await expect(page).toHaveURL(/\/tests\/navbar\/$/)
		await page.goBack()
		await expect.poll(() => getScrollY(page)).toBe(top)
		await expectCurrent(page, name)
	})
}

test('文章結尾的短章節無法捲到畫面上方時，仍標示目錄選取的章節', async ({ page }) => {
	await page.goto(url)
	await page.getByRole('link', { name: '結語' }).click()
	await expect(page.getByRole('heading', { name: '結語' })).toBeInViewport()
	await expectCurrent(page, '結語')
	await scrollTo(page, 5000)
	await expectCurrent(page, '第四節')
})
