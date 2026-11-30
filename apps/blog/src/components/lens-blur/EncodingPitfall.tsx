import { useState } from 'react';
import { Control, Figure, type Lang, Tex } from './Figure';

const B = 0.6;
const E = (c: number) => (c * c) / (1 - B * c * c);
const Einv = (x: number) => Math.sqrt(x / (1 + B * x));

function Swatch({ v, label, sub }: { v: number; label: string; sub?: string }) {
	const g = Math.round(v * 255);
	return (
		<div className="flex flex-col items-center gap-2">
			<div className="size-16 rounded-xl ring-1 ring-foreground/10 sm:size-20" style={{ background: `rgb(${g} ${g} ${g})` }} />
			<div className="text-center text-xs leading-snug">
				<div className="font-medium">{label}</div>
				<div className="font-mono text-muted-foreground tabular-nums">{sub ?? v.toFixed(3)}</div>
			</div>
		</div>
	);
}

export default function EncodingPitfall({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [a, setA] = useState(0.15);
	const [b, setB] = useState(0.95);
	const right = Einv((E(a) + E(b)) / 2);
	const wrong = (a + b) / 2;
	const loss = 1 - E(wrong) / ((E(a) + E(b)) / 2);

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						The average of two neighbouring texels <Tex>c_1, c_2</Tex> stored as 8-bit encoded values. Bilinear filtering averages in the encoded space before the shader expands, giving <Tex>{'E\\big(\\tfrac{c_1+c_2}{2}\\big)'}</Tex>{' '}
						instead of <Tex>{'\\tfrac{1}{2}\\big(E(c_1)+E(c_2)\\big)'}</Tex>. Since <Tex>E</Tex> is convex, Jensen’s inequality makes the former never larger than the latter, and the loss grows with contrast (here <Tex>b = 0.6</Tex>). When the taps are periodically misaligned with the texture by half a texel, odd and even columns lose different amounts, and the result is vertical stripes.
					</>
				) : (
				<>
					两个相邻纹素 <Tex>c_1, c_2</Tex>（以 8 位编码值存储）的平均。双线性过滤在编码空间里先求平均，着色器再展开，得到的是 <Tex>{'E\\big(\\tfrac{c_1+c_2}{2}\\big)'}</Tex>{' '}
					而非 <Tex>{'\\tfrac{1}{2}\\big(E(c_1)+E(c_2)\\big)'}</Tex>。<Tex>E</Tex> 是凸函数，由 Jensen 不等式，前者恒不大于后者，对比越强损失越大（此处 <Tex>b = 0.6</Tex>）。当取样点相对纹理有半纹素的周期性错位时，奇偶列的损失不同，就成了竖条纹。
				</>
				)
			}
		>
			<div className="flex flex-col gap-6">
				<div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
					<div className="flex gap-3">
						<Swatch v={a} label="c₁" />
						<Swatch v={b} label="c₂" />
					</div>
					<span className="text-2xl text-muted-foreground">→</span>
					<div className="flex gap-3">
						<Swatch v={right} label={en ? 'Expand, then average' : '先展开再平均'} />
						<Swatch v={wrong} label={en ? 'Bilinear: average first' : '双线性：先平均'} />
					</div>
				</div>
				<p className="text-center font-mono text-xs text-muted-foreground tabular-nums">{en ? 'Working-space brightness loss' : '工作空间亮度损失'} {(loss * 100).toFixed(1)}%</p>
				<div className="grid gap-x-8 gap-y-5 border-t pt-4 sm:grid-cols-2">
					<Control label={<>{en ? 'Texel' : '纹素'} <Tex>c_1</Tex></>} value={a} min={0} max={1} step={0.01} onChange={setA} format={(v) => v.toFixed(2)} />
					<Control label={<>{en ? 'Texel' : '纹素'} <Tex>c_2</Tex></>} value={b} min={0} max={1} step={0.01} onChange={setB} format={(v) => v.toFixed(2)} />
				</div>
			</div>
		</Figure>
	);
}
