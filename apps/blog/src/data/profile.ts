/**
 * What the home page shows about you: projects and stack. Text is per locale; names are not
 * translated. Edit freely — order here is display order.
 */
import type { Locale } from '@/i18n';

type Text = Record<Locale, string>;

export interface Project {
	name: string;
	description: Text;
	href: string;
	/** Extra link, e.g. a product page or live demo. */
	site?: string;
	stack: string[];
	/** A short fact worth showing, e.g. a star count. */
	note?: Text;
	/** Shown large, first in the grid. */
	featured?: boolean;
}

export const projects: Project[] = [
	{
		name: 'Pine',
		description: {
			zh: '致力于为所有人提供更多可能性的 AI 代理工作区。桌面端、远程控制和插件系统，全部自己从头写。',
			en: 'An agentic workspace dedicated to expanding possibilities for everyone. Desktop app, remote control and plugin system, built from scratch.',
		},
		href: 'https://github.com/aldinelabs/pine',
		site: 'https://aldine.cn/{locale}/pine',
		stack: ['TypeScript', 'Vue', 'Electron'],
		featured: true,
	},
	{
		name: 'Trutina',
		description: {
			zh: 'trutina-4b：一次前向传播就给出每个选项校准过的概率的类型化决策模型。',
			en: 'trutina-4b: a typed decision model with calibrated per-option probabilities in one forward pass.',
		},
		href: 'https://github.com/aldinelabs/trutina',
		site: 'https://aldine.cn/{locale}/trutina',
		stack: ['Python', 'PyTorch', 'MLX'],
	},
	{
		name: 'ReelSync',
		description: {
			zh: '随时随地和别人同步看视频、共享屏幕。无需注册，即点即用。',
			en: 'Watch videos in sync or share your screen with others. No signup required.',
		},
		href: 'https://github.com/kev1nweng/reel-sync',
		site: 'https://reel-sync.kev1nweng.space',
		stack: ['Vue', 'WebRTC'],
		note: { zh: '200+ Stars', en: '200+ stars' },
	},
	{
		name: 'Fidelis',
		description: {
			zh: 'macOS + Apple 芯片上的原生 LDAC 推流。用户态 A2DP，直连自带蓝牙，不用外接适配器。',
			en: 'Native LDAC streaming on macOS and Apple silicon. User-space A2DP over the built-in Bluetooth, no dongle.',
		},
		href: 'https://github.com/kev1nweng/Fidelis',
		stack: ['Swift', 'Objective-C'],
	},
	{
		name: 'sesame',
		description: {
			zh: '在 macOS 上导出微信聊天记录、朋友圈和收藏。密钥取自加密调用本身，微信更新也不会失效。',
			en: 'Export WeChat chat history, Moments and Favorites on macOS. Keys come from the crypto calls themselves, so updates do not break it.',
		},
		href: 'https://github.com/kev1nweng/sesame',
		stack: ['Rust'],
	},
	{
		name: 'NothingKit',
		description: {
			zh: '通过现代 Xposed 改进 Nothing OS 的 UI 和交互。',
			en: 'UI/UX improvements for Nothing OS, via modern Xposed.',
		},
		href: 'https://github.com/kev1nweng/NothingKit',
		stack: ['Kotlin', 'Compose', 'Xposed'],
	},
];

export const stack: { label: Text; items: string[] }[] = [
	{ label: { zh: '语言', en: 'Languages' }, items: ['TypeScript', 'Python', 'Swift', 'Rust', 'Kotlin'] },
	{ label: { zh: 'Web', en: 'Web' }, items: ['Vue', 'Pinia', 'Astro', 'Vite', 'Tailwind CSS', 'shadcn'] },
	{ label: { zh: '客户端', en: 'Apps' }, items: ['Electron', 'macOS', 'Android', 'Jetpack Compose', 'Capacitor'] },
	{ label: { zh: 'AI', en: 'AI' }, items: ['PyTorch', 'Transformers', 'MLX', 'AI SDK'] },
	{ label: { zh: '工具', en: 'Tooling' }, items: ['Bun', 'uv', 'Drizzle', 'Git'] },
];
