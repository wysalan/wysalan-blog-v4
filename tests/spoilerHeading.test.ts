import { type MdastNode, mdxToMdast } from 'satteri'
import { expect, it } from 'vitest'

const posts = import.meta.glob<string>('/src/content/blogPosts/**/*.mdx', { query: '?raw', import: 'default', eager: true })

/** 列出防劇透元件內的標題及行號，包含其他元件中的標題 */
function findSpoilerHeadings(source: string) {
	const lines = source.split('\n')
	const headings: string[] = []
	function visit(node: MdastNode, inSpoiler: boolean) {
		if (node.type === 'heading' && inSpoiler && node.position) {
			const { line } = node.position.start
			headings.push(`${line} ${lines[line - 1].trim()}`)
		}
		if (!('children' in node)) return
		const isSpoiler = node.type === 'mdxJsxFlowElement' && node.name === 'Spoiler'
		for (const child of node.children) visit(child, inSpoiler || isSpoiler)
	}
	visit(mdxToMdast(source), false)
	return headings
}

it('找出防劇透元件內的標題，忽略元件外的標題與程式碼範例', () => {
	const source = `---
title: '測試'
---

## 前言

<Spoiler type="block" hide>

## 兇手是 **他**

<Aside>

### 犯案動機

</Aside>

</Spoiler>

\`\`\`mdx
<Spoiler type="block">

## 範例

</Spoiler>
\`\`\`

<Aside>

## 結語

</Aside>
`
	expect(findSpoilerHeadings(source)).toEqual(['9 ## 兇手是 **他**', '13 ### 犯案動機'])
})

it('文章的防劇透元件不包含標題', () => {
	expect(Object.keys(posts)).not.toHaveLength(0)
	const errors = Object.entries(posts).flatMap(([path, source]) => findSpoilerHeadings(source).map((heading) => `${path}:${heading}`))
	expect(errors, '防劇透元件內的標題會直接顯示在文章目錄而洩漏內容，請將標題移到 Spoiler 外').toEqual([])
})
