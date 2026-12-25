import { dev } from 'astro'

// 測試範例只在 Playwright 啟動的開發伺服器上提供
await dev({
	server: { host: '127.0.0.1', port: Number(process.argv[2]) },
	cacheDir: './node_modules/.astro-playwright',
	devToolbar: { enabled: false },
	integrations: [
		{
			name: 'test-pages',
			hooks: {
				'astro:config:setup'({ injectRoute }) {
					injectRoute({ pattern: '/tests/navbar', entrypoint: new URL('./fixtures/Navbar.astro', import.meta.url) })
					injectRoute({ pattern: '/tests/spoiler', entrypoint: new URL('./fixtures/Spoiler.astro', import.meta.url) })
					injectRoute({ pattern: '/tests/spoiler-lightbox', entrypoint: new URL('./fixtures/SpoilerLightbox.astro', import.meta.url) })
					injectRoute({ pattern: '/tests/table-of-contents', entrypoint: new URL('./fixtures/TableOfContents.astro', import.meta.url) })
				},
			},
		},
	],
})
