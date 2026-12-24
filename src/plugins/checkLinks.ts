import { readdirSync, readFileSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import { type DefaultTreeAdapterTypes, parse } from 'parse5'

/** 先收集所有頁面的錨點，再檢查跨頁連結，避免檢查結果受檔案順序影響。 */
export function checkLinks(dir: URL, site: URL) {
	const root = fileURLToPath(dir)
	const files = new Set<string>()
	const anchors = new Map<string, Set<string>>()
	const links: { page: string; href: string }[] = []
	const errors = new Set<string>()

	for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile()) continue
		const path = join(entry.parentPath, entry.name)
		const file = relative(root, path).split(sep).join('/')
		files.add(file)
		if (!file.endsWith('.html')) continue

		const page = file.replace(/(^|\/)index\.html$/, '$1')
		const ids = new Set<string>()
		anchors.set(file, ids)
		function visit(node: DefaultTreeAdapterTypes.Node) {
			if ('attrs' in node) {
				const attr = (name: string) => node.attrs.find((item) => item.name === name)?.value
				const id = attr('id')
				if (id) ids.add(id)
				if (node.tagName === 'a') {
					const name = attr('name')
					if (name) ids.add(name)
					const href = attr('href')
					// 只有 id 或 name 的 a 元素是錨點，不是缺少網址的連結
					if (href !== undefined || !(id || name)) links.push({ page, href: href?.trim() ?? '' })
				}
			}
			if ('childNodes' in node) node.childNodes.forEach(visit)
		}
		visit(parse(readFileSync(path, 'utf8')))
	}

	let internalLinks = 0
	for (const { page, href } of links) {
		const source = new URL(page, site)
		if (!href || href === '#') {
			errors.add(`${source.pathname} 有空連結`)
			continue
		}
		try {
			const target = new URL(href, source)
			if (target.origin !== site.origin) continue
			internalLinks++
			const path = decodeURIComponent(target.pathname.slice(site.pathname.length))
			const file = files.has(path) ? path : posix.join(path, 'index.html')
			const fragment = decodeURIComponent(target.hash.slice(1))
			if (!target.pathname.startsWith(site.pathname) || !files.has(file)) {
				errors.add(`${source.pathname} 找不到站內連結目標 ${href}`)
			} else if (fragment && !anchors.get(file)?.has(fragment)) {
				errors.add(`${source.pathname} 找不到錨點 ${href}`)
			}
		} catch {
			errors.add(`${source.pathname} 網址格式錯誤 ${href}`)
		}
	}
	if (errors.size) throw new Error(`建置產物連結檢查失敗\n${[...errors].join('\n')}`)
	return { pages: anchors.size, internalLinks }
}

export function checkSiteLinks(site: URL): AstroIntegration {
	return {
		name: 'check-site-links',
		hooks: {
			'astro:build:done'({ dir, logger }) {
				const { pages, internalLinks } = checkLinks(dir, site)
				logger.info(`已檢查 ${pages} 頁中的 ${internalLinks} 個站內連結`)
			},
		},
	}
}
