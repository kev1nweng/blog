// @ts-check
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';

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
		},
	},
	vite: { plugins: [tailwindcss()] },
});
