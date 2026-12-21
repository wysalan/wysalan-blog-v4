import type { Page, PaginateFunction, PaginateOptions, Params, Props } from 'astro'
import { siteConfig } from '@/site.config'
import type { BlogPost } from '@/types'

/** 第一頁沿用列表網址，其餘頁面使用 page/N */
function getPageParam(pageNumber: number) {
	return pageNumber === 1 ? undefined : `page/${pageNumber}`
}

/**
 * 以 Astro 提供的第一頁網址為基準，產生指定頁碼的連結。第一頁沿用列表網址，其餘頁面加上 `page/N/`
 *
 * @param page 目前的分頁資料。若目前是第一頁，則以 `page.url.current` 作為列表網址
 * @param pageNumber 要前往的頁碼，從 1 開始
 * @return 包含網站部署路徑並以斜線結尾的分頁網址
 */
export function getPageUrl(page: Page<unknown>, pageNumber: number) {
	// Astro 產生的第一頁網址已包含部署路徑
	const firstUrl = (page.url.first ?? page.url.current).replace(/\/*$/, '/')
	const param = getPageParam(pageNumber)
	return param ? `${firstUrl}${param}/` : firstUrl
}

/**
 * 依 `siteConfig.pageSize` 將文章分頁，並統一靜態路由參數與 `page.url` 中的分頁網址
 *
 * @param paginate Astro 在 `getStaticPaths` 中提供的分頁函式
 * @param posts 依顯示順序排列的文章陣列
 * @param options 選填的路由參數 `params` 和頁面屬性 `props`，例如分類代稱或標籤原名
 * @return 可由 `getStaticPaths` 直接回傳的陣列，每一項都包含該頁的路由參數和頁面屬性
 */
export function paginatePosts<P extends Props, T extends Params>(
	paginate: PaginateFunction,
	posts: BlogPost[],
	options: Pick<PaginateOptions<P, T>, 'params' | 'props'> = {},
) {
	return paginate(posts, { ...options, pageSize: siteConfig.pageSize }).map(({ params, props }) => {
		const { page } = props
		const { currentPage, lastPage } = page
		const url = {
			current: getPageUrl(page, currentPage),
			prev: currentPage > 1 ? getPageUrl(page, currentPage - 1) : undefined,
			next: currentPage < lastPage ? getPageUrl(page, currentPage + 1) : undefined,
			first: currentPage > 1 ? getPageUrl(page, 1) : undefined,
			last: currentPage < lastPage ? getPageUrl(page, lastPage) : undefined,
		}
		return {
			params: { ...params, page: getPageParam(currentPage) },
			props: { ...props, page: { ...page, url } },
		}
	})
}

/**
 * 保留第一頁和最後一頁，並以目前頁為中心取 3 個連續頁碼，靠近首尾時向另一側補足
 * 若連續頁碼與首尾頁之間只差一個頁碼，直接補上該頁碼，略過兩頁以上才顯示省略號
 *
 * @param page 分頁資料，包含目前頁碼 `currentPage` 和最後一頁的頁碼 `lastPage`
 * @return 依顯示順序排列的頁碼陣列，略過的頁碼以 `…` 表示
 */
export function getPageNumbers({ currentPage, lastPage }: Pick<Page<unknown>, 'currentPage' | 'lastPage'>) {
	const count = Math.min(3, lastPage)
	const start = Math.max(1, Math.min(currentPage - 1, lastPage - count + 1))
	const end = start + count - 1
	const numbers: (number | '…')[] = Array.from({ length: count }, (_, index) => start + index)
	if (start > 2) numbers.unshift(start === 3 ? 2 : '…')
	if (start > 1) numbers.unshift(1)
	if (end < lastPage - 1) numbers.push(end === lastPage - 2 ? lastPage - 1 : '…')
	if (end < lastPage) numbers.push(lastPage)
	return numbers
}
