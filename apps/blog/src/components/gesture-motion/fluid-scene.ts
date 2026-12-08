/**
 * The fluid-window demo's state: a home screen of icons and any number of window flights, each a
 * stack of rows whose rectangles (centre x / y, width, height) are their own critically damped
 * springs. Every input — a tap, a finger, a release — only retargets springs, so any of them can
 * interrupt any other at any moment without a jump in position or velocity.
 */
import { clamp, fitVelocity, lerp, Spring } from './motion';

export const ROWS = 24;
const COLS = 4;
const GRID_ROWS = 4;

/** iOS-like constants (simplified; see the post for where they come from). */
export const K = {
	openPos: 0.255,
	openSize: 0.288,
	closePos: 0.34,
	closeSize: 0.36,
	follow: 0.05,
	mOpen: 0.231,
	mClose: 0.45,
	homeResponse: 0.7,
	homeDamping: 0.88,
	homeBehind: 0.88,
	dimMax: 0.51,
};

export interface Rect {
	cx: number;
	cy: number;
	w: number;
	h: number;
}

export interface App {
	id: number;
	hue: number;
	glyph: string;
	slot: Rect;
}

type Mode = 'open' | 'close' | 'drag';

class Row {
	cx: Spring;
	cy: Spring;
	w: Spring;
	h: Spring;
	constructor(
		r: Rect,
		public v: number,
	) {
		this.cx = new Spring(r.cx);
		this.cy = new Spring(r.cy);
		this.w = new Spring(r.w);
		this.h = new Spring(r.h);
	}
}

export class Flight {
	rows: Row[] = [];
	mode: Mode = 'open';
	/** Where the finger holds the window, as a fraction of its rectangle, and the rectangle then. */
	grab: { ax: number; ay: number; w: number; h: number; t: number; x: number; y: number; moved: number } | null = null;
	samples: { t: number; x: number; y: number; w: number }[] = [];
	done = false;
	constructor(
		public app: App,
		from: Rect,
	) {
		for (let i = 0; i < ROWS; i++) this.rows.push(new Row(from, i / (ROWS - 1)));
	}

	/** The rectangle the rows agree on on average (hit testing, progress). */
	mean(t: number): Rect {
		const m = { cx: 0, cy: 0, w: 0, h: 0 };
		for (const r of this.rows) {
			m.cx += r.cx.at(t)[0];
			m.cy += r.cy.at(t)[0];
			m.w += r.w.at(t)[0];
			m.h += r.h.at(t)[0];
		}
		return { cx: m.cx / ROWS, cy: m.cy / ROWS, w: m.w / ROWS, h: m.h / ROWS };
	}
}

export class FluidScene {
	apps: App[] = [];
	flights: Flight[] = [];
	home: Spring;
	homeTarget = 1;
	screen: Rect;
	iconSize: number;
	/** Fired when the set of icons hidden under a flight changes (the home texture is redrawn). */
	onHiddenChange: () => void = () => {};
	lastRelease: { v: number; verdict: 'home' | 'app' } | null = null;

	constructor(
		public W: number,
		public H: number,
	) {
		this.screen = { cx: W / 2, cy: H / 2, w: W, h: H };
		this.home = new Spring(1, K.homeResponse, K.homeDamping);
		// Android's grid: four columns spanning nearly the whole width, icons about 1/6 of it.
		const pad = W * 0.06;
		const cell = (W - 2 * pad) / COLS;
		this.iconSize = cell * 0.76;
		const hues = [210, 140, 25, 280, 350, 190, 45, 100, 320, 0, 230, 160, 60, 300, 15, 260, 120, 200, 30, 340];
		const glyphs = '文图乐信邮历相钟天地书视音笔票车';
		let k = 0;
		for (let r = 0; r < GRID_ROWS; r++)
			for (let c = 0; c < COLS; c++)
				this.apps.push({ id: k, hue: hues[k], glyph: glyphs[k], slot: { cx: pad + cell * (c + 0.5), cy: H * 0.12 + cell * 1.25 * r, w: this.iconSize, h: this.iconSize } }), k++;
		for (let c = 0; c < COLS; c++)
			this.apps.push({ id: k, hue: hues[k], glyph: '话讯网设'[c], slot: { cx: pad + cell * (c + 0.5), cy: H - cell * 0.85, w: this.iconSize, h: this.iconSize } }), k++;
	}

	/** An icon's slot as drawn now: the icon layer is scaled about the screen centre. */
	slotNow(app: App, t: number): Rect {
		const s = this.home.at(t)[0];
		return { cx: this.W / 2 + (app.slot.cx - this.W / 2) * s, cy: this.H / 2 + (app.slot.cy - this.H / 2) * s, w: app.slot.w * s, h: app.slot.h * s };
	}

	hidden() {
		return new Set(this.flights.map((f) => f.app.id));
	}

	/** Distance of a row from the edge nearest the icon, 0..1. */
	private far(f: Flight, row: Row) {
		return f.app.slot.cy > this.H / 2 ? 1 - row.v : row.v;
	}

	private send(f: Flight, t: number, to: Rect, mode: 'open' | 'close') {
		f.mode = mode;
		for (const r of f.rows) {
			const d = this.far(f, r);
			if (mode === 'open') {
				// The icon's rows trail: the edge nearest the icon first follows the centre away.
				const k = lerp(1 + K.mOpen, 1 - K.mOpen, d);
				r.cx.retarget(t, to.cx, undefined, K.openPos * k);
				r.cy.retarget(t, to.cy, undefined, K.openPos * k);
				r.w.retarget(t, to.w, undefined, K.openSize * k);
				r.h.retarget(t, to.h, undefined, K.openSize * k);
			} else {
				// The icon's rows narrow sooner; the far rows keep the window's pace (capped at 1).
				const k = Math.min(1, lerp(1 - K.mClose, 1 + K.mClose, d));
				r.cx.retarget(t, to.cx, undefined, K.closePos * k);
				r.cy.retarget(t, to.cy, undefined, K.closePos);
				r.w.retarget(t, to.w, undefined, K.closeSize * k);
				r.h.retarget(t, to.h, undefined, K.closeSize);
			}
		}
		this.updateHome(t);
	}

	private updateHome(t: number) {
		const target = this.flights.some((f) => f.mode !== 'close') ? K.homeBehind : 1;
		if (target !== this.homeTarget) {
			this.homeTarget = target;
			this.home.retarget(t, target);
		}
	}

	/** Pointer down: grab the topmost window under it, else open (or reopen) the icon under it. */
	down(t: number, x: number, y: number): boolean {
		const app = this.apps.find((a) => {
			const s = this.slotNow(a, t);
			return Math.abs(x - s.cx) <= s.w * 0.65 && Math.abs(y - s.cy) <= s.h * 0.65;
		});
		for (let i = this.flights.length - 1; i >= 0; i--) {
			const f = this.flights[i];
			const m = f.mean(t);
			// A window flying home does not shield the icons under it: tapping another app's icon
			// launches that app, as a launcher does; only its own icon (or the window elsewhere) catches it.
			if (f.mode === 'close' && app && app !== f.app) continue;
			if (Math.abs(x - m.cx) <= m.w / 2 + 6 && Math.abs(y - m.cy) <= m.h / 2 + 6) {
				// Bring it to the front and hand its rows to the finger.
				this.flights.splice(i, 1);
				this.flights.push(f);
				f.mode = 'drag';
				this.grabFlight(f, t, x, y);
				return true;
			}
		}
		// A home gesture starts at the bottom edge wherever the window is: it takes the front window.
		const front = [...this.flights].reverse().find((f) => f.mode !== 'close');
		if (front && y > this.H * 0.9) {
			this.grabFlight(front, t, x, y);
			return true;
		}
		if (!app) return false;
		const f = new Flight(app, this.slotNow(app, t));
		this.flights.push(f);
		this.send(f, t, this.screen, 'open');
		this.onHiddenChange();
		return false;
	}

	private grabFlight(f: Flight, t: number, x: number, y: number) {
		const m = f.mean(t);
		f.mode = 'drag';
		f.grab = { ax: (x - (m.cx - m.w / 2)) / m.w, ay: (y - (m.cy - m.h / 2)) / m.h, w: m.w, h: m.h, t, x, y, moved: 0 };
		f.samples = [];
		this.move(t, x, y);
		this.updateHome(t);
	}

	/** The finger's rectangle: the window shrinks as it rises, the grabbed point stays under the finger. */
	move(t: number, x: number, y: number) {
		const f = this.flights[this.flights.length - 1];
		if (!f || f.mode !== 'drag' || !f.grab) return;
		const g = f.grab;
		g.moved = Math.max(g.moved, Math.hypot(x - g.x, y - g.y));
		const rise = clamp((this.H * 0.92 - y) / this.H, 0, 1);
		const s = lerp(1, 0.42, Math.pow(rise, 0.8)) * (g.w / this.W);
		const w = this.W * Math.max(s, 0.18);
		const h = (w * g.h) / g.w;
		const rect = { cx: x - (g.ax - 0.5) * w, cy: y - (g.ay - 0.5) * h, w, h };
		for (const r of f.rows) {
			r.cx.retarget(t, rect.cx, undefined, K.follow);
			r.cy.retarget(t, rect.cy, undefined, K.follow);
			r.w.retarget(t, rect.w, undefined, K.follow);
			r.h.retarget(t, rect.h, undefined, K.follow);
		}
	}

	/** Release: the verdict comes from the rendered window's velocity; the springs keep their own. */
	up(t: number) {
		const f = this.flights[this.flights.length - 1];
		if (!f || f.mode !== 'drag') return;
		const vy = fitVelocity(f.samples.map((s) => ({ t: s.t, x: s.y })));
		const vw = fitVelocity(f.samples.map((s) => ({ t: s.t, x: s.w })));
		const m = f.mean(t);
		const progress = 1 - m.w / this.W;
		// A tap on a flying window turns it back into the app.
		if (f.grab && f.grab.moved < 8 && t - f.grab.t < 0.25) {
			f.grab = null;
			this.lastRelease = { v: 0, verdict: 'app' };
			this.send(f, t, this.screen, 'open');
			return;
		}
		const home = vy < -250 || vw < -300 || (progress > 0.35 && vy < 150);
		this.lastRelease = { v: Math.round(Math.hypot(vy, fitVelocity(f.samples.map((s) => ({ t: s.t, x: s.x }))))), verdict: home ? 'home' : 'app' };
		f.grab = null;
		if (home) this.send(f, t, this.slotNow(f.app, t), 'close');
		else this.send(f, t, this.screen, 'open');
	}

	/** Per frame: closing flights chase their icon's slot as the home screen zooms; landed ones end. */
	step(t: number) {
		let changed = false;
		for (const f of this.flights) {
			const m = f.mean(t);
			if (f.mode === 'drag') f.samples.push({ t, x: m.cx, y: m.cy, w: m.w }), (f.samples = f.samples.filter((s) => s.t > t - 0.12));
			if (f.mode !== 'close') continue;
			const slot = this.slotNow(f.app, t);
			for (const r of f.rows) {
				if (Math.abs(r.cx.target - slot.cx) > 0.05) r.cx.retarget(t, slot.cx);
				if (Math.abs(r.cy.target - slot.cy) > 0.05) r.cy.retarget(t, slot.cy);
				if (Math.abs(r.w.target - slot.w) > 0.05) r.w.retarget(t, slot.w);
				if (Math.abs(r.h.target - slot.h) > 0.05) r.h.retarget(t, slot.h);
			}
			if (f.rows.every((r) => r.cx.settled(t, 0.4) && r.cy.settled(t, 0.4) && r.w.settled(t, 0.4) && r.h.settled(t, 0.4))) f.done = true;
		}
		const before = this.flights.length;
		this.flights = this.flights.filter((f) => !f.done);
		if (this.flights.length !== before) changed = true;
		this.updateHome(t);
		if (changed) this.onHiddenChange();
	}

	/** How much a flight hides the home screen: iOS dims by min(1, 1.25 p) closing, p^1.5 opening. */
	cover(f: Flight, t: number) {
		const m = f.mean(t);
		const p = clamp((m.w - this.iconSize) / (this.W - this.iconSize), 0, 1);
		return f.mode === 'open' ? Math.pow(p, 1.5) : Math.min(1, 1.25 * p);
	}

	/** Window alpha by size progress only (a flick toward an icon must not leave the app showing). */
	alpha(f: Flight, t: number) {
		const m = f.mean(t);
		const p = clamp((m.w - this.iconSize) / (this.W - this.iconSize), 0, 1);
		const x = clamp((p - 0.04) / 0.5, 0, 1);
		return x * x * (3 - 2 * x);
	}

	/** How far a flight's size is from its icon (0) to the screen (1). */
	sizeProgress(f: Flight, t: number) {
		const m = f.mean(t);
		return clamp((m.w - this.iconSize) / (this.W - this.iconSize), 0, 1);
	}

	/** Corner radius: the icon's circle at icon size, the screen's corner (40, FluidWindowDemo) at full size. */
	radius(f: Flight, t: number) {
		return lerp(this.iconSize / 2, 40, this.sizeProgress(f, t));
	}

	/** The strip of rows of a flight, top to bottom, sampled at time t. */
	rowsOf(f: Flight, t: number) {
		return f.rows.map((r) => {
			const cx = r.cx.at(t)[0];
			const cy = r.cy.at(t)[0];
			const w = Math.max(1, r.w.at(t)[0]);
			const h = Math.max(1, r.h.at(t)[0]);
			return { x0: cx - w / 2, x1: cx + w / 2, y: cy - h / 2 + r.v * h, v: r.v, aspect: h / w };
		});
	}

	busy(t: number) {
		return this.flights.length > 0 && !this.flights.every((f) => f.mode === 'open' && f.rows.every((r) => r.w.settled(t) && r.cy.settled(t))) || !this.home.settled(t, 0.001);
	}
}
