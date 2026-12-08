import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Lang } from '@/components/lens-blur/Figure';

/** Sections of the post, by heading id (the ids Astro derives from each language's headings). */
const SECTIONS = {
	down: { zh: ['按下的那一刻', '按下的那一刻'], en: ['The moment of touch-down', 'the-moment-of-touch-down'] },
	drag: { zh: ['拖动时：猜手要去哪', '拖动时猜手要去哪'], en: ['While dragging: guessing where the hand is going', 'while-dragging-guessing-where-the-hand-is-going'] },
	release: { zh: ['松手：接住手的速度', '松手接住手的速度'], en: ['Letting go: catching the speed of the hand', 'letting-go-catching-the-speed-of-the-hand'] },
	flight: { zh: ['飞行中：一个值只听一个人的', '飞行中一个值只听一个人的'], en: ['In flight: one owner per value', 'in-flight-one-owner-per-value'] },
	interrupt: { zh: ['中途改主意：打断不是重来', '中途改主意打断不是重来'], en: ['Changing its mind: an interruption is not a restart', 'changing-its-mind-an-interruption-is-not-a-restart'] },
	many: { zh: ['几件事同时发生', '几件事同时发生'], en: ['Several things at once', 'several-things-at-once'] },
	frame: { zh: ['最后一步：同一帧上屏', '最后一步同一帧上屏'], en: ['The last step: reaching the screen in the same frame', 'the-last-step-reaching-the-screen-in-the-same-frame'] },
} as const;
type Section = keyof typeof SECTIONS;

const ROWS: { zh: [string, string]; en: [string, string]; at: Section }[] = [
	{ at: 'down', zh: ['刚开始滑动时有点“粘”', '手指按下的那一刻，主线程在做耗时的工作'], en: ['The first moment of a swipe feels sticky', 'The main thread is busy with slow work just as the finger lands'] },
	{ at: 'drag', zh: ['滑到一半，桌面图标闪烁', '“要去哪”的判断在临界线附近来回翻转'], en: ['Halfway up, the home screen icons flicker', 'The guess about where the gesture is going flips back and forth near a threshold'] },
	{ at: 'release', zh: ['松手的一瞬间，窗口顿一下', '松手后的动画从零速度起步，或它的第一帧还画在起点'], en: ['The window stalls for an instant at release', 'The animation after release starts from zero speed, or its first frame is drawn at the start'] },
	{ at: 'release', zh: ['动画播放时，再碰它没反应', '动画期间不接收触摸'], en: ['Touching an animation while it plays does nothing', 'Touches are ignored while an animation runs'] },
	{ at: 'flight', zh: ['画面在两个状态之间来回抖', '两段逻辑每帧都在写同一个值'], en: ['The picture twitches between two states', 'Two pieces of logic write the same value every frame'] },
	{ at: 'flight', zh: ['卡了一下之后，窗口一步跳出很远', '动画按真实时间计算位置，卡顿后一次补齐'], en: ['After a hitch, the window leaps forward', 'The animation computes its position from the real clock and catches up in one step'] },
	{ at: 'interrupt', zh: ['打断之后，窗口先停住再匀速走', '新动画没有接上旧动画的速度'], en: ['After an interruption, the window stops, then moves at a constant speed', 'The new animation did not take over the old one’s speed'] },
	{ at: 'interrupt', zh: ['图标在不该出现的时候出现了', '被打断的那段流程，“结束”通知来晚了，改写了新流程的状态'], en: ['An icon appears when it should not', 'A late “finished” notice from the interrupted flow overwrites the new one’s state'] },
	{ at: 'interrupt', zh: ['某个应用此后每次打开都缺一块', '留在别人图层上的设置没有被清掉'], en: ['One app is missing a piece every time it opens from then on', 'A setting left on someone else’s layer was never cleared'] },
	{ at: 'many', zh: ['窗口落到图标上时偏一点，或停下来等图标', '去追一个自己也在动的目标'], en: ['The window lands slightly off its icon, or waits for it', 'It chases a target that is itself moving'] },
	{ at: 'frame', zh: ['闪一帧黑屏、图标缺一帧、模糊突然清晰一帧', '本该同时出现的两个变化，分在了两批提交里'], en: ['A frame of black, a missing icon, or the blur turning sharp for one frame', 'Two changes that belong together reach the screen in different batches'] },
];

/** A symptom-first index of the post: what you see, its usual cause, and the section about it. */
export default function SymptomTable({ lang = 'zh' }: { lang?: Lang }) {
	const en = lang === 'en';
	return (
		<div className="not-prose my-8">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{en ? 'What you see' : '你看到的'}</TableHead>
						<TableHead>{en ? 'Usual cause' : '通常的原因'}</TableHead>
						<TableHead>{en ? 'Section' : '见'}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{ROWS.map((r, i) => {
						const [what, why] = en ? r.en : r.zh;
						const [title, id] = SECTIONS[r.at][en ? 'en' : 'zh'];
						return (
							<TableRow key={i}>
								<TableCell className="align-top font-medium whitespace-normal text-pretty">{what}</TableCell>
								<TableCell className="align-top whitespace-normal text-pretty text-muted-foreground">{why}</TableCell>
								<TableCell className="align-top whitespace-normal text-pretty">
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
