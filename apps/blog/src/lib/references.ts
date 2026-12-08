import type { Locale } from '@/i18n';

/** The reference list's heading (components/References.astro), also listed in the post's outline. */
export const referencesHeading: Record<Locale, { text: string; slug: string }> = {
	zh: { text: '参考文献', slug: '参考文献' },
	en: { text: 'References', slug: 'references' },
};

/** Whether a post's source uses the `<References>` component. */
export const hasReferences = (body: string | undefined) => /<References[\s>]/.test(body ?? '');
