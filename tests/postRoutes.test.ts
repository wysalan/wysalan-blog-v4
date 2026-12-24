import { expect, it } from 'vitest'
import { createPostIdGenerator } from '@/utils/postRoutes'
import { tagNameSlugify } from '@/utils/tagUtils'

it('文章代稱沿用檔名與自訂 slug，重複使用同名標籤不會衝突', () => {
	const generateId = createPostIdGenerator()
	const tags = ['PC Upgrade']
	expect(tagNameSlugify(tags[0])).toBe('pc-upgrade')
	expect(generateId({ entry: 'PC Upgrade.mdx', data: { tags } })).toBe('pc-upgrade')
	expect(generateId({ entry: 'other.md', data: { slug: 'custom', tags } })).toBe('custom')
})

it.each([
	['C#', 'c'],
	['Why?', 'why'],
	['100% Orange', '100-orange'],
	['Re:Zero', 'rezero'],
	['A\\B*C"D<E>F|G', 'abcdefg'],
	['Blu-ray/DVD', 'blu-ray/dvd'],
])('標籤「%s」的代稱不含會讓標籤頁連結失效的字元', (tag, expected) => {
	expect(tagNameSlugify(tag)).toBe(expected)
})

it('檔名、子目錄的 index 及不同副檔名可能產生相同的文章代稱', () => {
	const generateId = createPostIdGenerator()
	generateId({ entry: 'PC Upgrade.mdx', data: {} })
	expect(() => generateId({ entry: 'pc-upgrade/index.md', data: {} })).toThrow(/\/posts\/pc-upgrade\/.*PC Upgrade\.mdx.*pc-upgrade\/index\.md/)
})

it('不同文章產生相同網址時列出兩個檔名及網址', () => {
	const generateId = createPostIdGenerator()
	generateId({ entry: 'Review.mdx', data: {} })
	expect(() => generateId({ entry: 'other.md', data: { slug: 'review' } })).toThrow(/\/posts\/review\/.*Review\.mdx.*other\.md/)
})

it('不同標籤產生相同代稱時列出原始標籤及來源文章', () => {
	const generateId = createPostIdGenerator()
	generateId({ entry: 'first.mdx', data: { tags: ['PC Upgrade'] } })
	expect(() => generateId({ entry: 'second.mdx', data: { tags: ['pc-upgrade'] } })).toThrow(
		/\/tags\/pc-upgrade\/.*PC Upgrade.*first\.mdx.*pc-upgrade.*second\.mdx/,
	)
})
