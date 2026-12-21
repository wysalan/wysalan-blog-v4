import { tagDetails } from '@/site.config'
import type { BlogPost, Tag } from '@/types'

/**
 * 統計各標籤的文章篇數並排序
 * @param allPosts 已發布的文章
 * @param sortBy 傳入 tagCount 時依篇數由多到少排序，篇數相同時依名稱排序。傳入 name 或省略時依名稱排序
 * @return 排序後的標籤陣列，包含標籤名稱與文章篇數
 */
export function getAllTags(allPosts: BlogPost[], sortBy?: 'tagCount' | 'name'): Tag[] {
	const allTags = [...new Set(allPosts.flatMap((post) => post.data.tags))]
	const result = allTags.map((tag) => ({
		name: tag,
		frequency: allPosts.filter((post) => post.data.tags.includes(tag)).length,
	}))
	if (sortBy === 'tagCount') {
		return result.sort((a, b) => {
			if (a.frequency !== b.frequency) {
				return b.frequency - a.frequency
			}
			return a.name.localeCompare(b.name, 'en')
		})
	} else {
		return result.sort((a, b) => a.name.localeCompare(b.name, 'en'))
	}
}

/**
 * 將標籤名稱裡的空格替換成連字號，並將字串轉換為小寫
 * @param tagName 標籤名稱
 * @returns 已處理過的標籤名稱
 */
export function tagNameSlugify(tagName?: string) {
	return tagName?.replaceAll(' ', '-').toLowerCase()
}

/**
 * 取得標籤描述
 * @param tagName 標籤名稱
 * @returns 已設定的標籤描述，若無設定則返回固定描述
 */
export function getTagDescription(tagName: string) {
	return tagDetails[tagName]?.description ?? `含有「${tagName}」標籤的所有文章`
}
