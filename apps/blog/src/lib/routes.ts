/** Static paths and feeds shared by every locale's route files. */
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { languageTag, t, type Locale } from '../i18n';
import { getPosts, getTags, getTranslations, postSlug, postUrl } from './posts';

export async function postPaths(locale: Locale) {
	const posts = await getPosts(locale);
	return Promise.all(
		posts.map(async (post, i) => ({
			params: { slug: postSlug(post) },
			props: {
				post,
				newer: posts[i - 1],
				older: posts[i + 1],
				translations: await getTranslations(post),
			},
		})),
	);
}

export async function tagPaths(locale: Locale) {
	const posts = await getPosts(locale);
	return getTags(posts).map((tag) => ({
		params: { slug: tag.slug },
		props: { locale, tag: tag.name, posts: posts.filter((p) => p.data.tags.includes(tag.name)) },
	}));
}

export async function feed(context: APIContext, locale: Locale) {
	const text = t(locale);
	return rss({
		title: text.siteTitle,
		description: text.siteDescription,
		site: context.site ?? 'http://localhost:4321',
		customData: `<language>${languageTag[locale]}</language>`,
		items: (await getPosts(locale)).map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.pubDate,
			categories: post.data.tags,
			link: postUrl(post),
		})),
	});
}
