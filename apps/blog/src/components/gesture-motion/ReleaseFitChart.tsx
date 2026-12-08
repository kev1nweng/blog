import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Control, Figure, Tex, type Lang } from '@/components/lens-blur/Figure';
import { criticalRemaining, easeOutExpo, releaseOmega } from './motion';

const LAMBDA = (10 * Math.LN2) / 0.5;

export default function ReleaseFitChart({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	// Release rate as a multiple of λ: 0 is a hand at rest, negative a hand moving away from the target.
	const [k, setK] = useState(0);
	const u = k * LAMBDA;
	const w = releaseOmega(u);
	const data = useMemo(() => {
		const rows = [];
		for (let ms = 0; ms <= 500; ms += 5) {
			const t = ms / 1000;
			rows.push({
				ms,
				expo: +easeOutExpo(t).toFixed(4),
				fit: +(1 - criticalRemaining(t, w, u)).toFixed(4),
				lag: +(1 - criticalRemaining(t, 2 * LAMBDA, u)).toFixed(4),
				settle: +(1 - criticalRemaining(t, 1.34 * LAMBDA, u)).toFixed(4),
			});
		}
		return rows;
	}, [u, w]);
	const config = {
		expo: { label: 'easeOutExpo 500ms', color: 'var(--muted-foreground)' },
		fit: { label: en ? 'Fitted: 95% at 216 ms' : '拟合：216ms 到 95%', color: 'var(--series-disc)' },
		lag: { label: en ? 'Equal total lag (ω = 2λ)' : '总滞后相等（ω = 2λ）', color: 'var(--series-gauss)' },
		settle: { label: en ? 'Equal settle (ω = 1.34λ)' : '收敛相等（ω = 1.34λ）', color: '#0d9488' },
	} satisfies ChartConfig;
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						Progress of a critically damped release spring against easeOutExpo, for a hand released at rate <Tex>{'u'}</Tex> (speed over the distance left; <Tex>{'\\lambda \\approx 13.9\\,\\mathrm{s^{-1}}'}</Tex> is easeOutExpo’s own). The kept fit solves <Tex>{'\\omega'}</Tex> so both are 95% there at 216 ms; faster hands than <Tex>{'\\lambda'}</Tex> keep <Tex>{'\\omega = u'}</Tex>. The two dashed fits were tried and dropped.
					</>
				) : (
					<>
						松手速率为 <Tex>{'u'}</Tex>（速度 ÷ 剩余距离；<Tex>{'\\lambda \\approx 13.9\\,\\mathrm{s^{-1}}'}</Tex> 是 easeOutExpo 自带的速率）时，临界阻尼松手弹簧与 easeOutExpo 的进度对比。保留的拟合解出 <Tex>{'\\omega'}</Tex>，让两者都在 216ms 到 95%；手比 <Tex>{'\\lambda'}</Tex> 快时取 <Tex>{'\\omega = u'}</Tex>。两条虚线是试过又放弃的拟合标准。
					</>
				)
			}
		>
			<div className="flex flex-col gap-5">
				<Control
					label={en ? 'Release rate u / λ' : '松手速率 u / λ'}
					value={k}
					min={-1}
					max={2}
					step={0.05}
					onChange={setK}
					format={(v) => `${v.toFixed(2)}　ω = ${(w / LAMBDA).toFixed(2)}λ`}
				/>
				<ChartContainer config={config} className="aspect-auto h-72 w-full">
					<LineChart data={data} margin={{ left: 0, right: 12, top: 8 }}>
						<CartesianGrid vertical={false} />
						<XAxis dataKey="ms" type="number" domain={[0, 500]} ticks={[0, 100, 200, 300, 400, 500]} tickFormatter={(v) => `${v}ms`} tickLine={false} axisLine={false} />
						<YAxis domain={[0, 1.05]} ticks={[0, 0.25, 0.5, 0.75, 0.95, 1]} tickLine={false} axisLine={false} width={36} />
						<ReferenceLine x={216} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
						<ReferenceLine y={0.95} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
						<ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => `${p?.[0]?.payload?.ms} ms`} />} />
						<Line dataKey="expo" stroke="var(--color-expo)" strokeWidth={2} dot={false} isAnimationActive={false} />
						<Line dataKey="lag" stroke="var(--color-lag)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
						<Line dataKey="settle" stroke="var(--color-settle)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
						<Line dataKey="fit" stroke="var(--color-fit)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
						<ChartLegend content={<ChartLegendContent />} />
					</LineChart>
				</ChartContainer>
			</div>
		</Figure>
	);
}
