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
		real: { label: en ? 'Follows the real clock' : '跟着真实时间走', color: 'var(--series-gauss)' },
		clamped: { label: en ? 'Its own clock, at most 2.5 frames per frame' : '自己的时钟：每帧最多走 2.5 帧', color: 'var(--series-disc)' },
	} satisfies ChartConfig;
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? `Position of a window during a 1000 px flight, sampled at 120 Hz, with one stall of the main thread (shaded). Evaluated at real time, the animation makes up the whole displacement of the stall in the next frame, a jump of ${jump} px. On a motion clock that advances at most 2.5 frame intervals per frame, the stall appears as a pause and the animation arrives later by the time withheld.`
					: `窗口在一次 1000 px 的飞行中的位置，以 120 Hz 采样，其间主线程停顿一次（阴影）。按真实时间求值的动画在停顿后的一帧补齐全部位移，跳跃 ${jump} px。运动时钟每帧至多前进 2.5 个帧间隔时，停顿表现为一次暂停，动画整体推迟被扣下的时间。`
			}
		>
			<div className="flex flex-col gap-5">
				<Control label={en ? 'How long the device freezes' : '设备卡住多久'} value={stall} min={10} max={120} step={5} onChange={setStall} format={(v) => `${v} ms`} />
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
