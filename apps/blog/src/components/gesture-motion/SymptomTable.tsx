import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Lang } from '@/components/lens-blur/Figure';
import { noWidow } from '@/lib/no-widow';

/** Sections of the post, by heading id (the ids Astro derives from each language's headings). */
const SECTIONS = {
	down: { zh: ['触摸按下', '触摸按下过渡的建立'], en: ['Touch-down', 'touch-down-setting-up-the-transition'] },
	drag: { zh: ['拖动', '拖动终点的在线判定'], en: ['Dragging', 'dragging-deciding-the-end-target-online'] },
	release: { zh: ['松手', '松手速度的连续'], en: ['Release', 'release-continuity-of-velocity'] },
	flight: { zh: ['飞行', '飞行属性的单一写入者'], en: ['Flight', 'flight-a-single-writer-per-property'] },
	interrupt: { zh: ['打断', '打断图层之间的交接'], en: ['Interruption', 'interruption-hand-over-between-layers'] },
	many: { zh: ['并行', '并行以记录替代全局阶段'], en: ['Concurrency', 'concurrency-records-in-place-of-a-global-phase'] },
	frame: { zh: ['上屏', '上屏提交的原子性'], en: ['Presentation', 'presentation-atomic-commits'] },
} as const;
type Section = keyof typeof SECTIONS;

const ROWS: { zh: [string, string]; en: [string, string]; at: Section }[] = [
	{ at: 'down', zh: ['手势开始时窗口滞后于手指', '触摸按下时主线程被同步调用、资源读取或解码阻塞'], en: ['The window lags behind the finger as a gesture starts', 'Synchronous calls, resource reads or decoding block the main thread at touch-down'] },
	{ at: 'drag', zh: ['拖动途中桌面图标反复淡入淡出', '对终点的判定在阈值附近反复翻转'], en: ['Home screen icons fade in and out repeatedly during a drag', 'The decision about the end target flips repeatedly near its threshold'] },
	{ at: 'release', zh: ['松手后窗口停顿一帧或突然变速', '松手后的动画不继承手指的速度，或第一帧重绘起始值'], en: ['The window pauses for a frame or changes speed abruptly at release', 'The animation after release does not inherit the finger’s velocity, or its first frame redraws the start value'] },
	{ at: 'release', zh: ['动画进行中触摸没有响应', '动画期间输入被忽略'], en: ['Touches get no response while an animation runs', 'Input is ignored for the duration of the animation'] },
	{ at: 'flight', zh: ['画面在两个取值之间跳动', '两个写入者在每一帧写入同一属性'], en: ['The picture jumps between two values', 'Two writers write the same property in every frame'] },
	{ at: 'flight', zh: ['停顿之后窗口一步跳出很远', '动画按真实时间求值，停顿期间的位移在一帧内补齐'], en: ['After a stall the window jumps a long way in one step', 'The animation is evaluated at real time and makes up the stall’s displacement in one frame'] },
	{ at: 'interrupt', zh: ['打断之后窗口先停住，再匀速移动', '新的控制方没有继承旧控制方的速度'], en: ['After an interruption the window stops, then moves at constant speed', 'The new controller does not inherit the old one’s velocity'] },
	{ at: 'interrupt', zh: ['图标在应用飞行期间出现在桌面上', '被打断流程的结束通知晚于新流程的开始，改写了后者的状态'], en: ['An icon appears on the home screen while its app is in flight', 'The completion notice of the interrupted flow arrives after the new flow has started and overwrites its state'] },
	{ at: 'interrupt', zh: ['某个应用此后每次打开都被裁去一部分', '写入其他所有者图层的属性没有被清除'], en: ['One app is cropped on every later open', 'A property written to another owner’s layer was never cleared'] },
	{ at: 'many', zh: ['窗口落在图标旁边，或在落地前等待图标', '飞行的目标是一个自身也在运动的对象'], en: ['The window lands beside its icon, or waits for it before landing', 'The flight’s target is an object that is itself in motion'] },
	{ at: 'frame', zh: ['一帧黑屏、图标缺失一帧，或模糊在一帧内恢复清晰', '应当同时出现的两个变化分属两次提交'], en: ['A frame of black, an icon missing for one frame, or a blur turning sharp within one frame', 'Two changes that should appear together belong to two commits'] },
];

/** A symptom-first index of the post: what you see, its usual cause, and the section about it. */
export default function SymptomTable({ lang = 'zh' }: { lang?: Lang }) {
	const en = lang === 'en';
	return (
		<div className="not-prose my-8">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{en ? 'Symptom' : '现象'}</TableHead>
						<TableHead>{en ? 'Common cause' : '常见成因'}</TableHead>
						<TableHead>{en ? 'Section' : '章节'}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{ROWS.map((r, i) => {
						const [what, why] = en ? r.en : r.zh;
						const [title, id] = SECTIONS[r.at][en ? 'en' : 'zh'];
						return (
							<TableRow key={i}>
								<TableCell className="align-top font-medium whitespace-normal text-pretty">{noWidow(what)}</TableCell>
								<TableCell className="align-top whitespace-normal text-pretty text-muted-foreground">{noWidow(why)}</TableCell>
								<TableCell className="align-top whitespace-nowrap">
									<a className="underline decoration-border underline-offset-4 hover:decoration-foreground" href={`#${id}`}>
										{title}
									</a>
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
		</div>
	);
}
