import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('astro:assets', () => ({
	imageConfig: { domains: ['storage.wysalan.com'], remotePatterns: [] },
}))

const src = 'https://storage.wysalan.com/images/test/cover.webp'
const article = '/posts/test/'
const request = vi.fn<typeof fetch>()
let root: URL

/** 重新載入模組以模擬下一次建置，保留同一個測試案例的磁碟快取。 */
async function startBuild() {
	vi.resetModules()
	const { getPostImage } = await import('@/utils/postImage')
	return getPostImage
}

async function loadImage() {
	const getPostImage = await startBuild()
	return getPostImage(src, article)
}

async function picture(width = 60, height = 20) {
	const data = await sharp({ create: { width, height, channels: 3, background: 'white' } })
		.webp()
		.toBuffer()
	return new Response(new Uint8Array(data), { headers: { ETag: `"${width}-${height}"` } })
}

beforeEach(async () => {
	root = pathToFileURL((await mkdtemp(join(tmpdir(), 'post-images-'))) + sep)
	vi.doMock('astro:config/server', () => ({ cacheDir: new URL('cache/', root), outDir: new URL('dist/', root) }))
	vi.stubEnv('DEV', false)
	vi.stubGlobal('fetch', request.mockReset())
})

afterEach(async () => {
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
	vi.restoreAllMocks()
	await rm(root, { recursive: true, force: true })
})

it('相同網址在同一次建置中只下載一次，封面與燈箱共用原圖尺寸', async () => {
	request.mockResolvedValueOnce(await picture())
	const getPostImage = await startBuild()
	const [cover, content] = await Promise.all([getPostImage(src, '測試文章'), getPostImage(src, article)])
	expect(cover).toMatchObject({ width: 60, height: 20, format: 'webp' })
	expect(content).toBe(cover)
	expect(request).toHaveBeenCalledTimes(1)
})

it('圖床暫時回傳 429 或 503 時重試，恢復後可取得圖片', async () => {
	request.mockResolvedValueOnce(new Response(null, { status: 429 }))
	request.mockResolvedValueOnce(new Response(null, { status: 503 }))
	request.mockResolvedValueOnce(await picture())
	const getPostImage = await startBuild()
	expect(await getPostImage(src, article)).toMatchObject({ width: 60 })
	expect(request).toHaveBeenCalledTimes(3)
})

it('逾時後使用新的中止訊號重新下載', async () => {
	vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(AbortSignal.abort(new DOMException('逾時', 'TimeoutError')))
	request.mockImplementationOnce(async (_, init) => {
		init?.signal?.throwIfAborted()
		throw new Error('未設定逾時')
	})
	request.mockResolvedValueOnce(await picture())
	const getPostImage = await startBuild()
	expect(await getPostImage(src, article)).toMatchObject({ width: 60 })
	expect(request.mock.calls[1][1]?.signal?.aborted).toBe(false)
})

it.each([
	[404, 1],
	[503, 3],
])('HTTP %i 失敗時發出 %i 次請求，並指出文章、網址及步驟', async (status, count) => {
	request.mockImplementation(async () => new Response(null, { status }))
	const getPostImage = await startBuild()
	await expect(getPostImage(src, article)).rejects.toThrow(`${article} ｜ 下載原圖失敗 ｜ ${src} ｜ HTTP ${status}`)
	expect(request).toHaveBeenCalledTimes(count)
})

it('無法取得圖片尺寸時回報來源，不使用預設尺寸', async () => {
	request.mockResolvedValueOnce(new Response('無效的圖片'))
	const getPostImage = await startBuild()
	await expect(getPostImage(src, article)).rejects.toThrow(`${article} ｜ 讀取圖片尺寸失敗 ｜ ${src}`)
	expect(request).toHaveBeenCalledTimes(1)
})

it('每次建置都驗證快取，同網址換圖時同步更新尺寸及預覽圖來源', async () => {
	request.mockResolvedValueOnce(await picture())
	request.mockResolvedValueOnce(new Response(null, { status: 304 }))
	request.mockResolvedValueOnce(await picture(20, 40))
	const first = await loadImage()
	const cached = await loadImage()
	expect(new Request(request.mock.calls[1][0]).headers.get('If-None-Match')).toBe('"60-20"')
	expect(cached).toEqual(first)
	const replaced = await loadImage()
	expect(replaced).toMatchObject({ width: 20, height: 40 })
	expect(replaced.src).not.toBe(first.src)
})

it('快取內容損毀時重新下載原圖', async () => {
	request.mockResolvedValueOnce(await picture())
	request.mockResolvedValueOnce(await picture())
	await loadImage()
	const directory = new URL('cache/post-images/', root)
	const file = (await readdir(directory)).find((name) => !name.endsWith('.json'))
	await writeFile(new URL(String(file), directory), '損毀')
	await loadImage()
	expect(new Request(request.mock.calls[1][0]).headers.has('If-None-Match')).toBe(false)
})

it('圖床改用 no-store 時清除舊版快取，後續建置不再使用舊的驗證標頭', async () => {
	const replacement = await picture(20, 40)
	replacement.headers.set('Cache-Control', 'no-store')
	request.mockResolvedValueOnce(await picture())
	request.mockResolvedValueOnce(replacement)
	request.mockResolvedValueOnce(await picture(20, 40))
	await loadImage()
	await loadImage()
	await loadImage()
	expect(new Request(request.mock.calls[2][0]).headers.has('If-None-Match')).toBe(false)
})

it('已有快取但原圖已移除時直接回報 404', async () => {
	request.mockResolvedValueOnce(await picture())
	request.mockResolvedValueOnce(new Response(null, { status: 404 }))
	await loadImage()
	await expect(loadImage()).rejects.toThrow('HTTP 404')
	expect(request).toHaveBeenCalledTimes(2)
})

it('拒絕未經允許的圖片來源與重新導向', async () => {
	const getPostImage = await startBuild()
	const other = 'https://example.com/image.webp'
	await expect(getPostImage(other, article)).rejects.toThrow('檢查原圖網址失敗')
	request.mockResolvedValueOnce(Response.redirect(other))
	await expect(getPostImage(src, article)).rejects.toThrow('下載原圖失敗')
	expect(request).toHaveBeenCalledTimes(1)
})
