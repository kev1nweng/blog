import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Control, Figure, type Lang, Tex } from './Figure';

const R = 20;
const STEP = 0.5;
const XS = Array.from({ length: Math.round((2 * 1.6 * R) / STEP) + 1 }, (_, i) => -1.6 * R + i * STEP);

/** n-fold self-convolution of a box of half-width a, on the XS grid (unit area). */
function iteratedBox(n: number, a: number): number[] {
	const box = XS.map((x) => (Math.abs(x) <= a ? 1 : 0));
	const norm = (v: number[]) => {
		const s = v.reduce((p, c) => p + c, 0) * STEP;
		return v.map((c) => c / s);
	};
	let k = norm(box);
	for (let i = 1; i < n; i++) {
		const next = XS.map((_, xi) => {
			let s = 0;
			for (let j = 0; j < XS.length; j++) {
				const t = xi - j + (XS.length - 1) / 2;
				if (t >= 0 && t < XS.length && Number.isInteger(t)) s += k[j] * box[t];
			}
			return s;
		});
		k = norm(next);
	}
	return k;
}

const config = {
	disc: { label: '圆盘（离焦）', color: 'var(--series-disc)' },
	iter: { label: '小核迭代 n 次', color: 'var(--series-gauss)' },
	gauss: { label: '高斯极限', color: 'var(--muted-foreground)' },
} satisfies ChartConfig;

const configEn = {
	disc: { label: 'Disc (defocus)', color: 'var(--series-disc)' },
	iter: { label: 'Small kernel, n iterations', color: 'var(--series-gauss)' },
	gauss: { label: 'Gaussian limit', color: 'var(--muted-foreground)' },
} satisfies ChartConfig;

export default function KernelProfile({ n: figure, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [n, setN] = useState(2);
	const data = useMemo(() => {
		const sigma = R / 2;
		// Per-axis variance of n boxes of half-width a is n·a²/3; match it to the disc's R²/4.
		const a = R * Math.sqrt(3 / (4 * n));
		const k1 = iteratedBox(n, a);
		const c = k1[(XS.length - 1) / 2];
		const discH = 1 / (Math.PI * R * R);
		return XS.map((x, i) => ({
			x,
			// Cross-sections through 2-D kernels of unit volume, scaled so the disc's height is 1.
			disc: Math.abs(x) <= R ? 1 : 0,
			iter: (k1[i] * c) / discH,
			gauss: Math.exp((-x * x) / (2 * sigma * sigma)) / (2 * Math.PI * sigma * sigma) / discH,
		}));
	}, [n]);

	return (
		<Figure
			n={figure}
			lang={lang}
			caption={
				en ? (
					<>
						Cross-sections along the <Tex>x</Tex> axis of three 2D point spread functions, all with unit volume and the same second moment (<Tex>{'\\sigma = R/2'}</Tex>); the vertical axis is scaled so the disc has height 1. As the iteration count <Tex>n</Tex> grows, the convolution powers of a separable box kernel quickly approach a Gaussian: this is why Kawase-style methods that iterate a small kernel look “milky” at large radii. The disc kernel is flat-topped with a hard edge.
					</>
				) : (
				<>
					三种二维点扩散函数过 <Tex>x</Tex> 轴的截面，体积均归一化、二阶矩相同（<Tex>{'\\sigma = R/2'}</Tex>），纵轴以圆盘高度为 1。增大迭代次数 <Tex>n</Tex>，可分离盒式核的卷积幂迅速逼近高斯：这正是 Kawase 一类多次迭代小核的方法在大半径下呈现“奶白”质感的原因。圆盘核则是平顶、硬边的。
				</>
				)
			}
		>
			<div className="flex flex-col gap-5">
				<ChartContainer config={en ? configEn : config} className="aspect-[16/8] w-full">
					<LineChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
						<CartesianGrid vertical={false} />
						<XAxis
							dataKey="x"
							type="number"
							domain={[-1.6 * R, 1.6 * R]}
							ticks={[-R, -R / 2, 0, R / 2, R]}
							tickFormatter={(v) => (v === 0 ? '0' : `${v / R}R`)}
							tickLine={false}
							axisLine={false}
						/>
						<YAxis domain={[0, 2]} ticks={[0, 0.5, 1, 1.5, 2]} tickLine={false} axisLine={false} width={28} />
						<ChartTooltip
							content={<ChartTooltipContent labelFormatter={(_, p) => `x = ${((p?.[0]?.payload?.x ?? 0) / R).toFixed(2)} R`} />}
						/>
						<Line dataKey="gauss" type="monotone" stroke="var(--color-gauss)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
						<Line dataKey="iter" type="monotone" stroke="var(--color-iter)" strokeWidth={2} dot={false} isAnimationActive={false} />
						<Line dataKey="disc" type="stepAfter" stroke="var(--color-disc)" strokeWidth={2} dot={false} isAnimationActive={false} />
						<ChartLegend content={<ChartLegendContent />} />
					</LineChart>
				</ChartContainer>
				<Control label={en ? 'Iterations n' : '迭代次数 n'} value={n} min={1} max={8} step={1} onChange={setN} className="sm:max-w-xs" />
			</div>
		</Figure>
	);
}
