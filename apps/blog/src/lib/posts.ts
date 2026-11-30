import { getCollection, type CollectionEntry } from 'astro:content';
import { defaultLocale, isLocale, localize, topicName, type Locale } from '../i18n';

export type Post = CollectionEntry<'blog'>;

/** The locale is the first path segment of the id. */
export function postLocale(post: Post): Locale {
	const first = post.id.split('/')[0];
	return isLocale(first) ? first : defaultLocale;
}

/** The id without its locale folder; translations share it. */
export function postSlug(post: Post): string {
	return isLocale(post.id.split('/')[0]) ? post.id.split('/').slice(1).join('/') : post.id;
}

export function postUrl(post: Post): string {
	return localize(`/posts/${postSlug(post)}/`, postLocale(post));
}

/** Published posts, newest first. Drafts show only in `astro dev`. */
export async function getAllPosts(): Promise<Post[]> {
	return (await getCollection('blog', (p) => import.meta.env.DEV || !p.data.draft)).sort(
		(a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
	);
}

export async function getPosts(locale: Locale): Promise<Post[]> {
	return (await getAllPosts()).filter((post) => postLocale(post) === locale);
}

/** Same-slug posts in other locales. */
export async function getTranslations(post: Post): Promise<Post[]> {
	return (await getAllPosts()).filter((p) => p.id !== post.id && postSlug(p) === postSlug(post));
}

/** Latin words at 220 per minute plus CJK characters at 400 per minute. */
export function readingTime(post: Post): number {
	const cjkRe = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
	const body = post.body ?? '';
	const cjk = body.match(cjkRe)?.length ?? 0;
	const words = body.replace(cjkRe, ' ').trim().split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.round(words / 220 + cjk / 400));
}

export function topicSlug(topic: string): string {
	return topic
		.toLowerCase()
		.trim()
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-+|-+$/g, '');
}

export function topicUrl(topic: string, locale: Locale): string {
	return localize(`/topics/${topicSlug(topic)}/`, locale);
}

export function getTopics(posts: Post[], locale: Locale) {
	const counts = new Map<string, number>();
	for (const post of posts) counts.set(post.data.category, (counts.get(post.data.category) ?? 0) + 1);
	return [...counts]
		.map(([name, count]) => ({ name, label: topicName(name, locale), slug: topicSlug(name), count }))
		.sort((a, b) => a.label.localeCompare(b.label, locale));
}
