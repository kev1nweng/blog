import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Control, Figure, type Lang, Tex } from './Figure';

const R = 16;
const SPOT = 3.5;
const BG = 0.12;

const expand = (y: number, b: number) => y / (1 - b * y);
const compress = (x: number, b: number) => x / (1 + b * x);

/**
 * A single street lamp (a saturated disc of radius SPOT on a dark background) blurred by a disc of
 * radius R, sampled along the line through its centre; returns the encoded output for three
 * pipelines: averaging the encoded values, averaging linear values, and linear + inverse tonemap.
 */
function scanline(b: number) {
	const xs = Array.from({ length: 81 }, (_, i) => -40 + i);
	// Fraction of the blur disc centred at x that covers the lamp, by supersampling the lamp.
	const cover = (x: number) => {
		let hit = 0;
		let all = 0;
		for (let u = -SPOT; u <= SPOT; u += 0.25)
			for (let v = -SPOT; v <= SPOT; v += 0.25) {
				if (u * u + v * v > SPOT * SPOT) continue;
				all++;
				if ((x - u) ** 2 + v * v <= R * R) hit++;
			}
		return (hit / all) * ((Math.PI * SPOT * SPOT) / (Math.PI * R * R));
	};
	return xs.map((x) => {
		const a = cover(x);
		const ySpot = 1;
		const yBg = BG * BG;
		const lin = a * ySpot + (1 - a) * yBg;
		const hdr = a * expand(ySpot, b) + (1 - a) * expand(yBg, b);
		return {
			x,
			encoded: a * 1 + (1 - a) * BG,
			linear: Math.sqrt(lin),
			hdr: Math.sqrt(compress(hdr, b)),
		};
	});
}

const lineConfig = {
	hdr: { label: '线性 + 逆色调映射', color: 'var(--series-disc)' },
	linear: { label: '仅线性化', color: 'var(--series-gauss)' },
	encoded: { label: '直接平均编码值', color: 'var(--muted-foreground)' },
} satisfies ChartConfig;

const lineConfigEn = {
	hdr: { label: 'Linear + inverse tone map', color: 'var(--series-disc)' },
	linear: { label: 'Linearised only', color: 'var(--series-gauss)' },
	encoded: { label: 'Encoded values averaged', color: 'var(--muted-foreground)' },
} satisfies ChartConfig;

const curveConfig = {
	x: { label: 'E(y)', color: 'var(--series-disc)' },
} satisfies ChartConfig;

export default function HighlightFigure({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [b, setB] = useState(0.6);
	const data = useMemo(() => scanline(b), [b]);
	const curve = useMemo(
		() =>
			Array.from({ length: 51 }, (_, i) => {
				const c = i / 50;
				return { c, x: expand(c * c, b) };
			}),
		[b],
	);
	const peak = Math.max(...data.map((d) => d.hdr));

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						Left: the expansion from a stored value <Tex>c</Tex> into the working space, <Tex>{'E(c) = c^2 / (1 - b\\,c^2)'}</Tex>; white maps to <Tex>{'1/(1-b)'}</Tex>. Right: a scanline through the centre of a saturated street lamp (radius {SPOT} px) after a disc blur of radius {R} px. Averaging encoded values dilutes the lamp’s brightness into a grey haze over the background; <Tex>{'\\gamma = 2'}</Tex> linearisation alone does a little better; only with the inverse tone map does the lamp carry enough weight to hold up a bright, flat-topped highlight against the background. Current peak {peak.toFixed(2)}.
					</>
				) : (
				<>
					左：存储值 <Tex>c</Tex> 到工作空间的展开 <Tex>{'E(c) = c^2 / (1 - b\\,c^2)'}</Tex>，白点被映射到 <Tex>{'1/(1-b)'}</Tex>。右：一盏饱和的路灯（半径 {SPOT}
					px）经半径 {R} px 的圆盘模糊后，过灯心的扫描线。直接平均编码值时灯的亮度被背景稀释成一团灰雾；只做 <Tex>{'\\gamma = 2'}</Tex>{' '}
					线性化稍好；加上逆色调映射，灯的亮度才足以在背景上撑起一个明亮的平顶光斑。当前峰值 {peak.toFixed(2)}。
				</>
				)
			}
		>
			<div className="flex flex-col gap-5">
				<div className="grid gap-6 md:grid-cols-[2fr_3fr]">
					<ChartContainer config={curveConfig} className="aspect-square w-full md:aspect-auto md:h-64">
						<LineChart data={curve} margin={{ left: 0, right: 8, top: 8 }}>
							<CartesianGrid vertical={false} />
							<XAxis dataKey="c" type="number" domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickLine={false} axisLine={false} />
							<YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} allowDataOverflow tickLine={false} axisLine={false} width={24} />
							<ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => `c = ${(p?.[0]?.payload?.c ?? 0).toFixed(2)}`} />} />
							<Line dataKey="x" type="monotone" stroke="var(--color-x)" strokeWidth={2} dot={false} isAnimationActive={false} />
						</LineChart>
					</ChartContainer>
					<ChartContainer config={en ? lineConfigEn : lineConfig} className="aspect-[4/3] w-full md:aspect-auto md:h-64">
						<LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
							<CartesianGrid vertical={false} />
							<XAxis dataKey="x" type="number" domain={[-40, 40]} ticks={[-32, -16, 0, 16, 32]} tickFormatter={(v) => `${v}px`} tickLine={false} axisLine={false} />
							<YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickLine={false} axisLine={false} width={32} />
							<ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => `x = ${p?.[0]?.payload?.x ?? 0} px`} />} />
							<Line dataKey="encoded" type="linear" stroke="var(--color-encoded)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
							<Line dataKey="linear" type="linear" stroke="var(--color-linear)" strokeWidth={2} dot={false} isAnimationActive={false} />
							<Line dataKey="hdr" type="linear" stroke="var(--color-hdr)" strokeWidth={2} dot={false} isAnimationActive={false} />
							<ChartLegend content={<ChartLegendContent />} />
						</LineChart>
					</ChartContainer>
				</div>
				<Control label={en ? <>Highlight boost <Tex>b</Tex></> : <>高光扩展系数 <Tex>b</Tex></>} value={b} min={0} max={0.9} step={0.05} onChange={setB} format={(v) => v.toFixed(2)} className="sm:max-w-xs" />
			</div>
		</Figure>
	);
}
