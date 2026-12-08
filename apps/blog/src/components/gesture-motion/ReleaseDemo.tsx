import { useEffect, useRef, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Figure, type Lang } from '@/components/lens-blur/Figure';
import { plot, useCanvas } from './canvas';
import { fitVelocity, releaseOmega, Spring } from './motion';

type Mode = 'locked' | 'tween' | 'spring';

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/**
 * Scripted hand: (time s, x fraction, finger down), sampled every 8 ms. It accelerates right and lets
 * go at 0.26 s, catches the block at 0.42 s and throws it back, accelerating, letting go at 0.64 s.
 */
const SCRIPT: [number, number, boolean][] = (() => {
	const out: [number, number, boolean][] = [];
	for (let t = 0; t < 0.26; t += 0.008) out.push([t, 0.2 + 0.3 * (t / 0.26) ** 2, true]);
	out.push([0.26, 0.5, false]);
	for (let t = 0.42; t < 0.64; t += 0.008) out.push([t, 0.66 - 0.06 * ((t - 0.42) / 0.22) - 0.2 * ((t - 0.42) / 0.22) ** 2, true]);
	out.push([0.64, 0.4, false]);
	return out;
})();

export default function ReleaseDemo({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [mode, setMode] = useState<Mode>('spring');
	const st = useRef({
		x: 0.2,
		anim: null as null | { kind: 'tween'; from: number; to: number; t0: number } | { kind: 'spring'; s: Spring },
		finger: null as null | { dx: number; x: number },
		samples: [] as { t: number; x: number }[],
		hist: [] as { t: number; x: number; v: number; down: boolean }[],
		script: null as null | { t0: number; i: number },
		mode: 'spring' as Mode,
		width: 1,
		ignored: 0,
		moved: -Infinity,
	});
	st.current.mode = mode;
	const now = () => performance.now() / 1000;

	const position = (t: number) => {
		const s = st.current;
		if (s.finger) return s.finger.x;
		const a = s.anim;
		if (!a) return s.x;
		if (a.kind === 'tween') {
			const p = Math.min(1, (t - a.t0) / 0.35);
			if (p >= 1) {
				s.anim = null;
				s.x = a.to;
				return a.to;
			}
			return a.from + (a.to - a.from) * easeInOutCubic(p);
		}
		const [x] = a.s.at(t);
		if (a.s.settled(t, 0.0005)) {
			s.anim = null;
			s.x = a.s.target;
		}
		return x;
	};

	const press = (t: number, fx: number) => {
		const s = st.current;
		if (s.anim && s.mode === 'locked') {
			s.ignored = t;
			return false;
		}
		const x = position(t);
		s.anim = null;
		s.finger = { dx: x - fx, x };
		s.samples = [{ t, x }];
		return true;
	};
	const drag = (t: number, fx: number) => {
		const s = st.current;
		if (!s.finger) return;
		s.finger.x = Math.min(0.95, Math.max(0.05, fx + s.finger.dx));
		s.samples.push({ t, x: s.finger.x });
	};
	const release = (t: number) => {
		const s = st.current;
		if (!s.finger) return;
		const x = s.finger.x;
		const v = fitVelocity(s.samples);
		s.finger = null;
		const to = x + v * 0.15 > 0.5 ? 0.8 : 0.2;
		if (s.mode === 'spring') {
			const left = to - x;
			const u = Math.abs(left) > 1e-4 ? Math.max(0, v / left) : 0;
			const sp = new Spring(x, 1, 1);
			sp.response = (2 * Math.PI) / releaseOmega(u);
			sp.set(t, x);
			sp.retarget(t, to, v);
			s.anim = { kind: 'spring', s: sp };
		} else s.anim = { kind: 'tween', from: x, to, t0: t };
	};

	const busy = () => {
		const s = st.current;
		const t = now();
		return !!s.anim || !!s.finger || !!s.script || t - s.moved < 1.6 || t - s.ignored < 0.5;
	};

	const [ref, kick] = useCanvas((g, w, h, ms, c) => {
		const s = st.current;
		const t = ms / 1000;
		s.width = w;
		if (s.script) {
			const e = t - s.script.t0;
			while (s.script && s.script.i < SCRIPT.length && SCRIPT[s.script.i][0] <= e) {
				const [, x, down] = SCRIPT[s.script.i];
				const prev = s.script.i > 0 ? SCRIPT[s.script.i - 1] : null;
				if (down && (!prev || !prev[2])) press(t, x);
				else if (down) drag(t, x);
				else drag(t, x), release(t);
				s.script.i++;
			}
			// Interpolate the finger between script points.
			if (s.script && s.script.i < SCRIPT.length && s.finger) {
				const a = SCRIPT[s.script.i - 1];
				const b = SCRIPT[s.script.i];
				if (a && a[2]) drag(t, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0]));
			}
			if (s.script && s.script.i >= SCRIPT.length) s.script = null;
		}
		const x = position(t);
		const prev = s.hist[s.hist.length - 1];
		const v = prev && t > prev.t ? (x - prev.x) / (t - prev.t) : 0;
		s.hist.push({ t, x, v, down: !!s.finger });
		// The trace stays drawn until the last movement has scrolled off it.
		if (Math.abs(v) > 1e-4) s.moved = t;
		s.hist = s.hist.filter((p) => p.t > t - 1.6);

		// Track and card.
		const ty = 46;
		g.strokeStyle = c.border;
		g.lineWidth = 2;
		g.beginPath();
		g.moveTo(w * 0.1, ty);
		g.lineTo(w * 0.9, ty);
		g.stroke();
		for (const a of [0.2, 0.8]) {
			g.fillStyle = c.border;
			g.beginPath();
			g.arc(w * a, ty, 4, 0, Math.PI * 2);
			g.fill();
		}
		g.fillStyle = s.finger ? c.a : c.b;
		g.beginPath();
		g.roundRect(w * x - 26, ty - 26, 52, 52, 14);
		g.fill();
		if (s.finger) {
			g.fillStyle = 'rgba(127,127,127,0.4)';
			g.beginPath();
			g.arc(w * s.finger.x, ty + 8, 15, 0, Math.PI * 2);
			g.fill();
		}
		if (t - s.ignored < 0.5) {
			g.fillStyle = c.muted;
			g.font = '12px Inter Variable, system-ui, sans-serif';
			g.textAlign = 'center';
			g.fillText(en ? 'touch ignored: still animating' : '动画未结束，触摸被丢弃', w / 2, ty + 46);
			g.textAlign = 'start';
		}
		// Velocity trace (fractions of the track per second); orange while the finger holds it.
		const box = { x: 0, y: 100, w, h: h - 104 };
		const segs: { pts: { t: number; v: number }[]; color: string; width: number }[] = [];
		for (const p of s.hist) {
			const color = p.down ? c.a : c.b;
			const last = segs[segs.length - 1];
			if (!last || last.color !== color) segs.push({ pts: last ? [last.pts[last.pts.length - 1]] : [], color, width: 2 });
			segs[segs.length - 1].pts.push({ t: p.t, v: p.v });
		}
		plot(g, box, segs, { t0: t - 1.6, t1: t, v0: -4, v1: 4 }, c, en ? 'velocity (track widths / s)' : '速度（轨道宽度 / 秒）');
	}, busy);

	useEffect(() => {
		const el = ref.current!;
		// Play while on screen, and loop: once everything has settled, play again after a pause.
		let visible = false;
		let started = false;
		let idleSince: number | null = null;
		const io = new IntersectionObserver((es) => {
			visible = es.some((e) => e.isIntersecting);
			if (visible && !started) (started = true), replay();
		});
		io.observe(el);
		const loop = window.setInterval(() => {
			if (!visible || busy()) return void (idleSince = null);
			idleSince ??= performance.now();
			if (performance.now() - idleSince > 400) (idleSince = null), replay();
		}, 200);
		return () => {
			io.disconnect();
			clearInterval(loop);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const replay = () => {
		const s = st.current;
		s.anim = null;
		s.finger = null;
		s.x = 0.2;
		s.hist = [];
		s.moved = now();
		s.script = { t0: now(), i: 0 };
		kick();
	};

	const labels: Record<Mode, [string, string]> = {
		locked: ['定长曲线，动画中不收触摸', 'Fixed curve, input locked'],
		tween: ['定长曲线，可抓住', 'Fixed curve, catchable'],
		spring: ['弹簧，继承速度', 'Spring, keeps velocity'],
	};

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? 'A scripted hand throws the block right, catches it in flight and throws it back (the grey dot is the finger). Below, its velocity over the last 1.6 s: orange while held, blue while animating. A fixed curve restarts from zero speed at every release (a notch in the trace) and, if input is locked, drops the catch; the spring starts from the hand’s speed, and catching it is just another target.'
					: '脚本模拟的手（灰点）把方块甩向右端，在飞行中抓住，再扔回左边。下方是最近 1.6 秒的速度：橙色为手指按住，蓝色为动画。定长曲线每次松手都从零速重新起步（曲线上的缺口），锁输入时还会丢掉“抓住”；弹簧从手的速度起步，抓住它只是换了一个目标。'
			}
		>
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<ToggleGroup
						value={[mode]}
						onValueChange={(v) => {
							const m = (v[0] ?? mode) as Mode;
							setMode(m);
							st.current.mode = m;
							replay();
						}}
						variant="outline"
						size="sm"
					>
						{(Object.keys(labels) as Mode[]).map((m) => (
							<ToggleGroupItem key={m} value={m}>
								{labels[m][en ? 1 : 0]}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				</div>
				<canvas ref={ref} className="h-64 w-full" />
			</div>
		</Figure>
	);
}
