import { expect, it } from 'vitest'
import { getPageNumbers, getPageUrl } from '@/utils/paginationUtils'

it.each(['/posts/', '/blog/tags/pc-upgrade/', '/blog/categories/review/'])('分頁網址保留 %s 的部署路徑，第一頁不加頁碼', (first) => {
	const page = {
		data: [],
		start: 10,
		end: 19,
		total: 30,
		size: 10,
		currentPage: 2,
		lastPage: 3,
		url: { first, current: `${first}page/2/`, prev: first, next: `${first}page/3/`, last: `${first}page/3/` },
	}
	expect(getPageUrl(page, 1)).toBe(first)
	expect(getPageUrl(page, 3)).toBe(`${first}page/3/`)
	const firstPage = { ...page, currentPage: 1, url: { ...page.url, current: first, first: undefined } }
	expect(getPageUrl(firstPage, 2)).toBe(`${first}page/2/`)
})

it.each([1, 2, 3, 4, 5])('共 %i 頁時，從任一頁都能看到所有頁碼', (lastPage) => {
	const pages = Array.from({ length: lastPage }, (_, index) => index + 1)
	for (const currentPage of pages) {
		expect(getPageNumbers({ currentPage, lastPage })).toEqual(pages)
	}
})

it.each([
	{ lastPage: 6, currentPage: 1, expected: [1, 2, 3, '…', 6] },
	{ lastPage: 6, currentPage: 3, expected: [1, 2, 3, 4, 5, 6] },
	{ lastPage: 6, currentPage: 4, expected: [1, 2, 3, 4, 5, 6] },
	{ lastPage: 6, currentPage: 6, expected: [1, '…', 4, 5, 6] },
	{ lastPage: 7, currentPage: 1, expected: [1, 2, 3, '…', 7] },
	{ lastPage: 7, currentPage: 4, expected: [1, 2, 3, 4, 5, 6, 7] },
	{ lastPage: 7, currentPage: 7, expected: [1, '…', 5, 6, 7] },
	{ lastPage: 8, currentPage: 4, expected: [1, 2, 3, 4, 5, '…', 8] },
	{ lastPage: 8, currentPage: 5, expected: [1, '…', 4, 5, 6, 7, 8] },
	{ lastPage: 9, currentPage: 5, expected: [1, '…', 4, 5, 6, '…', 9] },
])('共 $lastPage 頁，目前在第 $currentPage 頁時，只在略過至少兩頁時顯示省略號', ({ currentPage, lastPage, expected }) => {
	expect(getPageNumbers({ currentPage, lastPage })).toEqual(expected)
})
