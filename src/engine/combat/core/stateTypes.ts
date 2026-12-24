// 전투 중 상태의 구조 — CombatState·CombatEvent·입력·각본·해방·보스 상태 타입

import { type DetachState } from '../detachFx';
import type { Matchup } from '../../../data/elements';
import type { ChainBonusKind, EnemyDef, SkillRole, Stats } from '../../../data/schema';
import type { FinisherKind } from '../../runLog';
import type { Rng } from '../../rng';
import type { PrdCounters } from '../prd';
import type { Block, Tray } from '../tray';
import type { UniqueState } from '../legendUnique';
import type { T4State } from '../trait4';
import type { EvoState } from '../evoUnique';
import type { AbilityProc, ActiveGearEffect, BattleItemEffect, BossSetup, CombatParams, ElemHit } from './paramTypes';

/** 전투 중 초월자 전용 블록 상태 (GDD 12-4 v6.048): 반격 창(끝 틱·그 공격 손실 체력) · 스택 · 되살아남 · 기록(반격 성공·마무리 기술·되살아남) */
export interface KitCombatState {
  counterUntil: number;
  counterLost: number;
  stack: number;
  revived: boolean;
  counters: number;
  finishers: number;
  revives: number;
  /** 지금 게이지 (붕옥 감응도 — 원정 리스크로 시작 + 붕옥 블록 상승 − 프라고르 소모, floor~limit, v6.054) · 해방 중 깎인 합 · 해방 진입·풀림(문턱 밑) 횟수 · 준비 알림을 띄웠나 (GDD 12-4 v6.052) */
  risk: number;
  riskSpent: number;
  modeEnters: number;
  modeExits: number;
  readyShown: boolean;
  /** 회피 치명 버프가 끝나는 틱 (−1 = 없음, GDD 12-4 v6.066) · 버프가 붙은 횟수 */
  evadeBuffUntil: number;
  evadeBuffs: number;
  /** 게이지 소모형 (GDD 12-4 v6.069 이치고): 남은 충전 평타 · 수련 게이지 · 두 번째 해방(무월) 중인가 · 그 스택 · 기록(두 번째 해방 진입·마무리 평타) */
  charges: number;
  mastery: number;
  second: boolean;
  /** 첫 해방 중 주기 소모까지 남은 틱 · 평타 수(추가 생성 주기) */
  drainTimer: number;
  basics: number;
  finalStack: number;
  secondEnters: number;
  finals: number;
  /** 자세 모드 (GDD 12-4 천년혈전, C.460): 지금 자세 번호 · 자세마다 스택·스택이 사라지는 틱 · [자세]를 다시 누를 수 있는 틱 · 유지 틱(hold) ·
   *  발도 충전 중(누른 블록 uid·시작 틱) · 다음 평타 발도 배율(1 = 없음) · 자세 무너짐 끝 틱 · 패링 창이 열렸나 · 기록(자세 변경·패링 성공/실패·자세 무너짐) */
  stance: number;
  stanceStacks: number[];
  stanceUntil: number[];
  stanceReadyAt: number;
  holdTicks: number;
  draw: { uid: number; startTick: number } | null;
  drawPower: number;
  brokenUntil: number;
  parryOpen: boolean;
  switches: number;
  parries: number;
  parryFails: number;
  breaks: number;
  /** 마무리 평타 연출 중 (C.473): 시작·타격·끝 틱. 없으면 null */
  cine: { start: number; hit: number; end: number } | null;
}

/** 엔진이 받는 입력 (GDD 3-5, 17-2: 블록 순서는 바꿀 수 없다 — 나온 순서대로 쓴다).
 *  use: 바의 cell 번째 블록 클릭 — 붙어 있는 같은 계열 공격 블록(막기·회복·기본 블록은 같은 특성)이 함께 발동해 체인이 된다 (GDD 17-3).
 *  liberate: 해방 (GDD 83장: 게이지 100 이면, 한 전투 여러 번). 저장형 필살기('stored')는 C.134 에 삭제 (GDD 83장). */
export type CombatInput =
  | { type: 'use'; cell: number; /** 누른 블록 (C.603): 있으면 적용 순간의 칸을 uid 로 찾는다 — 한 틱에 여러 번 눌러 앞 블록이 빠져도 그 블록 */ uid?: number }
  | { type: 'liberate' }
  /** 막기 (GDD 105장 수정 v5.233): 게이지가 다 차야 누른다 */
  | { type: 'guard' }
  /** 소모품 칸의 전투용 소모품 (전투당 1회) · 장비 발동 (쿨다운) — GDD 105장 수정 3·4 */
  | { type: 'item' }
  | { type: 'gear' }
  /** 자세 바꾸기 (GDD 12-4 천년혈전, C.460 — kit.stance 만): [자세] 버튼, 재사용 대기 switchSeconds */
  | { type: 'stance' }
  /** 발도 충전 (C.460 — draw 자세): 바의 cell 번째 지금 자세 블록을 누르기 시작 · 떼기(그 블록이 쓰이며 다음 평타 강화) */
  | { type: 'draw'; cell: number }
  | { type: 'draw-release' }
  /** 처형 막기 (GDD 8-8 v6.160 ④, C.531): 허무 적의 처형 시도 중 원형 표식을 누름 — 줄어드는 원이 표식 테두리에 닿는 순간 ± 판정 안이면 막기, 밖이면 처형당함 */
  | { type: 'execute-guard' };

export type CombatStatus = 'playing' | 'won' | 'lost';
/** 패배 까닭: 체력 0 · 시간 제한 · 허무 적에게 처형당함 (GDD 8-8 v6.160 ④, C.531) */
export type LossReason = 'hp' | 'timeout' | 'executed';

export interface Finisher {
  kind: FinisherKind;
  traitId: string | null;
  /** 마무리 일격 블록의 속성 (속성 없는 공격은 null) */
  element: string | null;
  /** 마무리 일격 블록의 계열 (계열 없는 블록은 null) */
  family?: string | null;
  /** 마무리 일격이 흡수 조건을 채우는 우위 공격이었는가 (GDD 20-2: 상성 우위, 약점 없는 적은 아무 스킬 블록) */
  weak?: boolean;
  /** 마무리 일격의 상성 */
  matchup?: Matchup;
  /** 지속 피해(kind dot) 마무리: 그 지속 피해의 속성 (C.532, GDD 8-5 v6.164 독 진화 조건 — 독 지속 피해 = 독 속성). 속성 없는 지속 피해(진화체 자기장 등)는 없음 */
  dotElement?: string;
}

/** 적 공격 한 번의 분류 (GDD 245장 11): 물리·특수. 혼합(옛 평균)은 굴린 뒤라 없음 — 각본 전투 등 분류를 안 쓰는 피해는 표시 없음 */
export type HitCategory = 'physical' | 'special';

/** 화면 연출용 사건. 화면이 drainCombatEvents 로 비우며 그린다 */
export type CombatEvent =
  /** rate = 간격이 모션보다 짧아 빨리 감은 배율 (GDD 7-2 '빠른 간격의 모션', C.448 — 없으면 1. 앞 자르기는 swing.atTick 이 정한 타격 시각으로 화면이 맞춘다) */
  | { kind: 'player-attack'; damage: number; matchup: Matchup; crit?: boolean; elem?: ElemHit; landed?: boolean; rate?: number; kitShot?: string; kitFinisher?: boolean; kitClone?: boolean; kitMotion?: string; evoShot?: string; evoShotElement?: string; evoShotFx?: { family: string; stage: number } }
  /** cat = 이번 공격 분류 (GDD 245장 11 — 혼합 적은 공격마다 굴림, 화면 피해 숫자·로그 물리/특수 표시) */
  | { kind: 'enemy-attack'; damage: number; guarded: boolean; matchup: Matchup; crit?: boolean; landed?: boolean; cat?: HitCategory }
  /** kitName·kitFx·kitCounter·kitFinisher = 초월자 전용 블록(GDD 12-4 v6.048): 기술 이름 · 연출 키 · 반격 성공 · 마무리 기술(흑관 등) */
  | { kind: 'block'; block: Block['kind']; traitId: string | null; family: string | null; element: string | null; matchup: Matchup; role: SkillRole | null; chain: number; damage: number; weak: boolean; heal: number; guardSeconds: number; bonus: ChainBonusKind | null; crit?: boolean; elem?: ElemHit; landed?: boolean; noDamage?: boolean; kitName?: string; kitFx?: string; kitCounter?: boolean; kitFinisher?: boolean; kitCharge?: number; motionId?: number }
  /** 블록 몸동작 시작 (GDD 7-2 '블록 연속 사용 = 절충안'·'모션과 이펙트는 따로 계산', C.448): id = 그 블록 사건의 motionId. 누른 순서대로 줄을 서서 앞 모션이 끝나면 시작.
   *  rate 재생 배율 · trim 앞에서 자른 길이(1배 초). 이펙트·피해는 블록을 쓴 순간의 시간줄 그대로(이 사건과 무관) */
  | { kind: 'block-motion'; id: number; rate: number; trim: number; /** 시작부터 몸 타격까지(초) — 짧은 동작은 늘인 준비 동작 끝 (GDD 7절 v6.320, C.610). 화면이 몸 타격을 여기에 맞춘다 */ hit?: number; /** 타격 뒤 타격 자세 멈춤(초, C.610) */ hold?: number }
  /** 재생 중인 블록 몸동작 뒤에 블록이 줄을 섰다: 남은 부분을 rate 배속으로 (GDD 7-2 절충안) */
  | { kind: 'motion-hasten'; id: number; rate: number }
  /** 블록이 줄에 섰다 (GDD 7절 v6.295, C.603): 그 블록 uid · 줄 순서(1부터) — 앞 블록 시간줄이 끝나면 차례대로 쓰인다 */
  | { kind: 'block-queue'; uid: number; order: number }
  /** 초월자 반격 창이 열렸다 (GDD 12-4 v6.048 경화수월): seconds 동안 반격 블록 테두리 발광 */
  | { kind: 'kit-window'; seconds: number }
  /** 초월자 대사 띠 (반격 성공·되살아남 등) */
  | { kind: 'kit-line'; text: string; tone: 'counter' | 'revive' | 'finisher' | 'stance' }
  /** 마무리 평타 연출 시작 (C.473, GDD 12-4 v6.102): 무적·정지 seconds, 피해는 hitSeconds 뒤 */
  | { kind: 'kit-cine'; seconds: number; hitSeconds: number }
  /** 자세 모드 (GDD 12-4 천년혈전, C.460): 자세가 바뀜 · 패링 성공/실패 · 자세 무너짐(받는 피해 + seconds 초) · 천쇄참월 불 켠 블록 수 */
  | { kind: 'kit-stance'; stance: string; name: string }
  | { kind: 'kit-parry'; ok: boolean }
  | { kind: 'kit-break'; seconds: number }
  | { kind: 'kit-lantern'; lit: number }
  /** 초월자 스택이 바뀌었다 (영창 등): 지금 값·가득 값 */
  | { kind: 'kit-stack'; stack: number; full: number }
  | { kind: 'heavy-cast'; seconds: number }
  /** 강공격 빔 발사 준비 (GDD 245장 3): 예고가 끝나는 틱(atTick)에 빔이 닿고 그 순간 피해 판정 — 화면은 지금 공격 모션을 시작해 빔이 atTick 에 닿게 한다(타격 지연 hitDelay.heavy 만큼 앞서). 그 뒤 heavy-hit 는 landed: true */
  | { kind: 'heavy-windup'; atTick: number }
  | { kind: 'heavy-hit'; damage: number; guarded: boolean; reflected: number; matchup: Matchup; crit?: boolean; landed?: boolean; cat?: HitCategory }
  /** 휘두르기 (GDD 214장, C.357): 공격이 발동했고 피해는 atTick 에 들어간다. hit = 그때 다시 나올 사건(landed: true). 화면은 이때 공격 모션을 시작하고, 피해 숫자·체력 막대는 hit 가 나올 때 */
  | { kind: 'swing'; hit: SwingHit; atTick: number }
  /** 독 지속 피해 한 번 (GDD 20-2) */
  | { kind: 'dot'; target: 'enemy' | 'player'; damage: number }
  /** 혈 흡혈 회복 (GDD 20-2) */
  | { kind: 'drain'; target: 'enemy' | 'player'; heal: number }
  | { kind: 'seal'; seconds: number }
  | { kind: 'stance'; seconds: number }
  | { kind: 'stance-end' }
  | { kind: 'counter'; damage: number; guarded: boolean; matchup: Matchup; crit?: boolean; landed?: boolean; cat?: HitCategory }
  /** 해방 게이지가 찼다 (GDD 83장) */
  | { kind: 'liberation-ready' }
  | { kind: 'spawn'; index: number; block: Block['kind'] }
  /** 콤보 발동: 콤보 블록이 바 맨 오른쪽에 생겼다 (GDD 17-3) */
  | { kind: 'combo'; comboId: string }
  | { kind: 'shuffle' }
  /** 해방 시작 (GDD 83장·106장 4): 지속 초, 고유 효과(레스렉시온/만해) 여부. endless = 리스크 소모형 모드(지속 시간 없음, GDD 12-4 v6.050) */
  | { kind: 'liberate'; seconds: number; unique: boolean; endless?: boolean; name?: string }
  /** 리스크 소모형 모드에서 블록을 써 리스크가 깎였다 (GDD 12-4 v6.050): 깎인 양 · 남은 값 */
  | { kind: 'kit-risk'; spent: number; risk: number }
  /** 소모품 사용 (GDD 105장 수정 3): heal = 회복량, haste = 각성 초 */
  | { kind: 'item'; id: string; effect: BattleItemEffect['effect']; heal: number }
  /** 장비 발동 (GDD 105장 수정 4): shield = 방패 초, burst = 준 피해 */
  | { kind: 'gear'; id: string; effect: ActiveGearEffect['effect']; damage: number }
  /** 펫 공격 한 번 (GDD 241-D 4) */
  | { kind: 'pet-attack'; petId: string; damage: number; second?: boolean }
  /** 펫 고유 특성 발동 (C.650): 버프 켜짐(seconds 동안) 또는 회복(heal) */
  | { kind: 'pet-buff'; petId: string; buff: string; value: number; seconds: number; heal?: number }
  | { kind: 'pet-buff-end'; petId: string; buff: string }
  /** 까마귀 방어막이 적 일반 공격을 막음 · 미역대사 따라 쓰기 추가 피해 (C.659) */
  | { kind: 'pet-ward'; petId: string; damage: number }
  | { kind: 'pet-echo'; petId: string; damage: number }
  /** 추가 데미지 (GDD 7-3 v6.399, C.672): 내 일반 공격(basic)·블록 타에 같은 순간 따로 들어간 피해 */
  | { kind: 'extra-hit'; damage: number; basic: boolean }
  /** 펫 공통 특성 부활 (C.650) */
  | { kind: 'pet-revive'; heal: number }
  /** 해방이 풀렸다: 리스크 게이지 상승량. endless = 리스크 소모형 모드가 끝났다 */
  | { kind: 'liberation-end'; risk: number; endless?: boolean }
  /** 보스 페이즈가 바뀌었다 (GDD 25-3): 새 페이즈 번호(2부터) */
  | { kind: 'boss-phase'; phase: number }
  /** 진화체 특성 발동 (C.89, GDD 39장 5번): 연타·되갚기·다시 일어남·연쇄. damage = 그 발동이 준 피해(없으면 0) */
  | { kind: 'ability'; effect: AbilityProc; damage: number }
  /** 진화체 고유 능력 발동 작은 글자 (GDD 8-7 1차, C.499 — 데이터 proc 글자, 처형!). damage = 그 발동이 준 피해(없으면 0) */
  | { kind: 'evo-proc'; text: string; damage: number }
  /** 진화체 고유 능력 발동 연출 (C.584 흙 '지각 파열'): 도트 이펙트 시트 id(pixelfx)·색 속성·화면 흔들림 */
  | { kind: 'evo-fx'; sheet: string; element: string | null; shake: boolean }
  /** 진화체 고유 능력 '쉼' (C.643 아라포 지침): seconds 초 동안 빈사 모션 — 일반 공격·블록 사용 없음 */
  | { kind: 'evo-rest'; seconds: number }
  /** 보스 기믹 칸 봉인: 봉인된 블록 uid 와 시간 */
  | { kind: 'cell-seal'; uid: number; seconds: number }
  /** 보스 기믹 summon (GDD 35장): 졸개가 보스 앞에 섰다(체력) / 졸개의 작은 공격 / 졸개가 쓰러졌다 */
  | { kind: 'boss-summon'; hp: number }
  | { kind: 'minion-attack'; damage: number; guarded: boolean }
  | { kind: 'minion-down' }
  /** 회피 (GDD 101장 4번, 폭주): 적 공격 한 번을 통째로 피했다 */
  | { kind: 'evade' }
  /** 보스 기믹 element (GDD 35장): 페이즈가 바뀌며 보스 속성이 바뀌었다 */
  | { kind: 'boss-element'; element: string }
  /** 각본 전투 마무리 체인의 피해가 지금 들어갔다 (GDD 146장): 블록 사건(block)은 쓸 때, 피해 숫자·체력 감소는 이 사건에 */
  | { kind: 'script-impact'; damage: number }
  /** 허무 적의 처형 시도 (GDD 8-8 v6.160 ④, C.531): 원 테두리가 seconds 동안 줄어 atTick 에 표식 테두리에 닿는다 — 그 순간 ± windowSeconds 안에 눌러야 막는다 */
  | { kind: 'foe-execute'; seconds: number; atTick: number; windowSeconds: number }
  /** 처형 시도가 끝났다: ok = 막았다(damage = 막고도 받은 피해, stunSeconds = 적 스턴) / 못 막았다(처형 — 곧 end lost) */
  | { kind: 'foe-execute-end'; ok: boolean; damage: number; stunSeconds: number }
  | { kind: 'end'; status: CombatStatus };

/** 타격 지연이 있는 공격 사건: 발동 때 swing 안에, 맞는 순간 landed: true 로 다시 */
export type SwingHit = Extract<CombatEvent, { kind: 'player-attack' | 'enemy-attack' | 'block' | 'heavy-hit' | 'counter' }>;

/** 예약된 피해 (GDD 214장): atTick 에 landHit 가 넣는다. 데이터만(닫힘 함수 없음) — 같은 시드·입력이면 같은 결과 */
export interface PendingHit {
  atTick: number;
  target: 'enemy' | 'player';
  amount: number;
  event: SwingHit;
  /** target enemy: 마무리 일격 정보 */
  finisher?: Finisher;
  /** 맞힌 뒤 효과(혈 흡혈·독)에 쓰는 공격 속성. 없으면 효과 없음 */
  elements?: string[];
  /** 내 평타인가 (피 냄새 등 평타 전용 효과) */
  basic?: boolean;
  /** target player: 막기로 돌려주는 반사 피해(강공격) */
  reflected?: number;
  /** 미역대사 따라 쓰기 (C.659): 이 블록이 닿을 때 펫이 같이 넣는 추가 피해 */
  echo?: number;
  /** 추가 데미지 (C.672): 이 타가 닿을 때 같은 순간 따로 넣는 피해 (내 일반 공격·블록만) */
  extra?: number;
}

export interface CombatState {
  /** 4단계 특성 시뮬레이션 상태 (params.trait4 가 있을 때만) */
  t4?: T4State;
  /** 탈착 특성 상태 (GDD 5-6) */
  detach?: DetachState;
  /** 고유 효과 상태 (params.unique 가 있을 때만) */
  ufx?: UniqueState;
  seed: number;
  params: CombatParams;
  rng: Rng;
  /** 치명타 판정 전용 난수 (C.63): 다른 난수(적 피해 흔들림·공허·봉인) 순서를 바꾸지 않게 따로 돈다. 옛 상태(없음)는 시드에서 만든다 */
  critRng?: Rng;
  /** 이 전투의 치명타 횟수: 내 공격 / 적 공격 (C.63, 전투 기록) */
  crits?: number;
  enemyCrits?: number;
  /** PRD 횟수 (GDD 7-4 v6.360, C.636): 판정마다 연속으로 안 터진 횟수 — 내 평타 치명·블록 치명·회피·적 치명 따로, 전투마다 0. 옛 상태(없음)는 0 에서 */
  prd?: PrdCounters;
  /** 특성 난수 (C.89, 연타): 주 난수·치명타 난수와 다른 수열 — 특성이 없으면 쓰지 않는다 */
  abilityRng?: Rng;
  /** 특성 발동 횟수 (런 로그) */
  abilityProcs?: Partial<Record<AbilityProc, number>>;
  /** 되갚기로 쌓인 받은 피해 */
  thornsStored?: number;
  /** 다시 일어남을 이 전투에서 썼는가 */
  lastStandUsed?: boolean;
  // ── 물공 블록·특성 상태 (GDD 49장, C.103) — 없으면 0/없음 ──
  /** 다음 평타 n회 피해 버프들 (혈 블록·굳은 주먹). 평타마다 hits 가 1 줄고 0 이면 빠진다 */
  basicBuffs?: { hits: number; bonus: number }[];
  /** 남은 두 번 때림 평타 수 (뇌 블록) */
  flashHits?: number;
  /** 평타 간격 버프: 남은 틱, 줄이는 비율 (물 블록) */
  basicHaste?: { ticks: number; haste: number };
  /** 넉백: 적이 공격·행동 못 하는 남은 틱 (혈 블록) */
  knockbackTicks?: number;
  /** 바위 자세: 남은 틱, 맞아서 쌓인 다음 평타 보너스 (흙 블록) */
  stoneStance?: { ticks: number; stacked: number };
  /** 물살: 연속으로 맞은 평타 수 */
  currentHits?: number;
  /** 단련: 이번 전투에 쓴 스킬 블록 수 */
  temperingBlocks?: number;
  /** 충전: 지금까지 평타 수 */
  basicCount?: number;
  /** 지난 틱 수 (전투 시간 = tick × tickSeconds) */
  tick: number;
  status: CombatStatus;
  lossReason: LossReason | null;
  enemy: {
    def: EnemyDef;
    hp: number;
    maxHp: number;
    /** 다음 기본 공격까지 남은 틱 */
    attackTimer: number;
    /** 다음 특수 행동(강공격·봉인·방어 자세)까지 남은 틱 (특수 행동이 있는 패턴만) */
    actionTimer: number;
    /** 다음 특수 행동이 패턴 순서의 몇 번째인가 */
    actionIndex: number;
    /** 강공격 시전(예고) 중이면 남은 틱. hitsLeft = 이 시전 뒤에 이어질 연속 강공격 수 */
    /** windup = 빔 발사 준비 사건을 냈다 (GDD 245장 3 — 그 뒤로는 경직으로 늦춰지지 않는다: 빔이 이미 나가는 중) */
    cast: { ticks: number; total: number; hitsLeft: number; windup?: boolean } | null;
    /** 적 능력치 = 기준 능력치 × 성향 (GDD 20-3) */
    stats: Stats;
    /** 독 지속 피해: 남은 틱과 틱당 피해 */
    dot: Dot | null;
    /** 방어 자세 중이면 남은 틱: 내 블록 피해가 줄고, 블록을 쓸 때마다 반격을 받는다 */
    stance: { ticks: number } | null;
    /** 이 전투에서 흡혈로 되찾은 체력 합계 (상한 drainCapFraction, C.53) */
    drained?: number;
    /** 처형을 막혀 스턴 (GDD 8-8 v6.160 ④, C.531): 남은 틱 동안 공격·시전·특수 행동이 멈추고 받는 피해 × stunTakenMult */
    stunTicks?: number;
  };
  /** 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531) — 처형하는 적일 때만 생긴다. ring = 지금 시도(원이 hitTick 에 닿는다), nextTick = 다음 시도가 되는 틱, attempts·blocked = 시도·막은 수(전투 기록) */
  execution?: { ring: { startTick: number; hitTick: number } | null; nextTick: number; attempts: number; blocked: number };
  /** 초월자 전용 블록 상태 (GDD 12-4 v6.048, C.441) — params.kit 이 있을 때만 */
  kit?: KitCombatState;
  /** 진화체 고유 능력 상태 (GDD 8-7 1차, C.499) — params.evo 또는 처형 특성이 있을 때만. 저장하지 않는다 */
  evo?: EvoState;
  /** shield: 남은 보호막 (GDD 25-5 성역·갈림길, 없으면 0) */
  player: { hp: number; maxHp: number; attackTimer: number; stats: Stats; dot: Dot | null; drained?: number; shield?: number };
  /** 다음 펫 공격까지 남은 틱 (params.petAttack 이 있을 때만, GDD 241-D 4) */
  petTimer?: number;
  /** 2번째 칸 펫 다음 공격까지 남은 틱 (C.506) */
  petTimer2?: number;
  /** 펫 버프 (C.650): 다음 발동까지 틱 · 켜진 남은 틱 · 능력치를 곱해 두었나 · 발동 수 */
  petBuff?: { timer: number; left: number; statOn: boolean; procs: number; /** 방어막(까마귀)·따라 쓰기(미역대사) 쌓인 수 (C.659) */ stacks?: number };
  /** 펫 공통 특성 부활을 이 전투에서 썼나 (C.650) */
  petRevived?: boolean;
  /** 이 전투에서 펫이 준 피해 합 (런 로그 C.650) */
  petDealt?: number;
  /** 추가 데미지로 넣은 피해 합 (C.672, 넘친 피해 제외) */
  extraDealt?: number;
  tray: Tray;
  nextUid: number;
  /** 다음 블록 생성까지 남은 틱 (GDD 84장 6번, C.136): 생성 타이머는 하나, 나올 때마다 출현표(spawnTableOf)에서 뽑는다 */
  spawnTimer: number;
  /** 물공 생성원 타이머가 낸 블록 수 (GDD 49-11 판당 개수 측정용) */
  physSpawned?: number;
  /** 이 전투에서 받은 피해 합계 (바위 자세 감소 뒤, 보호막 전 — GDD 49-9 흙 버티기 측정용) */
  damageTaken?: number;
  shuffleTimer: number;
  /** 봉인: 남은 틱 동안 스킬 블록 생성 정지 */
  sealTicks: number;
  /** 막기 상태: 남은 틱, 그 막기에 붙은 반사 배율 */
  guard: { ticks: number; reflect: number };
  /** 공허 블록 경직 남은 틱 (101장 추가 결정 2번): 막기처럼 기본 공격·블록 생성이 멈춘다 */
  stunTicks?: number;
  /** 막기 게이지 0~1 (GDD 105장 수정 v5.233): 1 이면 누를 수 있고, 쓰면 0 부터 */
  guardGauge: number;
  /** 막기 게이지가 이 전투에서 한 번이라도 가득 찼는가 (GDD 121장 11: 첫 강공격은 그 뒤에만) */
  guardFilled?: boolean;
  /** 소모품을 이 전투에서 썼는가 · 각성(블록 생성 가속) 남은 틱 */
  itemUsed: boolean;
  /** 이 전투에서 소모품을 쓴 횟수 (회복력 공통 특성으로 2번 이상 — C.650) */
  itemUses?: number;
  hasteTicks: number;
  /** 장비 발동 쿨다운 남은 틱 · 발동 방패(받는 피해 감소) 남은 틱 */
  gearCooldown: number;
  gearShieldTicks: number;
  // ── 기록 (BattleRecord) ──
  skillsUsed: string[];
  blocksByTrait: Record<string, number>;
  blocksByChain: [number, number, number];
  /** 계열별 체인 발동 횟수: 계열 id → [체인1, 체인2, 체인3] (계열 있는 공격 블록만, GDD 17-3) */
  chainsByFamily: Record<string, [number, number, number]>;
  chain3Count: number;
  /** 콤보 규칙별 지금까지 이어진 연속 횟수 (다른 블록을 쓰면 0). 콤보 id → 횟수 */
  comboStreaks: Record<string, number>;
  /** 콤보 발동(특수 블록 생성) 횟수와 콤보 블록 사용 횟수 (GDD 17-3) */
  combosTriggered: number;
  comboBlocksUsed: number;
  /** 우위(상성 우위, 약점 없는 적은 아무 스킬) 블록으로 발동한 체인3 횟수 (흡수 조건, GDD 3-5 v0.7 → 20-2) */
  weakChain3Count: number;
  guardSuccesses: number;
  voidUsed: number;
  /** 회피한 적 공격 수 (GDD 101장 4번, 폭주) */
  evades?: number;
  /** 공허 블록 사용으로 오른 리스크 게이지 값 */
  riskGained: number;
  finisher: Finisher | null;
  /** 해방 (GDD 83장): 게이지(0~100), 처음 쓴 틱, 쓴 횟수, 남은 지속 틱, 쓰기 전 능력치·최대 체력(풀릴 때 되돌린다), 끝날 때 오른 리스크 합 */
  liberation: LiberationState;
  /** 예약된 피해 (GDD 214장, C.357): 틱 시작에 atTick 이 된 것부터 순서대로 넣는다. 전투가 끝나면 남은 것은 버린다. 옛 상태(없음) = 빈 목록 */
  pendingHits?: PendingHit[];
  /** 블록 몸동작 줄 (GDD 7-2, C.448): 재생 중(끝 틱·배율) + 기다리는 것(누른 틱·키). 재생 중이거나 기다리는 게 있으면 평타 타이머가 멈춘다. 옛 상태(없음) = 빈 줄 */
  motion?: { cur: { id: number; endTick: number; rate: number } | null; queue: { id: number; key: string | null; chain: number; pressTick: number }[]; seq: number; /** 틱 올림으로 더 쓴 몫(틱) — 다음 블록에서 뺀다 (장비 '모션 시간') */ over?: number };
  /** 예약 (GDD 7절 v6.320 '블록은 누르는 즉시 바에서 사라지고 엔진이 순서대로 기억', C.610 — 옛 C.603 '바에 남겨 두고 줄 순서 숫자' 대체):
   *  누른 순서대로 그 사용이 쓸 블록 묶음(체인 그대로)을 바에서 빼 둔다. 앞 블록 몸동작이 끝난 틱에 맨 앞 묶음을 쓴다 */
  useQueue?: { blocks: Block[] }[];
  /** 예약 묶음을 쓰는 동안만: 체인 묶음 크기 = 예약한 블록 수 (C.610) */
  useChain?: number;
  /** 보스전이면 페이즈·기믹 상태 (GDD 25-3), 일반 전투는 없음 */
  boss?: BossState;
  /** 받아들여진 입력 기록 (같은 시드로 다시 돌리면 같은 결과) */
  inputs: { tick: number; input: CombatInput }[];
  events: CombatEvent[];
  /** 각본 전투 (첫 원정 첫 전투, GDD 123장 5, C.199): 있으면 무작위 블록 생성·적 일반 공격·특수 행동·치명타가 꺼지고, 진행은 engine/combat/script 가 정한다 */
  script?: CombatScript;
}

/** 각본 전투 상태 (GDD 123장 5). 단계 진행은 engine/combat/script.ts, 전투 엔진은 아래 값만 본다 */
export interface CombatScript {
  stage: string;
  /** 이번 단계에서 센 내 기본 공격 수 · 지난 틱 수 · 생긴 블록 수 */
  hits: number;
  ticks: number;
  spawned: number;
  /** 지금 받아 주는 입력 종류 (나머지는 applyInput 이 거절) */
  allow: CombatInput['type'][];
  /** 막지 못한 강공격이 체력을 이 비율(최대 체력 대비)만 남긴다 */
  leaveHpFraction: number;
  /** 이번 단계에서 착탄한 강공격 수 */
  heavyHits: number;
  /** true 면 적을 쓰러뜨릴 수 있다 (그 전에는 적 체력이 1 아래로 안 내려간다) */
  lethal: boolean;
  /** 마무리 체인 (GDD 146장): holdHit 동안 준 피해는 바로 들어가지 않고 held 에 맡겨 둔다 → 연출이 닿는 순간 scriptLandHit 이 넣는다 */
  holdHit?: boolean;
  held?: { amount: number; finisher: Finisher } | null;
  /** 블록 몸동작이 끝나는 틱 (C.644 — 각본 전투는 몸동작 줄 밖이라 이 틱 전까지 평타 타이머가 멈춘다, GDD 7-2 '모션 중엔 평타 없음') */
  motionUntil?: number;
  /** ④·⑧ 각본 블록의 계열 id (GDD 13절 v6.243, C.562 — 종족 설정 tutorial.blockFamily 를 만들 때 넣는다). 없으면 출현표 기본 블록 계열 */
  blockFamily?: string;
}

export interface LiberationState {
  gauge: number;
  /** 처음 쓴 틱 (안 썼으면 null, 런 로그 liberationAt) */
  usedAtTick: number | null;
  /** 이 전투에서 쓴 횟수, 해방 중 발동한 블록(체인) 수 (런 로그) */
  uses: number;
  chains: number;
  ticksLeft: number;
  /** 옛 해방 생성 누적·슬롯 순번 (C.136 부터 쓰지 않음 — 해방 블록도 출현표에서 뽑는다, 구조만 유지) */
  spawnAcc: number;
  nextSlot: number;
  base: { stats: Stats; maxHp: number } | null;
  /** 해방이 끝나며 오른 리스크 게이지 합 (안 썼으면 0). 원정·둥지가 전투 뒤에 반영한다 */
  risk: number;
  /** 각본 전투(튜토리얼)에서 켠 해방이면 true — 풀려도 리스크가 오르지 않는다 (GDD 241-B 1) */
  scripted?: boolean;
  /** 게이지 모드 (GDD 12-4 v6.052 붕옥 융합): 지속 시간 없음 — 틱으로 줄지 않고 게이지가 문턱 밑이면 끝 (ticksLeft 는 1 로 둔다) */
  endless?: boolean;
}

export interface Dot {
  ticks: number;
  perTick: number;
  /** 이 지속 피해를 건 속성 (C.532 — 특수 효과 poison 속성). 옛 중간 저장엔 없음 */
  element?: string;
}

export interface CombatSetup {
  enemy: EnemyDef;
  params?: Partial<CombatParams>;
  /** 보스전 (GDD 25-3, C.58): 페이즈·기믹·시간 제한. 없으면 일반 전투 */
  boss?: BossSetup;
  /** 각본 전투 상태 (GDD 123장 5, engine/combat/script newCombatScript) */
  script?: CombatScript;
}

/** 보스전 상태: 지금 페이즈(1부터), 기본 공격 간격 배율, 다음 기믹까지 남은 틱, 봉인한 블록 수 (런 로그) */
export interface BossState {
  setup: BossSetup;
  phase: number;
  attackMult: number;
  gimmickTimer: number;
  seals: number;
  /** summon: 지금 보스 앞의 졸개(없으면 null)와 부른 수·쓰러뜨린 수 */
  minion?: { hp: number; maxHp: number; attackTimer: number } | null;
  summons?: number;
  minionKills?: number;
}

/** 블록 생성 게이지 (GDD 178장 1, 화면 표시용 — 규칙은 바꾸지 않고 지금 타이머·간격만 읽는다).
 *  fill = 다음 블록까지 찬 비율(0~1), intervalSeconds = 지금 생성 간격(피곤·빈사·장비·특성·해방·각성 보정이 다 든 값).
 *  state: filling(차는 중) · full(블록 바가 가득 차 멈춤) · sealed(봉인 상태이상) · paused(막기·경직 중 멈춤) · off(각본 전투 — 타이머로 안 나옴) */
export interface SpawnGaugeView {
  fill: number;
  intervalSeconds: number;
  state: 'filling' | 'full' | 'sealed' | 'paused' | 'off';
}
