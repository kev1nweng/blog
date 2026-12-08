import { useEffect, useRef, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Figure, type Lang } from '@/components/lens-blur/Figure';
import { useCanvas } from './canvas';
import { Spring } from './motion';

type Mode = 'fight' | 'single';
const LOOP = 2.4;
const FRAME = 1 / 60;

/** Writer A: the state animation, 1 → 0.88 from 0.3 s over 0.7 s. Writer B: a follower left over from the last transition. */
const writerA = (t: number) => {
	const p = Math.min(1, Math.max(0, (t - 0.3) / 0.7));
	return 1 - 0.12 * (1 - Math.pow(1 - p, 3));
};
const writerB = (t: number) => 0.97 - 0.02 * Math.sin(t * 2);

export default function WriterFight({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [mode, setMode] = useState<Mode>('fight');
	const modeRef = useRef(mode);
	modeRef.current = mode;
	const visible = useRef(false);
	const sim = useRef({ t0: 0, frames: [] as { t: number; v: number; who: 'A' | 'B' | 'P' }[], spring: new Spring(1, 0.1, 1), frame: 0 });

	const [ref, kick] = useCanvas((g, w, h, ms, c) => {
		const s = sim.current;
		const now = ms / 1000;
		if (!s.t0 || now - s.t0 > LOOP + 0.6) {
			s.t0 = now;
			s.frames = [];
			s.frame = 0;
			s.spring = new Spring(1, 0.1, 1);
		}
		// Simulate whole 60 Hz frames up to now.
		while (s.frame * FRAME <= Math.min(LOOP, now - s.t0)) {
			const t = s.frame * FRAME;
			if (modeRef.current === 'fight') {
				// Both write every frame; which runs last changes with callback order (here: every other frame).
				const last = s.frame % 2 ? 'A' : 'B';
				s.frames.push({ t, v: last === 'A' ? writerA(t) : writerB(t), who: last });
			} else {
				// One writer: A's intent (it outranks the stale follower) sets the target of one spring.
				const target = t >= 0.3 ? 0.88 : 1;
				if (target !== s.spring.target) s.spring.retarget(t, target, undefined, 0.25);
				s.frames.push({ t, v: s.spring.at(t)[0], who: 'P' });
			}
			s.frame++;
		}
		const cur = s.frames[s.frames.length - 1]?.v ?? 1;
		// The scaled card.
		const cw = Math.min(150, w * 0.32);
		const cx = cw / 2 + 8;
		const cy = h / 2;
		g.fillStyle = c.mutedBg;
		g.beginPath();
		g.roundRect(cx - (cw / 2) * cur, cy - (cw * 0.7) * cur, cw * cur, cw * 1.4 * cur, 16 * cur);
		g.fill();
		g.fillStyle = c.muted;
		g.font = '12px Inter Variable, system-ui, sans-serif';
		g.textAlign = 'center';
		g.fillText(`scale ${cur.toFixed(3)}`, cx, cy + cw * 0.7 + 22);
		g.textAlign = 'start';
		// Per-frame values.
		const box = { x: cw + 32, y: 8, w: w - cw - 40, h: h - 32 };
		g.strokeStyle = c.border;
		g.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
		const X = (t: number) => box.x + (t / LOOP) * box.w;
		const Y = (v: number) => box.y + box.h * (1 - (v - 0.85) / 0.17);
		// Frames in the order they reach the screen: two writers make a zig-zag.
		g.strokeStyle = c.muted;
		g.globalAlpha = 0.5;
		g.lineWidth = 1;
		g.beginPath();
		s.frames.forEach((f, i) => (i ? g.lineTo(X(f.t), Y(f.v)) : g.moveTo(X(f.t), Y(f.v))));
		g.stroke();
		g.globalAlpha = 1;
		for (const f of s.frames) {
			g.fillStyle = f.who === 'A' ? c.a : f.who === 'B' ? c.b : c.c;
			g.beginPath();
			g.arc(X(f.t), Y(f.v), 2.2, 0, Math.PI * 2);
			g.fill();
		}
		g.fillStyle = c.muted;
		g.fillText(en ? 'value drawn in each frame' : '每一帧实际画出的值', box.x + 6, box.y + 14);
		g.fillText('0', X(0) - 3, h - 8);
		g.fillText(`${LOOP}s`, X(LOOP) - 18, h - 8);
	}, () => visible.current);

	useEffect(() => {
		const io = new IntersectionObserver((es) => {
			visible.current = es.some((e) => e.isIntersecting);
			if (visible.current) kick();
		});
		io.observe(ref.current!);
		return () => io.disconnect();
	}, [kick, ref]);

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						One property, two writers. Orange is the state animation shrinking the home screen, blue a follower left over from the previous transition; both write every frame, and which one draws depends on callback order — the scale alternates frame by frame (a visible twitch). With a single writer, both only state intents; the highest-priority intent sets the target of one spring (green).
					</>
				) : (
					<>
						一个属性，两个写入者。橙色是让桌面缩小的状态动画，蓝色是上一次过渡残留的跟随者；两者每帧都写，最后画出哪个取决于回调顺序——缩放逐帧来回跳（肉眼看是抽搐）。改成单一写入者后，两者都只提交意图，优先级最高的意图决定唯一一根弹簧的目标（绿色）。
					</>
				)
			}
		>
			<div className="flex flex-col gap-4">
				<ToggleGroup
					value={[mode]}
					onValueChange={(v) => {
						setMode((v[0] as Mode) ?? mode);
						sim.current.t0 = 0;
						kick();
					}}
					variant="outline"
					size="sm"
				>
					<ToggleGroupItem value="fight">{en ? 'Two writers' : '两个写入者'}</ToggleGroupItem>
					<ToggleGroupItem value="single">{en ? 'One writer, intents' : '单一写入者 + 意图'}</ToggleGroupItem>
				</ToggleGroup>
				<canvas ref={ref} className="h-60 w-full" />
			</div>
		</Figure>
	);
}
