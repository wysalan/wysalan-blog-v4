import type { Element, ElementContent } from 'hast'
import { defineHastPlugin, type MdxJsxFlowElementHast } from 'satteri'

// 只讀取 MDX 中直接填寫的正整數，不執行 JSX 運算式
function readColumns(node: MdxJsxFlowElementHast, name: 'baseCols' | 'lastCols') {
	const attribute = node.attributes.find((attr) => attr.type === 'mdxJsxAttribute' && attr.name === name)
	if (attribute?.type !== 'mdxJsxAttribute') return

	const { value } = attribute
	const count = Number(typeof value === 'string' ? value : value?.value)
	return Number.isSafeInteger(count) && count > 0 ? count : undefined
}

// Markdown 會將多行寫法的圖片包在段落中，單行寫法則直接放在元件內。只取出這兩種圖片，讓文字和一般連結保留在圖片集下方
function splitContent(children: ElementContent[]) {
	const images: Element[] = []
	const content: ElementContent[] = []
	for (const child of children) {
		if (child.type === 'text' && !child.value.trim()) continue
		if (child.type === 'element' && child.tagName === 'img') {
			images.push(child)
			continue
		}
		if (child.type !== 'element' || child.tagName !== 'p') {
			content.push(child)
			continue
		}

		const rest: ElementContent[] = []
		for (const item of child.children) {
			if (item.type === 'element' && item.tagName === 'img') images.push(item)
			else rest.push(item)
		}
		if (rest.some((item) => item.type !== 'text' || item.value.trim())) content.push({ ...child, children: rest })
	}
	return { images, content }
}

function createRow(images: Element[], columns: number): Element {
	return {
		type: 'element',
		tagName: 'div',
		properties: { className: ['gallery-item'], style: `--columns: ${columns}` },
		children: images,
	}
}

export default defineHastPlugin({
	name: 'image-gallery',
	mdxJsxFlowElement: {
		filter: ['ImageGallery'],
		visit(node, ctx) {
			const { images, content } = splitContent(node.children)
			if (!images.length) return

			// 未指定末列張數時，第一列以外的圖片全部排在第二列
			const first = Math.min(readColumns(node, 'baseCols') ?? 1, images.length)
			const last = Math.min(readColumns(node, 'lastCols') ?? images.length, images.length - first)
			const middle = images.length - first - last

			const rows = [createRow(images.slice(0, first), first)]
			// 首尾欄數相同時，中間的圖片沿用該欄數自動換列
			if (middle) rows.push(createRow(images.slice(first, first + middle), first === last ? first : middle))
			if (last) rows.push(createRow(images.slice(-last), last))
			ctx.replaceNode(node, { ...node, children: [...rows, ...content] })
		},
	},
})
