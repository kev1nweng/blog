import { useEffect, useId, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Figure, type Lang } from '@/components/lens-blur/Figure';

/** Mermaid's colour parser does not read oklch, so the site theme is mirrored here in hex. */
const THEMES = {
	light: {
		background: '#ffffff',
		primaryColor: '#f1f4f5',
		primaryTextColor: '#1b2124',
		primaryBorderColor: '#a9b4b8',
		secondaryColor: '#fdf1e1',
		tertiaryColor: '#e8effd',
		lineColor: '#6b777c',
		textColor: '#1b2124',
		noteBkgColor: '#fdf1e1',
		noteTextColor: '#1b2124',
		noteBorderColor: '#d97706',
		actorBkg: '#f1f4f5',
		actorBorder: '#a9b4b8',
		signalColor: '#3c4549',
		activationBkgColor: '#e8effd',
		activationBorderColor: '#2563eb',
		labelBoxBkgColor: '#f1f4f5',
		cScale0: '#e8effd',
		cScale1: '#fdf1e1',
		cScale2: '#e2f4f1',
		clusterBkg: '#f7f9f9',
		clusterBorder: '#d3dadd',
	},
	dark: {
		background: '#1f2629',
		primaryColor: '#2a3337',
		primaryTextColor: '#f6f8f8',
		primaryBorderColor: '#56646a',
		secondaryColor: '#3a2a12',
		tertiaryColor: '#18264a',
		lineColor: '#a3afb3',
		textColor: '#f6f8f8',
		noteBkgColor: '#3a2a12',
		noteTextColor: '#f6f8f8',
		noteBorderColor: '#d97706',
		actorBkg: '#2a3337',
		actorBorder: '#56646a',
		signalColor: '#d6dcde',
		activationBkgColor: '#18264a',
		activationBorderColor: '#3b82f6',
		labelBoxBkgColor: '#2a3337',
		cScale0: '#18264a',
		cScale1: '#3a2a12',
		cScale2: '#123a33',
		clusterBkg: '#232b2e',
		clusterBorder: '#3d4a50',
	},
};

const isDark = () => document.documentElement.classList.contains('dark');

/** A Mermaid diagram rendered on the client, redrawn when the site theme changes. */
export default function Mermaid({ chart, n, caption, lang = 'zh' }: { chart: string; n?: number; caption?: string; lang?: Lang }) {
	const id = 'm' + useId().replace(/[^a-zA-Z0-9]/g, '');
	const ref = useRef<HTMLDivElement>(null);
	const [dark, setDark] = useState<boolean | null>(null);
	const [svg, setSvg] = useState<string | null>(null);

	useEffect(() => {
		setDark(isDark());
		const mo = new MutationObserver(() => setDark(isDark()));
		mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		return () => mo.disconnect();
	}, []);

	useEffect(() => {
		if (dark === null) return;
		let cancelled = false;
		(async () => {
			const { default: mermaid } = await import('mermaid');
			mermaid.initialize({
				startOnLoad: false,
				theme: 'base',
				// The classic look: plain borders (the default 'neo' look strokes boxes with a gradient).
				look: 'classic',
				fontFamily: 'Inter Variable, Noto Serif SC Variable, sans-serif',
				themeVariables: { ...THEMES[dark ? 'dark' : 'light'], fontSize: '14px' },
				sequence: { mirrorActors: false, messageAlign: 'center', boxMargin: 8, noteMargin: 8 },
				flowchart: { curve: 'basis', padding: 12 },
			});
			const svgId = `${id}-${dark ? 'd' : 'l'}`;
			const { svg } = await mermaid.render(svgId, chart.trim());
			// Mermaid gives boxes and labels drop shadows and gradient borders; both go, whatever the look.
			const theme = THEMES[dark ? 'dark' : 'light'];
			const plain = svg.replaceAll(`url(#${svgId}-gradient)`, theme.primaryBorderColor).replace('</style>', `#${svgId} *{filter:none!important}</style>`);
			if (!cancelled) setSvg(plain);
		})().catch((e) => !cancelled && setSvg(`<pre class="text-destructive text-xs">${String(e)}</pre>`));
		return () => {
			cancelled = true;
		};
	}, [dark, chart, id]);

	return (
		<Figure n={n} lang={lang} caption={caption}>
			{svg ? (
				<div ref={ref} className="mermaid-figure overflow-x-auto [&_svg]:mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:max-w-full [&_svg]:min-w-[30rem]" dangerouslySetInnerHTML={{ __html: svg }} />
			) : (
				<Skeleton className="h-64 w-full rounded-xl" />
			)}
		</Figure>
	);
}
