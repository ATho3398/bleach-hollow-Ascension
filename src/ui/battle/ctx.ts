// 전투 화면 구역들이 함께 쓰는 값·DOM·함수 모음 (battleView.ts 가 만들고 setup* 이 차례로 채운다)
import type { Block, CombatEvent, CombatInput, CombatParams, CombatState } from '../../engine/combat';
import type { FactionConfig } from '../../engine/faction';
import type { HpBar } from '../bha/v2/battle';
import type { HeadGauge, FloatKind, FloatOpts } from '../bha/battle';
import type { TutorialHandle } from '../tutorialOverlay';
import type { FxCue } from '../fx';
import type { BlockRole } from '../../engine/faction';
import type { LiberationLabels } from '../labels';
import type { EnemyDef } from '../../data/schema';
import type { FxSettings } from '../fxSettings';
import type { ArtUrls } from '../../data/art/manifest';
import type { AnimPlayer } from '../bha/animPlayer';
import type { LiveFlame } from '../bha/liveFlame';
import type { TrayParts } from '../bha/battle';
import type { StatusMark } from '../../engine/combat/statusMarks';
import type { CombatStanceKit } from '../../engine/combat/combat';
import type { BankaiAura } from '../bha/bankaiAura';
import type { AttackFxDriver } from '../attackFx';
import type { BattleViewOptions } from './options';
import type { LogLine } from './text';

/** 전투 한 판에 하나. let 이던 값은 쓰기 가능, const·함수는 readonly. setup* 은 적힌 차례대로 한 번씩 실행된다 */
export interface BattleCtx {
  // ── 들어온 값 ──
  readonly root: HTMLElement;
  readonly faction: FactionConfig;
  readonly s: CombatState;
  readonly opts: BattleViewOptions;

  // ── field.ts — 무대: 이름·상태 칩·체력 줄·몸 그림·펫 ──
  readonly bf: FactionConfig;
  readonly labels: { riskGauge: string; defeatState: string; huntingGround: string; factionName: string; role: Record<BlockRole, string>; skillBlock: string; liberation: LiberationLabels; voidBlock: string; chain: string; families: FactionConfig['families']; matchupText: FactionConfig['matchupText']; };
  readonly p: CombatParams;
  readonly enemy: EnemyDef;
  readonly enemyName: string;
  readonly top: number;
  readonly capNow: () => number;
  readonly overTierName: (chain: number) => string | null;
  readonly hardName: string;
  readonly cap: number;
  readonly fx: FxSettings;
  readonly elementChip: () => HTMLElement;
  readonly foeElDot: HTMLSpanElement;
  readonly fillFoeElDot: () => void;
  readonly isBoss: boolean;
  readonly foeHead: HTMLElement;
  readonly fieldTags: HTMLDivElement;
  readonly patternView: { label: string; icon: string; } | null;
  readonly phaseChip: HTMLSpanElement;
  readonly phaseText: () => string;
  readonly minionText: HTMLSpanElement;
  readonly minionChip: HTMLSpanElement;
  readonly castGauge: HeadGauge;
  readonly stanceGauge: HeadGauge;
  readonly sealGauge: HeadGauge;
  readonly guardGauge: HeadGauge;
  readonly weakenGauge: HeadGauge;
  blockedUntil: number;
  blockedDamage: number;
  readonly totals: { seal: number; guard: number; stance: number; weaken: number; };
  readonly foe: HTMLElement;
  readonly heroArt: ArtUrls;
  readonly hero: { root: HTMLElement; body: HTMLElement; };
  readonly heroSecond: { set(on: boolean): void; stop(): void; readonly on: boolean; anim: AnimPlayer | null; } | null;
  readonly heroAnim: AnimPlayer | null;
  readonly liveFlame: LiveFlame | null;
  readonly foeAnim: AnimPlayer | null;
  readonly enemyHp: HpBar;
  readonly shownMaxHp: () => number;
  readonly playerHp: HpBar;
  readonly drawEnemyHp: () => void;
  readonly drawExecLines: () => void;
  readonly meMarks: HTMLElement;
  readonly foeMarks: HTMLElement;
  execAcc: () => number;
  readonly units: HTMLDivElement;
  readonly execRing: HTMLButtonElement;
  readonly petEl: HTMLElement | null;
  readonly pet2El: HTMLElement | null;
  readonly floats: HTMLDivElement;
  readonly log: HTMLDivElement;
  readonly arena: HTMLElement;
  readonly fxFlash: HTMLDivElement;
  readonly fxLayer: HTMLDivElement;

  // ── panel.ts — 아래 판·위 줄: 블록 칸·해방·막기·소모품·장비·시간·화면 조립 ──
  readonly voidChip: { root: HTMLElement; value: HTMLElement; };
  readonly tray: TrayParts;
  readonly trayNote: HTMLParagraphElement;
  readonly libOn: boolean;
  readonly libBtn: HTMLButtonElement;
  readonly libTime: HTMLSpanElement;
  readonly hintFull: string;
  readonly hintDuring: string;
  readonly libChipName: HTMLSpanElement;
  readonly libChipRoot: { root: HTMLSpanElement; value: HTMLSpanElement; };
  readonly marks: { update: (marks: readonly StatusMark[]) => void; };
  readonly stanceKit: CombatStanceKit | null;
  readonly stanceBtn: HTMLButtonElement | null;
  stanceShown: string;
  readonly kitLine: HTMLDivElement;
  cineCaption: number;
  cineCapTimer: number;
  readonly libCut: HTMLDivElement;
  readonly libReadyNotice: HTMLElement;
  readonly libReadyRose: (ready: boolean) => boolean;
  readonly bankaiAura: BankaiAura | null;
  readonly guardBtn: { root: HTMLButtonElement; meta: HTMLSpanElement; };
  readonly guardNameEl: HTMLElement;
  readonly guardFill: HTMLElement;
  readonly itemBtn: { root: HTMLButtonElement; meta: HTMLSpanElement; };
  readonly gearBtn: { root: HTMLButtonElement; meta: HTMLSpanElement; };
  readonly roles: HTMLDivElement;
  readonly legendRow: HTMLDivElement;
  readonly controls: HTMLElement;
  paused: boolean;
  overlayOpen: boolean;
  armedItem: { count: number; onUse: () => void; } | undefined;
  tutorialOpen: boolean;
  stopped: boolean;
  autoOn: boolean;
  autoResultTimer: number;
  releaseAutoLock: () => void;
  unhold: () => void;
  unaway: () => void;
  unflip: () => void;
  readonly stop: () => void;
  readonly halted: () => boolean;
  readonly pauseBtn: HTMLButtonElement;
  readonly helpBtn: HTMLButtonElement;
  readonly timeNum: HTMLElement;
  readonly timeEl: HTMLSpanElement;
  readonly bar: HTMLDivElement;
  riskChipValue: HTMLElement | null;
  riskChipRoot: HTMLElement | null;
  readonly riskRel: { floor: number; minRisk: number; limit: number; } | null;
  readonly kitRelBtn: HTMLButtonElement | null;
  readonly riskDrn: { limit: number; shotCost: number; tickSeconds: number; tickCost: number; } | null;
  readonly riskChipName: HTMLSpanElement;
  readonly riskChipExtra: HTMLSpanElement;
  readonly flashVoid: HTMLDivElement;
  readonly flashHit: HTMLDivElement;
  readonly app: HTMLElement;
  readonly quit: (done?: () => void) => void;

  // ── script.ts — 덮개 창·전투 튜토리얼 각본·안내 카드·블록 줄 뒤집기 ──
  overlayEl: HTMLElement | null;
  readonly showOverlay: (inner: HTMLElement) => HTMLElement;
  readonly hideOverlay: () => void;
  readonly ovMark: (iconId: string, color?: string) => HTMLSpanElement;
  tutorial: TutorialHandle | null;
  readonly syncPausedLook: () => boolean;
  readonly scripted: boolean;
  scriptReady: boolean;
  scriptCard: TutorialHandle | null;
  readonly scriptHold: () => boolean;
  scriptPending: { input: CombatInput; at: number; stage: string } | null;
  scriptResumed: number;
  readonly pumpScriptInput: (now: number) => void;
  readonly syncScript: () => void;
  readonly evoOffNote: (b: Block) => string;
  readonly startTutorial: (auto?: boolean) => void;
  trayFlip: boolean;

  // ── floats.ts — 숫자 띄우기·번쩍임·공격 연출 준비 ──
  readonly say: (line: LogLine) => void;
  readonly probe: Record<string, unknown>[] | null;
  readonly note: (type: string, extra: Record<string, unknown>) => number | undefined;
  readonly spawnFloat: (kind: FloatKind, text: string, opt?: FloatOpts) => undefined;
  readonly flash: (cls: string, ms?: number) => void;
  readonly shake: () => void;
  readonly cues: FxCue[];
  readonly attack: AttackFxDriver;
  readonly n0: (v: number) => string;
  readonly myUnit: number;
  readonly hurtUnit: number;
  readonly blockFloats: (e: Extract<CombatEvent, { kind: 'block'; }>) => void;
  readonly kitClone: (delayMs?: number) => void;
  readonly stanceClone: () => void;

  // ── react.ts — 전투 사건 → 소리·숫자·연출 ──
  heavyInFlight: boolean;
  readonly react: (e: CombatEvent) => undefined;

  // ── tray.ts — 블록 칸 그리기 ──
  down: { uid: number; id: number } | null;
  readonly indexOfUid: (uid: number) => number;
  readonly drawTray: () => void;

  // ── hud.ts — 체력·게이지·칩 그리기 ──
  readonly drawHud: () => void;

  // ── input.ts — 누르기·끌기·단축키 ──
  readonly queue: CombatInput[];
  readonly endPress: () => void;
  readonly drawExecRing: () => void;

  // ── loop.ts — 진행 고리·승패 창·조우 띠 (맨 마지막) ──
  acc: number;
}
