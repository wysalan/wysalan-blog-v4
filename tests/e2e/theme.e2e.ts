import { expect, test } from '@playwright/test'

test('深色模式下返回捲動過的頁面時，不會閃過淺色', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
	await page.goto('/tests/table-of-contents/')
	await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }))
	await expect.poll(() => page.evaluate(() => history.state.scrollY)).toBe(2000)
	await page.getByRole('link', { name: '離開文章' }).evaluate((link: HTMLAnchorElement) => link.click())
	await expect(page).toHaveURL(/\/tests\/navbar\/$/)
	await expect(page.locator('html')).not.toHaveAttribute('data-astro-transition')

	// 若曾以錯誤的主題計算樣式，換頁後頁面背景與主題按鈕就會出現顏色漸變
	const transitions = await page.evaluate(
		() =>
			new Promise<string[]>((resolve) => {
				const getTransitions = () =>
					[...document.querySelectorAll('body, .theme-button')].flatMap((element) =>
						element.getAnimations().map((animation) => `${element.localName}: ${(animation as CSSTransition).transitionProperty}`),
					)
				document.addEventListener('astro:after-swap', () => resolve(getTransitions()), { once: true })
				history.back()
			}),
	)
	expect(transitions).toEqual([])
	await expect(page).toHaveURL(/\/tests\/table-of-contents\/$/)
	await expect(page.locator('html')).toHaveClass('dark')
	await expect(page.locator('.theme-button[data-theme="dark"]').first()).toHaveAttribute('aria-pressed', 'true')
})
