import { useEffect, useRef, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Figure, type Lang } from '@/components/lens-blur/Figure';
import { useCanvas } from './canvas';
import { drawHand } from './hand';
import { fitVelocity, releaseOmega, Spring } from './motion';

type Mode = 'locked' | 'tween' | 'spring';
const MODES: Mode[] = ['locked', 'tween', 'spring'];
const LABELS: Record<Mode, [string, string]> = {
	locked: ['① 固定时长的动画，播放时不理会触摸', '① Fixed-length animation that ignores touches while it plays'],
	tween: ['② 固定时长的动画，可以被抓住', '② Fixed-length animation that can be caught'],
	spring: ['③ 弹簧，从手的速度接着走', '③ A spring that carries on at the hand’s speed'],
};

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const LEFT = 0.15;
const RIGHT = 0.85;

/**
 * The hand, in seconds of the scene and fractions of the track (finger down or not). It pushes the
 * block right and lets go, then catches it in flight and throws it back.
 */
const FINGER: { t: number; x: number; down: boolean }[] = (() => {
	const out: { t: number; x: number; down: boolean }[] = [];
	for (let t = 0; t <= 0.3001; t += 0.01) out.push({ t, x: 0.15 + 0.3 * (t / 0.3) ** 2, down: t < 0.3 });
	for (let t = 0.55; t <= 0.8501; t += 0.01) out.push({ t, x: 0.7 - 0.28 * ((t - 0.55) / 0.3) ** 2, down: t < 0.85 });
	return out;
})();
const SCRIPT_END = 0.85;

type Event = { text: [string, string]; t: number; side?: number };

/** One lane: a block on a track, moved by the hand or by its animation. */
class Lane {
	x = LEFT;
	anim: null | { kind: 'tween'; from: number; to: number; t0: number } | { kind: 'spring'; s: Spring } = null;
	held: null | { dx: number } = null;
	samples: { t: number; x: number }[] = [];
	trail: { t: number; x: number }[] = [];
	event: Event | null = null;
	/** Where the hand touched, relative to the finger's script position, and where it lifted. */
	touchDx = 0;
	liftX = LEFT;
	constructor(public mode: Mode) {}

	at(t: number, fingerX: number) {
		if (this.held) return Math.min(0.95, Math.max(0.05, fingerX + this.held.dx));
		const a = this.anim;
		if (!a) return this.x;
		if (a.kind === 'tween') {
			const p = Math.min(1, (t - a.t0) / 0.35);
			if (p >= 1) {
				this.anim = null;
				this.x = a.to;
			}
			return a.from + (a.to - a.from) * easeInOutCubic(p);
		}
		const [x] = a.s.at(t);
		if (a.s.settled(t, 0.0003)) {
			this.anim = null;
			this.x = a.s.target;
		}
		return x;
	}
	press(t: number, fingerX: number, first: boolean) {
		this.touchDx = this.at(t, fingerX) - fingerX;
		if (this.anim && this.mode === 'locked') {
			this.event = { text: ['触摸被忽略', 'touch ignored'], t };
			return;
		}
		const x = this.at(t, fingerX);
		this.anim = null;
		this.held = { dx: x - fingerX };
		this.samples = [{ t, x }];
		if (!first) this.event = { text: ['抓住', 'caught'], t, side: 0 }; // it turns around here: above
	}
	move(t: number, fingerX: number) {
		if (this.held) this.samples.push({ t, x: this.at(t, fingerX) });
	}
	release(t: number, fingerX: number) {
		this.liftX = fingerX + this.touchDx;
		if (!this.held) return;
		const x = this.at(t, fingerX);
		const v = fitVelocity(this.samples);
		this.held = null;
		this.x = x;
		const to = v > 0 ? RIGHT : LEFT;
		if (this.mode === 'spring') {
			const left = to - x;
			const u = Math.abs(left) > 1e-4 ? Math.max(0, v / left) : 0;
			const sp = new Spring(x, (2 * Math.PI) / releaseOmega(u), 1);
			sp.set(t, x);
			sp.retarget(t, to, v);
			this.anim = { kind: 'spring', s: sp };
		} else this.anim = { kind: 'tween', from: x, to, t0: t };
		this.event = { text: ['松手', 'let go'], t };
	}
	get busy() {
		return !!this.anim || !!this.held;
	}
}

export default function ReleaseDemo({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const [slow, setSlow] = useState(true);
	const slowRef = useRef(slow);
	slowRef.current = slow;
	const visible = useRef(false);
	const sim = useRef({ lanes: MODES.map((m) => new Lane(m)), t: 0, last: 0, i: 0, down: false, idle: 0, press: 1 });

	const reset = () => {
		sim.current = { lanes: MODES.map((m) => new Lane(m)), t: 0, last: 0, i: 0, down: false, idle: 0, press: 1 };
	};

	const [ref, kick] = useCanvas((g, w, h, ms, c) => {
		const s = sim.current;
		const wall = ms / 1000;
		const dt = s.last ? Math.min(1 / 30, wall - s.last) : 0;
		s.last = wall;
		s.t += dt * (slowRef.current ? 0.35 : 1);
		const t = s.t;

		// The finger now, and its script events.
		let fingerX = FINGER[0].x;
		while (s.i < FINGER.length && FINGER[s.i].t <= t) {
			const k = FINGER[s.i];
			fingerX = k.x;
			for (const l of s.lanes) {
				if (k.down && !s.down) l.press(k.t, k.x, s.i === 0);
				else if (k.down) l.move(k.t, k.x);
				else if (s.down) l.move(k.t, k.x), l.release(k.t, k.x);
			}
			s.down = k.down;
			s.i++;
		}
		const a = FINGER[s.i - 1];
		const b = FINGER[s.i];
		if (a && b && a.down) {
			fingerX = a.x + ((b.x - a.x) * (t - a.t)) / (b.t - a.t);
			for (const l of s.lanes) l.move(t, fingerX);
		} else if (a) fingerX = a.x;
		// Between a lift and the next touch the hand moves over to where it will touch: the block.
		const hover = a && !a.down && b ? Math.min(1, (t - a.t) / ((b.t - a.t) * 0.8)) : 0;
		const glide = hover * hover * (3 - 2 * hover);
		// Pressed, the glove shrinks (pushed onto the glass); lifted, it grows back. Eased, in scene time.
		s.press += ((s.down ? 1 : 0) - s.press) * (1 - Math.exp(-dt * (slowRef.current ? 0.35 : 1) * 30));

		// Layout: three lanes, each a caption line and a track.
		const laneH = (h - 8) / 3;
		const x0 = 16;
		const x1 = w - 16;
		const X = (f: number) => x0 + (x1 - x0) * f;
		const size = Math.min(40, laneH * 0.5);
		g.font = '13px Inter Variable, system-ui, sans-serif';
		g.textBaseline = 'alphabetic';
		const unit = size / 18;
		const drawHandAt = (px: number, py: number) => drawHand(g, px - 0.2 * unit, py - 2 * unit * (1 - s.press), unit * (1.25 - 0.25 * s.press), 1 - s.press);
		const hands: [number, number][] = [];
		s.lanes.forEach((l, k) => {
			const top = 4 + k * laneH;
			const ty = top + laneH * 0.48;
			const x = l.at(t, fingerX);
			l.trail.push({ t, x });
			l.trail = l.trail.filter((p) => p.t > t - 0.3);
			g.fillStyle = c.fg;
			g.textAlign = 'start';
			g.fillText(LABELS[l.mode][en ? 1 : 0], x0, top + 16);
			// Track with its two ends.
			g.strokeStyle = c.border;
			g.lineWidth = 2;
			g.beginPath();
			g.moveTo(X(0.05), ty);
			g.lineTo(X(0.95), ty);
			g.stroke();
			for (const e of [LEFT, RIGHT]) {
				g.fillStyle = c.border;
				g.beginPath();
				g.arc(X(e), ty, 4, 0, Math.PI * 2);
				g.fill();
			}
			// Afterimages every 1/30 s of scene time: their spacing is the speed.
			let lastT = -1;
			for (const p of l.trail) {
				if (p.t - lastT < 1 / 30) continue;
				lastT = p.t;
				g.globalAlpha = 0.35 * (1 - (t - p.t) / 0.3);
				g.strokeStyle = l.held ? c.a : c.b;
				g.lineWidth = 1.5;
				g.beginPath();
				g.roundRect(X(p.x) - size / 2, ty - size / 2, size, size, size * 0.28);
				g.stroke();
			}
			g.globalAlpha = 1;
			g.fillStyle = l.held ? c.a : c.b;
			g.beginPath();
			g.roundRect(X(x) - size / 2, ty - size / 2, size, size, size * 0.28);
			g.fill();
			// The hand: on the block while it holds it, sliding over it when the touch is ignored.
			const handX = s.down ? (l.held ? x : fingerX + l.touchDx) : l.liftX + (x - l.liftX) * glide;
			hands.push([X(handX), ty]);
			// The latest event, next to the block for a moment.
			if (l.event && t - l.event.t < 0.25) {
				g.globalAlpha = 1 - (t - l.event.t) / 0.25;
				g.fillStyle = l.event.text[0] === '触摸被忽略' ? c.a : c.muted;
				// Beside the block, clear of the hand below it and of the trail behind it: on the side it was
				// heading when the event happened, or above it where that side runs off the track.
				l.event.side ??= x >= (l.trail[0]?.x ?? x) ? (X(x) < w * 0.8 ? 1 : 0) : X(x) > w * 0.2 ? -1 : 0;
				const side = l.event.side;
				g.textAlign = side > 0 ? 'left' : side < 0 ? 'right' : 'center';
				g.font = '12px Inter Variable, system-ui, sans-serif';
				g.fillText(l.event.text[en ? 1 : 0], X(x) + side * (size / 2 + 8), side ? ty + 4 : ty - size / 2 - 6);
				g.font = '13px Inter Variable, system-ui, sans-serif';
				g.globalAlpha = 1;
			}
		});

		// The hands last, over every lane.
		for (const [hx, hy] of hands) drawHandAt(hx, hy);

		// Loop: when the hand is done and every block has settled, start again after a pause.
		if (t > SCRIPT_END && s.lanes.every((l) => !l.busy)) {
			s.idle += dt;
			if (s.idle > 0.9) reset();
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
					? 'One scripted hand moves three blocks at once: it pushes each to the right and lets go, catches it on the way, and throws it back. The glove is the hand: small while it presses on the screen, larger while it is lifted. The faint outlines are where the block was over the last moments, so wide spacing means fast and tight spacing means slow. ① drops the catch: the animation is still playing; ② starts every animation from a standstill, so the block stalls at each release; ③ simply carries on at the speed the hand had.'
					: '同一只脚本化的手同时操作三个方块：把它推向右边、松手，在途中抓住，再扔回左边。手套是那只手：按在屏幕上时变小，抬起时变大。方块后面淡淡的轮廓是它刚才的位置，间隔大说明快，间隔小说明慢。① 抓不住，因为动画还在播；② 每次松手都从静止重新起步，于是方块在松手处顿一下；③ 直接按手当时的速度接着走。'
			}
		>
			<div className="flex flex-col gap-3">
				<div className="flex items-center gap-3">
					<Switch id="rel-slow" checked={slow} onCheckedChange={setSlow} />
					<Label htmlFor="rel-slow">{en ? 'Slow motion' : '慢放'}</Label>
				</div>
				<canvas ref={ref} className="h-80 w-full" />
			</div>
		</Figure>
	);
}
