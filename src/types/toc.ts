import type { MarkdownHeading } from 'astro'

export interface HeadingItem extends MarkdownHeading {
	children: HeadingItem[]
}
