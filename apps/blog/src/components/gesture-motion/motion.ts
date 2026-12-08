/**
 * The motion math the post's demos share: closed-form critically damped springs (evaluable at any t,
 * retargetable with position and velocity kept), iOS-style response / damping springs, and the
 * release spring fitted to easeOutExpo.
 */

/** ω of a spring with the given response (s): the period of the undamped oscillation. */
export const omegaOf = (response: number) => (2 * Math.PI) / response;

/** One axis of a spring: state at its start, evaluable at any time since. */
export class Spring {
	/** Offset from the target and velocity when this segment started. */
	private x0 = 0;
	private v0 = 0;
	private t0 = 0;
	target = 0;

	constructor(
		public value: number,
		public response = 0.3,
		public damping = 1,
	) {
		this.target = value;
	}

	/** Position and velocity at time t (s, same clock as `retarget`). */
	at(t: number): [number, number] {
		const dt = Math.max(0, t - this.t0);
		const w = omegaOf(this.response);
		const z = this.damping;
		const x0 = this.x0;
		const v0 = this.v0;
		if (z >= 0.9999) {
			const e = Math.exp(-w * dt);
			const b = v0 + w * x0;
			return [this.target + (x0 + b * dt) * e, (b - w * (x0 + b * dt)) * e];
		}
		const wd = w * Math.sqrt(1 - z * z);
		const e = Math.exp(-z * w * dt);
		const c = Math.cos(wd * dt);
		const s = Math.sin(wd * dt);
		const b = (v0 + z * w * x0) / wd;
		const x = e * (x0 * c + b * s);
		const v = e * (-x0 * wd * s + b * wd * c) - z * w * x;
		return [this.target + x, v];
	}

	/** New target from time t, keeping the position and velocity the spring has then. */
	retarget(t: number, target: number, velocity?: number, response?: number) {
		const [x, v] = this.at(t);
		this.t0 = t;
		this.x0 = x - target;
		this.v0 = velocity ?? v;
		this.target = target;
		if (response !== undefined) this.response = response;
	}

	/** Jump to a value at rest (a finger's direct manipulation). */
	set(t: number, value: number, velocity = 0) {
		this.t0 = t;
		this.target = value;
		this.x0 = 0;
		this.v0 = velocity;
	}

	settled(t: number, eps = 0.5) {
		const [x, v] = this.at(t);
		return Math.abs(x - this.target) < eps && Math.abs(v) < eps * 10;
	}
}

/** easeOutExpo over duration T: 1 − 2^(−10 t / T). */
export const easeOutExpo = (t: number, T = 0.5) => (t >= T ? 1 : 1 - Math.pow(2, (-10 * t) / T));

/** Remaining fraction of a critically damped spring released at rate u (1/s) toward its target. */
export const criticalRemaining = (t: number, w: number, u: number) => (1 + (w - u) * t) * Math.exp(-w * t);

/**
 * ω of the release spring: critically damped, released at rate u (speed / distance left), 95% of the
 * way when easeOutExpo over 0.5 s is (216 ms). easeOutExpo's own tail e^(−λt) is the critically damped
 * case with initial rate λ, so a hand that releases faster than λ keeps ω = u (any lower would overshoot).
 */
export function releaseOmega(u: number, T = 0.5) {
	const lambda = (10 * Math.LN2) / T;
	if (u >= lambda) return u;
	const t95 = (T * Math.log2(20)) / 10;
	let w = 1.58 * lambda;
	for (let i = 0; i < 30; i++) {
		const f = criticalRemaining(t95, w, u) - 0.05;
		const h = 1e-4;
		const d = (criticalRemaining(t95, w + h, u) - 0.05 - f) / h;
		const next = w - f / d;
		if (!isFinite(next)) break;
		if (Math.abs(next - w) < 1e-9) return next;
		w = Math.max(u + 1e-6, next);
	}
	return w;
}

/** Least-squares velocity over the last `window` seconds of (t, x) samples. */
export function fitVelocity(samples: { t: number; x: number }[], window = 0.05) {
	if (samples.length < 2) return 0;
	const end = samples[samples.length - 1].t;
	const s = samples.filter((p) => p.t >= end - window);
	if (s.length < 2) return 0;
	const mt = s.reduce((a, p) => a + p.t, 0) / s.length;
	const mx = s.reduce((a, p) => a + p.x, 0) / s.length;
	let num = 0;
	let den = 0;
	for (const p of s) {
		num += (p.t - mt) * (p.x - mx);
		den += (p.t - mt) ** 2;
	}
	return den > 0 ? num / den : 0;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
