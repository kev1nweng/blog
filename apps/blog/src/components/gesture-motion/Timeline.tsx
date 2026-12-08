import { Badge } from '@/components/ui/badge';
import { Figure, type Lang } from '@/components/lens-blur/Figure';

type Item = { day: string; dayEn: string; what: string; whatEn: string; found: string; foundEn: string };

const PATCH: Item[] = [
	{ day: '第 1 天', dayEn: 'Day 1', what: '所有过渡改成 500ms easeOutExpo', whatEn: 'Every transition becomes a 500 ms easeOutExpo', found: '首帧就走 15%，过渡开始时的卡顿落在最大的一步上', foundEn: 'The first frame covers 15%, so start-up hiccups land on the biggest step' },
	{ day: '第 2–6 天', dayEn: 'Days 2–6', what: '叠加背景模糊与桌面缩放', whatEn: 'Background blur and home-screen zoom layered on', found: '手势开始时主线程同步 IPC 2–13ms；模糊方式切换闪一帧', foundEn: 'A synchronous IPC of 2–13 ms at gesture start; a one-frame flash at each blur switch' },
	{ day: '第 7 天', dayEn: 'Day 7', what: '松手带速度：弹簧拟合 easeOutExpo', whatEn: 'Releases carry speed: springs fitted to easeOutExpo', found: '三种拟合标准反复试错，一次全量回滚又撤销', foundEn: 'Three fitting criteria tried; one full revert, undone hours later' },
	{ day: '第 8 天', dayEn: 'Day 8', what: 'iOS 式流体窗口与 genie 形变', whatEn: 'An iOS-style fluid window with a genie deformation', found: '关闭的落地与下一次启动重叠，共用的图层一帧重建两次', foundEn: 'A close landing overlaps the next launch; their shared layer is rebuilt twice a frame' },
	{ day: '第 9 天', dayEn: 'Day 9', what: '桌面缩放的三个写入者每帧交替', whatEn: 'Three writers of the home-screen scale alternate every frame', found: '改成单一写入者；判定阈值附近的闪烁', foundEn: 'One writer instead; flicker near the verdict threshold' },
];
const REWRITE: Item[] = [
	{ day: '第 9 天', dayEn: 'Day 9', what: '停下来：三份审计、四轮对抗审查', whatEn: 'Stop: three audits, four adversarial reviews', found: '把补丁逐条归到八个根因', foundEn: 'Every patch traced to one of eight root causes' },
	{ day: '第 10 天', dayEn: 'Day 10', what: '影子模式：接上真实事件，只观察不驱动', whatEn: 'Shadow mode: real events in, nothing driven', found: '51 次手势与原生判定 0 次分歧', foundEn: '0 disagreements with the native verdict in 51 swipes' },
	{ day: '第 10–11 天', dayEn: 'Days 10–11', what: '逐通道接管桌面，再接管窗口', whatEn: 'Take over the home screen channel by channel, then the window', found: '打断启动时，窗口在 30ms 内换三个图层', foundEn: 'An interrupted launch moves its window across three layers within 30 ms' },
	{ day: '第 12–14 天', dayEn: 'Days 12–14', what: '用 iOS 27 模拟器的逐帧录屏校准', whatEn: 'Calibrated against frame-by-frame iOS 27 simulator recordings', found: '打开时 genie 边缘误差 57 → 29px；迟到回调让图标重现', foundEn: 'Opening genie edge error 57 → 29 px; a late callback re-shows an icon' },
];

function Phase({ title, items, en, accent }: { title: string; items: Item[]; en: boolean; accent: string }) {
	return (
		<div className="flex flex-col gap-3">
			<Badge variant="outline" className="w-fit">
				<span className="size-2 rounded-full" style={{ background: accent }} />
				{title}
			</Badge>
			<ol className="relative flex flex-col gap-4 border-l pl-5" style={{ borderColor: accent }}>
				{items.map((it, i) => (
					<li key={i} className="relative">
						<span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ring-4 ring-card" style={{ background: accent }} />
						<div className="text-xs font-medium text-muted-foreground tabular-nums">{en ? it.dayEn : it.day}</div>
						<div className="text-sm font-medium">{en ? it.whatEn : it.what}</div>
						<div className="text-sm text-muted-foreground">{en ? it.foundEn : it.found}</div>
					</li>
				))}
			</ol>
		</div>
	);
}

export default function Timeline({ n, lang = 'zh' }: { n?: number; lang?: Lang }) {
	const en = lang === 'en';
	return (
		<Figure
			n={n}
			lang={lang}
			caption={
				en
					? 'Two weeks of experiments. In the first half every entry is “see a flaw → add a patch”; on day 9 we stopped for three audits and four adversarial reviews, and the second half took the system over channel by channel under the new design.'
					: '两周的实验时间线。前半段的每一项都是“看到一个瑕疵 → 打一个补丁”；第九天停下来做了三份审计和四轮对抗审查，后半段按新架构逐个通道接管。'
			}
		>
			<div className="grid gap-8 sm:grid-cols-2">
				<Phase title={en ? 'Patching' : '补丁期'} items={PATCH} en={en} accent="var(--series-gauss)" />
				<Phase title={en ? 'Rewrite' : '重写期'} items={REWRITE} en={en} accent="var(--series-disc)" />
			</div>
		</Figure>
	);
}
