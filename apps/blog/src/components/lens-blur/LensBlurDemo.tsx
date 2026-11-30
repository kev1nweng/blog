import { PauseIcon, PlayIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Control, Figure, type Lang } from './Figure';
import { LensBlurGL, type Mode, type Stats } from './gl';

const IMAGES = {
	lights: { label: '灯树', labelEn: 'Lights', src: '/posts/lens-blur/lights.jpg' },
	alley: { label: '小巷', labelEn: 'Alley', src: '/posts/lens-blur/alley.jpg' },
	leaves: { label: '树叶', labelEn: 'Leaves', src: '/posts/lens-blur/leaves.jpg' },
} as const;
type ImageKey = keyof typeof IMAGES;

type View = 'rack' | 'kawase' | 'split' | 'original';

const VIEWS: { value: View; label: string; labelEn: string }[] = [
	{ value: 'rack', label: '散焦模糊', labelEn: 'Lens blur' },
	{ value: 'kawase', label: 'Dual Kawase', labelEn: 'Kawase' },
	{ value: 'split', label: '对比', labelEn: 'Compare' },
	{ value: 'original', label: '原图', labelEn: 'Original' },
];

export default function LensBlurDemo({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const glRef = useRef<LensBlurGL | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [image, setImage] = useState<ImageKey>('lights');
	const [loaded, setLoaded] = useState(0);
	const [view, setView] = useState<View>('split');
	const [radius, setRadius] = useState(40);
	const [ca, setCa] = useState(0);
	const [boost, setBoost] = useState(0.6);
	const [split, setSplit] = useState(0.5);
	const [playing, setPlaying] = useState(false);
	const [stats, setStats] = useState<Stats | null>(null);
	const phase = useRef(0);
	const target = useRef(radius);
	const dragging = useRef(false);

	useEffect(() => {
		try {
			glRef.current = new LensBlurGL(canvasRef.current!);
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		}
		return () => glRef.current?.dispose();
	}, []);

	useEffect(() => {
		const img = new Image();
		img.decoding = 'async';
		img.onload = () => {
			glRef.current?.setImage(img);
			setLoaded((v) => v + 1);
		};
		img.src = IMAGES[image].src;
	}, [image]);

	// Draw on change; while racking, animate the radius between 0 and the slider's value.
	useEffect(() => {
		const gl = glRef.current;
		if (!gl || !loaded) return;
		let raf = 0;
		let last = performance.now();
		// Idle: a few frames, so the GPU timer query of the first one can come back.
		let idle = 4;
		const frame = (now: number) => {
			let r = radius;
			if (playing) {
				phase.current += (now - last) / 2400;
				r = radius * (0.5 - 0.5 * Math.cos(phase.current * Math.PI * 2));
			}
			last = now;
			target.current = r;
			const modes: Record<View, [Mode, Mode]> = {
				rack: ['rack', 'rack'],
				kawase: ['kawase', 'kawase'],
				split: ['kawase', 'rack'],
				original: ['original', 'original'],
			};
			const [left, right] = modes[view];
			const s = gl.render({ radius: r, ca, boost, left, right, split: view === 'split' ? split * gl.w : gl.w + 1 });
			if (s) setStats(s);
			if (playing || --idle > 0) raf = requestAnimationFrame(frame);
		};
		raf = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(raf);
	}, [loaded, radius, ca, boost, view, split, playing]);

	const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
		if (view !== 'split') return;
		if (e.type === 'pointerdown') {
			dragging.current = true;
			e.currentTarget.setPointerCapture(e.pointerId);
		}
		if (e.type === 'pointerup' || e.type === 'pointercancel') dragging.current = false;
		if (!dragging.current) return;
		const rect = e.currentTarget.getBoundingClientRect();
		setSplit(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
	};

	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en ? (
					<>
						A WebGL2 implementation of this article’s lens-blur algorithm, running live in your browser. Radii are in source-image pixels (the images are about 1200 px wide), the same units as the setting on the phone. The “Compare” view shows Dual Kawase on the left and the lens blur on the right, with kernels of equal second moment (σ = R/2); drag the divider. All photos are CC0 works from Wikimedia Commons.
					</>
				) : (
				<>
					本文散焦模糊算法的 WebGL2 实现，在你的浏览器中实时运行。半径以原图像素计（图宽约 1200 px），与手机上的设置量纲一致。“对比”视图左侧为 Dual Kawase，右侧为
					散焦模糊，两者的核具有相同的二阶矩（σ = R/2），可拖动分割线。照片均为 Wikimedia Commons 上的 CC0 作品。
				</>
				)
			}
		>
			<div className="flex flex-col gap-5">
				<div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
					<Tabs value={image} onValueChange={(v) => setImage(v as ImageKey)}>
						<TabsList>
							{Object.entries(IMAGES).map(([k, v]) => (
								<TabsTrigger key={k} value={k}>
									{en ? v.labelEn : v.label}
								</TabsTrigger>
							))}
						</TabsList>
					</Tabs>
					<ToggleGroup
						variant="outline"
						size="sm"
						spacing={0}
						value={[view]}
						onValueChange={(v: string[]) => v[0] && setView(v[0] as View)}
					>
						{VIEWS.map((v) => (
							<ToggleGroupItem key={v.value} value={v.value}>
								{en ? v.labelEn : v.label}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				</div>

				<div className="relative overflow-hidden rounded-[calc(var(--fig-r)-var(--fig-p))] bg-black">
					{error ? (
						<p className="flex aspect-[4/3] items-center justify-center p-6 text-center text-sm text-white/70">
							{en ? `This browser does not support WebGL2, so the demo cannot run (${error}).` : `此浏览器不支持 WebGL2，无法运行演示（${error}）。`}
						</p>
					) : (
						<canvas
							ref={canvasRef}
							className={view === 'split' ? 'block aspect-[4/3] w-full cursor-ew-resize touch-none object-cover' : 'block aspect-[4/3] w-full object-cover'}
							onPointerDown={onPointer}
							onPointerMove={onPointer}
							onPointerUp={onPointer}
							onPointerCancel={onPointer}
						/>
					)}
					{view === 'split' && !error && (
						<>
							<span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur">Dual Kawase</span>
							<span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur">{en ? 'Lens blur' : '散焦模糊'}</span>
						</>
					)}
				</div>

				<div className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
					<Control label={en ? 'Blur radius R' : '模糊半径 R'} value={radius} min={0} max={90} step={1} onChange={setRadius} format={(v) => `${v} px`} />
					<Control label={en ? 'Highlight boost b' : '高光扩展 b'} value={boost} min={0} max={0.8} step={0.05} onChange={setBoost} format={(v) => v.toFixed(2)} />
					<Control label={en ? 'Axial CA κ' : '轴向色差 κ'} value={ca} min={0} max={0.2} step={0.01} onChange={setCa} format={(v) => v.toFixed(2)} />
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground print:hidden">
					<Button variant="outline" size="sm" onClick={() => setPlaying((p) => !p)}>
						{playing ? <PauseIcon /> : <PlayIcon />}
						{en ? (playing ? 'Stop focus pull' : 'Loop focus pull') : playing ? '停止拉焦' : '拉焦循环'}
					</Button>
					<span className="font-mono tabular-nums">
						{stats && view !== 'kawase' && view !== 'original'
							? en
								? `Level 1/${stats.f} · disc radius ${stats.levelRadius.toFixed(1)} texels · ${stats.taps} taps (${stats.blocks} 4×4 blocks)${stats.gpuMs !== undefined ? ` · GPU ${stats.gpuMs.toFixed(2)} ms` : ''}`
								: `级别 1/${stats.f} · 圆盘半径 ${stats.levelRadius.toFixed(1)} texel · ${stats.taps} 次取样（${stats.blocks} 个 4×4 块）${stats.gpuMs !== undefined ? ` · GPU ${stats.gpuMs.toFixed(2)} ms` : ''}`
							: '—'}
					</span>
				</div>
			</div>
		</Figure>
	);
}
