/**
 * Lens-defocus disc layout, ported from the NothingKit Blur Lab (Kotlin/AGSL).
 *
 * The gather reads the disc at a reduced level 1/f, two texels at a time in each axis: every
 * tap is a 2×2 "quad" whose average was already taken in HDR by the prefilter. Quads that the
 * smallest (blue) disc covers entirely are grouped four at a time into 4×4 "blocks", read once
 * from a block-average image. Grouping fully covered texels is exact, so the result equals the
 * all-quads gather.
 */

export type Tap = { x: number; y: number; block: boolean };

export type DiscLayout = { taps: Tap[]; quads: number; blocks: number };

/** Smallest disc radius, in gather-level texels, that still reads as round. */
export const MIN_DISC_TEXELS = 8;
/** Most taps per gather; the level gets coarser until the disc fits. */
export const MAX_DISC_TAPS = 160;

/** Summed coverage of the quad whose first texel is at (x, y), for a disc centered at (0.5, 0.5). */
export function quadCoverage(radius: number, x: number, y: number): number {
	let sum = 0;
	for (let t = 0; t < 4; t++) {
		const dx = x + (t & 1) - 0.5;
		const dy = y + (t >> 1) - 0.5;
		sum += Math.min(1, Math.max(0, radius + 0.5 - Math.hypot(dx, dy)));
	}
	return sum;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Taps for a disc of `r` level texels with axial aberration `ca`; `useBlocks` false gives all quads. */
export function discLayout(r: number, ca: number, useBlocks = true): DiscLayout {
	const touch = r * (1 + ca);
	const fullAt = r * (1 - ca);
	const n = Math.ceil((touch + 3) / 2) + 1;
	const all: [number, number][] = [];
	for (let j = -n; j <= n; j++)
		for (let i = -n; i <= n; i++) if (quadCoverage(touch, 2 * i, 2 * j) > 0) all.push([2 * i, 2 * j]);
	const key = (x: number, y: number) => `${x},${y}`;
	const full = new Set(all.filter(([x, y]) => quadCoverage(fullAt, x, y) >= 4).map(([x, y]) => key(x, y)));

	let best: { quads: [number, number][]; blocks: [number, number][] } = { quads: all, blocks: [] };
	if (useBlocks) {
		for (const ox of [0, 2])
			for (const oy of [0, 2]) {
				const blocks: [number, number][] = [];
				const used = new Set<string>();
				for (const [x, y] of all) {
					if (mod(x - ox, 4) !== 0 || mod(y - oy, 4) !== 0) continue;
					const four: [number, number][] = [
						[x, y],
						[x + 2, y],
						[x, y + 2],
						[x + 2, y + 2],
					];
					if (four.every(([a, b]) => full.has(key(a, b)))) {
						blocks.push([x, y]);
						for (const [a, b] of four) used.add(key(a, b));
					}
				}
				const quads = all.filter(([x, y]) => !used.has(key(x, y)));
				if (blocks.length + quads.length < best.blocks.length + best.quads.length) best = { quads, blocks };
			}
	}
	const taps: Tap[] = [
		...best.quads.map(([x, y]) => ({ x, y, block: false })),
		...best.blocks.map(([x, y]) => ({ x, y, block: true })),
	];
	return { taps, quads: best.quads.length, blocks: best.blocks.length };
}

/** Per-channel weights (r, g, b per tap), each channel summing to 1. */
export function discWeights(layout: DiscLayout, radius: number, ca: number): Float32Array {
	const w = new Float32Array(layout.taps.length * 3);
	[1 + ca, 1, 1 - ca].forEach((scale, c) => {
		const r = radius * scale;
		let total = 0;
		layout.taps.forEach((t, k) => {
			const v = t.block ? 16 : quadCoverage(r, t.x, t.y);
			w[3 * k + c] = v;
			total += v;
		});
		if (total <= 0) {
			// A disc under ~0.2 texels covers no texel center: fall back to the center quad alone.
			layout.taps.forEach((t, k) => {
				if (!t.block && t.x === 0 && t.y === 0) w[3 * k + c] = 1;
			});
		} else for (let k = 0; k < layout.taps.length; k++) w[3 * k + c] /= total;
	});
	return w;
}

const highestOneBit = (v: number) => (v < 1 ? 0 : 2 ** Math.floor(Math.log2(v)));

/**
 * Level for a disc of `radius` full-resolution px: the finest that keeps the disc at least
 * MIN_DISC_TEXELS wide (coarser draws it as a polygon), no finer than `minF`, coarsened until
 * the layout fits MAX_DISC_TAPS.
 */
export function discPlan(radius: number, ca: number, minF = 1) {
	let f = Math.max(minF, highestOneBit(Math.max(1, radius / MIN_DISC_TEXELS)));
	for (;;) {
		const layout = discLayout(radius / f, ca);
		if (layout.taps.length <= MAX_DISC_TAPS || f >= 64) return { f, r: radius / f, layout };
		f *= 2;
	}
}

/** Golden-angle spiral taps (the first, sparse attempt), in level texels. */
export function spiral(radius: number, count: number): [number, number][] {
	return Array.from({ length: count }, (_, i) => {
		const r = radius * Math.sqrt((i + 0.5) / count);
		const a = i * 2.39996323;
		return [Math.cos(a) * r, Math.sin(a) * r];
	});
}

/** σ of Dual Kawase (n levels, offset o) in full-resolution px, measured on an impulse. */
const KAWASE_SIGMA: Record<number, number[]> = {
	// offsets 0, 0.5, 1, 1.5, 2
	1: [0.87, 1.44, 2.61, 3.71, 4.91],
	2: [1.94, 3.23, 5.85, 8.23, 11.02],
	3: [3.97, 6.61, 11.98, 16.84, 22.6],
	4: [7.98, 13.31, 24.1, 33.88, 45.37],
	5: [15.99, 26.65, 47.94, 63.48, 72.09],
};

/**
 * Dual Kawase parameters whose kernel has the same second moment as a disc of `radius`
 * (a disc's per-axis variance is R²/4, so σ = R/2).
 */
export function kawasePlan(radius: number): { levels: number; offset: number } {
	// Offsets stay ≤ 1 texel, as in the original design; a wider kernel takes another level.
	const target = radius / 2;
	for (let n = 1; n <= 5; n++) {
		const s = KAWASE_SIGMA[n];
		if (target <= s[2] || n === 5) {
			for (let k = 0; k < 2; k++)
				if (target <= s[k + 1]) return { levels: n, offset: 0.5 * (k + Math.max(0, (target - s[k]) / (s[k + 1] - s[k]))) };
			return { levels: n, offset: 1 };
		}
	}
	return { levels: 5, offset: 1 };
}
