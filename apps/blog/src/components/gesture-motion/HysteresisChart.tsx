import { useEffect, useMemo, useState } from 'react';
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

	const [ref, redraw] = useCanvas((g, w, h, _now, c) => {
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
		g.fillText(en ? 'below the dashed line: the hand has stopped' : '虚线以下：手停住了', 6, Y(THRESHOLD) + 14);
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
		lane(h - 62, result.raw, en ? 'each frame’s answer: has the hand stopped?' : '每一帧的判断：手停住了吗', c.b);
		lane(h - 30, result.acted, en ? 'what the home screen follows' : '桌面实际按哪个判断来变', c.a);
	}, () => false);
	// Same canvas, redrawn when a control changes (a new canvas element would never be drawn).
	useEffect(redraw, [result, band, redraw]);

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? 'A hand slowing down while it swipes up. If it stops, the system will open the list of recent apps, so the home screen fades its icons out; if it moves on, the icons stay. Near the line, the answer flips back and forth within a few frames, and every flip fades the icons out or in: flicker. Waiting before acting hides the flips but delays every real answer by as long as you wait; using two lines (stop below one, move again above the other) removes the flips without the delay.'
					: '一只在上滑中途减速的手。手停住，系统就会打开最近任务列表，于是桌面图标淡出；手继续走，图标留着。在那条线附近，判断几帧之内来回翻转，每翻一次图标就淡出或淡入一次，看起来就是闪。等一会儿再采用可以挡住翻转，但每一次真正的判断也都晚了同样的时间；改用两条线（低于下面一条才算停住，高于上面一条才算重新动起来），翻转消失，也没有额外的延迟。'
			}
		>
			<div className="flex flex-col gap-5">
				<div className="grid gap-5 sm:grid-cols-2">
					<Control label={en ? 'Wait before acting on a new answer' : '新的判断要保持多久才采用'} value={hold} min={0} max={300} step={10} onChange={setHold} format={(v) => `${v} ms`} />
					<div className="flex items-center justify-between gap-3 text-sm">
						<Label htmlFor="hy-band">{en ? 'Two lines: stop and go at different speeds' : '两条线：停住和重新动起来分开判断'}</Label>
						<Switch id="hy-band" checked={band} onCheckedChange={setBand} />
					</div>
				</div>
				<canvas ref={ref} className="h-64 w-full" />
				<div className="flex flex-wrap gap-2">
					<Badge variant={result.flips > 1 ? 'destructive' : 'secondary'} className="tabular-nums">
						{en ? 'Home screen switched' : '桌面来回切换'}: {result.flips}{en ? ' times' : ' 次'}
					</Badge>
					<Badge variant="outline" className="tabular-nums">
						{en ? 'First reacts to the stop at' : '第一次对“停住”做出反应'}: {result.firstPause ?? '—'} ms
					</Badge>
				</div>
			</div>
		</Figure>
	);
}
