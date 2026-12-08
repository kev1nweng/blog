import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceArea, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Control, Figure, type Lang } from '@/components/lens-blur/Figure';
import { Spring } from './motion';

const FRAME = 1000 / 120;

/**
 * A 1000 px flight on a critically damped spring (response 0.3 s), sampled at 120 Hz with one stall.
 * Real time: the frame after the stall evaluates at the wall clock and jumps. Clamped: the motion
 * clock advances at most 2.5 frame intervals per frame, so the stall becomes a pause.
 */
export default function StallChart({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [stall, setStall] = useState(60);
	const data = useMemo(() => {
		const s = new Spring(0, 0.3, 1);
		s.retarget(0, 1000, 0);
		const rows: { ms: number; real?: number; clamped?: number }[] = [];
		let real = 0;
		let motion = 0;
		const stallAt = 80;
		while (real < 420) {
			const step = real >= stallAt && real < stallAt + FRAME ? stall : FRAME;
			real += step;
			motion += Math.min(step, 2.5 * FRAME);
			rows.push({ ms: +real.toFixed(1), real: Math.round(s.at(real / 1000)[0]), clamped: Math.round(s.at(motion / 1000)[0]) });
		}
		return rows;
	}, [stall]);
	const jump = useMemo(() => {
		let max = 0;
		for (let i = 1; i < data.length; i++) max = Math.max(max, (data[i].real ?? 0) - (data[i - 1].real ?? 0));
		return max;
	}, [data]);
	const config = {
		real: { label: en ? 'Evaluated at wall-clock time' : '按真实时间求值', color: 'var(--series-gauss)' },
		clamped: { label: en ? 'Motion clock, ≤ 2.5 frames per frame' : '运动时钟：每帧 ≤ 2.5 帧间隔', color: 'var(--series-disc)' },
	} satisfies ChartConfig;
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? `A 1000 px flight sampled at 120 Hz with one stalled frame (shaded). Evaluated at the wall clock, the next frame jumps ${jump} px; on a clamped motion clock the stall shows as a pause and the motion arrives a little later instead.`
					: `一段 1000px 的飞行，120Hz 采样，中间有一帧卡住（阴影）。按真实时间求值，下一帧一步跳 ${jump}px；用钳制过的运动时钟，卡顿只表现为一次停顿，代价是晚到一点点。`
			}
		>
			<div className="flex flex-col gap-5">
				<Control label={en ? 'Stall' : '卡顿时长'} value={stall} min={10} max={120} step={5} onChange={setStall} format={(v) => `${v} ms`} />
				<ChartContainer config={config} className="aspect-auto h-64 w-full">
					<LineChart data={data} margin={{ left: 0, right: 12, top: 8 }}>
						<CartesianGrid vertical={false} />
						<ReferenceArea x1={80} x2={80 + stall} fill="var(--muted-foreground)" fillOpacity={0.12} />
						<XAxis dataKey="ms" type="number" domain={[0, 420]} tickFormatter={(v) => `${v}ms`} tickLine={false} axisLine={false} />
						<YAxis domain={[0, 1000]} tickLine={false} axisLine={false} width={40} tickFormatter={(v) => `${v}`} />
						<ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => `${p?.[0]?.payload?.ms} ms`} />} />
						<Line dataKey="real" type="stepAfter" stroke="var(--color-real)" strokeWidth={2} dot={false} isAnimationActive={false} />
						<Line dataKey="clamped" type="stepAfter" stroke="var(--color-clamped)" strokeWidth={2} dot={false} isAnimationActive={false} />
						<ChartLegend content={<ChartLegendContent />} />
					</LineChart>
				</ChartContainer>
			</div>
		</Figure>
	);
}
