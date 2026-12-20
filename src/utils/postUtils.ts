import { getCollection } from 'astro:content'
import type { BlogPost } from '@/types'
import { getEngCategoryName } from './categoryUtils'

declare const __BUILD_TIMESTAMP__: number

/**
 * 取得已發布文章並將分類名稱轉為網址代稱，依發布時間由新到舊排序
 * @param limit 文章篇數上限，省略或傳入 0 時取得全部文章
 */
export async function getAllPosts(limit?: number): Promise<BlogPost[]> {
	// 開發時每次查詢都重新判斷，正式建置則使用 Astro 載入設定時記錄的時間
	const cutoff = import.meta.env.DEV ? Date.now() : __BUILD_TIMESTAMP__
	const allPosts = (await getCollection('blogPosts'))
		.filter((post) => post.data.pubDate.getTime() <= cutoff)
		.map((post) => ({
			...post,
			data: {
				...post.data,
				categories: getEngCategoryName(post.data.categories),
			},
		}))
		.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
	return limit ? allPosts.slice(0, limit) : allPosts
}
