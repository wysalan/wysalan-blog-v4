import { siteConfig, type WebsiteLink } from '@/site.config'

/**
 * 將網站部署路徑 `siteConfig.base` 加到站內資源路徑前方
 *
 * 適用於網站圖示、圖片、RSS 等靜態檔案（站內頁面連結改用 {@link getPagePath}）
 *
 * 若路徑首尾為斜線將會被移除（只有網站根目錄會保留結尾斜線），且保留查詢參數和錨點中的斜線
 *
 * @param path 站內資源路徑（請勿包含 `siteConfig.base` 或傳入完整網址）
 * @return 已套用部署路徑、以 `/` 開頭的站內路徑。傳入空字串或只有斜線時，回傳網站根目錄路徑
 * @example
 * // 假設 siteConfig.base 為 '/blog'
 * getSitePath('/') // '/blog/'
 * getSitePath('images/cover.webp') // '/blog/images/cover.webp'
 * getSitePath('favicon.svg/?v=2#icon') // '/blog/favicon.svg?v=2#icon'
 */
export function getSitePath(path: string) {
	const [pathname] = path.split(/[?#]/, 1)
	const base = siteConfig.base.replace(/^\/+|\/+$/g, '')
	const relativePath = pathname.replace(/^\/+|\/+$/g, '')
	const sitePath = base ? `/${base}/${relativePath}` : `/${relativePath}`
	return sitePath + path.slice(pathname.length)
}

/**
 * 透過 {@link getSitePath} 套用網站部署路徑，並在頁面路徑結尾加上斜線
 *
 * 適用於首頁、文章、分類和標籤等站內頁面。靜態檔案請使用 {@link getSitePath}
 *
 * 若路徑包含查詢參數或錨點，斜線會加在 `?` 或 `#` 之前，後方內容維持原樣
 *
 * @param path 站內頁面路徑（開頭可加上斜線，請勿包含 `siteConfig.base` 或傳入完整網址）
 * @return 已套用部署路徑的站內連結。省略參數或傳入空字串時，回傳網站根目錄路徑
 * @example
 * // 假設 siteConfig.base 為 '/blog'
 * getPagePath() // '/blog/'
 * getPagePath('posts') // '/blog/posts/'
 * getPagePath('/posts/?tag=astro#list') // '/blog/posts/?tag=astro#list'
 */
export function getPagePath(path = '') {
	const [pathname] = path.split(/[?#]/, 1)
	return getSitePath(pathname).replace(/\/*$/, '/') + path.slice(pathname.length)
}

export function isExternalUrl(url: string) {
	return /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)
}

/** 依完整路徑判斷目前瀏覽的頁面屬於哪一個導覽項目，控制導覽列的醒目樣式及無障礙屬性 */
function getNavCurrent(href: string, pathname: string): 'page' | 'location' | undefined {
	if (!href.startsWith('/') || href.startsWith('//')) return undefined

	const target = new URL(href, siteConfig.url).pathname
	const current = pathname.replace(/\/*$/, '/')
	if (current === target) return 'page'
	if (target !== getPagePath() && current.startsWith(target)) return 'location'
	if (target === getPagePath('posts') && current.startsWith(getPagePath('archives'))) return 'location'
}

export function getNavLink({ url, newTab }: WebsiteLink, pathname: string) {
	const href = isExternalUrl(url) || url.startsWith('#') || url.startsWith('?') ? url : getPagePath(url)
	return {
		href,
		current: getNavCurrent(href, pathname),
		newTab: newTab ?? /^(?:https?:)?\/\//i.test(url),
	}
}
