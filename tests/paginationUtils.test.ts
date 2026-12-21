import { expect, it } from 'vitest'
import { getPageNumbers } from '@/utils/paginationUtils'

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
