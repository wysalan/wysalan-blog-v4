import { defineConfig } from '@playwright/test'

const port = 43917
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
	testDir: './tests/e2e',
	testMatch: '**/*.e2e.ts',
	outputDir: '.astro/playwright',
	use: {
		baseURL,
		channel: process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined),
	},
	webServer: {
		command: `node tests/server.mjs ${port}`,
		url: `${baseURL}/tests/spoiler/`,
	},
})
