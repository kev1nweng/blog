/**
 * Locales and UI strings. Every locale is served under its own prefix (`/zh/...`, `/en/...`);
 * the root page only sends visitors to their preferred locale.
 */
export const locales = ['zh', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'zh';

export const languageTag: Record<Locale, string> = { zh: 'zh-CN', en: 'en' };
export const languageName: Record<Locale, string> = { zh: '中文', en: 'English' };

export function isLocale(value: unknown): value is Locale {
	return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

export function localeFromUrl(url: URL): Locale {
	const first = url.pathname.split('/')[1];
	return isLocale(first) ? first : defaultLocale;
}

/** Prefix a root-relative path with the locale, e.g. `/posts/` -> `/zh/posts/`. */
export function localize(path: string, locale: Locale): string {
	return `/${locale}${path}`;
}

const strings = {
	zh: {
		siteTitle: 'Kevin 的博客',
		siteDescription: '个人博客。',
		home: '首页',
		topics: '分类',
		rssFeed: 'RSS 订阅',
		noPosts: '还没有文章',
		minRead: (n: number) => `${n} 分钟阅读`,
		updated: '更新于',
		topicDescription: (name: string) => `关于${name}的文章。`,
		notFound: '页面不存在',
		topicNames: { Notes: '随笔' } as Record<string, string>,
	},
	en: {
		siteTitle: "Kevin's Blog",
		siteDescription: 'A personal blog.',
		home: 'Home',
		topics: 'Topics',
		rssFeed: 'RSS feed',
		noPosts: 'No posts yet',
		minRead: (n: number) => `${n} min read`,
		updated: 'Updated',
		topicDescription: (name: string) => `Posts about ${name}.`,
		notFound: 'Page not found',
		topicNames: {} as Record<string, string>,
	},
};

export type Strings = (typeof strings)['zh'];

export function t(locale: Locale): Strings {
	return strings[locale];
}

/** Display name of a category; categories are keyed by their English name. */
export function topicName(name: string, locale: Locale): string {
	return strings[locale].topicNames[name] ?? name;
}

export function formatDate(date: Date, locale: Locale): string {
	return date.toLocaleDateString(languageTag[locale], {
		year: 'numeric',
		month: locale === 'zh' ? 'long' : 'short',
		day: 'numeric',
		timeZone: 'UTC',
	});
}
