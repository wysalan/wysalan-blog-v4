import dayjs from 'dayjs'
import { expect, it, vi } from 'vitest'
import { siteConfig } from '@/site.config'

it('以 UTC 啟動時，未註明時區的文章日期仍依網站時區解析及顯示', async () => {
	vi.stubEnv('TZ', 'UTC')
	try {
		await import('../astro.config.mjs')
		expect(process.env.TZ).toBe(siteConfig.timezone)
		const date = new Date('2026-01-01 00:30:00')
		expect(date.toISOString()).toBe('2025-12-31T16:30:00.000Z')
		expect(dayjs(date).format('YYYY-MM-DD HH:mm:ss')).toBe('2026-01-01 00:30:00')
	} finally {
		vi.unstubAllEnvs()
	}
})
