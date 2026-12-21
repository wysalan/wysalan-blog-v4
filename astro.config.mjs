import { satteri } from '@astrojs/markdown-satteri'
import { defineConfig } from 'astro/config'
import { checkSiteLinks } from './src/plugins/checkLinks.ts'
import satteriImageGallery from './src/plugins/satteriImageGallery.ts'
import satteriTableWrapper from './src/plugins/satteriTableWrapper.ts'
import { siteConfig } from './src/site.config.ts'
import 'dotenv/config'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import yeskunallumami from '@yeskunall/astro-umami'
import icon from 'astro-icon'

// 文章日期未標示時區，統一以網站設定的時區解析與顯示
process.env.TZ = siteConfig.timezone

// https://astro.build/config
export default defineConfig({
	site: siteConfig.url,
	base: siteConfig.base,
	trailingSlash: 'ignore',
	integrations: [
		mdx(),
		sitemap(),
		icon(),
		yeskunallumami({ id: process.env.UMAMI_TRACKING_CODE }),
		// 網站建置完成之後，檢查所有頁面的 HTML 連結與錨點
		checkSiteLinks(new URL(siteConfig.base.replace(/\/?$/, '/'), siteConfig.url)),
	],
	vite: {
		// 所有網站頁面共用同一個時間，避免建置過程跨過發布時間，造成各頁面的文章資料不一致
		define: { __BUILD_TIMESTAMP__: Date.now() },
		plugins: [tailwindcss()],
	},
	markdown: {
		processor: satteri({
			hastPlugins: [satteriTableWrapper, satteriImageGallery],
		}),
		shikiConfig: {
			themes: {
				light: 'github-dark',
				dark: 'github-dark',
			},
		},
	},
	image: {
		domains: ['storage.wysalan.com'],
		remotePatterns: [{ protocol: 'https', hostname: 'storage.wysalan.com' }],
	},
})
