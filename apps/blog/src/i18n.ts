/**
 * Locales and UI strings. Every locale is served under its own prefix (`/zh/...`, `/en/...`);
 * the root page only sends visitors to their preferred locale.
 */
export const locales = ['zh', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'zh';

export const languageTag: Record<Locale, string> = { zh: 'zh-CN', en: 'en' };
/** Short label of each locale in its own language, for the language switch. */
export const languageShort: Record<Locale, string> = { zh: '中', en: 'EN' };
export const languageName: Record<Locale, string> = { zh: '中文', en: 'English' };

export function isLocale(value: unknown): value is Locale {
	return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

export function localeFromUrl(url: URL): Locale {
	const first = url.pathname.split('/')[1];
	return isLocale(first) ? first : defaultLocale;
}

/** Prefix a root-relative path with the locale, e.g. `/tags/` -> `/zh/tags/`. */
export function localize(path: string, locale: Locale): string {
	return `/${locale}${path}`;
}

const strings = {
	zh: {
		siteTitle: '小翁同学丶',
		siteDescription: '好奇心驱动型人类。',
		/** Home page introduction. `{aldine}` and `{pine}` become links. */
		intro: '多伦多大学在读，全栈独立开发者，{aldine} 创始人。正在做 AI 代理工作区 {pine}。除此之外，从训练模型到写原生应用，从逆向蓝牙协议到做节奏游戏，觉得有意思就去做。这里记录我做过的东西，和弄明白的事。',
		posts: '文章',
		projects: '项目',
		stack: '技术栈',
		latest: '最近',
		viewSource: '源码',
		visitSite: '访问',
		tags: '标签',
		postsDescription: '小翁同学丶的全部文章：图形学、系统、机器学习与独立开发。',
		tagsDescription: '按标签浏览小翁同学丶的文章。',
		tagDescription: (tag: string) => `标记为「${tag}」的文章。`,
		postCount: (n: number) => `${n} 篇`,
		rss: 'RSS',
		search: '搜索',
		searchPlaceholder: '搜索文章…',
		searchEmpty: '没有找到相关文章',
		theme: '主题',
		light: '浅色',
		dark: '深色',
		system: '跟随系统',
		switchLanguage: 'Read in English',
		onThisPage: '本页目录',
		close: '关闭',
		backToTop: '回到顶部',
		newer: '较新',
		older: '较早',
		allPosts: '全部文章',
		noPosts: '还没有文章。',
		minRead: (n: number) => `${n} 分钟`,
		updated: (date: string) => `更新于 ${date}`,
		alsoIn: '也有英文版',
		notFound: '这个页面不存在',
		notFoundHint: '链接可能已经失效，或者页面被移走了。',
		backHome: '回到首页',
	},
	en: {
		/** The site keeps its Chinese name in every locale. */
		siteTitle: '小翁同学丶',
		siteDescription: 'Curiosity-driven.',
		/** Home page introduction. `{aldine}` and `{pine}` become links. */
		intro: 'Student at the University of Toronto, independent full-stack developer. I founded {aldine} and am building {pine}, an agentic workspace. Beyond that, from training models to native apps, from reverse-engineering Bluetooth to making rhythm games, if it looks interesting, I build it. This is where I write about what I make and what I figure out.',
		posts: 'Posts',
		projects: 'Projects',
		stack: 'Stack',
		latest: 'Latest',
		viewSource: 'Source',
		visitSite: 'Visit',
		tags: 'Tags',
		postsDescription: 'Every post on 小翁同学丶: graphics, systems, machine learning and independent development.',
		tagsDescription: 'Browse the posts on 小翁同学丶 by tag.',
		tagDescription: (tag: string) => `Posts tagged “${tag}”.`,
		postCount: (n: number) => (n === 1 ? '1 post' : `${n} posts`),
		rss: 'RSS',
		search: 'Search',
		searchPlaceholder: 'Search posts…',
		searchEmpty: 'No posts found',
		theme: 'Theme',
		light: 'Light',
		dark: 'Dark',
		system: 'System',
		switchLanguage: '中文阅读',
		onThisPage: 'On this page',
		close: 'Close',
		backToTop: 'Back to top',
		newer: 'Newer',
		older: 'Older',
		allPosts: 'All posts',
		noPosts: 'No posts yet.',
		minRead: (n: number) => `${n} min read`,
		updated: (date: string) => `Updated ${date}`,
		alsoIn: 'Also in Chinese',
		notFound: 'Page not found',
		notFoundHint: 'The link may be broken, or the page may have moved.',
		backHome: 'Back home',
	},
};

export type Strings = (typeof strings)['zh'];

export function t(locale: Locale): Strings {
	return strings[locale];
}

export function formatDate(date: Date, locale: Locale, style: 'full' | 'day' = 'full'): string {
	return date.toLocaleDateString(languageTag[locale], {
		year: style === 'full' ? 'numeric' : undefined,
		month: locale === 'zh' ? 'long' : 'short',
		day: 'numeric',
		timeZone: 'UTC',
	});
}
