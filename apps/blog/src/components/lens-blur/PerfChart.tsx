import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Figure, type Lang } from './Figure';

/** R = 40 px, 1260×2800, Adreno 825, GL_TIME_ELAPSED queries; median of 40 rounds. */
const data = [
	{ step: '初版：单遍大盒预滤波', stepEn: 'v1: one-pass large box prefilter', pre: 1.14, gather: 1.07, up: 0.31 },
	{ step: '金字塔预滤波 + x² 传递函数', stepEn: 'Pyramid prefilter + x² transfer', pre: 0.33, gather: 0.93, up: 0.53 },
	{ step: '常量偏移 + 4×4 块', stepEn: 'Constant offsets + 4×4 blocks', pre: 0.31, gather: 0.41, up: 0.51 },
	{ step: '精确布局（折算）', stepEn: 'Exact layout (normalised)', pre: 0.31, gather: 0.34, up: 0.51 },
	{ step: 'Dual Kawase（3 级）', stepEn: 'Dual Kawase (3 levels)', kawase: 1.2 },
].map((d) => ({ ...d, total: 'kawase' in d ? undefined : +((d.pre ?? 0) + (d.gather ?? 0) + (d.up ?? 0)).toFixed(2) }));

const config = {
	pre: { label: '预滤波', color: 'var(--series-gauss)' },
	gather: { label: '圆盘取样', color: 'var(--series-disc)' },
	up: { label: '放大', color: '#0d9488' },
	kawase: { label: 'Dual Kawase 全流程', color: 'var(--muted-foreground)' },
} satisfies ChartConfig;

const configEn = {
	pre: { label: 'Prefilter', color: 'var(--series-gauss)' },
	gather: { label: 'Disc gather', color: 'var(--series-disc)' },
	up: { label: 'Upscale', color: '#0d9488' },
	kawase: { label: 'Dual Kawase, end to end', color: 'var(--muted-foreground)' },
} satisfies ChartConfig;

export default function PerfChart({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						GPU time per stage at R = 40 px (ms), Adreno 825, 1260×2800, median of 40 rounds of GL_TIME_ELAPSED queries. Each row adds its change on top of the row above. The “exact layout” row is converted from the gather ÷ upscale ratio measured in the same run, at the GPU clock of the row without chromatic aberration. The dashed line is Dual Kawase, measured in the same run.
					</>
				) : (
				<>
					R = 40 px 时各阶段的 GPU 耗时（ms），Adreno 825，1260×2800，GL_TIME_ELAPSED 计时取 40 轮中位数。每一行的改动都在前一行的基础上叠加。“精确布局”一行由同轮测得的“取样 ÷
					放大”比值按无色差行的 GPU 频率折算。虚线为同轮测得的 Dual Kawase。
				</>
				)
			}
		>
			<ChartContainer config={en ? configEn : config} className="aspect-auto h-80 w-full">
				<BarChart data={data} layout="vertical" margin={{ left: 0, right: 40, top: 4 }} barCategoryGap={10}>
					<CartesianGrid horizontal={false} />
					<XAxis type="number" domain={[0, 2.8]} ticks={[0, 0.5, 1, 1.5, 2, 2.5]} tickFormatter={(v) => `${v}ms`} tickLine={false} axisLine={false} />
					<YAxis type="category" dataKey={en ? 'stepEn' : 'step'} width={en ? 196 : 168} tickLine={false} axisLine={false} />
					<ReferenceLine x={1.2} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
					<ChartTooltip cursor={false} content={<ChartTooltipContent />} />
					<Bar dataKey="pre" stackId="a" fill="var(--color-pre)" stroke="var(--card)" strokeWidth={2} radius={[4, 0, 0, 4]} />
					<Bar dataKey="gather" stackId="a" fill="var(--color-gather)" stroke="var(--card)" strokeWidth={2} />
					<Bar dataKey="up" stackId="a" fill="var(--color-up)" stroke="var(--card)" strokeWidth={2} radius={[0, 4, 4, 0]}>
						<LabelList dataKey="total" position="right" className="fill-foreground" fontSize={12} formatter={(v: unknown) => (v ? `${v}` : '')} />
					</Bar>
					<Bar dataKey="kawase" stackId="a" fill="var(--color-kawase)" stroke="var(--card)" strokeWidth={2} radius={4}>
						<LabelList dataKey="kawase" position="right" className="fill-foreground" fontSize={12} />
					</Bar>
					<ChartLegend content={<ChartLegendContent />} />
				</BarChart>
			</ChartContainer>
		</Figure>
	);
}
