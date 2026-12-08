import { useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Figure, type Lang } from '@/components/lens-blur/Figure';

type Strategy = 'immediate' | 'late' | 'together';
const FRAMES = [1, 2, 3, 4, 5, 6];
/** The hand-over is decided during frame 3. */
const DECIDE = 3;

/**
 * Which icon each composited frame shows, when a flying icon layer (composited directly) hands over
 * to the real icon in the app's view tree (its pixels reach the screen one frame after they are drawn).
 */
function screen(s: Strategy, f: number) {
	const viewShown = f >= DECIDE + 1; // drawn in frame 3, on screen from frame 4
	const layerHidden = s === 'immediate' ? f >= DECIDE : s === 'late' ? f >= DECIDE + 2 : f >= DECIDE + 1;
	return { layer: !layerHidden, view: viewShown };
}

export default function CommitTimeline({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [s, setS] = useState<Strategy>('immediate');
	const L = {
		immediate: [en ? 'Hide the layer now' : '立刻隐藏图层', en ? 'Frame 3 shows no icon: a one-frame hole.' : '第 3 帧两边都没有图标：闪缺一帧。'],
		late: [en ? 'Hide after the next frame' : '下一帧之后再隐藏', en ? 'Frame 4 shows both: a one-frame double (they are never pixel-identical).' : '第 4 帧两个图标同时在：重影一帧（两者从不逐像素一致）。'],
		together: [en ? 'Hide with the view’s frame' : '随视图的那一帧一起提交', en ? 'The hide rides in the same transaction as the frame that draws the icon: exactly one icon in every frame.' : '隐藏和画出真图标的那一帧放在同一个事务里：每一帧恰好一个图标。'],
	} as const;
	const W = 600;
	const col = (f: number) => 120 + (f - 1) * 80;
	const rowY = { view: 30, tx: 80, screen: 150 };
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? 'A flying icon (orange, its own compositor layer) hands over to the real icon (blue, drawn by the app and composited one frame after it is drawn). The hand-over is decided in frame 3. Changes that must appear together have to reach the compositor in the same transaction.'
					: '飞行中的图标（橙色，独立的合成层）交接给真图标（蓝色，由应用绘制，画完后一帧才被合成上屏）。交接在第 3 帧决定。必须同时出现的变化，要以同一个事务到达合成器。'
			}
		>
			<div className="flex flex-col gap-4">
				<ToggleGroup value={[s]} onValueChange={(v) => setS((v[0] as Strategy) ?? s)} variant="outline" size="sm" className="flex-wrap">
					{(Object.keys(L) as Strategy[]).map((k) => (
						<ToggleGroupItem key={k} value={k}>
							{L[k][0]}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				<svg viewBox={`0 0 ${W} 200`} className="w-full font-sans text-[11px]" role="img" aria-label={L[s][1]}>
					<g className="fill-muted-foreground">
						<text x={0} y={rowY.view + 4}>{en ? 'App draws' : '应用绘制'}</text>
						<text x={0} y={rowY.tx + 4}>{en ? 'Layer txn' : '图层事务'}</text>
						<text x={0} y={rowY.screen + 4}>{en ? 'On screen' : '屏幕上'}</text>
					</g>
					{FRAMES.map((f) => {
						const sc = screen(s, f);
						const hideAt = s === 'immediate' ? DECIDE : s === 'late' ? DECIDE + 2 : DECIDE + 1;
						const bad = (!sc.layer && !sc.view) || (sc.layer && sc.view);
						const x = col(f);
						return (
							<g key={f}>
								<text x={x} y={12} textAnchor="middle" className="fill-muted-foreground">
									{en ? `frame ${f}` : `第 ${f} 帧`}
								</text>
								<line x1={x - 40} x2={x - 40} y1={18} y2={190} className="stroke-border" />
								{f === DECIDE && (
									<rect x={x - 26} y={rowY.view - 12} width={52} height={24} rx={6} className="fill-[var(--series-gauss)]" opacity={0.85}>
										<title>draw</title>
									</rect>
								)}
								{f === DECIDE && (
									<text x={x} y={rowY.view + 4} textAnchor="middle" className="fill-white">
										{en ? 'icon' : '画图标'}
									</text>
								)}
								{f === hideAt && (
									<>
										<rect x={x - 26} y={rowY.tx - 12} width={52} height={24} rx={6} className="fill-[var(--series-disc)]" opacity={0.85} />
										<text x={x} y={rowY.tx + 4} textAnchor="middle" className="fill-white">
											{en ? 'hide' : '隐藏'}
										</text>
									</>
								)}
								<rect x={x - 28} y={rowY.screen - 26} width={56} height={52} rx={10} className={bad ? 'fill-destructive/15 stroke-destructive' : 'fill-muted stroke-border'} />
								{sc.view && <rect x={x - 13} y={rowY.screen - 13} width={26} height={26} rx={7} className="fill-[var(--series-gauss)]" />}
								{sc.layer && <rect x={x - 13 + (sc.view ? 4 : 0)} y={rowY.screen - 13 - (sc.view ? 4 : 0)} width={26} height={26} rx={13} className="fill-[var(--series-disc)]" opacity={sc.view ? 0.8 : 1} />}
							</g>
						);
					})}
					<path d={`M ${col(DECIDE)} ${rowY.view + 14} C ${col(DECIDE) + 30} ${rowY.view + 60}, ${col(DECIDE + 1) - 30} ${rowY.screen - 60}, ${col(DECIDE + 1)} ${rowY.screen - 30}`} className="fill-none stroke-[var(--series-gauss)]" strokeDasharray="3 3" />
				</svg>
				<p className="text-sm text-muted-foreground">{L[s][1]}</p>
			</div>
		</Figure>
	);
}
