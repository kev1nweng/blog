import type { ReactNode } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Figure } from './Figure';

function DataTable({ head, rows, highlight }: { head: ReactNode[]; rows: ReactNode[][]; highlight?: number }) {
	return (
		<Table>
			<TableHeader>
				<TableRow>
					{head.map((h, i) => (
						<TableHead key={i} className={i ? 'text-right' : ''}>
							{h}
						</TableHead>
					))}
				</TableRow>
			</TableHeader>
			<TableBody>
				{rows.map((r, i) => (
					<TableRow key={i} className={i === highlight ? 'font-medium' : ''}>
						{r.map((c, j) => (
							<TableCell key={j} className={j ? 'text-right font-mono tabular-nums' : ''}>
								{c}
							</TableCell>
						))}
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}

/** The cost of axial chromatic aberration at R = 40, normalised by the upscale pass. */
export function CaTable({ n }: { n?: number }) {
	return (
		<Figure
			n={n}
			caption="R = 40 px 时色差强度 κ 对取样次数和耗时的影响。同一轮内 GPU 频率会漂移，因此以“取样 ÷ 放大”之比折算：放大一遍的工作量与 κ 无关，可作为时钟的代理。耗时随取样次数近似线性增长。"
		>
			<DataTable
				head={['色差 κ', '取样次数', '取样耗时（相对 κ = 0）']}
				rows={[
					['0', '76', '1.00×'],
					['0.05', '107', '≈ 1.40×'],
					['0.10', '113', '≈ 1.45×'],
					['0.20', '143', '≈ 1.90×'],
				]}
			/>
		</Figure>
	);
}

/** SurfaceFlinger pipelines, run with SF's own uniforms in a GLES benchmark. */
export function SfBenchTable({ n }: { n?: number }) {
	return (
		<Figure
			n={n}
			caption="在基准程序中以 SurfaceFlinger 的 uniform 完整执行原版与补丁版管线（全屏，Adreno 825，单位 ms）。SF 半径 102 对应通知栏完全展开、48 px 的圆盘。半径 51 一行的两个散焦模糊数字来自 GPU 频率不同的轮次，不宜直接比较。"
		>
			<DataTable
				head={['SF 模糊半径', 'Kawase V2（原版）', '循环取样', '对称展开', '展开 + 色差 0.1']}
				rows={[
					['102', '0.75', '1.75', '1.22', '1.35–1.47'],
					['51', '0.45', '≈ 0.60', '0.66', '—'],
				]}
			/>
		</Figure>
	);
}

function Stage({ title, sub, accent }: { title: string; sub: string; accent?: boolean }) {
	return (
		<div
			className={
				'flex min-w-0 flex-1 flex-col gap-1 rounded-2xl px-3 py-2.5 ring-1 ' +
				(accent ? 'bg-[color-mix(in_oklch,var(--series-disc)_12%,transparent)] ring-[color-mix(in_oklch,var(--series-disc)_45%,transparent)]' : 'bg-muted/60 ring-foreground/8')
			}
		>
			<span className="text-sm font-medium">{title}</span>
			<span className="text-xs leading-snug text-muted-foreground">{sub}</span>
		</div>
	);
}

function Row({ label, stages }: { label: string; stages: { title: string; sub: string; accent?: boolean }[] }) {
	return (
		<div className="flex flex-col gap-2">
			<span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
			<div className="flex flex-col gap-1.5 sm:flex-row sm:items-stretch">
				{stages.map((s, i) => (
					<div key={i} className="contents">
						{i > 0 && <span className="self-center text-muted-foreground max-sm:rotate-90">→</span>}
						<Stage {...s} />
					</div>
				))}
			</div>
		</div>
	);
}

/** Stock KawaseBlurDualFilterV2 versus the patched pipeline. */
export function SfPipeline({ n }: { n?: number }) {
	return (
		<Figure
			n={n}
			caption="SurfaceFlinger 中 KawaseBlurDualFilterV2 的固定管线（上）与补丁后的同一管线（下）。补丁不改变任何控制流：三段 SkSL 被原地替换，缩放表 kScales 全部改为 4、filterDepth 上限改为 1，使所有中间面都停留在 1/4 分辨率，原本的上采样着色器成为圆盘取样。橙色为新增的工作。"
		>
			<div className="flex flex-col gap-6">
				<Row
					label="原版 Kawase V2"
					stages={[
						{ title: '全分辨率 → 1/4', sub: '4 次双线性取样' },
						{ title: '降采样 ×≤3', sub: 'kScales {4, 8, 16, 32}' },
						{ title: '上采样', sub: '中心 + 7 点环，迭代趋近高斯' },
						{ title: '合成', sub: '放大并与原图交叉淡化' },
					]}
				/>
				<Row
					label="散焦模糊补丁"
					stages={[
						{ title: '全分辨率 → 1/4', sub: 'HDR 4×4 盒式平均', accent: true },
						{ title: '1/4 → 1/4', sub: '2×2 子块平均（HDR）', accent: true },
						{ title: '圆盘取样', sub: '8 重对称展开，含色差', accent: true },
						{ title: '合成', sub: '镜像平铺改为钳制' },
					]}
				/>
			</div>
		</Figure>
	);
}
