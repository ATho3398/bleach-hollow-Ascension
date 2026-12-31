// 앱 화면 흐름이 함께 쓰는 상태·함수 모음 (app.ts startApp 이 만들고 install* 이 채운다)
import type { CombatState } from '../../engine/combat';
import type { StatDisplay } from '../../statDisplay';
import type { RankHolderDef } from '../../data/ranks';
import type { StatId } from '../../data/schema';
import type { EvolveResult } from '../../engine/evolution';
import type { AbandonReason, ExpeditionState } from '../../engine/expedition';
import type { RaidEntry } from '../../engine/specialDungeon';
import type { AbsenceReport } from '../../engine/nest';
import type { FactionConfig } from '../../engine/faction';
import type { TrainingGameId } from '../../engine/training';
import type { IdleAccrual, SaveData, WearState } from '../../game';
import type { BattleViewOptions } from '../battleView';
import type { RotateEvent, RotateState } from '../bha/rotateResume';
import type { CloudSync, ActiveDevice } from '../../cloudSave';
import type { CloudUi } from '../cloudView';
import type { BgmTrack } from '../../data/audio/bgm';
import type { EvolveCutHooks } from '../evolutionPanel';
import type { createDevice } from '../bha/device';
import type { ScreenStack } from '../bha/select';
import type { ScreenKeep } from '../bha/screenKeep';
import type { HelpScreenId } from '../helpView';
import type { TextGuideId } from '../../engine/tutorial';
import type { ArtUrls } from '../../data/art/manifest';
import type { initTamago } from '../bha/tamago';
import type { FullStorage, TestArenaChoice } from '../../engine/testMode';
import type { TestTab } from '../testModePanel';

/** startApp 한 번에 하나. let 이던 값은 쓰기 가능, const·함수는 readonly. 각 install* 이 자기 구역의 함수를 채운다 */
export interface AppCtx {
  // ── 들어온 값 ──
  readonly host: HTMLElement;

  // ── core.ts — 저장소·화면 스택·기기 틀 (맨 먼저) ──
  readonly testOn: boolean;
  readonly local: { store: Storage; blocked: boolean; };
  readonly store: FullStorage;
  save: SaveData | null;
  slot: number;
  activeExp: ExpeditionState | null;
  confirmingTitle: boolean;
  readonly nav: ScreenStack;
  readonly dev: ReturnType<typeof createDevice>;
  readonly root: HTMLElement;

  // ── recover.ts — 튜토리얼 회복 안내 ──
  readonly TUTORIAL_REWARD_TOAST_MS: number;
  recoverOpen: boolean;
  recoverFedHook: (() => void) | null;
  readonly firstMealToast: (s: SaveData, faction: FactionConfig) => boolean;
  readonly runRecover: (faction: FactionConfig) => boolean;

  // ── guides.ts — 홈 도입·해금 안내·도움말·안내 다시 보기 ──
  homeIntroOpen: boolean;
  forceAdventure: boolean;
  readonly FORCE_HINT: { eyebrow: string; title: string; meta: string; };
  readonly runHomeIntro: (faction: FactionConfig) => boolean;
  readonly runGuide: (id: TextGuideId, faction: FactionConfig, o?: { finishLabel?: string; pauseLabel?: string; onDone?: () => void; }) => boolean;
  readonly runUnlockGuides: (faction: FactionConfig) => boolean;
  readonly runWandererGuide: (faction: FactionConfig) => boolean;
  readonly runBirth: (faction: FactionConfig) => void;
  readonly helpFaction: () => FactionConfig;
  readonly tutorialFor: () => { onDone: () => void; } | undefined;
  readonly openHelp: (screen: HelpScreenId | undefined, canReplay: boolean, onClose?: () => void) => void;

  // ── title.ts — 처음 화면·슬롯·종족·이름·설정 ──
  readonly settingsOpener: (inGame: boolean) => () => void;
  readonly reloadSlot: () => void;
  readonly titleScreen: (note?: string) => void;
  readonly enterSlot: (n: number) => void;

  // ── home.ts — 방·온천·시장·월드맵 ──
  readonly nestScreen: () => void;
  readonly openMarket: (faction: FactionConfig, s: SaveData) => void;
  readonly renderRoom: () => void;

  // ── growth.ts — 붕옥·융합·수련·환생·출발 전 확인 ──
  readonly renderHogyoku: (s: SaveData) => void;
  readonly renderTraining: (faction: FactionConfig, s: SaveData) => void;
  readonly trainLocked: (s: SaveData) => boolean;
  readonly renderRebirth: (faction: FactionConfig, s: SaveData) => void;
  readonly askDying: (s: SaveData, go: () => void) => void;
  /** 모험·전투를 막는 상태(사망·수련 중)면 안내 띠를 띄우고 true */
  readonly careBlocked: (s: SaveData) => boolean;
  /** 사망일 때만 막는다 — 온천·수련장 들어가기 */
  readonly downBlocked: (s: SaveData) => boolean;
  /** 다 된 수련을 정산하고 안 보여 준 결과를 창으로 한 번 보여 준다. 보여 줬으면 true */
  readonly showTrainingResult: (faction: FactionConfig, s: SaveData) => boolean;
  /** 옛 수련 미니게임 한 판 — 테스트 화면에서만 */
  readonly playMiniGame: (faction: FactionConfig, s: SaveData, game: TrainingGameId, again?: boolean) => void;

  // ── adventure.ts — 챕터 맵·모험 배치·무한 모험 ──
  readonly adventureHubScreen: (faction: FactionConfig) => void;

  // ── special.ts — 탑·요일던전·보스전·레이드 ──
  readonly towerScreen: (faction: FactionConfig) => void;
  readonly raidRuns: WeakMap<ExpeditionState, { entry: RaidEntry; star: number; practice: boolean; battles: CombatState[]; }>;
  readonly raidCaption: (faction: FactionConfig, exp: ExpeditionState) => string;
  readonly prepareRaidEnd: (faction: FactionConfig, exp: ExpeditionState) => () => void;
  readonly battleItemOpts: (sv: SaveData, st: CombatState) => Pick<BattleViewOptions, 'battleItem' | 'pickBattleItem'>;
  readonly expBattleItemOpts: (sv: SaveData, exp: ExpeditionState, st: CombatState) => Pick<BattleViewOptions, 'battleItem' | 'lapItem'>;

  // ── battle.ts — 첫 모험·이어 하기·모험 중 전투 ──
  readonly startTutorialRun: (faction: FactionConfig) => void;
  readonly lastGround: (s: SaveData) => string | undefined;
  readonly resumeExpedition: (exp: ExpeditionState) => void;
  readonly runBattle: (faction: FactionConfig, exp: ExpeditionState) => void;

  // ── expedition.ts — 모험 걷기·진화 연출·결산 ──
  readonly showExpedition: (faction: FactionConfig, exp: ExpeditionState, msg?: string) => void;
  readonly breakthroughScreen: (faction: FactionConfig, exp: ExpeditionState, resume: () => void) => void;
  readonly playEvolveCut: (faction: FactionConfig, s: SaveData, fromTier: number, r: Extract<EvolveResult, { ok: true; }>, onDone: () => void, fromArt?: ArtUrls, hooks?: EvolveCutHooks, statsBefore?: Record<StatId, StatDisplay>) => void;
  readonly resumePendingEvolution: () => boolean;
  readonly settleExpeditionEnd: (faction: FactionConfig, exp: ExpeditionState) => void;
  readonly endExpedition: (faction: FactionConfig, exp: ExpeditionState) => void;

  // ── testArena.ts — 테스트 모드·수련장 훈련 인형 ──
  readonly renderTest: (faction: FactionConfig, s: SaveData, tab?: TestTab) => void;
  readonly practiceScreen: (faction: FactionConfig) => void;

  // ── rank.ts — 승급전 ──
  readonly trackLockedText: (s: SaveData) => string;
  readonly rankScreen: (faction: FactionConfig) => void;
  readonly runRankBattle: (faction: FactionConfig, holder: RankHolderDef, rematch?: number) => void;

  // ── ascension.ts — 아란칼화·만해 구상화 도전 ──
  readonly askAscension: (faction: FactionConfig, s: SaveData) => void;
  readonly ascensionField: (faction: FactionConfig, came?: { beaten: number }) => void;
  readonly runAscensionBattle: (faction: FactionConfig, short?: boolean) => void;

  // ── life.ts — 꾸밈·놀던 시간·대기 보상·앱 이탈 ──
  readonly tama: ReturnType<typeof initTamago>;
  readonly dress: (wear: WearState | null) => void;
  playTick: number;

  // ── shell.ts — 화면 열기·화면 보관·재화 칩·우라하라 칩 ──
  readonly open: (id: string, render: () => void, locked?: boolean, track?: BgmTrack | null) => void;
  readonly kept: ScreenKeep<Element>;
  readonly prebuildBox: HTMLDivElement;
  readonly keepSig: (s: SaveData, faction: FactionConfig, live?: boolean, nest?: boolean) => string | null;
  readonly openKept: (id: string, sig: () => string | null, render: () => void) => void;
  readonly tickCorner: () => void;
  /** 우라하라 첫 안내가 떠 있는 세이브와 마지막으로 시간을 멈춰 둔 시각 (없음 = 안내 없음) */
  wandererHeld?: { save: SaveData; at: number } | null;
  readonly holdForGuide: (now?: number) => void;

  // ── tutorialSkip.ts — 튜토리얼 건너뛰기 버튼 ──
  tutSkipBtn: HTMLButtonElement | null;
  readonly canSkipTutorial: () => boolean;
  readonly tickTutorialSkip: () => void;

  // ── cloud.ts — 클라우드 저장·한 기기만·처음 로그인 창 ──
  readonly cloudFake: boolean;
  readonly cloud: CloudSync | null;
  readonly cloudUi: CloudUi | undefined;
  readonly readBlockedFlag: () => ActiveDevice | null;
  closeBlocked: (() => void) | null;
  readonly showLoginGate: () => void;
  /** 켤 때 로딩이 끝났다 — 그 전에 시작한 계정 로딩은 켤 때 로딩이 끝난 뒤 이어 띄운다 (C.984) */
  booted: boolean;
  readonly resumeAccountLoad: () => boolean;
  /** 계정 판이 들어온 뒤 마지막 슬롯 그림을 켤 때와 같이 받는다 (boot.ts) */
  readonly loadAccountArt: (onProgress: (done: number, total: number) => void) => Promise<void>;

  // ── save.ts — 저장·이어 하지 못한 모험 알림·방에서 한 번 보일 것 ──
  readonly persist: () => void;
  readonly showAbandonCard: (r: { reason: AbandonReason; settled: boolean; exp: ExpeditionState | null; }, _faction: FactionConfig) => void;
  resumeNote: string;
  hungryGreet: boolean;
  absence: AbsenceReport | null;
  lastPractice: TestArenaChoice | null;
  lastArena: TestArenaChoice;
  idleReport: IdleAccrual | null;
  holdRoomGuides: boolean;
  skinUnlockQueue: string[];
  skinUnlockOpen: boolean;
  guideOpen: boolean;
  readonly saveProgress: (exp: ExpeditionState) => void;

  // ── back.ts — 돌려 이어 하기·처음 화면 확인·뒤로 버튼 ──
  rotate: RotateState;
  readonly rotateEvent: (ev: RotateEvent) => void;
  readonly renderRotateCard: () => void;
  readonly askReturnToTitle: () => void;
  readonly armBackTrap: () => void;
}
