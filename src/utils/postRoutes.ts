import { slug } from 'github-slugger'
import { tagNameSlugify } from './tagUtils'

/** 沿用 Astro 的文章代稱規則，在同名文章被內容集合覆蓋前檢查網址。 */
export function createPostIdGenerator() {
	const posts = new Map<string, string>()
	const tags = new Map<string, { name: string; entry: string }>()

	return ({ entry, data }: { entry: string; data: Record<string, unknown> }) => {
		const id =
			typeof data.slug === 'string' && data.slug
				? data.slug
				: entry
						.replace(/\.mdx?$/, '')
						.split('/')
						.map((part) => slug(part))
						.join('/')
						.replace(/\/index$/, '')
		const postPath = `/posts/${id}/`.normalize()
		const previous = posts.get(postPath)
		if (previous && previous !== entry) {
			throw new Error(`文章網址衝突 ${postPath}，來源為 ${previous} 與 ${entry}`)
		}
		posts.set(postPath, entry)

		// 此時尚未驗證 frontmatter，欄位型別錯誤交由內容集合的 schema 處理
		if (Array.isArray(data.tags)) {
			for (const name of data.tags) {
				if (typeof name !== 'string') continue
				const path = `/tags/${tagNameSlugify(name)}/`.normalize()
				const prior = tags.get(path)
				if (prior && prior.name !== name) {
					throw new Error(`標籤網址衝突 ${path}，「${prior.name}」（${prior.entry}）與「${name}」（${entry}）`)
				}
				if (!prior) tags.set(path, { name, entry })
			}
		}
		return id
	}
}
