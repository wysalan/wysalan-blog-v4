import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { checkLinks } from '@/plugins/checkLinks'

const site = new URL('https://example.com/blog/')
let dir: URL

beforeEach(() => {
	dir = pathToFileURL(mkdtempSync(join(tmpdir(), 'site-links-')) + sep)
	mkdirSync(new URL('posts/', dir))
	writeFileSync(new URL('posts/index.html', dir), '<h1 id="標題">標題</h1><a href="../">首頁</a>')
})

afterEach(() => {
	rmSync(dir, { recursive: true, force: true })
})

it('解析部署子路徑、相對網址、錨點、查詢參數與靜態檔案，略過外部連結', () => {
	writeFileSync(new URL('rss.xml', dir), '')
	writeFileSync(
		new URL('index.html', dir),
		`
		<a id="top" href="#top">回到頂部</a>
		<a href="/blog/posts?from=home#%E6%A8%99%E9%A1%8C">文章</a>
		<a href="https://example.com/blog/posts/#標題">完整網址</a>
		<a href="rss.xml">訂閱</a>
		<a href="https://other.example.com/">外部連結</a>
	`,
	)
	expect(checkLinks(dir, site)).toEqual({ pages: 2, internalLinks: 5 })
})

it('允許只作為錨點、沒有 href 的 a 元素，其他缺少 href 的連結仍視為空連結', () => {
	writeFileSync(new URL('index.html', dir), '<a name="ref"></a><a id="note"></a><a href="#ref">參考</a><a href="#note">備註</a>')
	expect(checkLinks(dir, site)).toEqual({ pages: 2, internalLinks: 3 })
	writeFileSync(new URL('index.html', dir), '<a>缺少網址</a>')
	expect(() => checkLinks(dir, site)).toThrow('/blog/ 有空連結')
	writeFileSync(new URL('index.html', dir), '<a id="note" href="">空</a>')
	expect(() => checkLinks(dir, site)).toThrow('/blog/ 有空連結')
})

it('集中列出空連結、失效頁面及不存在的錨點，並指出來源頁面', () => {
	writeFileSync(new URL('index.html', dir), '<a href="#">空</a><a href="missing/">失效</a><a href="posts/#missing">錨點</a>')
	expect(() => checkLinks(dir, site)).toThrow(/\/blog\/ 有空連結[\s\S]*missing\/[\s\S]*posts\/#missing/)
})
