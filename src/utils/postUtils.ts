import { getCollection } from 'astro:content'
import type { BlogPost } from '@/types'
import { getEngCategoryName } from './categoryUtils'

/**
 * 取得文章並將分類名稱轉為網址代稱，依發布時間由新到舊排序
 * @param limit 文章篇數上限，省略或傳入 0 時取得全部文章
 */
export async function getAllPosts(limit?: number): Promise<BlogPost[]> {
	const allPosts = (await getCollection('blogPosts'))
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
