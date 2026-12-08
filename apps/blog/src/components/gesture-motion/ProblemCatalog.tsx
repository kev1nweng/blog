import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import type { Lang } from '@/components/lens-blur/Figure';

type Entry = { k: string; zh: [string, string, string, string]; en: [string, string, string, string] };

/** [title, principle, what we hit, what we kept] */
const ENTRIES: Entry[] = [
	{ k: 'handover', zh: ['交接时速度不连续', '换写入者时，新动画从旧动画的位置与速度起步。', '回家弹簧以零速度启动，快甩在松手处先停死再走；被打断的启动线性插值到手势位置，窗口先停住再匀速移动。', '通道的 animTo 保持值与速度；表示方式切换处用衰减偏移（惯性化），每处有预算。'], en: ['Velocity jumps at a hand-over', 'When the writer changes, the new motion starts from the old one’s position and velocity.', 'The home spring started at zero speed, so a flick stopped dead at the release; an interrupted launch was lerped to the gesture, stopping and then moving at a constant speed.', 'Channels’ animTo keeps value and velocity; where the representation changes, a decaying offset (inertialization) with a budget per site.'] },
	{ k: 'writers', zh: ['一个属性多个写入者', '每个属性只有一个写入者，其他方只提交意图。', '残留的跟随者与状态动画每帧交替写桌面缩放，慢速上滑时抽搐。', '单一呈现者；意图经优先级表变成一根弹簧的目标。'], en: ['Several writers on one property', 'One writer per property; everyone else states intents.', 'A leftover follower and the state animation alternated on the home-screen scale every frame: a twitch on slow swipes.', 'One presenter; intents become one spring’s target through a priority table.'] },
	{ k: 'owner', zh: ['被拦下的写入没有主人', '每次吞掉的写入都有主人和期限，静止时对账。', '守卫吞掉“恢复可见”后漏掉一次释放，属性永久卡住。', '宿主真值账本、静止对账、真实时间的看门狗。'], en: ['Swallowed writes with no owner', 'Every swallowed write has an owner and a deadline; reconcile at rest.', 'A guard swallowed “show again”, one release was missed, and the property stuck for good.', 'A ledger of the host’s values, reconciliation at rest, wall-clock watchdogs.'] },
	{ k: 'threshold', zh: ['单阈值判定抖动', '滞回放在输入侧；时间去抖会推迟每一次真实判定。', '手在阈值附近减速，判定几帧内翻转，图标与模糊来回切换。', '采用系统自带的停顿检测（本身带滞回）；淡出 250ms。'], en: ['A single threshold flips', 'Hysteresis belongs on the input; a time debounce delays every true verdict.', 'A hand slowing near the threshold flipped the verdict within frames; icons and blur toggled.', 'The platform’s own pause detector (hysteretic by design); a 250 ms fade.'] },
	{ k: 'txn', zh: ['跨进程变化分属两帧', '要同时出现的变化放进同一个事务；同一图层只走一条提交路径。', '图标图层立即隐藏而真图标晚一帧上屏；新模糊层的挂接被同步屏障挡住，黑屏一帧；两条路径混用 180 帧乱序 10 次。', 'applyTransactionOnDraw、提交回调后再移除、先冲刷再切换路径。'], en: ['Cross-process changes in different frames', 'Changes that appear together share one transaction; one commit path per layer.', 'An icon layer hidden at once while the real icon arrived a frame later; a new blur layer’s reparent held by a sync barrier (a black frame); mixed paths reordered 10 times in 180 frames.', 'applyTransactionOnDraw, removal after the commit callback, flush before switching paths.'] },
	{ k: 'late', zh: ['迟到的“结束”回调', '异步延续带代号；无法加代号时在持有期间反转对方的写入。', '被打断的启动稍后才结束浮动图标并把原图标设为可见，约一半的快速上滑里图标重现。', '持有期间反转他人的“显示”，由持有者自己恢复；回收对象显式标记所有权。'], en: ['Late “end” callbacks', 'Async continuations carry a generation; where you cannot add one, invert the other writer while you hold the property.', 'An interrupted launch finished its floating icon late and re-showed the original: about half of quick swipes after a launch.', 'Invert others’ “show” while held, restore it yourself; mark ownership of recycled objects.'] },
	{ k: 'leak', zh: ['状态比主人活得久', '写在别人图层上的状态由你清掉，在失去句柄之前。', '写在任务自身图层上的形变没人重置，那个应用此后每次飞行都被切掉一块。', '自持句柄副本，三处清除；顺带清掉所有碰到的图层。'], en: ['State that outlives its owner', 'State you write on someone else’s layer is yours to clear, before you lose the handle.', 'A deformation left on a task’s own layer was never reset: the app was clipped in every later flight.', 'Keep your own copy of the handle; clear it in three places, and on every layer you touch.'] },
	{ k: 'surfaces', zh: ['打断时的表示层交接', '打断不是取消加新建；逐个图层建模它的生命周期。', '一个窗口 30ms 内依次在三个图层上，中间那段若无人接手就闪一帧方形裸窗。', '在结束事务里写入最后外观；快照继续外推；等后继图层设真实时间上限。'], en: ['Representation hand-over on interruption', 'An interruption is not cancel + new; model each layer’s lifetime.', 'One window lived on three layers within 30 ms; unattended, the middle one flashed a bare square window.', 'Write the last look into the finish transaction; keep extrapolating the snapshot; a wall-clock limit for the successor layer.'] },
	{ k: 'down', zh: ['手势开始时的主线程工作', '手指已经在动：DOWN 时不做同步 IPC、资源解析、解码。', '每次手势调整窗口尺寸 2–13ms；启动首帧主线程解码图标约 4ms。', '窗口常驻、缓存、按下即在后台线程预渲染。'], en: ['Main-thread work at touch-down', 'The finger is already moving: no synchronous IPC, resource parsing or decoding at DOWN.', 'A window resize per gesture took 2–13 ms; the launch’s first frame decoded the icon on the main thread (≈4 ms).', 'A permanently sized window, caches, pre-rendering on a worker from the touch-down.'] },
	{ k: 'truth', zh: ['以合成器为真值', '应用以为画了什么不等于屏幕上是什么。', '一次“GPU 用了 13ms”的怀疑，实际只有 0.3ms GPU 工作，其余在等同步屏障。', '合成器截屏、图层轨迹、GPU 事件，与 trace 逐帧对齐。'], en: ['The compositor is the ground truth', 'What the app thinks it drew is not what is on screen.', 'A suspected “13 ms of GPU” was 0.3 ms of GPU work, the rest waiting on a sync barrier.', 'Compositor captures, layer traces and GPU events, frame-aligned with the trace.'] },
	{ k: 'clock', zh: ['卡顿变跳跃', '运动时钟每帧前进有上限，欠账有上限。', '一次约 60ms 的卡顿让曲线一步跳 540px。', '每帧 ≤ 2.5 帧间隔，欠账 ≤ 100ms。'], en: ['A stall becomes a jump', 'The motion clock advances a bounded step per frame, with a bounded debt.', 'A ≈60 ms stall made a curve jump 540 px.', '≤ 2.5 frame intervals per frame, ≤ 100 ms of debt.'] },
	{ k: 'first', zh: ['第一帧画起始值', '按时间求值的动画，第一帧就在 t = 一帧。', '框架的首帧只记时间、重画起始值，松手后总有一帧静止。', '从“一帧之前”启动。'], en: ['The first frame draws the start value', 'A time-driven animation’s first frame is at t = one frame.', 'The framework’s first frame only stamped the time and redrew the start: one still frame after every release.', 'Start one frame back.'] },
	{ k: 'velocity', zh: ['速度从手指上测', '取被拖动物体在屏幕上的速度。', '手指速度约是窗口的 2.7 倍；同一图层每帧被设置两次，窗口回家前先膨胀 90px。', '记录每层的屏幕矩形，50ms 最小二乘，每帧取最后一个样本。'], en: ['Velocity measured on the finger', 'Use the dragged object’s on-screen velocity.', 'The finger moved ≈2.7× as fast as the window; a layer set twice per frame made the window swell 90 px before flying home.', 'Record each layer’s screen rect; 50 ms least squares, the last sample of each frame.'] },
	{ k: 'fit', zh: ['拟合哪个指标', '曲线变弹簧时，明确选择对齐的指标。', '总滞后（2λ）生硬、收敛（1.34λ）偏慢。', '对齐 95% 时刻（216ms，≈1.58λ）。'], en: ['Which metric to fit', 'When a curve becomes a spring, choose the metric you match.', 'Equal total lag (2λ) felt abrupt, equal settle (1.34λ) slow.', 'Match the 95% time (216 ms, ≈1.58λ).'] },
	{ k: 'bounded', zh: ['有界属性过冲', '透明度、模糊、圆角只用临界或过阻尼，或限时。', '为防过冲而处处截断速度，反而吃掉了原本该有的过冲效果。', '有界通道与普通通道分开；断点只能用带理由的 jump。'], en: ['Bounded properties overshooting', 'Alpha, blur, corners only take critical or over-damped springs, or a timed curve.', 'Clamping velocity everywhere to avoid overshoot also ate an overshoot that was meant to be there.', 'Bounded channels apart from plain ones; discontinuities only through jump with a reason.'] },
	{ k: 'progress', zh: ['用一个进度代表一切', '每个维度有自己的动力学，派生量从源头每帧重算。', '按中心进度淡出时，甩向上方图标的窗口在图标大小时仍约 45% 可见。', '透明度只按尺寸进度。'], en: ['One progress for everything', 'Each dimension has its own dynamics; derived values are recomputed from the source each frame.', 'Fading by centre progress left a window flicked toward an upper icon ≈45% visible at icon size.', 'Fade by size progress only.'] },
	{ k: 'moving', zh: ['追一个会动的目标', '依赖另一个在动的通道时，组合而不是追逐。', '关闭的窗口追正在缩放的图标，需要预测、提前量与兜底超时。', '在静止坐标里飞行，再乘桌面本帧的缩放；落地后反向位移。'], en: ['Chasing a moving target', 'When a target depends on another moving channel, compose instead of chasing.', 'A closing window chased an icon that was zooming: prediction, lead and a timeout.', 'Fly in rest coordinates, multiply by this frame’s home scale; an inverse offset on landing.'] },
	{ k: 'inline', zh: ['平台优化让 hook 失效', '后台编译会内联小方法，被内联处绕过 hook。', '一次空闲维护之后，部分界面效果只在一部分地方生效。', '让调用方去优化；启动自检、健康状态与降级。'], en: ['Platform optimizations defeat hooks', 'Background compilation inlines small methods, and inlined call sites skip hooks.', 'After idle maintenance some effects applied only in some places.', 'Deoptimize the callers; self-checks at start, a health state and degradation.'] },
	{ k: 'budget', zh: ['资源门限关掉效果', '模糊等效果可能被温控或缓存压力关掉或降帧。', '高温时窗口模糊被关；合成器的 GPU 缓存太小，模糊淡出尾段每帧重新分配图像。', '把“效果是否可用”当作事件，在满足判据的帧切换方式。'], en: ['Resource limits turn effects off', 'Thermal or cache pressure can disable effects or drop frames.', 'Window blur off when hot; a small compositor GPU cache reallocated images every frame at the end of a blur fade.', 'Treat “is the effect available” as an event; switch at a frame where the criterion holds.'] },
	{ k: 'switch', zh: ['两种外观不同的实现之间切换', '只在不可见时切换，或在逐像素一致时切换。', '一帧之内模糊从一种算法换到另一种，梯度能量 0.63 → 1.19。', '内容为空时模糊在上或在下结果相同，以此作为切换时机。'], en: ['Switching between two implementations that look different', 'Switch only when invisible, or when both are pixel-identical.', 'The blur changed algorithm within one frame: gradient energy 0.63 → 1.19.', 'With no content, blur above or below is identical: switch then.'] },
];

export default function ProblemCatalog({ lang = 'zh' }: { lang?: Lang }) {
	const en = lang === 'en';
	const L = en ? ['Principle', 'What we hit', 'What we kept'] : ['原则', '遇到的实例', '留下的做法'];
	return (
		<div className="not-prose my-8">
			<Accordion multiple>
				{ENTRIES.map((e, i) => {
					const [title, ...rows] = en ? e.en : e.zh;
					return (
						<AccordionItem key={e.k} value={e.k}>
							<AccordionTrigger>
								<span className="flex items-baseline gap-3">
									<span className="font-mono text-xs text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
									{title}
								</span>
							</AccordionTrigger>
							<AccordionContent>
								<dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
									{rows.map((r, j) => (
										<div key={j} className="contents">
											<dt>
												<Badge variant={j === 2 ? 'default' : 'secondary'}>{L[j]}</Badge>
											</dt>
											<dd className="leading-relaxed text-muted-foreground">{r}</dd>
										</div>
									))}
								</dl>
							</AccordionContent>
						</AccordionItem>
					);
				})}
			</Accordion>
		</div>
	);
}
