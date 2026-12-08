/** A scripted hand: keyframes of the finger, played on the demo's own clock. */
export interface Key {
	t: number;
	x: number;
	y: number;
	/** Finger on the glass from this key to the next. */
	down: boolean;
}

export type FingerEvent = { type: 'down' | 'move' | 'up'; x: number; y: number };

/** Builds keys from strokes: a tap, or a drag through points with times. */
export const tap = (t: number, x: number, y: number): Key[] => [
	{ t, x, y, down: true },
	{ t: t + 0.07, x, y, down: false },
];
export const drag = (pts: [number, number, number][]): Key[] => pts.map(([t, x, y], i) => ({ t, x, y, down: i < pts.length - 1 }));

/** Plays keys: call `step(t)` each frame; returns the events since the last call and the finger now. */
export class ScriptPlayer {
	private i = 0;
	private wasDown = false;
	constructor(private keys: Key[]) {
		this.keys = [...keys].sort((a, b) => a.t - b.t);
	}
	get done() {
		return this.i >= this.keys.length && !this.wasDown;
	}
	get end() {
		return this.keys.length ? this.keys[this.keys.length - 1].t : 0;
	}
	step(t: number): { events: FingerEvent[]; finger: { x: number; y: number; down: boolean } | null } {
		const events: FingerEvent[] = [];
		while (this.i < this.keys.length && this.keys[this.i].t <= t) {
			const k = this.keys[this.i];
			if (k.down && !this.wasDown) events.push({ type: 'down', x: k.x, y: k.y });
			else if (!k.down && this.wasDown) events.push({ type: 'move', x: k.x, y: k.y }, { type: 'up', x: k.x, y: k.y });
			else if (k.down) events.push({ type: 'move', x: k.x, y: k.y });
			this.wasDown = k.down;
			this.i++;
		}
		const a = this.keys[this.i - 1];
		const b = this.keys[this.i];
		if (a && a.down && b) {
			// Linear between keys, so a release carries the last segment's speed.
			const u = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
			const x = a.x + (b.x - a.x) * u;
			const y = a.y + (b.y - a.y) * u;
			events.push({ type: 'move', x, y });
			return { events, finger: { x, y, down: true } };
		}
		return { events, finger: a && a.down ? { x: a.x, y: a.y, down: true } : null };
	}
}
