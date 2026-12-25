import { mdxToJs } from 'satteri'
import { expect, it } from 'vitest'
import satteriImageGallery from '@/plugins/satteriImageGallery'

function compile(source: string) {
	return mdxToJs(source, { hastPlugins: [satteriImageGallery] }).code
}

it.each([
	['緊鄰', '![a](a.webp)![b](b.webp)![c](c.webp)'],
	['以空格分隔', ' ![a](a.webp) ![b](b.webp) ![c](c.webp) '],
])('單行寫法的圖片%s時，分列結果與多行寫法相同', (_, images) => {
	const expected = compile('<ImageGallery baseCols={2}>\n![a](a.webp)\n![b](b.webp)\n![c](c.webp)\n</ImageGallery>')
	expect(expected).toContain('"--columns": "2"')
	expect(expected).toContain('"--columns": "1"')
	expect(compile(`<ImageGallery baseCols={2}>${images}</ImageGallery>`)).toBe(expected)
})
