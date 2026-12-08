import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Control, Figure, type Lang } from '@/components/lens-blur/Figure';
import { useCanvas } from './canvas';

/** A hand slowing near the recents threshold: speed over 1.6 s with tremor (deterministic). */
function hand() {
	const pts: { t: number; v: number }[] = [];
	let seed = 7;
	const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
	let noise = 0;
	for (let ms = 0; ms <= 1600; ms += 8) {
		const t = ms / 1000;
		noise = noise * 0.8 + rnd() * 0.09;
		const base = 1.4 * Math.exp(-t * 2.2) + 0.32 + 0.1 * Math.sin(t * 9);
		pts.push({ t, v: Math.max(0, base + noise) });
	}
	return pts;
}

const THRESHOLD = 0.5;

export default function HysteresisChart({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [hold, setHold] = useState(0);
	const [band, setBand] = useState(false);
	const pts = useMemo(hand, []);
	const result = useMemo(() => {
		// Raw verdict: paused when the speed is under the threshold (with a band: enter below θ − δ, leave above θ + δ).
		const raw: boolean[] = [];
		let paused = false;
		for (const p of pts) {
			if (band) paused = paused ? p.v < THRESHOLD + 0.12 : p.v < THRESHOLD - 0.12;
			else paused = p.v < THRESHOLD;
			raw.push(paused);
		}
		// Acted on only once the raw verdict has held for `hold` ms.
		const acted: boolean[] = [];
		let state = false;
		let since = 0;
		raw.forEach((r, i) => {
			if (i === 0 || r !== raw[i - 1]) since = pts[i].t;
			if (r !== state && (pts[i].t - since) * 1000 >= hold) state = r;
			acted.push(state);
		});
		const flips = acted.reduce((n, a, i) => n + (i && a !== acted[i - 1] ? 1 : 0), 0);
		const firstPause = acted.findIndex(Boolean);
		return { raw, acted, flips, firstPause: firstPause < 0 ? null : Math.round(pts[firstPause].t * 1000) };
	}, [pts, hold, band]);

	const [ref] = useCanvas((g, w, h, _now, c) => {
		const top = { x: 0, y: 6, w, h: h - 70 };
		const X = (t: number) => (t / 1.6) * w;
		const Y = (v: number) => top.y + top.h * (1 - v / 1.8);
		g.strokeStyle = c.border;
		g.strokeRect(0.5, top.y + 0.5, w - 1, top.h);
		// Threshold (and band).
		if (band) {
			g.fillStyle = c.border;
			g.fillRect(0, Y(THRESHOLD + 0.12), w, Y(THRESHOLD - 0.12) - Y(THRESHOLD + 0.12));
		}
		g.setLineDash([4, 4]);
		g.strokeStyle = c.muted;
		g.beginPath();
		g.moveTo(0, Y(THRESHOLD));
		g.lineTo(w, Y(THRESHOLD));
		g.stroke();
		g.setLineDash([]);
		g.strokeStyle = c.b;
		g.lineWidth = 1.5;
		g.beginPath();
		pts.forEach((p, i) => (i ? g.lineTo(X(p.t), Y(p.v)) : g.moveTo(X(p.t), Y(p.v))));
		g.stroke();
		g.fillStyle = c.muted;
		g.font = '11px Inter Variable, system-ui, sans-serif';
		g.fillText(en ? 'finger speed' : '手指速度', 6, top.y + 14);
		// Verdict lanes.
		const lane = (y: number, vals: boolean[], label: string, color: string) => {
			g.fillStyle = c.muted;
			g.fillText(label, 6, y + 11);
			for (let i = 0; i < vals.length - 1; i++) {
				if (!vals[i]) continue;
				g.fillStyle = color;
				g.fillRect(X(pts[i].t), y + 15, X(pts[i + 1].t) - X(pts[i].t) + 0.5, 10);
			}
			g.strokeStyle = c.border;
			g.strokeRect(0.5, y + 15.5, w - 1, 10);
		};
		lane(h - 62, result.raw, en ? 'raw verdict: recents' : '原始判定：多任务', c.b);
		lane(h - 30, result.acted, en ? 'acted on' : '实际生效', c.a);
	}, () => false);

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? 'A hand slowing down near the “pause → recents” threshold. Each flip of the verdict that is acted on fades the home screen’s icons and swaps the blur, so a raw threshold reads as flicker. A hold time removes the flicker but delays every true verdict by the same amount; a band on the input (enter and leave at different speeds) removes it without delay.'
					: '一只在“停顿 → 多任务”阈值附近减速的手。每次生效的判定翻转都会让桌面图标淡出、切换模糊方式，所以直接用阈值，看起来就是闪烁。持续时间能消掉闪烁，但每一次真正的判定也被同样地推迟；在输入侧加一个滞回带（进入和退出用不同的速度）则不带来延迟。'
			}
		>
			<div className="flex flex-col gap-5">
				<div className="grid gap-5 sm:grid-cols-2">
					<Control label={en ? 'Hold before acting' : '判定持续多久才生效'} value={hold} min={0} max={300} step={10} onChange={setHold} format={(v) => `${v} ms`} />
					<div className="flex items-center justify-between gap-3 text-sm">
						<Label htmlFor="hy-band">{en ? 'Band on the input (±0.12)' : '输入侧滞回带（±0.12）'}</Label>
						<Switch id="hy-band" checked={band} onCheckedChange={setBand} />
					</div>
				</div>
				<canvas ref={ref} className="h-64 w-full" key={`${hold}-${band}`} />
				<div className="flex flex-wrap gap-2">
					<Badge variant={result.flips > 1 ? 'destructive' : 'secondary'} className="tabular-nums">
						{en ? 'Flips acted on' : '生效的翻转'}: {result.flips}
					</Badge>
					<Badge variant="outline" className="tabular-nums">
						{en ? 'First recents verdict at' : '首次判为多任务'}: {result.firstPause ?? '—'} ms
					</Badge>
				</div>
			</div>
		</Figure>
	);
}
