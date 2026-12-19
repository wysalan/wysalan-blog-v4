import type { CollectionEntry } from 'astro:content'

export type BlogPost = CollectionEntry<'blogPosts'>

export interface Category {
	name: string
	frequency: number
	recentPosts: BlogPost[]
}

export interface Tag {
	name: string
	frequency: number
}
