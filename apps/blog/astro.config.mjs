// @ts-check
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';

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
		}),
	],
	markdown: {
		remarkPlugins: [[remarkMath, { singleDollarTextMath: false }]],
		rehypePlugins: [rehypeKatex],
		shikiConfig: {
			themes: { light: 'github-light', dark: 'github-dark' },
			defaultColor: false,
			transformers: [wrapAtPunctuation],
		},
	},
	vite: { plugins: [tailwindcss()] },
});
