import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Control, Figure, type Lang } from '@/components/lens-blur/Figure';
import { criticalRemaining, easeOutExpo, releaseOmega } from './motion';

const LAMBDA = (10 * Math.LN2) / 0.5;

export default function ReleaseFitChart({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	// How fast the hand was moving at release, as a multiple of the speed easeOutExpo itself starts with.
	const [k, setK] = useState(0);
	const u = k * LAMBDA;
	const w = releaseOmega(u);
	const data = useMemo(() => {
		const rows = [];
		for (let ms = 0; ms <= 500; ms += 5) {
			const t = ms / 1000;
			rows.push({ ms, expo: +easeOutExpo(t).toFixed(4), fit: +(1 - criticalRemaining(t, w, u)).toFixed(4) });
		}
		return rows;
	}, [u, w]);
	const config = {
		expo: { label: en ? 'The design curve (easeOutExpo, 500 ms)' : '设计稿的曲线（easeOutExpo，500ms）', color: 'var(--muted-foreground)' },
		fit: { label: en ? 'The spring that replaces it' : '替代它的弹簧', color: 'var(--series-disc)' },
	} satisfies ChartConfig;
	const speed = (v: number) =>
		v === 0 ? (en ? 'at rest' : '静止') : en ? `${v.toFixed(1)}× the curve’s own start` : `曲线自身起步速度的 ${v.toFixed(1)} 倍`;
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? 'How far each motion has got, over time. Let go of the window with the hand at rest and the spring is almost the designer’s curve: both are 95% there at about 0.2 s. Drag the slider to let go with a moving hand: the curve cannot change, while the spring leaves at the hand’s speed and still settles in about the same time.'
					: '两种运动随时间走完的比例。手停住再松开时，弹簧几乎就是设计稿的曲线：两者都在约 0.2 秒走完 95%。拖动滑块，让手在运动中松开：曲线不会变，弹簧则以手的速度出发，收尾的时间仍然差不多。'
			}
		>
			<div className="flex flex-col gap-5">
				<Control label={en ? 'Speed of the hand at release' : '松手时手的速度'} value={k} min={0} max={2} step={0.1} onChange={setK} format={speed} />
				<ChartContainer config={config} className="aspect-auto h-72 w-full">
					<LineChart data={data} margin={{ left: 0, right: 12, top: 8 }}>
						<CartesianGrid vertical={false} />
						<XAxis dataKey="ms" type="number" domain={[0, 500]} ticks={[0, 100, 200, 300, 400, 500]} tickFormatter={(v) => `${v}ms`} tickLine={false} axisLine={false} />
						<YAxis domain={[0, 1.05]} ticks={[0, 0.5, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tickLine={false} axisLine={false} width={40} />
						<ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => `${p?.[0]?.payload?.ms} ms`} />} />
						<Line dataKey="expo" stroke="var(--color-expo)" strokeWidth={2} dot={false} isAnimationActive={false} />
						<Line dataKey="fit" stroke="var(--color-fit)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
						<ChartLegend content={<ChartLegendContent />} />
					</LineChart>
				</ChartContainer>
			</div>
		</Figure>
	);
}
