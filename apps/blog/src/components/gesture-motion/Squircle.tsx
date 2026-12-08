import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * A rounded rectangle path whose corners are superellipse quadrants (|x|^n + |y|^n = 1), the
 * continuous-curvature "squircle" corner of iOS hardware and icons. `smooth` stretches each corner
 * past its radius the way iOS does (1.5 here), so the straight edge eases into the curve.
 */
export function squirclePath(w: number, h: number, r: number, n = 5, smooth = 1.5, steps = 24) {
	const R = Math.min(r * smooth, w / 2, h / 2);
	// Corner centres, clockwise from the top-right; each corner spans the next quarter turn.
	const centres = [
		[w - R, R],
		[w - R, h - R],
		[R, h - R],
		[R, R],
	];
	const pts: string[] = [];
	centres.forEach(([cx, cy], k) => {
		for (let i = 0; i <= steps; i++) {
			const a = ((k - 1 + i / steps) * Math.PI) / 2;
			const c = Math.cos(a);
			const s = Math.sin(a);
			const x = cx + Math.sign(c) * Math.abs(c) ** (2 / n) * R;
			const y = cy + Math.sign(s) * Math.abs(s) ** (2 / n) * R;
			pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
		}
	});
	return `M${pts.join('L')}Z`;
}

/** A box clipped to a squircle that follows its own size; with `scaleWith`, the radius scales with the width (radius at that width). */
export function Squircle({ radius, scaleWith, className, style, children }: { radius: number; scaleWith?: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const [path, setPath] = useState<string | null>(null);
	useLayoutEffect(() => {
		const el = ref.current!;
		const update = () => {
			const { width, height } = el.getBoundingClientRect();
			if (width > 0 && height > 0) setPath(squirclePath(width, height, scaleWith ? (radius * width) / scaleWith : radius));
		};
		update();
		const ro = new ResizeObserver(update);
		ro.observe(el);
		return () => ro.disconnect();
	}, [radius, scaleWith]);
	return (
		<div ref={ref} className={cn(!path && 'rounded-[2.4rem]', className)} style={{ ...style, clipPath: path ? `path('${path}')` : undefined }}>
			{children}
		</div>
	);
}
