import { afterEach, expect, it, vi } from 'vitest'
import { extractYoutubeVideoId, getYoutubeEmbedUrl, getYoutubeThumbnail } from '@/utils/youtubeEmbed'

const id = 'abc_DEF-123'

it.each([
	id,
	`https://www.youtube.com/watch?list=abcd&v=${id}&t=5`,
	`https://youtu.be/${id}?t=5`,
	`https://m.youtube.com/shorts/${id}`,
	`https://youtube.com/embed/${id}`,
	`https://youtube.com/live/${id}`,
])('從 %s 取得影片 ID', (input) => {
	expect(extractYoutubeVideoId(input)).toBe(id)
})

it.each([
	'',
	'無效網址',
	'https://youtu.be/short',
	`https://youtube.com.example.org/watch?v=${id}`,
	`https://youtube.com/channel/${id}`,
	`ftp://youtu.be/${id}`,
])('拒絕無效的影片網址「%s」', (input) => {
	expect(extractYoutubeVideoId(input)).toBeNull()
	expect(getYoutubeEmbedUrl(input)).toBeNull()
})

it('嵌入網址保留隱私權加強模式，只有正整數能指定播放起點', () => {
	expect(getYoutubeEmbedUrl(id, true, 30)).toBe(`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&start=30`)
	expect(getYoutubeEmbedUrl(id, false, -1)).toBe(`https://www.youtube.com/embed/${id}?autoplay=1`)
})

it('播放起點可以使用字串，無法轉換成正整數時從頭播放', () => {
	expect(getYoutubeEmbedUrl(id, false, '30')).toBe(`https://www.youtube.com/embed/${id}?autoplay=1&start=30`)
	for (const start of ['', '0', '1:30', '30s']) {
		expect(getYoutubeEmbedUrl(id, false, start)).toBe(`https://www.youtube.com/embed/${id}?autoplay=1`)
	}
})

afterEach(() => {
	vi.unstubAllGlobals()
})

it.each([200, 404])('同一影片的不同網址共用縮圖查詢結果，包含 HTTP %i', async (status) => {
	const request = vi.fn().mockResolvedValue(new Response(null, { status }))
	vi.stubGlobal('fetch', request)
	const video = `video-id${status}`
	const base = `https://i3.ytimg.com/vi/${video}/`
	const expected = base + (status === 200 ? 'maxresdefault.jpg' : 'hqdefault.jpg')
	expect(await getYoutubeThumbnail(video)).toBe(expected)
	expect(await getYoutubeThumbnail(`https://youtu.be/${video}`)).toBe(expected)
	expect(request).toHaveBeenCalledExactlyOnceWith(`${base}maxresdefault.jpg`, { method: 'HEAD' })
})

it('暫時斷線不寫入快取，再次查詢遇到 405 時改用 GET', async () => {
	const request = vi
		.fn()
		.mockRejectedValueOnce(new TypeError('連線失敗'))
		.mockResolvedValueOnce(new Response(null, { status: 405 }))
		.mockResolvedValueOnce(new Response())
	vi.stubGlobal('fetch', request)
	expect(await getYoutubeThumbnail(id)).toMatch(/\/hqdefault\.jpg$/)
	expect(await getYoutubeThumbnail(id)).toMatch(/\/maxresdefault\.jpg$/)
	expect(request.mock.calls.map(([, init]) => init.method)).toEqual(['HEAD', 'HEAD', 'GET'])
})
