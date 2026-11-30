import { useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Control, Figure, type Lang, Tex } from './Figure';
import { discLayout, quadCoverage, spiral } from './disc';

type Mode = 'spiral' | 'quads' | 'blocks' | 'symmetry';

const MODES: { value: Mode; label: string }[] = [
	{ value: 'spiral', label: '稀疏螺旋' },
	{ value: 'quads', label: '稠密 2×2' },
	{ value: 'blocks', label: '+ 4×4 块' },
	{ value: 'symmetry', label: '8 重对称' },
];

const MODES_EN: { value: Mode; label: string }[] = [
	{ value: 'spiral', label: 'Sparse spiral' },
	{ value: 'quads', label: 'Dense 2×2' },
	{ value: 'blocks', label: '+ 4×4 blocks' },
	{ value: 'symmetry', label: '8-fold symmetry' },
];

const SPAN = 17;
const CA = 0.1;

export default function SamplingPattern({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [mode, setMode] = useState<Mode>('blocks');
	const [r, setR] = useState(10);
	const [ca, setCa] = useState(false);
	const k = mode === 'spiral' || mode === 'symmetry' ? 0 : ca ? CA : 0;
	const layout = useMemo(() => discLayout(r, k, mode === 'blocks'), [r, k, mode]);
	const dots = useMemo(() => spiral(r, 32), [r]);

	// SF variant: quads centred on the output texel, grouped by (min(|u|,|v|), max(|u|,|v|)).
	const sym = useMemo(() => {
		const H = r / 2 + 0.5;
		const quads: { u: number; v: number; w: number; g: string }[] = [];
		const m = Math.ceil(H) + 1;
		for (let v = -m; v <= m; v++)
			for (let u = -m; u <= m; u++) {
				const d = Math.hypot(u, v);
				const w = Math.min(1, Math.max(0, H - d));
				if (w > 0) quads.push({ u, v, w, g: [Math.abs(u), Math.abs(v)].sort((a, b) => a - b).join(',') });
			}
		const groups = [...new Set(quads.map((q) => q.g))];
		return { quads, groups };
	}, [r]);

	const count =
		en
			? mode === 'spiral'
				? '32 sparse taps'
				: mode === 'symmetry'
					? `${sym.quads.length} reads, ${sym.groups.length - 1} weight groups`
					: `${layout.taps.length} taps${layout.blocks ? ` (${layout.blocks} of them 4×4 blocks)` : ''}`
			: mode === 'spiral' ? `32 次稀疏取样` : mode === 'symmetry' ? `${sym.quads.length} 次读取，${sym.groups.length - 1} 组权重` : `${layout.taps.length} 次取样${layout.blocks ? `（其中 ${layout.blocks} 个 4×4 块）` : ''}`;

	// Disc centre: the corner shared by texels 0 and 1, i.e. (1, 1) in texel-corner coordinates.
	const C = mode === 'symmetry' ? 0 : 1;
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						Sampling layouts at the gather level. The grid is texels at 1/<Tex>f</Tex> resolution; the circle is the defocus disc of radius <Tex>r</Tex>. The 32 samples of the sparse spiral badly undersample the disc. The dense layout reads every texel inside the disc, one 2×2 quad (already averaged in HDR space) per read, shaded by its coverage weight; four quads fully inside the smallest disc merge into one 4×4 block, equivalent in exact arithmetic to reading them one by one (the block map adds one 8-bit quantisation, so rounding may differ). The last tab is the SurfaceFlinger version: quads of the same colour are at the same distance from the centre and share one weight.
					</>
				) : (
				<>
					聚集级上的采样布局，网格为 1/<Tex>f</Tex> 分辨率的纹素，圆为半径 <Tex>r</Tex> 的离焦圆盘。稀疏螺旋的 32 个样本相对盘面严重欠采样；稠密布局读取盘内每个纹素，每次读一个已在 HDR
					空间预平均的 2×2 子块，颜色深浅为覆盖率权重；被最小圆盘完全覆盖的四个子块可合并为一个 4×4 块，在实数运算下与逐子块读取等价（块图多一次 8 位量化，舍入可能不同）。最后一栏是 SurfaceFlinger 版本：同色子块到圆心距离相同，共享一个权重。
				</>
				)
			}
		>
			<div className="flex flex-col gap-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
						<TabsList>
							{(en ? MODES_EN : MODES).map((m) => (
								<TabsTrigger key={m.value} value={m.value}>
									{m.label}
								</TabsTrigger>
							))}
						</TabsList>
					</Tabs>
					<div className="flex items-center gap-2.5">
						<Switch id="sp-ca" checked={ca} onCheckedChange={setCa} disabled={mode === 'spiral' || mode === 'symmetry'} />
						<Label htmlFor="sp-ca" className="text-sm text-muted-foreground">
							{en ? 'CA' : '色差'} κ = {CA}
						</Label>
					</div>
				</div>

				<svg viewBox={`${-SPAN} ${-SPAN} ${2 * SPAN} ${2 * SPAN}`} className="mx-auto aspect-square w-full max-w-md" role="img" aria-label={count}>
					<defs>
						<pattern id="sp-grid" width="1" height="1" patternUnits="userSpaceOnUse">
							<path d="M1 0H0V1" fill="none" stroke="currentColor" strokeWidth="0.03" className="text-border" />
						</pattern>
					</defs>
					<rect x={-SPAN} y={-SPAN} width={2 * SPAN} height={2 * SPAN} fill="url(#sp-grid)" className="text-border" />

					{(mode === 'quads' || mode === 'blocks') &&
						layout.taps.map((t) => {
							const w = t.block ? 1 : quadCoverage(r, t.x, t.y) / 4;
							const size = t.block ? 4 : 2;
							return (
								<rect
									key={`${t.x},${t.y},${t.block}`}
									x={t.x + 0.06}
									y={t.y + 0.06}
									width={size - 0.12}
									height={size - 0.12}
									rx={0.25}
									fill={t.block ? 'var(--series-gauss)' : 'var(--series-disc)'}
									fillOpacity={t.block ? 0.35 : 0.12 + 0.7 * w}
									stroke={t.block ? 'var(--series-gauss)' : 'none'}
									strokeWidth={0.08}
								/>
							);
						})}

					{mode === 'symmetry' &&
						sym.quads.map((q) => {
							const gi = sym.groups.indexOf(q.g);
							return (
								<rect
									key={`${q.u},${q.v}`}
									x={2 * q.u - 1 + 0.08}
									y={2 * q.v - 1 + 0.08}
									width={1.84}
									height={1.84}
									rx={0.3}
									fill={gi % 2 ? 'var(--series-gauss)' : 'var(--series-disc)'}
									fillOpacity={0.15 + 0.6 * q.w}
								/>
							);
						})}

					{mode === 'spiral' &&
						dots.map(([x, y], i) => <circle key={i} cx={C + x} cy={C + y} r={0.32} fill="var(--series-disc)" />)}

					{(ca && mode !== 'spiral' && mode !== 'symmetry'
						? [
								[r * (1 + CA), 'var(--destructive)'],
								[r, 'currentColor'],
								[r * (1 - CA), 'var(--series-gauss)'],
							]
						: [[r, 'currentColor']]
					).map(([rr, color]) => (
						<circle key={String(rr)} cx={C} cy={C} r={rr as number} fill="none" stroke={color as string} strokeWidth={0.12} strokeDasharray={ca ? '0.5 0.3' : undefined} />
					))}
					<circle cx={C} cy={C} r={0.25} fill="currentColor" />
				</svg>

				<div className="flex flex-wrap items-end justify-between gap-4 border-t pt-4">
					<Control label={en ? <>Disc radius <Tex>r</Tex> (texels)</> : <>圆盘半径 <Tex>r</Tex>（纹素）</>} value={r} min={2} max={14} step={0.5} onChange={setR} className="w-full sm:max-w-xs" />
					<span className="font-mono text-xs text-muted-foreground tabular-nums">{count}</span>
				</div>
			</div>
		</Figure>
	);
}
