import { useEffect, useRef } from 'react';
import { Figure, type Lang } from '@/components/lens-blur/Figure';
import { type Colors, useCanvas } from './canvas';
import { Spring } from './motion';

const LOOP = 2.2;
const FRAME = 1 / 60;

/** Writer A, the home screen's own animation: shrink to 0.88 from 0.3 s, over 0.6 s. */
const writerA = (t: number) => {
	const p = Math.min(1, Math.max(0, (t - 0.3) / 0.6));
	return 1 - 0.12 * (1 - Math.pow(1 - p, 3));
};
/** Writer B, left over from the previous transition: still holds the home screen near 0.97. */
const writerB = () => 0.97;

/** A small home screen: a card with a grid of round icons, scaled about its centre. */
function drawHome(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, scale: number, c: Colors) {
	const sw = w * scale;
	const sh = h * scale;
	g.fillStyle = c.mutedBg;
	g.beginPath();
	g.roundRect(cx - sw / 2, cy - sh / 2, sw, sh, 14 * scale);
	g.fill();
	g.fillStyle = c.muted;
	g.globalAlpha = 0.55;
	for (let r = 0; r < 4; r++)
		for (let k = 0; k < 4; k++) {
			const x = cx + (k - 1.5) * sw * 0.22;
			const y = cy - sh * 0.3 + r * sh * 0.17;
			g.beginPath();
			g.arc(x, y, sw * 0.07, 0, Math.PI * 2);
			g.fill();
		}
	g.globalAlpha = 1;
}

export default function WriterFight({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const visible = useRef(false);
	const sim = useRef({ t0: 0, frame: 0, fight: [] as number[], who: [] as ('A' | 'B')[], single: [] as number[], spring: new Spring(1, 0.35, 1) });

	const [ref, kick] = useCanvas((g, w, h, ms, c) => {
		const s = sim.current;
		const now = ms / 1000;
		if (!s.t0 || now - s.t0 > LOOP + 0.8) Object.assign(s, { t0: now, frame: 0, fight: [], who: [], single: [], spring: new Spring(1, 0.35, 1) });
		// Whole 60 Hz frames up to now.
		while (s.frame * FRAME <= Math.min(LOOP, now - s.t0)) {
			const t = s.frame * FRAME;
			// Two writers: both write every frame; whichever runs last is drawn, and that order is not fixed.
			const last = t < 0.3 ? 'B' : (s.frame * 7919) % 3 === 0 ? 'B' : s.frame % 2 ? 'A' : 'B';
			s.who.push(last);
			s.fight.push(last === 'A' ? writerA(t) : writerB());
			// One writer: the animation's intent outranks the leftover one and sets one spring's target.
			const target = t >= 0.3 ? 0.88 : 1;
			if (target !== s.spring.target) s.spring.retarget(t, target);
			s.single.push(s.spring.at(t)[0]);
			s.frame++;
		}
		const k = s.frame - 1;
		const half = w / 2;
		const panels: { x: number; title: string; values: number[]; color: (i: number) => string; note: string }[] = [
			{
				x: 0,
				title: en ? 'Two writers' : '两个写入者',
				values: s.fight,
				color: (i) => (s.who[i] === 'A' ? c.b : c.a),
				note: en ? 'jumps between two values every few frames' : '每隔一两帧在两个值之间跳',
			},
			{
				x: half,
				title: en ? 'One writer' : '一个写入者',
				values: s.single,
				color: () => c.c,
				note: en ? 'one smooth curve' : '一条平滑的曲线',
			},
		];
		g.font = '13px Inter Variable, system-ui, sans-serif';
		g.textBaseline = 'alphabetic';
		for (const p of panels) {
			const pw = half - 16;
			const left = p.x + 8;
			g.fillStyle = c.fg;
			g.textAlign = 'center';
			g.fillText(p.title, left + pw / 2, 16);
			// The home screen at this frame's scale.
			const cardH = Math.min(150, h * 0.48);
			drawHome(g, left + pw / 2, 30 + cardH / 2, cardH * 0.56, cardH, p.values[k] ?? 1, c);
			// The scale drawn in each frame, as a line over time.
			const box = { x: left + 8, y: 46 + cardH, w: pw - 16, h: h - 46 - cardH - 26 };
			const X = (i: number) => box.x + ((i * FRAME) / LOOP) * box.w;
			const Y = (v: number) => box.y + box.h * (1 - (v - 0.86) / 0.16);
			g.strokeStyle = c.border;
			g.lineWidth = 1;
			g.beginPath();
			g.moveTo(box.x, box.y + box.h + 0.5);
			g.lineTo(box.x + box.w, box.y + box.h + 0.5);
			g.stroke();
			g.lineWidth = 1.5;
			for (let i = 1; i < p.values.length; i++) {
				g.strokeStyle = p.color(i);
				g.beginPath();
				g.moveTo(X(i - 1), Y(p.values[i - 1]));
				g.lineTo(X(i), Y(p.values[i]));
				g.stroke();
			}
			g.fillStyle = c.muted;
			g.font = '12px Inter Variable, system-ui, sans-serif';
			g.fillText(p.note, left + pw / 2, h - 6);
			g.font = '13px Inter Variable, system-ui, sans-serif';
		}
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
				en
					? 'The home screen’s scale, with two writers and with one. Left: the home screen’s own animation shrinks it (blue), while a helper left over from the previous transition keeps setting it back near its old value (orange). Both write every frame and the screen shows whichever wrote last, so the picture flickers between the two. Right: both only say what they want, one place decides, and one spring moves the value.'
					: '桌面的缩放，分别由两个和一个写入者控制。左：桌面自己的动画在把它缩小（蓝色），上一次过渡残留下来的一段逻辑却还在不断把它设回原来的值附近（橙色）。两者每帧都写，屏幕显示的是最后写的那个，于是画面在两个值之间来回闪。右：两者都只说明自己想要什么，由一处决定，再由一根弹簧把值带过去。'
			}
		>
			<canvas ref={ref} className="h-80 w-full" />
		</Figure>
	);
}
