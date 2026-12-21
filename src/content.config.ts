import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { createPostIdGenerator } from './utils/postRoutes'

const blogPosts = defineCollection({
	loader: {
		name: 'blog-posts',
		async load(context) {
			// 每次完整同步都重新檢查，開發模式的檔案監聽則沿用 Astro 預設行為
			const loader = glob({
				pattern: '**/[^_]*.{md,mdx}',
				base: './src/content/blogPosts',
				generateId: context.watcher ? undefined : createPostIdGenerator(),
			})
			await loader.load(context)
		},
	},
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		categories: z.string().default('未分類'),
		tags: z.array(z.string()),
		coverImage: z.string(),
		coverImageCredit: z.string().optional(),
	}),
})

const blogPages = defineCollection({
	loader: glob({
		pattern: '**/[^_]*.{md,mdx}',
		base: './src/content/blogPages',
	}),
	schema: z.object({
		title: z.string(),
		slug: z.string(),
		updatedDate: z.coerce.date().optional(),
	}),
})

export const collections = { blogPosts, blogPages }
