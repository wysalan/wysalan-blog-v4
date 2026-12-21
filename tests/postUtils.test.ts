import { getCollection } from 'astro:content'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BlogPost } from '@/types'
import { getAllCategories } from '@/utils/categoryUtils'
import { getAllPosts } from '@/utils/postUtils'
import { getAllTags } from '@/utils/tagUtils'

vi.mock('astro:content', () => ({ getCollection: vi.fn() }))

const midnight = Date.parse('2026-12-20T00:00:00+08:00')

function post(id: string, pubDate: string, categories = '動畫心得', tags = ['Anime']): BlogPost {
	return {
		id,
		collection: 'blogPosts',
		data: { title: id, description: '', pubDate: new Date(pubDate), categories, tags, coverImage: '' },
	}
}

const before = post('before', '2026-12-19T23:59:59+08:00')
const onTime = post('on-time', '2026-12-20T00:00:00+08:00')
const after = post('after', '2026-12-20T00:00:01+08:00', '開箱', ['Future'])

beforeEach(() => {
	vi.stubEnv('DEV', false)
	vi.stubGlobal('__BUILD_TIMESTAMP__', midnight)
	vi.useFakeTimers({ now: midnight })
	vi.mocked(getCollection).mockResolvedValue([before, after, onTime])
})

afterEach(() => {
	vi.useRealTimers()
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
})

it('臺北時間跨日後包含剛發布的文章，依發布時間由新到舊排列', async () => {
	expect((await getAllPosts()).map((entry) => entry.id)).toEqual(['on-time', 'before'])
})

it('同一次建置跨過發布時間仍使用原本的基準時間，重新建置後才收錄', async () => {
	const first = await getAllPosts()
	expect(first).toHaveLength(2)
	vi.setSystemTime(midnight + 1000)
	expect(await getAllPosts()).toEqual(first)
	vi.stubGlobal('__BUILD_TIMESTAMP__', midnight + 1000)
	expect((await getAllPosts(0)).map((entry) => entry.id)).toEqual(['after', 'on-time', 'before'])
})

it('開發時重新查詢就能取得剛發布的文章', async () => {
	vi.stubEnv('DEV', true)
	expect(await getAllPosts()).toHaveLength(2)
	vi.setSystemTime(midnight + 1000)
	expect(await getAllPosts()).toHaveLength(3)
})

it('先排除未發布文章，再取首頁四篇與分類三篇，分類及標籤只計入已發布文章', async () => {
	const older = post('older', '2026-12-18T12:00:00+08:00')
	const oldest = post('oldest', '2026-12-17T12:00:00+08:00')
	const future = post('future', '2026-12-21T12:00:00+08:00')
	vi.mocked(getCollection).mockResolvedValue([older, future, before, oldest, after, onTime])

	const posts = await getAllPosts()
	expect((await getAllPosts(4)).map((entry) => entry.id)).toEqual(['on-time', 'before', 'older', 'oldest'])
	expect(getAllCategories(posts)).toEqual([{ name: 'anime-review', frequency: 4, recentPosts: posts.slice(0, 3) }])
	expect(getAllTags(posts)).toEqual([{ name: 'Anime', frequency: 4 }])
})

it('標籤預設依名稱排序，依篇數排序時同篇數的標籤仍依名稱排列', () => {
	const posts = [post('first', '2026-12-18', '動畫心得', ['Movie', 'Game']), post('second', '2026-12-19', '動畫心得', ['Anime', 'Movie'])]
	const anime = { name: 'Anime', frequency: 1 }
	const game = { name: 'Game', frequency: 1 }
	const movie = { name: 'Movie', frequency: 2 }
	expect(getAllTags(posts)).toEqual([anime, game, movie])
	expect(getAllTags(posts, 'tagCount')).toEqual([movie, anime, game])
})

it('全部文章都還沒發布時，文章、分類與標籤清單皆為空', async () => {
	vi.mocked(getCollection).mockResolvedValue([after])
	const posts = await getAllPosts()
	expect(posts).toEqual([])
	expect(getAllCategories(posts)).toEqual([])
	expect(getAllTags(posts)).toEqual([])
})
