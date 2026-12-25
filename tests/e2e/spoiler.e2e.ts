import { expect, type Locator, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
	await page.goto('/tests/spoiler/')
	await page.evaluate(() => customElements.whenDefined('post-spoiler').then(() => true))
})

async function expectPreview(group: Locator, revealed: boolean) {
	await expect(group).toHaveAccessibleDescription(revealed ? '已顯示' : '已隱藏')
	const content = group.locator('.spoiler-content')
	await expect(content).toHaveJSProperty('inert', !revealed)
	await expect(content).toHaveCSS('filter', revealed ? 'none' : /blur\(/)
}

test('行內與一般區塊各自提供狀態，未揭露時不公開劇透或內部連結', async ({ page }) => {
	const groups = page.getByRole('group')
	await expect(groups).toHaveCount(2)
	await expect(page.getByRole('button')).toHaveCount(1)
	await expect(page.getByRole('status')).toHaveCount(2)
	await expectPreview(groups.first(), false)
	await expectPreview(groups.last(), false)
	// Playwright 的角色查詢仍會找到 inert 內的元素，直接檢查瀏覽器提供的無障礙樹
	const session = await page.context().newCDPSession(page)
	const accessibleNames = async () => {
		const { nodes } = await session.send('Accessibility.getFullAXTree')
		return nodes
			.filter((node) => !node.ignored)
			.map((node) => node.name?.value)
			.join(' ')
	}
	expect(await accessibleNames()).not.toMatch(/行內劇透內容|區塊劇透內容|收合劇透內容|查看結局|跳至結尾/)
	await page.keyboard.press('Tab')
	await expect(groups.first()).toBeFocused()
	// 長按按鍵時，只有第一次按下才切換狀態
	await page.keyboard.down('Enter')
	await page.keyboard.down('Enter')
	await page.keyboard.up('Enter')
	await expectPreview(groups.first(), true)
	await expectPreview(groups.last(), false)
	expect(await accessibleNames()).toContain('行內劇透內容')
	await page.keyboard.press('Space')
	await expectPreview(groups.first(), false)
	expect(await accessibleNames()).not.toContain('行內劇透內容')
})

test('游標移入與移出時切換模糊效果，同一狀態只通知一次', async ({ page }) => {
	const group = page.getByRole('group').first()
	const content = group.locator('.spoiler-content')
	await expect(content).toHaveCSS('transition-property', 'filter')
	await expect(content).toHaveCSS('transition-duration', '0.2s')
	const status = page.getByRole('status').first()
	await status.evaluate((element) => {
		const updates: string[] = []
		new MutationObserver(() => {
			updates.push(element.textContent ?? '')
			element.dataset.updates = updates.join(',')
		}).observe(element, { childList: true, characterData: true, subtree: true })
	})
	await group.hover()
	await expectPreview(group, true)
	await group.focus()
	await page.mouse.move(0, 0)
	await expectPreview(group, false)
	await page.keyboard.press('Tab')
	await expect(status).toHaveAttribute('data-updates', '已顯示,已隱藏')
})

test('只有可以點擊切換的一般區塊提供游標提示', async ({ page }) => {
	await expect(page.locator('post-spoiler [title]')).toHaveCount(1)
	await expect(page.getByRole('group').last()).toHaveAttribute('title', '此處為劇透內容，點一下可以切換顯示狀態')
})

test('一般區塊用滑鼠點擊後固定顯示，再次點擊或點選其他地方才隱藏', async ({ page }) => {
	const block = page.getByRole('group').last()
	await block.hover()
	await expectPreview(block, true)
	await page.mouse.move(0, 0)
	await expectPreview(block, false)

	await block.click()
	await page.mouse.move(0, 0)
	await expectPreview(block, true)
	await block.click()
	await expectPreview(block, false)

	await page.mouse.move(0, 0)
	await block.click()
	await page.mouse.move(0, 0)
	await expectPreview(block, true)
	await page.getByRole('link', { name: '文章結尾' }).click()
	await expectPreview(block, false)
})

test('在固定顯示的區塊中選取文字，不會隱藏內容', async ({ page }) => {
	const block = page.getByRole('group').last()
	await block.click()
	const text = await page.getByText('區塊劇透內容').boundingBox()
	if (!text) throw new Error('找不到區塊劇透內容')
	const y = text.y + text.height / 2
	await page.mouse.move(text.x + 2, y)
	await page.mouse.down()
	await page.mouse.move(text.x + 60, y, { steps: 5 })
	await page.mouse.up()
	expect(await page.evaluate(() => getSelection()?.toString())).not.toBe('')
	await page.mouse.move(0, 0)
	await expectPreview(block, true)
})

test('行內模式用滑鼠點擊時維持顯示，移出後仍恢復模糊', async ({ page }) => {
	const inline = page.getByRole('group').first()
	await inline.click()
	await expectPreview(inline, true)
	await page.mouse.move(0, 0)
	await expectPreview(inline, false)
})

test('區塊內的連結可以使用鍵盤操作，焦點離開整個區域才重新隱藏', async ({ page }) => {
	const group = page.getByRole('group').last()
	const link = page.getByRole('link', { name: '查看結局' })
	await group.press('Space')
	await expectPreview(group, true)
	await page.keyboard.press('Tab')
	await expect(link).toBeFocused()
	await group.hover()
	await page.mouse.move(0, 0)
	await expectPreview(group, true)
	await link.press('Enter')
	await expect(page).toHaveURL(/#end$/)
	await expectPreview(group, false)
})

test('完全隱藏的區塊只由按鈕展開及收合，狀態與動畫同步', async ({ page }) => {
	const button = page.getByRole('button')
	const panel = page.locator('.spoiler-panel')
	const link = page.getByRole('link', { name: '跳至結尾' })
	await button.hover()
	await expect(button).toHaveAccessibleName('顯示劇透內容')
	await expect(button).toHaveAttribute('aria-expanded', 'false')
	await expect(panel).toBeHidden()
	await expect(panel).toHaveCSS('height', '0px')
	await expect(panel).toHaveCSS('transition-property', /grid-template-rows/)
	await expect(panel).toHaveCSS('transition-duration', /0\.25s/)
	await button.press('Enter')
	await expect(button).toHaveAccessibleName('隱藏劇透內容')
	await expect(button).toHaveAttribute('aria-expanded', 'true')
	await expect(panel).toHaveCSS('opacity', '1')
	await page.keyboard.press('Tab')
	await expect(link).toBeFocused()
	await page.keyboard.press('Shift+Tab')
	await button.press('Space')
	await expect(button).toHaveAttribute('aria-expanded', 'false')
	await expect(link).toHaveCount(0)
	await expect(panel).toBeHidden()
	await expect(panel).toHaveCSS('height', '0px')
})

test.describe('觸控操作', () => {
	test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

	test('點按切換時保留內部連結及完全隱藏模式的按鈕功能', async ({ page }) => {
		const inline = page.getByRole('group').first()
		await inline.tap()
		await expectPreview(inline, true)
		await inline.tap()
		await expectPreview(inline, false)
		const block = page.getByRole('group').last()
		await block.tap()
		await expectPreview(block, true)
		await page.getByRole('link', { name: '查看結局' }).tap()
		await expect(page).toHaveURL(/#end$/)
		const button = page.getByRole('button')
		await button.tap()
		await expect(button).toHaveAttribute('aria-expanded', 'true')
		await button.tap()
		await expect(button).toHaveAttribute('aria-expanded', 'false')
	})
})

test('偏好減少動態效果時，可以直接切換內容', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' })
	const group = page.getByRole('group').first()
	await expect(group.locator('.spoiler-content')).toHaveCSS('transition-duration', '0s')
	await group.press('Enter')
	await expectPreview(group, true)
	await page.getByRole('button').click()
	await expect(page.locator('.spoiler-panel')).toHaveCSS('transition-duration', '0s')
	await expect(page.locator('.spoiler-panel')).toBeVisible()
})
