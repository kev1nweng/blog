import { useEffect, useRef } from 'react';

/** Site colours read from CSS variables (canvas accepts oklch). */
export function themeColors() {
	const cs = getComputedStyle(document.documentElement);
	const v = (n: string) => cs.getPropertyValue(n).trim();
	return {
		fg: v('--foreground'),
		muted: v('--muted-foreground'),
		border: v('--border'),
		card: v('--card'),
		mutedBg: v('--muted'),
		a: v('--series-disc') || '#d97706',
		b: v('--series-gauss') || '#2563eb',
		c: '#0d9488',
	};
}
export type Colors = ReturnType<typeof themeColors>;

/**
 * A canvas sized to its CSS box at the device pixel ratio, drawn every animation frame while
 * `active()` says so (and once on resize / theme change). `draw` gets CSS px.
 */
export function useCanvas(draw: (g: CanvasRenderingContext2D, w: number, h: number, now: number, c: Colors) => void, active: () => boolean) {
	const ref = useRef<HTMLCanvasElement>(null);
	const drawRef = useRef(draw);
	const activeRef = useRef(active);
	drawRef.current = draw;
	activeRef.current = active;
	const kick = useRef<() => void>(() => {});
	useEffect(() => {
		const c = ref.current!;
		const g = c.getContext('2d')!;
		let raf = 0;
		let colors = themeColors();
		let w = 0;
		let h = 0;
		const size = () => {
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			const r = c.getBoundingClientRect();
			w = r.width;
			h = r.height;
			c.width = Math.round(w * dpr);
			c.height = Math.round(h * dpr);
			g.setTransform(dpr, 0, 0, dpr, 0, 0);
		};
		const frame = (now: number) => {
			raf = 0;
			g.clearRect(0, 0, w, h);
			drawRef.current(g, w, h, now, colors);
			if (activeRef.current()) raf = requestAnimationFrame(frame);
		};
		kick.current = () => {
			if (!raf) raf = requestAnimationFrame(frame);
		};
		const ro = new ResizeObserver(() => {
			size();
			kick.current();
		});
		ro.observe(c);
		const mo = new MutationObserver(() => {
			colors = themeColors();
			kick.current();
		});
		mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		return () => {
			cancelAnimationFrame(raf);
			ro.disconnect();
			mo.disconnect();
		};
	}, []);
	return [ref, () => kick.current()] as const;
}

/** A small time-series plot: series of (t, value) drawn into a box. */
export function plot(
	g: CanvasRenderingContext2D,
	box: { x: number; y: number; w: number; h: number },
	series: { pts: { t: number; v: number }[]; color: string; width?: number; dash?: number[] }[],
	range: { t0: number; t1: number; v0: number; v1: number },
	c: Colors,
	label?: string,
) {
	g.save();
	g.strokeStyle = c.border;
	g.lineWidth = 1;
	g.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
	if (range.v0 < 0 && range.v1 > 0) {
		const y0 = box.y + box.h * (1 - (0 - range.v0) / (range.v1 - range.v0));
		g.setLineDash([3, 3]);
		g.beginPath();
		g.moveTo(box.x, y0);
		g.lineTo(box.x + box.w, y0);
		g.stroke();
		g.setLineDash([]);
	}
	g.beginPath();
	g.rect(box.x, box.y, box.w, box.h);
	g.clip();
	for (const s of series) {
		g.strokeStyle = s.color;
		g.lineWidth = s.width ?? 1.5;
		g.setLineDash(s.dash ?? []);
		g.beginPath();
		s.pts.forEach((p, i) => {
			const x = box.x + ((p.t - range.t0) / (range.t1 - range.t0)) * box.w;
			const y = box.y + box.h * (1 - (p.v - range.v0) / (range.v1 - range.v0));
			if (i) g.lineTo(x, y);
			else g.moveTo(x, y);
		});
		g.stroke();
	}
	g.restore();
	if (label) {
		g.fillStyle = c.muted;
		g.font = '11px Inter Variable, system-ui, sans-serif';
		g.fillText(label, box.x + 6, box.y + 14);
	}
}
