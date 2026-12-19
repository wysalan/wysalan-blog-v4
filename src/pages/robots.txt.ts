import { getSitePath } from '@Utils/urlUtils'
import type { APIRoute } from 'astro'

const getRobotsTxt = (sitemapURL: URL) => `\
User-agent: *
Allow: /
Sitemap: ${sitemapURL.href}
`

export const GET: APIRoute = ({ site }) => {
	const sitemapURL = new URL(getSitePath('sitemap-index.xml'), site)
	return new Response(getRobotsTxt(sitemapURL))
}
