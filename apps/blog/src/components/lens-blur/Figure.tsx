import katex from 'katex';
import type { ReactNode } from 'react';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { noWidow } from '@/lib/no-widow';

/** Language of a figure's labels and caption; the post passes `lang="en"` in its English version. */
export type Lang = 'zh' | 'en';

/** A numbered figure outside the prose styles, with a caption under it. */
export function Figure({ n, caption, children, className, lang = 'zh', bare = false }: { n?: number | string; caption?: ReactNode; children: ReactNode; className?: string; lang?: Lang; bare?: boolean }) {
	return (
		<figure className={cn('not-prose my-10 flex flex-col gap-3', className)}>
			{bare ? (
				// A figure that brings its own surfaces (no card behind it).
				children
			) : (
				<div className="overflow-hidden rounded-(--fig-r) bg-card p-(--fig-p) ring-1 [--fig-p:1rem] [--fig-r:1.5rem] sm:[--fig-p:1.5rem] sm:[--fig-r:2rem] ring-foreground/8 dark:ring-foreground/12">{children}</div>
			)}
			{caption && (
				<figcaption className="px-1 text-sm leading-relaxed text-pretty text-muted-foreground">
					{n !== undefined && <span className="font-medium text-foreground">{lang === 'en' ? `Figure ${n}. ` : `图 ${n}　`}</span>}
					{noWidow(caption)}
				</figcaption>
			)}
		</figure>
	);
}

/** A labelled slider with its value shown on the right. */
export function Control({
	label,
	value,
	min,
	max,
	step,
	onChange,
	format = (v) => String(v),
	className,
}: {
	label: ReactNode;
	value: number;
	min: number;
	max: number;
	step: number;
	onChange: (v: number) => void;
	format?: (v: number) => string;
	className?: string;
}) {
	return (
		<label className={cn('flex flex-col gap-2.5 text-sm', className)}>
			<span className="flex items-baseline justify-between gap-3">
				<span className="text-muted-foreground">{label}</span>
				<span className="font-mono text-xs tabular-nums">{format(value)}</span>
			</span>
			<Slider className="print:hidden" value={value} min={min} max={max} step={step} onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)} />
		</label>
	);
}

/** Series colours: the defocus disc amber, the Gaussian / Kawase reference blue (validated for CVD in both themes). */
export const SERIES = {
	disc: 'var(--series-disc)',
	gauss: 'var(--series-gauss)',
	muted: 'var(--muted-foreground)',
};

/** Inline (or display) KaTeX inside React figures, where MDX math does not reach. */
export function Tex({ children, display = false }: { children: string; display?: boolean }) {
	return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(children, { displayMode: display, throwOnError: false }) }} />;
}
