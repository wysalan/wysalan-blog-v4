const YOUTUBE_EMBED_BASE = 'https://www.youtube.com/embed/'
const YOUTUBE_NOCOOKIE_EMBED_BASE = 'https://www.youtube-nocookie.com/embed/'
const VALID_ID_PATTERN = /^[\w-]{11}$/
const KNOWN_PREFIXES = ['www.', 'm.', 'music.', 'gaming.']
const YOUTUBE_THUMB_BASE = 'https://i3.ytimg.com/vi/'
const MAXRES_THUMBNAIL = 'maxresdefault.jpg'
const DEFAULT_THUMBNAIL = 'hqdefault.jpg'
const thumbnailAvailabilityCache = new Map<string, boolean>()

/**
 * 移除連結中的三級域名
 * @param host 包含三級域名的 YouTube 網址
 * @returns youtube.com 或 youtu.be
 */
function normalizeHost(host: string): string {
	for (const prefix of KNOWN_PREFIXES) {
		if (host.startsWith(prefix)) {
			return host.slice(prefix.length)
		}
	}
	return host
}

/**
 * 驗證影片 ID 是否有效
 * @param id YouTube 影片 ID
 * @returns 若有效回傳影片 ID，否則回傳 null
 */
function sanitizeVideoId(id: string | null): string | null {
	if (!id) {
		return null
	}
	return VALID_ID_PATTERN.test(id) ? id : null
}

/**
 * 從完整的 YouTube 影片網址中提取出影片 ID
 * @param rawUrl YouTube 影片網址
 * @returns YouTube 影片 ID
 */
export function extractYoutubeVideoId(rawUrl: string): string | null {
	if (!rawUrl) {
		return null
	}

	try {
		if (sanitizeVideoId(rawUrl)) {
			return rawUrl
		} else {
			const url = new URL(rawUrl)
			if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
			const host = normalizeHost(url.hostname)

			if (host === 'youtu.be') {
				const id = url.pathname.split('/').filter(Boolean)[0] ?? null
				return sanitizeVideoId(id)
			}

			if (host === 'youtube.com') {
				const paramsId = sanitizeVideoId(url.searchParams.get('v'))
				if (paramsId && (url.pathname === '/watch' || url.pathname === '/watch/' || url.pathname === '/')) {
					return paramsId
				}

				const segments = url.pathname.split('/').filter(Boolean)
				if (['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
					return sanitizeVideoId(segments[1] ?? null)
				}
			}
		}
	} catch {
		return null
	}

	return null
}

/**
 * 檢查 YouTube 影片縮圖是否可用
 * @param url 完整 YouTube 影片網址
 * @returns true or false
 */
async function isThumbnailAvailable(url: string): Promise<boolean> {
	const cached = thumbnailAvailabilityCache.get(url)
	if (cached !== undefined) {
		return cached
	}

	if (typeof fetch !== 'function') {
		return false
	}

	try {
		const response = await fetch(url, { method: 'HEAD' })
		let available = response.ok

		if (!available && response.status === 405) {
			const getResponse = await fetch(url, { method: 'GET' })
			available = getResponse.ok
		}

		thumbnailAvailabilityCache.set(url, available)
		return available
	} catch {
		return false
	}
}

/**
 * 取得 YouTube 影片縮圖
 * @param rawUrl 完整 YouTube 影片網址
 * @returns 影片縮圖網址，若無法取得影片 ID 則回傳 null
 */
export async function getYoutubeThumbnail(rawUrl: string): Promise<string | null> {
	const id = extractYoutubeVideoId(rawUrl)
	if (!id) {
		return null
	}

	const baseUrl = `${YOUTUBE_THUMB_BASE}${id}`
	const maxResUrl = `${baseUrl}/${MAXRES_THUMBNAIL}`

	if (await isThumbnailAvailable(maxResUrl)) {
		return maxResUrl
	}

	return `${baseUrl}/${DEFAULT_THUMBNAIL}`
}

/**
 * 取得 YouTube 嵌入式影片網址
 * @param rawUrl 完整 YouTube 影片網址
 * @param noCookie 是否使用隱私權加強模式
 * @param start 影片開始播放的秒數（可使用數字或 MDX 屬性傳入的數字字串）
 * @returns YouTube 嵌入式影片網址
 */
export function getYoutubeEmbedUrl(rawUrl: string, noCookie?: boolean, start?: number | string): string | null {
	const id = extractYoutubeVideoId(rawUrl)
	if (!id) return null

	const url = new URL(id, noCookie ? YOUTUBE_NOCOOKIE_EMBED_BASE : YOUTUBE_EMBED_BASE)
	url.searchParams.set('autoplay', '1')
	const seconds = Number(start)
	if (Number.isSafeInteger(seconds) && seconds > 0) {
		url.searchParams.set('start', String(seconds))
	}
	return url.href
}
