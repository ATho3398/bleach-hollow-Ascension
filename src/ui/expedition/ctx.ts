// 모험 걷기 화면 구역들이 함께 쓰는 값·DOM·함수 모음 (expeditionView.ts 가 만들고 setup* 이 차례로 채운다)
import type { ExpeditionState, PendingBattle } from '../../engine/expedition';
import type { FactionConfig } from '../../engine/faction';
import type { PixelFxSheet } from '../bha/pixelFx';
import type { ExpClock } from '../bha/expClock';
import type { WalkScene } from '../bha/walk';
import type { WalkAhead } from '../bha/walkAhead';
import type { RoadPlanner } from '../bha/road';
import type { ExpeditionViewHandlers } from './options';

/** 걷기 화면 하나에 하나. setup* 은 적힌 차례대로 한 번씩 실행된다 */
export interface ExpeditionCtx {
  // ── 들어온 값 ──
  readonly root: HTMLElement;
  readonly faction: FactionConfig;
  readonly exp: ExpeditionState;
  readonly h: ExpeditionViewHandlers;
  readonly startMsg: string;

  // ── clock.ts — 걷기 시계·멈춤·전투로 넘어감·귀환/계속 ──
  paused: boolean;
  msg: string;
  readonly tn: (id: string) => string;
  held: boolean;
  dead: boolean;
  away: boolean;
  chest: null | 'come' | 'strike' | 'open' | 'result';
  chestSteady: boolean;
  sparkSheet: PixelFxSheet | null;
  junctionGuided: boolean;
  readonly clock: ExpClock;
  readonly stepMs: number;
  readonly nextStep: () => void;
  readonly resumeClock: () => void;
  encounterWait: number;
  lastWatch: number;
  unhold: () => void;
  readonly dispose: () => void;
  battleRef: PendingBattle | null;
  readonly enterBattle: () => void;
  readonly endRest: () => void;
  readonly autoChoose: () => void;
  readonly doReturn: () => void;
  readonly doContinue: () => void;
  readonly pickEvent: (choice: number | null) => void;

  // ── steps.ts — 한 칸 걷기와 도착한 칸 처리 ──
  readonly tick: () => void;
  readonly pickBranch: (nodeId: string) => void;

  // ── hud.ts — 위 상태 줄·걷는 그림·앞의 것 ──
  readonly helpBtn: HTMLButtonElement;
  readonly frenzyChip: HTMLElement;
  readonly aheadChip: HTMLElement;
  readonly nextElite: () => boolean;
  readonly meters: HTMLDivElement;
  readonly condChip: { el: HTMLElement; set: (frac: number, text: string, danger: boolean, extra?: string, full?: string) => void; };
  readonly fullChip: { el: HTMLElement; set: (frac: number, text: string, danger: boolean, extra?: string, full?: string) => void; };
  readonly riskChip: { el: HTMLElement; set: (frac: number, text: string, danger: boolean, extra?: string, full?: string) => void; };
  readonly hpBox: HTMLDivElement;
  readonly slotsLine: HTMLElement;
  readonly chips: HTMLElement;
  readonly walk: WalkScene;
  readonly msgEl: HTMLParagraphElement;
  readonly healFx: HTMLSpanElement;
  readonly ahead: WalkAhead;
  approaching: boolean;
  justPicked: boolean;
  junctionHoldUntil: number;
  restArrived: boolean;
  readonly sceneWrap: HTMLElement;
  readonly planner: RoadPlanner;
  readonly banner: HTMLDivElement;
  eventNote: string;
  eventBack: (() => void) | null;

  // ── pause.ts — 일시정지 창·모험 중단·가방 버튼 ──
  readonly pauseBtn: HTMLButtonElement;
  readonly closePause: () => void;
  readonly syncAbortBtn: () => void;
  readonly bagBtn: HTMLButtonElement;
  readonly mazeHud: HTMLDivElement;
  readonly sheetBox: HTMLDivElement;
  readonly veil: { root: HTMLElement; stopBtn: HTMLButtonElement; blockBtn: HTMLButtonElement; sync: () => void; };
  readonly autoFade: HTMLElement;
  readonly main: HTMLElement;

  // ── paint.ts — 숫자·막대·화면 다시 그리기·미로 지도 ──
  fillOver: { full: number; cond: number; hp: number } | null;
  readonly paintMeters: () => void;
  readonly render: () => void;
  readonly goalName: () => string;

  // ── sheets.ts — 갈림길·바퀴 끝 창 ──
  readonly applyJunctionHold: () => void;
  readonly junctionSheet: () => HTMLElement[];
  readonly lapText: (run: number) => string;
  readonly nestSheet: () => HTMLElement[];

  // ── chest.ts — 보물 상자·사건 창 ──
  readonly isChestEvent: () => boolean;
  readonly startChest: () => void;
  readonly lootSheet: () => HTMLElement[];
  readonly eventSheet: () => HTMLElement[];
}
