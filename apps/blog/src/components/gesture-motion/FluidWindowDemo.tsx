import { useEffect, useRef, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Figure, type Lang } from '@/components/lens-blur/Figure';
import { FluidScene, type App } from './fluid-scene';
import { GenieGL } from './genie-gl';
import { LensBlurGL } from '@/components/lens-blur/gl';
import { Squircle } from './Squircle';
import { noWidow } from '@/lib/no-widow';
import { drag, type Key, ScriptPlayer, tap } from './script';


/** Mountain Lake Dusk by Burst, CC0 (Wikimedia Commons), cropped to the screen. */
const WALLPAPER = '/posts/gesture-motion/wallpaper.jpg';

const W = 300;
const H = 620;

function hsl(h: number, s: number, l: number) {
	return `hsl(${h} ${s}% ${l}%)`;
}

/** A layer canvas the size of the screen, in screen units. */
function layer(dpr: number) {
	const c = document.createElement('canvas');
	c.width = W * dpr;
	c.height = H * dpr;
	const g = c.getContext('2d')!;
	g.scale(dpr, dpr);
	return [c, g] as const;
}

/** The wallpaper: the photo once it has loaded, a gradient until then. */
function drawWallpaper(photo: HTMLImageElement | null, dpr: number) {
	const [wall, wg] = layer(dpr);
	if (photo) {
		// Cover the screen, centred.
		const k = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
		const w = photo.naturalWidth * k;
		const h = photo.naturalHeight * k;
		wg.drawImage(photo, (W - w) / 2, (H - h) / 2, w, h);
	} else {
		const grad = wg.createLinearGradient(0, 0, 0, H);
		grad.addColorStop(0, '#7d8fa8');
		grad.addColorStop(0.5, '#e7a27a');
		grad.addColorStop(1, '#1d2a2c');
		wg.fillStyle = grad;
		wg.fillRect(0, 0, W, H);
	}
	return wall;
}

/**
 * The home screen behind an app, blurred the way the phone does it: the lens-defocus blur from the
 * previous post (its WebGL2 port, rack mode, with the phone’s axial CA κ = 0.1), re-run whenever the radius or the home screen changes,
 * so the blur grows by radius rather than by crossfading a blurred copy. At 1× (a blurred picture
 * has no detail to lose), on its own canvas; a radius-driven Gaussian if WebGL2 fails there.
 */
class HomeBlur {
	private lens: LensBlurGL | null = null;
	private out = document.createElement('canvas');
	private comp = document.createElement('canvas');
	private key = '';
	constructor() {
		this.comp.width = W;
		this.comp.height = H;
		try {
			this.lens = new LensBlurGL(this.out);
		} catch {
			this.out.width = W;
			this.out.height = H;
		}
	}
	/** The blurred home screen, or null when nothing changed since the last call. */
	render(wall: HTMLCanvasElement, icons: HTMLCanvasElement, homeVersion: number, scale: number, radius: number): HTMLCanvasElement | null {
		const key = `${radius.toFixed(2)}|${scale.toFixed(4)}|${homeVersion}`;
		if (key === this.key) return null;
		this.key = key;
		const g = this.comp.getContext('2d')!;
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.drawImage(wall, 0, 0, W, H);
		// The icons scale about the screen's centre, as the sharp layer does.
		g.setTransform(scale, 0, 0, scale, (W * (1 - scale)) / 2, (H * (1 - scale)) / 2);
		g.drawImage(icons, 0, 0, W, H);
		if (this.lens) {
			this.lens.setImage(this.comp);
			this.lens.render({ radius, ca: 0.1, boost: 0.6, left: 'rack', right: 'rack', split: Infinity });
		} else {
			const o = this.out.getContext('2d')!;
			o.filter = `blur(${radius / 2}px)`;
			o.drawImage(this.comp, 0, 0);
		}
		return this.out;
	}
	dispose() {
		this.lens?.dispose();
	}
}

/** The home screen's icons (Android's circles), the flying apps' icons left out. */
function drawIcons(apps: App[], hidden: Set<number>, dpr: number) {
	const [icons, ig] = layer(dpr);
	for (const a of apps) {
		const s = a.slot;
		if (hidden.has(a.id)) continue;
		ig.fillStyle = hsl(a.hue, 70, 52);
		ig.beginPath();
		ig.arc(s.cx, s.cy, s.w / 2, 0, Math.PI * 2);
		ig.fill();
		ig.fillStyle = 'white';
		ig.font = `600 ${s.w * 0.44}px system-ui, sans-serif`;
		ig.textAlign = 'center';
		ig.textBaseline = 'middle';
		ig.fillText(a.glyph, s.cx, s.cy + 1);
	}
	return icons;
}

/** An app's window content and its icon (a full-bleed square: the strip rounds the corners). */
function drawApp(a: App, dpr: number) {
	const c = document.createElement('canvas');
	c.width = W * dpr;
	c.height = H * dpr;
	const g = c.getContext('2d')!;
	g.scale(dpr, dpr);
	g.fillStyle = hsl(a.hue, 30, 97);
	g.fillRect(0, 0, W, H);
	g.fillStyle = hsl(a.hue, 70, 52);
	g.fillRect(0, 0, W, 120);
	g.fillStyle = 'white';
	g.font = '700 26px system-ui, sans-serif';
	g.fillText(a.glyph + ' App', 20, 92);
	for (let i = 0; i < 8; i++) {
		const y = 150 + i * 56;
		g.fillStyle = hsl(a.hue, 60, 80);
		g.beginPath();
		g.arc(40, y + 18, 16, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = hsl(a.hue, 10, 70);
		g.fillRect(68, y + 8, 150 - (i % 3) * 30, 9);
		g.fillStyle = hsl(a.hue, 10, 85);
		g.fillRect(68, y + 24, 190 - (i % 2) * 50, 7);
	}
	const ic = document.createElement('canvas');
	ic.width = ic.height = 128;
	const k = ic.getContext('2d')!;
	k.fillStyle = hsl(a.hue, 70, 52);
	k.fillRect(0, 0, 128, 128);
	k.fillStyle = 'white';
	k.font = '600 59px system-ui, sans-serif';
	k.textAlign = 'center';
	k.textBaseline = 'middle';
	k.fillText(a.glyph, 64, 65);
	return { app: c, icon: ic };
}

/** Icon centres on the demo's grid (columns 60 / 120 / 180 / 240, rows 74 / 143 / 212 / 281). */
/** The home screen's layout, so scripts tap icons by index (row × 4 + column; 16–19 is the dock). */
const LAYOUT = new FluidScene(W, H);
const icon = (i: number): [number, number] => [LAYOUT.apps[i].slot.cx, LAYOUT.apps[i].slot.cy];
const tapIcon = (t: number, i: number) => tap(t, ...icon(i));

/** A 120ms flick up from the bottom edge, starting at time t. */
const flick = (t: number, x = 150): Key[] =>
	drag([
		[t, x, H - 8],
		[t + 0.06, x + 4, H - 100],
		[t + 0.12, x + 10, H - 230],
	]);

/**
 * Three bursts of input faster than any animation: launches cut short at different stages; two apps
 * opened in turn, each sent home before it lands; then every app, in a new random order each play,
 * opened and flicked away while the ones before it are still in the air.
 */
function chaos(): Key[] {
	const keys: Key[] = [];
	let t = 0.1;
	// Fixed and regular, except the last part's order. 1. Launches down the diagonal, each one
	// interrupted 60 ms earlier than the last, on a steady beat.
	for (const [k, i] of [0, 5, 10, 15].entries()) {
		const wait = 0.24 - 0.06 * k;
		keys.push(...tapIcon(t, i), ...flick(t + wait));
		t += 0.55;
	}
	t += 0.2;
	// 2. Two apps in turn, on a steady beat.
	for (let k = 0; k < 6; k++) {
		keys.push(...tapIcon(t, k % 2 ? 15 : 0), ...flick(t + 0.12));
		t += 0.3;
	}
	t += 0.4;
	// 3. Every app once, in a new random order each time.
	const order = [...Array(20).keys()];
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}
	for (const i of order) {
		keys.push(...tapIcon(t, i), ...flick(t + 0.09));
		t += 0.23;
	}
	return keys;
}

const SCENARIOS: { key: string; zh: string; en: string; noteZh: string; noteEn: string; keys: Key[] | (() => Key[]) }[] = [
	{
		key: 'open-home',
		zh: '打开，再慢慢上滑回家',
		en: 'Open, then a slow swipe home',
		noteZh: '窗口始终跟着手指；松手时把速度交给弹簧，落回它的图标上。',
		noteEn: 'The window follows the finger; at the release its speed goes to the springs and it lands on its icon.',
		keys: [...tapIcon(0.1, 5), ...drag([[1.1, 150, 610], [1.45, 150, 520], [1.8, 152, 400], [2.0, 154, 330]])],
	},
	{
		key: 'flick',
		zh: '快速上甩',
		en: 'A quick flick',
		noteZh: '同一个终点，速度不同：甩得越快，窗口飞得越快，形变也越强。',
		noteEn: 'Same destination, different speed: the faster the flick, the faster the flight and the stronger the genie.',
		keys: [...tapIcon(0.1, 3), ...drag([[1.1, 150, 610], [1.22, 160, 470]])],
	},
	{
		key: 'cancel',
		zh: '拖到一半又放回去',
		en: 'Halfway up, then back down',
		noteZh: '判断随手势变化，不在按下时就定死；往回放，窗口就回到全屏。',
		noteEn: 'The verdict follows the hand instead of being fixed at touch-down; bring it back and the window returns.',
		keys: [...tapIcon(0.1, 10), ...drag([[1.1, 150, 610], [1.5, 150, 450], [1.8, 150, 470], [2.1, 150, 600]])],
	},
	{
		key: 'reverse',
		zh: '飞回途中点一下，掉头',
		en: 'Tap it on the way home: it turns around',
		noteZh: '掉头不是新动画，而是给同一组弹簧换目标：位置和速度都连续。',
		noteEn: 'Turning around is not a new animation, only a new target for the same springs: position and velocity stay continuous.',
		keys: [...tapIcon(0.1, 8), ...drag([[1.1, 150, 610], [1.22, 150, 470]]), ...tapIcon(1.42, 8)],
	},
	{
		key: 'interrupt-launch',
		zh: '刚点开就上滑（打断启动）',
		en: 'Swipe up right after the tap',
		noteZh: '打开的动画还没结束，手势就从它此刻的形状和速度接手过来。',
		noteEn: 'The launch has not finished; the gesture takes over from its current shape and speed.',
		keys: [...tapIcon(0.1, 15), ...drag([[0.3, 150, 612], [0.45, 152, 520], [0.55, 155, 440]])],
	},
	{
		key: 'parallel',
		zh: '一个在落地，另一个在打开',
		en: 'One landing while another opens',
		noteZh: '两个窗口各自飞行、互不等待；桌面的缩放是第三个独立通道。',
		noteEn: 'Two windows fly independently, neither waits; the home screen’s scale is a third independent channel.',
		keys: [...tapIcon(0.1, 0), ...drag([[1.1, 150, 610], [1.22, 150, 470]]), ...tapIcon(1.36, 7)],
	},
	{
		key: 'chaos',
		zh: 'Chaos：超高速连续操作',
		en: 'Chaos: input faster than the motion',
		noteZh: '先是一次比一次早地打断打开；再是两个应用交替开启、还没落地就被甩回；最后所有应用按随机顺序接连打开、甩走，许多窗口同时在空中。每个窗口都只是在换目标，画面不跳、不停。',
		noteEn: 'First, launches cut short ever earlier; then two apps opened in turn, each flicked home before it lands; finally every app, in a random order, opened and flicked away, many windows in the air at once. Every window only gets new targets; nothing jumps or stops.',
		keys: chaos,
	},
];

export default function FluidWindowDemo({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const overlayRef = useRef<HTMLCanvasElement>(null);
	const [error, setError] = useState<string | null>(null);
	const [slow, setSlow] = useState(false);
	const [rows, setRows] = useState(false);
	const [stats, setStats] = useState({ flights: 0, release: '' });
	const slowRef = useRef(slow);
	const rowsRef = useRef(rows);
	slowRef.current = slow;
	rowsRef.current = rows;
	const [scenario, setScenario] = useState(SCENARIOS[0].key);
	const play = useRef<(key: string) => void>(() => {});
	const scenarioRef = useRef(scenario);
	scenarioRef.current = scenario;
	const current = SCENARIOS.find((x) => x.key === scenario)!;

	useEffect(() => {
		const canvas = canvasRef.current!;
		const overlay = overlayRef.current!;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		let gl: GenieGL;
		try {
			gl = new GenieGL(canvas);
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
			return;
		}
		gl.resize(W, H, dpr);
		overlay.width = W * dpr;
		overlay.height = H * dpr;
		const og = overlay.getContext('2d')!;

		let scene = new FluidScene(W, H);
		// One clock for everything, advanced by at most 1/30 s per frame (a stall pauses motion, never jumps it).
		let clock = 0;
		let last = performance.now();
		let raf = 0;
		let awake = true;
		let dragging = false;

		const homeBlur = new HomeBlur();
		let wall: HTMLCanvasElement;
		let icons: HTMLCanvasElement;
		let homeVersion = 0;
		const uploadWallpaper = (photo: HTMLImageElement | null) => {
			wall = drawWallpaper(photo, dpr);
			homeVersion++;
			gl.texture('wall', wall);
		};
		uploadWallpaper(null);
		const photo = new Image();
		photo.onload = () => {
			uploadWallpaper(photo);
			wake();
		};
		photo.src = WALLPAPER;
		const uploadHome = () => {
			icons = drawIcons(scene.apps, scene.hidden(), dpr);
			homeVersion++;
			gl.texture('icons', icons);
		};
		const ensureApp = (a: App) => {
			if (gl.has('app' + a.id)) return;
			const t = drawApp(a, dpr);
			gl.texture('app' + a.id, t.app);
			gl.texture('icon' + a.id, t.icon);
		};
		const setup = () => {
			scene = new FluidScene(W, H);
			scene.onHiddenChange = () => {
				scene.flights.forEach((f) => ensureApp(f.app));
				uploadHome();
			};
			uploadHome();
		};
		setup();
		let player: ScriptPlayer | null = null;
		let scriptT0 = 0;
		let finger: { x: number; y: number; down: boolean } | null = null;
		let trail: { x: number; y: number; t: number }[] = [];
		// The scenarios play as a playlist: once everything has settled, the next one starts after a pause
		// (after the last, the first again). Picking one jumps there and carries on from it.
		let visible = false;
		let loopTimer = 0;
		const scheduleLoop = () => {
			clearTimeout(loopTimer);
			if (!visible) return;
			loopTimer = window.setTimeout(() => {
				const i = SCENARIOS.findIndex((x) => x.key === scenarioRef.current);
				const next = SCENARIOS[(i + 1) % SCENARIOS.length].key;
				scenarioRef.current = next;
				setScenario(next);
				play.current(next);
			}, 1400);
		};
		play.current = (key: string) => {
			clearTimeout(loopTimer);
			setup();
			const keys = SCENARIOS.find((x) => x.key === key)!.keys;
			player = new ScriptPlayer(typeof keys === 'function' ? keys() : keys);
			scriptT0 = clock;
			trail = [];
			wake();
		};

		const frame = (now: number) => {
			const dt = Math.min(1 / 30, (now - last) / 1000);
			last = now;
			clock += dt * (slowRef.current ? 0.25 : 1);
			draw();
			if (scene.busy(clock) || player || trail.length) raf = requestAnimationFrame(frame);
			else {
				awake = false;
				scheduleLoop();
			}
		};
		const draw = () => {
			const t = clock;
			if (player) {
				const r = player.step(t - scriptT0);
				for (const e of r.events) {
					if (e.type === 'down') dragging = scene.down(t, e.x, e.y);
					else if (e.type === 'move' && dragging) scene.move(t, e.x, e.y);
					else if (e.type === 'up' && dragging) (dragging = false), scene.up(t);
				}
				finger = r.finger;
				if (finger) trail.push({ x: finger.x, y: finger.y, t });
				if (player.done) player = null;
			}
			trail = trail.filter((p) => p.t > t - 0.25);
			scene.step(t);
			gl.clear();
			let cover = 0;
			for (const f of scene.flights) cover = Math.max(cover, scene.cover(f, t));
			// The blur's radius follows how much of the screen the apps cover, up to 26 px.
			const radius = 26 * Math.min(1, cover * 1.4);
			const homeScale = scene.home.at(t)[0];
			if (radius < 0.5) {
				gl.layer('wall', 'wall', 1, 0, cover * 0.51);
				gl.layer('icons', 'icons', homeScale, 0, cover * 0.51);
			} else {
				const blurred = homeBlur.render(wall, icons, homeVersion, homeScale, radius);
				if (blurred) gl.texture('home', blurred);
				gl.layer('home', 'home', 1, 0, cover * 0.51);
			}
			og.setTransform(dpr, 0, 0, dpr, 0, 0);
			og.clearRect(0, 0, W, H);
			for (const f of scene.flights) {
				const rs = scene.rowsOf(f, t);
				gl.window(rs, 'app' + f.app.id, 'icon' + f.app.id, scene.alpha(f, t), scene.radius(f, t), scene.sizeProgress(f, t));
				if (rowsRef.current) {
					og.strokeStyle = 'rgba(255,200,0,0.9)';
					og.lineWidth = 1;
					for (const r of rs) {
						og.beginPath();
						og.moveTo(r.x0, r.y);
						og.lineTo(r.x1, r.y);
						og.stroke();
					}
				}
			}
			for (const p of trail) {
				const a = 1 - (t - p.t) / 0.25;
				og.fillStyle = `rgba(255,255,255,${0.25 * a})`;
				og.beginPath();
				og.arc(p.x, p.y, 10 * a + 4, 0, Math.PI * 2);
				og.fill();
			}
			if (finger) {
				og.fillStyle = 'rgba(255,255,255,0.55)';
				og.strokeStyle = 'rgba(0,0,0,0.35)';
				og.lineWidth = 1.5;
				og.beginPath();
				og.arc(finger.x, finger.y, 16, 0, Math.PI * 2);
				og.fill();
				og.stroke();
			}
			setStats((s) => {
				const release = scene.lastRelease ? `${scene.lastRelease.v} px/s → ${scene.lastRelease.verdict === 'home' ? (en ? 'home' : '回桌面') : en ? 'back to app' : '回到应用'}` : '';
				return s.flights === scene.flights.length && s.release === release ? s : { flights: scene.flights.length, release };
			});
		};
		const wake = () => {
			if (awake && raf) return;
			awake = true;
			last = performance.now();
			raf = requestAnimationFrame(frame);
		};
		raf = requestAnimationFrame(frame);

		// Start the first scenario once the figure scrolls into view.
		// Play (and loop) only while the figure is on screen.
		let started = false;
		const io = new IntersectionObserver((es) => {
			visible = es.some((e) => e.isIntersecting);
			if (!visible) clearTimeout(loopTimer);
			else if (!started) (started = true), play.current(scenarioRef.current);
			else if (!awake) scheduleLoop();
		});
		io.observe(canvas);
		return () => {
			cancelAnimationFrame(raf);
			clearTimeout(loopTimer);
			io.disconnect();
			gl.dispose();
			homeBlur.dispose();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	return (
		<Figure
			n={n}
			lang={lang}
			bare
			caption={
				en
					? 'A simplified WebGL2 recreation of the system; the white dot is a scripted finger. The window is divided into 24 rows, each driven by its own springs, and every touch in every scenario only changes the targets of those springs. Wallpaper: Mountain Lake Dusk by Burst, CC0, from Wikimedia Commons.'
					: '系统的 WebGL2 简化复刻，白点为脚本模拟的手指。窗口沿纵向划分为 24 行，每行由各自的弹簧驱动；各情境中的每一次触摸只改变这些弹簧的目标。壁纸：Burst《Mountain Lake Dusk》，CC0，来自 Wikimedia Commons。'
			}
		>
			<div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-center sm:gap-8">
				{error ? (
					<Alert variant="destructive" className="max-w-sm">
						<AlertTitle>{en ? 'WebGL2 is not available' : '浏览器不支持 WebGL2'}</AlertTitle>
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : (
					// The bezel is a squircle a few px larger than the screen's squircle.
					<Squircle radius={44} scaleWith={W + 8} className="shrink-0 bg-foreground/12 p-1" style={{ width: W + 8, maxWidth: '100%' }}>
						<Squircle radius={40} scaleWith={W} className="relative bg-black" style={{ aspectRatio: `${W} / ${H}` }}>
							<canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
							<canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
						</Squircle>
					</Squircle>
				)}
				<Card size="sm" className="w-full max-w-72 px-(--card-spacing)">
					<ToggleGroup
						value={[scenario]}
						onValueChange={(v) => {
							// Clicking the selected scenario again replays it.
							const key = v[0] ?? scenario;
							setScenario(key);
							play.current(key);
						}}
						orientation="vertical"
						variant="outline"
						size="sm"
						spacing={1}
						className="w-full items-stretch"
					>
						{SCENARIOS.map((x) => (
							<ToggleGroupItem key={x.key} value={x.key} className="justify-start text-left">
								{en ? x.en : x.zh}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					<p className="text-muted-foreground text-pretty leading-relaxed">{noWidow(en ? current.noteEn : current.noteZh)}</p>
					<div className="flex items-center justify-between gap-3">
						<Label htmlFor="fw-slow">{en ? 'Slow motion ×4' : '慢放 ×4'}</Label>
						<Switch id="fw-slow" checked={slow} onCheckedChange={setSlow} />
					</div>
					<div className="flex items-center justify-between gap-3">
						<Label htmlFor="fw-rows">{en ? 'Show the strips' : '显示每一条'}</Label>
						<Switch id="fw-rows" checked={rows} onCheckedChange={setRows} />
					</div>
					<div className="flex flex-wrap gap-2">
						<Badge variant="secondary" className="tabular-nums">
							{en ? 'Windows on screen' : '屏幕上的窗口'}: {stats.flights}
						</Badge>
						{stats.release && (
							<Badge variant="outline" className="tabular-nums">
								{en ? 'Release' : '松手'} {stats.release}
							</Badge>
						)}
					</div>
				</Card>
			</div>
		</Figure>
	);
}
