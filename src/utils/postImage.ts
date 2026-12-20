import { imageConfig, inferRemoteSize } from 'astro:assets'
import { cacheDir, outDir } from 'astro:config/server'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { ImageMetadata } from 'astro'
import { fetchWithRedirects, isRemoteAllowed } from 'astro/assets/utils'
import { emitImageMetadata } from 'astro/assets/utils/node'
import pLimit from 'p-limit'

const limit = pLimit(6)
const images = new Map<string, Promise<ImageMetadata>>()
const originals = new URL('post-images/', cacheDir)
const assetPath = '_astro/'
const assets = new URL(assetPath, outDir)
const maxAttempts = 3

function digest(data: string | Uint8Array) {
	return createHash('sha256').update(data).digest('hex').slice(0, 32)
}

/** 只用完整的原圖向圖床驗證版本，避免收到 304 時沒有可用的檔案。 */
async function readCache(file: string) {
	try {
		const meta = JSON.parse(await readFile(`${file}.json`, 'utf8'))
		const data = await readFile(file)
		if (digest(data) !== meta.hash) return
		const headers = new Headers()
		if (meta.etag) headers.set('If-None-Match', meta.etag)
		if (meta.modified) headers.set('If-Modified-Since', meta.modified)
		return { data, headers }
	} catch {
		// 缺少原圖或快取紀錄損毀時，重新下載完整圖片
		return
	}
}

async function updateCache(file: string, data: Uint8Array, hash: string, headers: Headers) {
	const etag = headers.get('etag')
	const modified = headers.get('last-modified')
	if ((!etag && !modified) || /\bno-store\b/i.test(headers.get('cache-control') ?? '')) {
		await rm(`${file}.json`, { force: true })
		await rm(file, { force: true })
		return
	}
	await mkdir(originals, { recursive: true })
	await writeFile(file, data)
	await writeFile(`${file}.json`, JSON.stringify({ hash, etag, modified }))
}

/** 每次請求的逾時涵蓋回應本文，僅在暫時性錯誤時延長等待時間並重試。 */
async function download(src: string, headers?: Headers) {
	for (let attempt = 1; ; attempt++) {
		const signal = AbortSignal.timeout(15_000)
		let delay = 500 * 2 ** (attempt - 1)
		try {
			const response = await fetchWithRedirects({
				url: src,
				headers,
				imageConfig,
				fetchFn: (request, init) => fetch(request, { ...init, signal }),
			})
			if (response.status === 304 && headers) return
			if (response.status === 200) return { data: new Uint8Array(await response.arrayBuffer()), headers: response.headers }

			await response.body?.cancel()
			const { status } = response
			const retryable = status === 408 || status === 429 || status >= 500
			if (!retryable || attempt === maxAttempts) throw new Error(`HTTP ${status}`)
			const retryAfter = response.headers.get('Retry-After')
			if (retryAfter) {
				const wait = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now()
				if (wait > 30_000) throw new Error(`HTTP ${status}，伺服器要求等待超過 30 秒`)
				if (wait > delay) delay = wait
			}
		} catch (error) {
			// fetch 的網路錯誤會拋出 TypeError，逾時則可能發生在讀取回應本文時
			if (attempt === maxAttempts || (!signal.aborted && !(error instanceof TypeError))) throw error
		}
		await new Promise((resolve) => setTimeout(resolve, delay))
	}
}

async function prepareImage(src: string, article: string): Promise<ImageMetadata> {
	let step = '檢查原圖網址'
	try {
		if (!isRemoteAllowed(src, imageConfig)) throw new Error('圖片來源不在允許清單內')
		const key = digest(src)
		const file = fileURLToPath(new URL(key, originals))
		const cached = await readCache(file)

		step = '下載原圖'
		const result = await download(src, cached?.headers)
		const data = result?.data ?? cached?.data
		if (!data?.length) throw new Error('未取得圖片資料')

		// 將內容摘要納入檔名，同網址換圖後，Astro 會重新產生各尺寸的預覽圖
		step = '暫存原圖'
		const hash = digest(data)
		const name = `post-${digest(key + hash)}.img`
		const path = new URL(name, assets)
		await mkdir(assets, { recursive: true })
		await writeFile(path, data)

		// 使用 Astro 的本機圖片流程，讓尺寸與預覽圖來自同一份原圖
		step = '讀取圖片尺寸'
		const image = await emitImageMetadata(fileURLToPath(path))
		if (!image) throw new Error('無法讀取圖片')
		image.src = `/${assetPath}${name}`

		if (result) {
			// 本次已取得有效圖片，無法寫入快取時仍可繼續建置
			await updateCache(file, data, hash, result.headers).catch((error) => {
				console.warn(`${article} ｜ 更新原圖快取失敗 ｜ ${src}`, error)
			})
		}
		return image
	} catch (cause) {
		throw new Error(`${article} ｜ ${step}失敗 ｜ ${src} ｜ ${cause instanceof Error ? cause.message : cause}`, { cause })
	}
}

/** 同一次建置中，相同網址的封面與內文圖片只需準備一次。 */
export async function getPostImage(src: string, article: string): Promise<ImageMetadata> {
	if (import.meta.env.DEV) return { src, ...(await inferRemoteSize(src)) }
	let image = images.get(src)
	if (!image) {
		image = limit(() => prepareImage(src, article))
		images.set(src, image)
	}
	return image
}
