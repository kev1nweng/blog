// @ts-check
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { rehypeReferences } from './src/lib/references.mjs';
import { rehypeNoWidow } from './src/lib/widow.mjs';
import { readdirSync, readFileSync } from 'node:fs';

/**
 * Last-modified date of each post page, for the sitemap: `updatedDate`, else `pubDate`, read from the
 * front matter of `src/content/blog/<locale>/<slug>.md(x)` (the config cannot use the content collection).
 */
const blogDir = new URL('./src/content/blog/', import.meta.url);
/** @type {Map<string, string>} */
const postModified = new Map();
for (const { name: locale } of readdirSync(blogDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
	for (const file of readdirSync(new URL(`${locale}/`, blogDir))) {
		if (!/\.mdx?$/.test(file)) continue;
		const front = readFileSync(new URL(`${locale}/${file}`, blogDir), 'utf8').split(/^---$/m)[1] ?? '';
		const date = (/** @type {string} */ key) => front.match(new RegExp(`^${key}:\\s*["']?([\\d-]+)`, 'm'))?.[1];
		const modified = date('updatedDate') ?? date('pubDate');
		if (modified) postModified.set(`/${locale}/posts/${file.replace(/\.mdx?$/, '')}/`, new Date(modified).toISOString());
	}
}

/**
 * A code block whose meta has `wrap` soft-wraps like an editor: break opportunities (`<wbr>`) go
 * after punctuation only, so a line never splits inside an identifier or number. `<wbr>` adds no
 * text, so the copied code is unchanged.
 * @type {NonNullable<import('astro').ShikiConfig['transformers']>[number]}
 */
const wrapAtPunctuation = {
	name: 'wrap-at-punctuation',
	pre(node) {
		if (/\bwrap\b/.test(this.options.meta?.__raw ?? '')) this.addClassToHast(node, 'code-wrap');
	},
	root(node) {
		if (!/\bwrap\b/.test(this.options.meta?.__raw ?? '')) return;
		/** @param {any} el */
		const visit = (el) => {
			if (!el.children) return;
			el.children = el.children.flatMap((/** @type {any} */ child) => {
				if (child.type !== 'text') {
					visit(child);
					return [child];
				}
				return child.value
					.split(/(?<=[;,{}()])/)
					.flatMap((/** @type {string} */ part, /** @type {number} */ i) =>
						i ? [{ type: 'element', tagName: 'wbr', properties: {}, children: [] }, { type: 'text', value: part }] : [{ type: 'text', value: part }],
					);
			});
		};
		visit(node);
	},
};

export default defineConfig({
	site: process.env.SITE_URL || 'http://localhost:4321',
	output: 'static',
	trailingSlash: 'ignore',
	integrations: [
		mdx(),
		react(),
		sitemap({
			i18n: { defaultLocale: 'zh', locales: { zh: 'zh-CN', en: 'en' } },
			// The root only sends visitors to their locale; it is not a page.
			filter: (page) => new URL(page).pathname !== '/',
			serialize: (item) => {
				const lastmod = postModified.get(new URL(item.url).pathname);
				return lastmod ? { ...item, lastmod } : item;
			},
		}),
	],
	markdown: {
		remarkPlugins: [[remarkMath, { singleDollarTextMath: false }]],
		rehypePlugins: [rehypeKatex, rehypeReferences, rehypeNoWidow],
		shikiConfig: {
			themes: { light: 'github-light', dark: 'github-dark' },
			defaultColor: false,
			transformers: [wrapAtPunctuation],
		},
	},
	vite: { plugins: [tailwindcss()] },
});
