/** Static paths and feeds shared by every locale's route files. */
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { languageTag, localize, locales, t, topicName, type Locale } from '../i18n';
import { getPosts, getTopics, getTranslations, postSlug, postUrl } from './posts';

export async function postPaths(locale: Locale) {
	const posts = await getPosts(locale);
	return Promise.all(
		posts.map(async (post) => ({
			params: { slug: postSlug(post) },
			props: { post, translations: await getTranslations(post) },
		})),
	);
}

export async function topicPaths(locale: Locale) {
	const posts = await getPosts(locale);
	return Promise.all(
		getTopics(posts, locale).map(async (topic) => {
			const alternates: Partial<Record<Locale, string>> = {};
			for (const l of locales)
				if ((await getPosts(l)).some((post) => post.data.category === topic.name))
					alternates[l] = localize(`/topics/${topic.slug}/`, l);
			return {
				params: { slug: topic.slug },
				props: { locale, name: topic.name, alternates, posts: posts.filter((p) => p.data.category === topic.name) },
			};
		}),
	);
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
			categories: [topicName(post.data.category, locale)],
			link: postUrl(post),
		})),
	});
}
