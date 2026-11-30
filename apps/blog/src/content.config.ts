import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
	// Posts live in `src/content/blog/<locale>/`; the same file name in two locales is a translation.
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			tags: z.array(z.string()).default([]),
			/** Cover image, a path relative to the post. Shown as the article hero and used for link previews. */
			cover: image().optional(),
			/** Alt text for the cover; leave empty for a purely decorative cover. */
			coverAlt: z.string().default(''),
			/** Drafts are visible in `astro dev` only. */
			draft: z.boolean().default(false),
		}),
});

export const collections = { blog };
