// 런 로그 구조 (GDD 9장). 히든 등급·태그 조건이 나중에 이 기록을 읽는다.
// 지금은 구조만 있고 기록하는 로직은 없다. 필드를 빼지 말고, 필요하면 더한다.

import type { EvolutionSnapshot } from './evolution/judge';
import type { Gender } from './gender';

export interface AbsorbRecord {
  runId: number;
  /** 적 종족 (src/data/enemies 의 id) */
  enemyId: string;
  /** 흡수한 적의 속성 id (C.47, 세이브 형식 14). 그 전 기록은 null */
  element: string | null;
  /** 옛 흡수 계통 id (형식 13 까지의 기록에만 있다. C.47 에서 계통이 속성으로 바뀜) */
  lineageId?: string;
  rare: boolean;
  /** 흡수했는가(false = 놓아줌) */
  absorbed: boolean;
  /** P3 에서 더한 필드 (세이브 형식 4): 얻은 특성 id(없으면 null), 몇 바퀴째 */
  traitId: string | null;
  lap: number;
  /** C.60 (세이브 형식 24): 이 흡수에서 다시 뽑기권으로 후보를 다시 뽑았나 — 옛 기록만(다시 뽑기권은 C.648 에 삭제, 새 기록엔 없음) */
  rerolled?: boolean;
  /** C.106 (GDD 49-7 ①): 특수 속성 특성 숨김이 풀린 흡수 화면이면 그 까닭(elite·boss·mutation·difficulty). 옵션 필드.
   *  C.127 (GDD 75장): 숨김이 적 등장으로 옮겨 = 특수 속성(혈·독·허) 적의 흡수 화면이면 그 적이 나온 까닭(같은 낱말, 보스·스토리 고정 적은 비어 있을 수 있음) */
  specialGates?: string[];
  /** C.106: 흡수한 특성이 특수 속성(혈·독·허) 특성이었나 */
  hiddenTrait?: boolean;
  /** C.108 (GDD 52, 세이브 형식 34): 흡수 갈래 trait(속성만)·stat(스탯만). 둘 다(both)·옛 기록은 적지 않는다(absorbModeOf 가 both 로 읽음). 놓아줌(absorbed false)은 없음 */
  mode?: 'both' | 'trait' | 'stat';
  /** C.136 (GDD 84장 8번, 세이브 형식 40): 이 흡수로 오른 뒤의 그 속성 강화 횟수(상한 100 을 넘어도 센다). 스탯만·놓아줌·옛 기록은 없음 */
  enhance?: number;
  /** C.600 (GDD 6-17 v6.294 자동 흡수, 세이브 형식 107): 자동 흡수로 고른 기록이면 true(수동은 없음) · 그때 옵션(고른 속성·블록 종류·능력치 — families 는 형식 156 부터) */
  auto?: true;
  autoOptions?: { elements: string[]; families?: string[]; stats: string[] };
}

/** 흡수 기록의 갈래 (GDD 52): 흡수했으면 mode(없으면 both), 놓아줬으면 null */
export function absorbModeOf(a: Pick<AbsorbRecord, 'absorbed' | 'mode'>): 'both' | 'trait' | 'stat' | null {
  return a.absorbed ? (a.mode ?? 'both') : null;
}

/** 슬롯 같은 속성 3개 완성 기록 (GDD 4-1 보너스). C.47 부터 lineageId 에는 속성 id 가 들어간다 (옛 기록은 계통 id) */
export interface LineageRecord {
  lineageId: string;
  completed: boolean;
  /** 상극 조합을 시도했는가 (상극 규칙은 미정이라 지금은 항상 false) */
  conflictingTried: boolean;
  /** P3 에서 더한 필드 (세이브 형식 4): 처음 완성한 원정 runId */
  firstCompletedRunId?: number;
}

export interface RiskRecord {
  /** 역대 리스크 게이지 최고치 */
  peak: number;
  /** 폭주(호로화) 횟수 */
  breakthroughs: number;
  /** 돌파 후 생존 횟수 */
  survivedBreakthroughs: number;
}

/** 매치3 시절(형식 4까지) 타일 역할 키. 전투 v2(C.6) 이후 기록은 모두 0 (호환용) */
export const LEGACY_TILE_ROLES = ['damage', 'spirit', 'shield', 'absorb', 'risk'] as const;
export type LegacyTileRole = (typeof LEGACY_TILE_ROLES)[number];

export function emptyLegacyMatches(): Record<LegacyTileRole, number> {
  return { damage: 0, spirit: 0, shield: 0, absorb: 0, risk: 0 };
}

/** 마무리 일격(적을 쓰러뜨린 공격) 종류 (C.6). special·stored·combo 는 옛 기록에만 있다(그 블록들은 삭제) */
export type FinisherKind = 'basic-attack' | 'skill' | 'special' | 'void' | 'reflect' | 'stored' | 'combo' | 'dot' | 'liberation' | 'gear' | 'pet';

export interface BattleRecord {
  runId: number;
  lap: number;
  /** 매치3 턴 수. 전투 v2(C.6) 이후는 0 — 길이는 durationSeconds */
  turns: number;
  /** 매치3 타일 종류별 매칭 횟수. 전투 v2(C.6) 이후는 모두 0 (호환용) */
  matchesByRole: Record<LegacyTileRole, number>;
  won: boolean;
  /** 사용한 기술(특성) id. C.6 부터 사용한 스킬 블록의 특성 id (기본 블록은 basic-skill), 사용 순서대로 */
  skillsUsed: string[];
  /** 적 등급 (일반/강적 등) */
  enemyClass: string;
  /** 이 전투 때 머물던 육성 단계(0부터) */
  tierIndex: number;
  /** P1 에서 더한 필드 (세이브 형식 2) */
  enemyId: string;
  /** 어느 종족으로 치렀는가 */
  factionId: string;
  /** 전투 난수 시드(같은 시드 = 같은 전투) */
  seed: number;
  /** 리스크 게이지 상승량: C.6 부터 공허 블록 사용으로 오른 값(게이지 단위) */
  riskGained: number;
  /** 매치3 흡수 타일 매칭 누적. 전투 v2(C.6) 이후는 0 (흡수 조건이 바뀜) */
  absorbGained: number;
  /** 패배 사유: hp = 체력 0, timeout = 시간 제한(C.6 부터 초), executed = 허무 적에게 처형당함(C.531, GDD 8-8 v6.160 ④). 승리면 null */
  lossReason: 'hp' | 'timeout' | 'executed' | null;
  /** 허무 적의 처형 시도 (C.531, 형식 96 — GDD 8-8 v6.160 ④): 시도 수·막은 수. 처형하는 적이 아니었거나 시도가 없었으면 없음 */
  foeExecutes?: { attempts: number; blocked: number };
  /** C.532 (GDD 8-5 v6.164 독 진화 조건, 형식 97): 지속 피해로 적을 쓰러뜨렸으면 그 지속 피해의 속성(독 지속 피해 = 독 속성 id). 그 밖 마무리·옛 기록엔 없음 */
  dotKill?: string;
  /** C.6 에서 더한 필드 (세이브 형식 5, 전투 v2) */
  /** 전투 시간(초) */
  durationSeconds: number;
  /** 블록 사용 횟수: 특성 id 별(기본 블록 basic-skill), 체인 단계별([체인1, 체인2, 체인3]) */
  blocksByTrait: Record<string, number>;
  blocksByChain: [number, number, number];
  /** 체인3 발동 횟수 */
  chain3Count: number;
  /** C.34 에서 더한 필드 (세이브 형식 12, 체인 계열 개편 GDD 17-3): 계열별 체인 발동 횟수(계열 id → [체인1, 체인2, 체인3]), 콤보 발동·콤보 블록 사용 횟수. 옛 기록은 빈 객체/0.
   *  콤보 블록은 C.989 에 삭제 (GDD 7-7 v6.703) — 두 칸은 옛 기록을 읽는 용도로만 남기고 새 기록은 늘 0 */
  chainsByFamily: Record<string, [number, number, number]>;
  combosTriggered: number;
  comboBlocksUsed: number;
  /** 강공격을 막기(guard)로 막은 횟수 */
  guardSuccesses: number;
  /** 공허 블록 사용 횟수 */
  voidUsed: number;
  /** 필살 블록을 썼는가 */
  specialUsed: boolean;
  /** 마무리 일격: 종류와 그 블록의 특성·계통 (스킬 블록이 아니면 null). 패배면 kind 도 null */
  finisherKind: FinisherKind | null;
  finisherTraitId: string | null;
  /** C.47 (형식 14): 마무리 일격의 속성. 옛 기록은 null */
  finisherElement: string | null;
  /** 옛 필드(형식 13 까지): 마무리 일격의 계통 */
  finisherLineageId?: string | null;
  /** 이 전투로 흡수할 수 있었는가. C.125 (GDD 71장) 부터 흡수 조건이 없어 이기면 늘 true (필드는 히든 조건 대비로 남긴다). 그 전 기록은 옛 조건(우위 마무리 / 우위 체인3 / 첫 흡수 보장) */
  absorbable: boolean;
  /** C.17 에서 더한 필드 (세이브 형식 10, 저장형 필살기): 사용 횟수, 충전 낭비(상한에서 버려진 게이지). 옛 기록은 0.
   *  C.134 (GDD 83장): 저장형 필살기 삭제 — 필드 구조는 남기고 새 기록은 늘 0 */
  storedUsed: number;
  storedWasted: number;
  /** C.54 에서 더한 필드 (세이브 형식 18, 해방 GDD 22-5): 해방을 썼는가, 쓴 시각(전투 시작부터 초, 안 썼으면 null). 옛 기록은 false/null */
  liberationUsed: boolean;
  liberationAt: number | null;
  /** C.134 에서 더한 필드 (세이브 형식 39, GDD 83장 해방): 해방 사용 횟수(한 전투 여러 번), 해방 중 발동한 블록(체인) 수. 그 전 기록은 없음 */
  liberationUses?: number;
  liberationChains?: number;
  /** 치명타 횟수: 내 공격 / 적 공격 (C.63, GDD 28장 5번). 옛 기록은 없음 */
  crits?: number;
  enemyCrits?: number;
  /** 진화체 특성 발동 횟수 (C.89, GDD 39장 8번): 연타·되갚기·다시 일어남·연쇄 (화상 'burn' 은 C.97 에 삭제 — 옛 기록에만 있다).
   *  C.103 (GDD 49장): 물공 블록·특성 발동(stoneStance·knockback·wave·flash·shout·hardFist·charge …)도 같은 칸에 효과 종류 이름으로 */
  abilityProcs?: Partial<Record<string, number>>;
  /** 그 판의 속성 피해 % (C.101, GDD 48장 6번): 속성 id(노멀 + 기본 원소) → %. 옛 기록은 없음(= 모두 0) */
  elementDamage?: Record<string, number>;
  /** C.177 (세이브 형식 50, GDD 107장 7번): 시작 체력 비율(최대 체력 대비, 원정에서 이어 온 체력·함정 반영)·소모품·장비 발동을 썼는가. 옛 기록은 없음 */
  startHp?: number;
  itemUsed?: boolean;
  /** 펫 기록 (C.650 — 형식 112, GDD 9-4 v6.377): dealt = 펫(1·2번째 칸)이 준 피해 합 · buffs = 고유 특성 발동 수 · revived = 공통 특성 부활을 썼나 · items = 소모품 쓴 횟수. 펫 없는 전투·옛 기록은 없음 */
  pet?: { id: string; dealt: number; buffs: number; revived?: boolean };
  itemUses?: number;
  gearUses?: number;
  /** 초월자 전용 블록 기록 (GDD 12-4 v6.048, C.441 — 형식 85): 반격 성공(경화수월)·마무리 기술(흑관)·되살아남(깨져라, 경화수월) 횟수. 전용 블록 전투만 */
  kit?: { id: string; counters: number; finishers: number; revives: number; modeEnters?: number; modeExits?: number; riskSpent?: number; secondEnters?: number; finals?: number;
    mode?: string; stanceSwitches?: number; parries?: number; parryFails?: number; breaks?: number };
  /** ↑ (C.460 — 형식 89, GDD 12-4 이치고 천년혈전): mode = 전투 모드 id(모드 체인지 kit 만) · 자세 모드면 stanceSwitches 자세 변경 · modeEnters 만해 진입(혈쇄참월·천쇄참월) ·
   *  modeExits 스택 0 으로 풀림 · parries 패링 성공 · parryFails 패링 실패(창 안에 강공격 없음) · breaks 자세 무너짐(발도 충전 넘김). 옛 기록은 없음(= 0) */
  /** ↑ (C.454 — 형식 88, GDD 12-4 v6.069 이치고): 게이지 소모형 kit 은 modeEnters = 첫 해방(각호고) 진입·modeExits = 게이지 0 으로 풀림·riskSpent = 깎은 게이지 합,
   *  secondEnters = 두 번째 해방(무월) 진입 · finals = 마무리 평타(최후의 월아천충) 횟수. 옛 기록은 없음(= 0) */
  /** ↑ modeEnters·modeExits·riskSpent (C.442 — 형식 86, GDD 12-4 v6.050 붕옥 해방): 리스크 소모형 모드 진입·리스크 0 으로 끝남 횟수·모드가 깎은 리스크 합. 옛 기록은 없음(= 0) */
}

/** 수련 한 판 기록 (GDD 22-5, 세이브 형식 18): 히든·태그 조건이 나중에 읽는다 */
/** 수련권 획득 1건 (GDD 216장 3, C.354, 세이브 형식 65): 원정·탑에서 강적/보스를 잡아 나온 수련권.
 *  source = expedition(runId·lap) · tower(floor). enemyId = 잡은 적(보스면 보스 id) */
export interface TrainingTicketRecord {
  at: number;
  factionId: string;
  source: 'expedition' | 'tower';
  from: 'elite' | 'boss';
  enemyId: string;
  runId?: number;
  lap?: number;
  floor?: number;
}

/** 전투 재시작 1건 (GDD 222장 6, C.365, 세이브 형식 69): 원정 전투 도중 앱을 다시 켜 그 전투를 들어가기 직전 상태로 처음부터 다시 했다.
 *  itemRestored = 전투 중 쓴 소모품을 되돌렸으면 그 id */
export interface BattleRestartRecord {
  at: number;
  factionId: string;
  runId: number;
  lap: number;
  cell: number;
  enemyId: string;
  itemRestored?: string;
}

export interface TrainingRecord {
  /** 시각(ms) */
  at: number;
  factionId: string;
  /** 맡겨 두는 수련 = session (한 회에 한 줄, GDD 8-9) 또는 옛 미니게임 종목 id (duel·dodge·clash·chain) */
  game: string;
  won: boolean;
  /** 미니게임 난이도 단계 (1~4) · 맡겨 두는 수련은 수련 레벨 (0~5) */
  level: number;
  /** 얻은 수련치 */
  points: number;
  /** 이 판으로 수련이 완료됐는가 */
  completedNow: boolean;
  /** 맡겨 두는 수련의 점수 배분 (능력치 → 점수) */
  alloc?: Record<string, number>;
}

/** 수련 강화 도전 1번 (GDD 8-9 v6.725): 비용은 시작할 때 쓴다. won = 이겨서 수련 레벨이 올랐다 */
export interface TrainingUpgradeRecord {
  at: number;
  factionId: string;
  /** 도전할 때의 수련 레벨 */
  from: number;
  gold: number;
  tickets: number;
  won: boolean;
}

/** 환생 1회 기록 (GDD 22-1·22-7, 세이브 형식 20): 환생 히든·초월자(22-3 유하바하)·태그 조건이 읽는다 */
export interface RebirthRecord {
  /** 시각(ms) */
  at: number;
  /** 이 환생으로 몇 번째 환생이 되었나 (1부터) */
  count: number;
  factionId: string;
  /** 이전 생의 최종 진화체·단계(tierIndex)·속성 */
  prevFormId: string | null;
  prevTierIndex: number;
  prevElements: string[];
  /** 옛 '가지고 갈 블록 1개' (C.866 이전 기록만, 새 기록은 null) */
  keptTraitId: string | null;
  /** 이어진 흡수 블록 전부 (C.866 — 고르기 없이 전부 이어진다). 옛 기록엔 없다 */
  keptTraitIds?: string[];
  /** 이 환생으로 오른 노력치 상한 몫, 능력치별 (C.870 — 이번 생 노력치 비례). 옛 기록엔 없다 */
  evCapGain?: Record<string, number>;
  /** 새 생이 받은 계승 노력치 (정수) */
  carry: Record<string, number>;
  /** 환생까지 마친 원정 수 */
  runsCompleted: number;
}

/** 진화 1회 기록 (GDD 20-5, 9장): 히든 조건이 나중에 읽는다. C.11 단계별 진화체 테이블 → C.47 속성 트리 */
export interface EvolutionRecord {
  fromTier: number;
  toTier: number;
  /** C.11: 진화 전 진화체 id (1→2단계 진화면 null) */
  fromFormId: string | null;
  /** C.11: 진화한 진화체 id (src/data/evolution) */
  toFormId: string;
  /** C.47: 진화 순간의 단계 기록 스냅샷 (걸음·흡수 속성 분포·장착 속성/분류·돌보기 상태·후보와 가중치·고유 특성) */
  snapshot?: EvolutionSnapshot;
  /** C.11~C.46 기록: 진화 순간의 계통별 누적 (C.47 부터는 snapshot) */
  accumulation?: unknown;
  /** 진화한 시각(ms) */
  at: number;
  /** C.9 호환용 = toFormId. 새 기록에도 채운다 */
  formId: string;
  /** C.225 (GDD 148장) → C.226 (149장): 이 진화로 특성을 받은 결과 — new 새로 받음 · replaced 3단계 특성(from) → 새 특성 · owned 이미 가져 안 받음(from = 사라진 3단계 특성) · full 칸이 없어 못 받음 (C.225 의 enhanced 는 옛 기록에만). 특성을 주지 않는 진화면 없음 */
  abilityGain?: { kind: 'new' | 'replaced' | 'enhanced' | 'owned' | 'full'; id: string; from?: string; /** C.227 (GDD 150장 3): 진화 특성 칸을 비우려고 보유 목록으로 뺀 탈착 특성 */ bumped?: string };
  /** 코딩381 (GDD 8-6 4단계 특성 풀, 형식 +1): 4단계 진화 때 풀에서 뜬 특성 id(t4:<id>)·히든 여부 — 칸이 꽉 차 못 받아도 뜬 것은 남긴다. 풀이 없거나(실패형) 다 가졌으면 없음 */
  poolTrait?: { id: string; hidden: boolean };
  /** C.798 (GDD 8-7): 1번 칸에 잠근 진화체 메인 블록 · 가지지 않아 지급했나 (없으면 메인 블록 없는 진화체 — 옛 기록에도 없음) */
  formMain?: { id: string; granted: boolean };
  /** C.406 (GDD 241-C 4): 숨은 모습으로 진화했으면 그 id(종족 설정 specialLooks) · 그 단계 동안 교감한 수 · 보너스를 이번에 받았나(세이브에서 처음 1번만) */
  specialLook?: { id: string; bondCare: number; bonus: boolean };
  /** C.497 (옛 GDD 8-5 진화 미루기, 형식 92 — C.568 에 폐지): 이 진화 전에 그 단계에서 미룬 횟수. 옛 기록에만 있다(= 0) */
  deferrals?: number;
  /** C.568 (GDD 8-5 v6.254 진화 연출 취소, 형식 101): 이 진화 전에 그 단계에서 취소한 횟수. 옛 기록엔 없음(= 0) */
  cancels?: number;
  /** C.607 (GDD 17절 v6.313 테스트 패널 '진화'): 테스트 모드에서 고른 진화체로 진화한 기록(판정 조건 무시). 진짜 게임 진화엔 없음 */
  test?: true;
  /** C.470 (GDD 8-5 v6.096, 형식 91): 진화 뒤 외형 id (evolution.look — 모델 단위 진화체는 모델 + 색, 예 wyrmwater). 없으면 null. 옛 기록엔 없음 */
  look?: string | null;
  /** C.9 필드(조합 키): 의미가 사라져 새 기록에서는 비운다. C.9 기록에만 있다. 같이 있던 옛 안정 수치 stability 는 C.391 (형식 72) 에서 지운다 */
  comboKey?: string;
}

export interface TierRecord {
  /** 건너뛴 단계가 있는가 */
  skipped: boolean;
  /** 진화 기록 (C.9) */
  evolutions: EvolutionRecord[];
  /** 특정 단계에 머문 채 격파한 적 등급 기록: 단계 index → 적 등급 목록 */
  defeatedWhileAtTier: Record<number, string[]>;
  /** C.497 (옛 GDD 8-5 진화 미루기, 형식 92 — C.568 에 폐지, 새 기록 없음): 진화 기준에 닿아 귀환했을 때 [미루기]를 고른 기록 */
  deferrals: EvolutionDeferralRecord[];
  /** C.568 (GDD 8-5 v6.254, 형식 101): 진화 연출을 3번 터치로 취소한 기록 (히든 조건이 읽는다) */
  cancels: EvolutionCancelRecord[];
}

/** 진화 연출 취소 1회 (GDD 8-5 v6.254, C.568): tier = 머문 단계(tierIndex 0~), count = 그 단계에서 취소한 누적 수(이번 포함), formId = 머문 진화체,
 *  steps = 그때 걸음 수, excluded = 이번에 배제 목록에 넣은 진화체(그 순간 판정 후보 전부), runId = 그 원정 */
export interface EvolutionCancelRecord {
  at: number;
  tier: number;
  count: number;
  formId: string | null;
  steps: number;
  excluded: string[];
  runId?: number;
}

/** 진화 미루기 1회 (GDD 8-5, C.497): tier = 머문 단계(tierIndex 0~), count = 그 단계에서 미룬 누적 수(이번 포함), formId = 머문 진화체, steps = 그때 걸음 수 */
export interface EvolutionDeferralRecord {
  at: number;
  tier: number;
  count: number;
  formId: string | null;
  steps: number;
  runId?: number;
}

export interface RankChangeRecord {
  at: number;
  titleId: string;
  kind: 'gained' | 'lost' | 'regained';
}

/** 등급전 1회 기록 (GDD 21장, 세이브 형식 15): 이기든 지든 남긴다. 히든 등급·태그·해방 조건이 나중에 읽는다 */
/** 아란칼화 / 만해 구상화 도전 한 번 (C.220 · C.1008 도전 = 여러 전투): 상대 id·★·승패·그때 진화체. durationSeconds = 전투 시간 합 */
export interface AscensionRecord {
  at: number;
  factionId: string;
  bossId: string;
  difficulty: number;
  won: boolean;
  seed: number;
  durationSeconds: number;
  tierIndex: number;
  formId: string | null;
  /** 치른 전투 수 (C.1008 부터) */
  fights?: number;
  /** [그만두기]로 끝냄 */
  quit?: true;
}

export interface RankBattleRecord {
  /** 이긴 번호 재도전 (GDD 11-1): 사다리·전적은 그대로인 판. 없으면 보통 도전 */
  rematch?: true;
  /** 도전한 번호 1~10. 옛 기록엔 없다(바로 위 1칸) */
  targetRank?: number;
  /** 그때 단 칭호 id (GDD 11-3 히든 조건). 안 달았거나 옛 기록이면 없다 */
  title?: string;
  /** 시각(ms) */
  at: number;
  /** 이 도전 때까지 마친 원정 수 (재도전 대기 판정과 같은 기준) */
  runsCompleted: number;
  /** 상대 번호 보유자 id (src/data/ranks) */
  opponentId: string;
  won: boolean;
  /** 도전 전·후 내 번호 (1 = 맨 위, 무번호 null) */
  rankBefore: number | null;
  rankAfter: number | null;
  /** 이 승리로 처음 번호를 달았는가 */
  firstRanked: boolean;
  /** 등급 신기록으로 받은 영옥 (없으면 신기록 아님) */
  jade?: number;
  /** 전투 시드·시간, 그때의 단계·진화체 */
  seed: number;
  durationSeconds: number;
  tierIndex: number;
  formId: string | null;
  /** C.75 (형식 29, GDD 32-1 7번): 상대 보유자의 난이도 ★. 옛 기록에만(형식 122 부터 R·A) */
  difficulty?: number;
  /** 이 전투에 켜진 상대 규칙 id (GDD 11-2, src/data/ranks/rules.json). 규칙이 생기기 전 기록에는 없다 */
  ruleId?: string;
  /** 형식 122 (GDD 11-2 v6.445, 코딩 F): 상대 보유자의 적 기준 능력치 R · 공격 지수 A */
  R?: number;
  A?: number;
}

export interface RunRecord {
  runId: number;
  /** 모험을 마칠 때 단 칭호 id (GDD 11-3 히든 조건). 안 달았거나 옛 기록이면 없다 */
  title?: string;
  /** C.678 (형식 118, GDD 6-1 v6.405): 일반 모험 스테이지 '3-5'·난이도·챕터 번호 · 클리어 정산(첫 클리어·영옥·새로 열린 스테이지). 옛 ★ 원정·스토리 등은 없다 */
  stage?: string;
  stageDiff?: 'easy' | 'normal' | 'hard';
  chapter?: number;
  stageClear?: { first: boolean; jade: number; opened?: string };
  /** C.702 (형식 121) → C.733 (형식 124, v6.463): 이번 모험에서 돈 바퀴 수(마지막 바퀴 번호, 1부터 — 옛 형식 121~123 기록은 '모험 사이 회차') · 마지막 바퀴 끝방에서 보스가 나왔나(끝방에 못 닿았으면 없음) */
  stageRun?: number;
  stageBoss?: boolean;
  /** C.733 (형식 124, v6.463): 바퀴 끝 창에서 고른 것(순서) — 'continue' 다음 바퀴 · 'return' 귀환 */
  stageLapChoices?: ('continue' | 'return')[];
  /** C.733 (v6.463): 무한 모드 모험이면 'endless' · 잡은 보스 수 (스테이지 모드는 없음) */
  stageMode?: 'endless';
  stageBossKills?: number;
  /** C.738 (형식 126, GDD 6-18 무한 모험): 난이도 1~20 (무한 모험만) */
  stageLevel?: number;
  laps: number;
  outcome: 'returned' | 'defeated';
  /** 획득한 것 / 잃은 것 (마지막 바퀴 손실 등) id 목록 */
  gained: string[];
  lost: string[];
  /** P2 에서 더한 필드 (세이브 형식 3): 끝난 이유, 시드, 종족 */
  endReason: 'returned' | 'forced-max-laps' | 'battle-lost' | 'exhausted' | 'story-clear' | 'tutorial-clear' | 'abort' | 'abandoned' | 'raid-clear' | 'map-clear' | 'time-over'; // 'time-over' = 무한 모험 전투 시간 초과로 모험 실패 (C.767, 형식 130)
  seed: number;
  factionId: string;
  /** P3 에서 더한 필드 (세이브 형식 4): 얻은/잃은 새 특성, 이 원정의 리스크 최고치, 폭주(호로화) 여부 */
  gainedTraits: string[];
  lostTraits: string[];
  riskPeak: number;
  breakthrough: boolean;
  /** 사냥터 id (GDD 24-2, 세이브 형식 17). 형식 17 마이그레이션이 옛 기록을 기본 사냥터로 채운다 */
  groundId?: string;
  /** C.57 (세이브 형식 21, GDD 25-5 타일 변수): 발동한 인접 시너지 id(짝에 들어설 때마다), 바퀴 변이, 이벤트 타일 선택, 드래프트로 고른 타일, 지킨 골드(번 것 − 쓴 것).
   *  형식 21 마이그레이션이 옛 기록을 빈 목록·0 으로 채운다 */
  synergies?: string[];
  mutations?: { id: string; lap: number }[];
  events?: { event: string; choice: string; lap: number }[];
  drafts?: { tileId: string; lap: number }[];
  gold?: number;
  /** C.58 (세이브 형식 22, GDD 25-4): 스토리 화로 떠난 원정이면 그 장·화와 목표를 이뤘는가. 자유 원정은 없음 */
  story?: { chapterId: string; episodeId: string; cleared: boolean };
  /** C.75 (세이브 형식 29, GDD 32-1 8번): 이 원정의 난이도 ★ (1~5). 형식 29 이전 기록에는 없다(그때는 적이 내 단계 기준이었다 — 채우지 않는다) */
  difficulty?: number;
  /** C.75 (GDD 32-1 10번): 출발 때 적용된 같은 ★ 연속 클리어 수 (0~10). 스토리 화는 0 */
  streak?: number;
  /** C.120 (세이브 형식 37, GDD 67장): 첫 원정 튜토리얼이면 true. 없으면 일반 원정 */
  tutorial?: boolean;
  /** C.532 (GDD 8-5 v6.164 혈 진화 조건, 형식 97): 빈사로 귀환한 원정이면 true (정산 뒤 둥지가 빈사 — 져서 빈사가 됐거나 빈사로 떠나 빈사로 돌아옴, 튜토리얼 빈사·사망은 아님). 옛 기록엔 없음 */
  collapsedReturn?: boolean;
  /** C.188 (세이브 형식 52, GDD 114장 4): 떠날 때 슬롯 성별. 형식 52 이전 기록에는 없다 */
  gender?: Gender;
  /** C.326 (세이브 형식 63, GDD 199장 8): 떠날 때 캐릭터 이름. 정하지 않았거나 형식 63 이전 기록에는 없다 */
  name?: string;
  /** C.195 (세이브 형식 53, GDD 121장 4·5): 이어하기 한 칸 — 바퀴 n 배율 = 1 + 단계 × (n − 1) 의 단계(r 보상·e 적), 받은 임시 타일 수(got)·길에 놓인 채 끝난 임시 타일 id(placed),
   *  원정 끝 영구 타일(perm: 타일 id, 꽝 null, 굴림 없음이면 없음). 세이브 크기 때문에 짧은 키. 형식 53 이전 기록에는 없다 */
  continueRun?: { r: number; e: number; got: number; placed: string[]; perm?: string | null };
  /** C.311 (세이브 형식 62, GDD 192장 1·9장): endReason 'abandoned'(이어 하지 못해 실패로 정산)의 이유 — stale = 나간 뒤 시한 초과, version = 새 패치(밸런스 버전 다름), corrupt = 중간 저장 손상(상태 없이 기록만: laps·gained 비어 있음).
   *  형식 62 이전 기록에는 없다 */
  abandoned?: 'stale' | 'version' | 'corrupt';
  /** C.878 (세이브 형식 140, GDD 6-11 v6.591): 도중 귀환이 없는 모험(스토리·튜토리얼)을 [포기]로 끝냈으면 있다 — condition = 건 컨디션 패널티(튜토리얼 0). endReason 은 'abort'. 형식 140 이전 기록에는 없다 */
  giveUp?: { condition: number };
  /** C.330 (세이브 형식 64, GDD 200장 6·9장): 이 원정에서 잡은(이긴 전투) 적 id → 수. 형식 64 이전 기록에는 없다(전투 기록 battles 로 알 수 있다) */
  kills?: Record<string, number>;
  /** C.356 (세이브 형식 66, GDD 212장 5·9장): 바퀴별 쓴 모험 소모품(소모품 칸에 끼운 것, 바퀴당 1번) — 바퀴·품목·쓴 곳(걷기/전투). 안 썼으면 없다. 형식 66 이전 기록에는 없다 */
  lapItems?: { lap: number; itemId: string; where: 'walk' | 'battle' }[];
  /** 우라하라 마주침 (GDD 5-5, C.549 — 세이브 형식 99): 이 원정에서 마주친 바퀴·칸·실제 시각. 없으면 안 마주침 */
  wandererMeets?: { lap: number; cell: number; at: number }[];
  /** 미로 (GDD 6-17 — C.593 갈래 지도 → C.609 사각 미로): 시드·밟은 칸('x,y' 순서)·자동 모드였나·자동으로 고른 갈림길 수·출발 전 고른 타일 ·
   *  갈림길에서 고른 카드 방향(순서, 형식 108 — 옛 기록엔 없다)·고정 던전 id·체크포인트에서 귀환했으면 그 칸 · 이벤트 칸 특수 방(타일 id, C.611 — 선택) */
  map?: { seed: number; visited: string[]; auto: boolean; autoPicks: number; /** 자동 진행이면 자동 블록 켜짐 여부 (C.731) */ autoBlocks?: boolean; picked: string[]; cards?: ('up' | 'down' | 'left' | 'right')[]; dungeon?: string; checkpoint?: string; rooms?: string[]; supplies?: number; /** C.733 (형식 124): 스테이지 모험 지난 바퀴들의 미로(바퀴마다 새 미로) — 위 seed·visited·cards·rooms 는 마지막 바퀴 */ prevLaps?: { seed: number; visited: string[]; cards: ('up' | 'down' | 'left' | 'right')[]; rooms?: string[] }[] };
  /** 출발 때 쓴 출정품 id (GDD 241-D 5, 형식 74) · 이 원정에서 나온 출정품 id. 옛 기록엔 없다 */
  sortie?: string[];
  sortieFinds?: string[];
}

/** 튜토리얼 보상 기록 (C.120, 세이브 형식 37, GDD 67장 3번·9장): 첫 원정의 '첫 흡수'는 흡수 기록(absorbs)에 넣지 않고 여기에 따로 남긴다 — 히든 조건이 흡수와 구분해 읽게 */
export interface TutorialRewardRecord {
  at: number;
  runId: number;
  factionId: string;
  /** 'first-absorb' = 첫 원정 튜토리얼의 흡수 화면 */
  kind: 'first-absorb';
  enemyId: string;
  element: string;
  /** 실제로 오른 노력치 */
  ev: Partial<Record<string, number>>;
  tierIndex: number;
}

/** 보스전 1회 기록 (GDD 25-3, 세이브 형식 22): 이기든 지든 남긴다. 보스 칭호·히든 조건이 읽는다 */
export interface BossBattleRecord {
  /** 시각(ms) */
  at: number;
  runId: number;
  factionId: string;
  bossId: string;
  won: boolean;
  /** 이 판이 그 보스 첫 처치였나 */
  firstKill: boolean;
  durationSeconds: number;
  /** 닿은 페이즈(1부터)·기믹으로 봉인된 블록 수·패배 사유 */
  phase: number;
  seals: number;
  lossReason: 'hp' | 'timeout' | 'executed' | null;
  tierIndex: number;
  /** 스토리 화 키 ("ch1/ep4"). 자유 원정 등장이면 null */
  episode: string | null;
  /** 어디서 싸웠나 (GDD 37장 6번, C.86): story = 스토리 화, free = 자유 원정 등장. C.86 전 기록은 없음(= story) */
  source?: 'story' | 'free';
  /** 그 원정 난이도 ★ (C.86 부터) */
  difficulty?: number;
}

/** 스토리 화 1회 기록 (GDD 25-4, 세이브 형식 22): 깨든 못 깨든 남긴다 */
export interface StoryRunRecord {
  at: number;
  runId: number;
  factionId: string;
  chapterId: string;
  episodeId: string;
  cleared: boolean;
  /** 처음 깬 판인가 */
  firstClear: boolean;
  /** 이 판으로 장을 처음 다 깼나 */
  chapterCleared: boolean;
  tierIndex: number;
}

/** 도전의 탑 전투 1회 기록 (GDD 36장 10번, C.85): 이기든 지든 남긴다 — 히든 조건·탑 칭호가 읽는다 */
export interface TowerBattleRecord {
  at: number;
  factionId: string;
  floor: number;
  /** 그 층의 ★ (형식 122 부터 = 층 R 의 ★ 별칭) */
  star: number;
  /** 층 적 기준 능력치 R · 공격 지수 A (형식 122, 선택) */
  R?: number;
  A?: number;
  /** 적 id (보스 층은 보스 id) */
  enemyId: string;
  bossId: string | null;
  won: boolean;
  durationSeconds: number;
  tierIndex: number;
  formId: string | null;
  /** 이 판이 그 층 첫 클리어였나 (보상을 받은 판) */
  firstClear: boolean;
}

/** 특수던전 주간던전·보스전 한 입장 (GDD 6-16 v6.017, C.427, 형식 81): 입장 시각·종류·대상·★·판마다 결과·받은 보상. 끝까지 못 가고 나가면 won false·quit true */
export interface SpecialRunRecord {
  at: number;
  /** 그때 단 칭호 id · 그 판의 회피 합 0~1 (GDD 11-3 히든 조건, 보스전만). 옛 기록엔 없다 */
  title?: string;
  evade?: number;
  factionId: string;
  /** 'daily' = 요일던전(C.564), 'boss' = 보스전, 'weekly' = 옛 주간던전(C.427~C.563 기록) */
  mode: 'daily' | 'weekly' | 'boss' | 'raid'; // 'raid' = 토벌전 (C.566)
  /** 요일던전 = 던전 id(붕옥 트랙 id·gold·gear·accessory·gearMat), 주간던전 = 붕옥 트랙 id, 보스전 = 보스 칸 id */
  target: string;
  /** 형식 122 부터 (GDD 6-16 v6.445, 코딩 F): 요일던전 = 단계 1~8 · 보스전·토벌전 = 난이도 1 쉬움 · 2 노멀 · 3 어려움. 그 전 기록 = ★ */
  star: number;
  /** 적 기준 능력치 R · 공격 지수 A (형식 122, 선택 — 히든 조건이 읽는다) */
  R?: number;
  A?: number;
  /** 보스전·토벌전 난이도 이름 (형식 122, 선택) */
  diff?: 'easy' | 'normal' | 'hard';
  won: boolean;
  /** 전투 중 [나가기]로 끝냄 */
  quit: boolean;
  /** 연습 모드 (C.564, 선택): 입장권 없이 — 보상·판 기록 없음(이 표시만 남긴다) */
  practice?: boolean;
  battles: { enemyId: string; won: boolean; durationSeconds: number; startHp: number }[];
  gold: number;
  /** 받은 붕옥 재료 (트랙 id → 개수) */
  materials: Record<string, number>;
  /** 받은 장비 (C.564 장비·장신구 던전, 선택): 종류·등급·★·가득이라 바로 판 골드 */
  gear?: { kind: string; grade: string; star: number; sold: number; legend?: string }[];
  /** 받은 제련석 (C.583, GDD 9-1 v6.269 — 장비 재료 던전·보스전·토벌전, 선택) */
  refine?: number;
  /** 받은 보관함 물건 (C.564 장비 재료 던전, 선택): id → 개수 */
  items?: Record<string, number>;
  tierIndex: number;
  formId: string | null;
}

/** 칭호 해금 1건 (C.106, GDD 9장): 어느 트랙·어느 몸으로 받았나 */
export interface TitleUnlockRecord {
  at: number;
  titleId: string;
  factionId: string;
  trigger: string;
  tierIndex: number;
  formHistory: string[];
  /** 그 순간 능력치 6종 합계 */
  statTotal: number;
}

/** 초월자 트랙 시작 기록 (GDD 12-4 v6.028·16-2, C.429 형식 82): 합체 순간 두 캐릭터에게서 무엇을 이어받았나. 그 트랙 런 로그 맨 앞에 하나 */
export interface TranscendenceRecord {
  at: number;
  transcendentId: string;
  /** 몇 번째 합체 (슬롯 기록 fusions 의 index) */
  fusionIndex: number;
  /** 바탕이 된 캐릭터의 종족 id (종족 설정·진화체·외형을 이 캐릭터에게서) */
  baseFactionId: string;
  /** 이어받은 캐릭터들의 종족 id (지금 캐릭터 먼저) */
  from: string[];
  tierIndex: number;
  formId: string | null;
  /** 이어받은 노력치 합 · 특성 블록 보유 수 · 진화 특성 보유 수 */
  evTotal: number;
  traits: number;
  abilities: number;
  /** 형식 82 변환으로 만든 트랙 (합체 순간 데이터가 없어 그때의 두 캐릭터 기록·지금 캐릭터로 채움) */
  migrated?: boolean;
}

/** 전투 기반 바꾼 기록 (GDD 12-4 v6.037, 형식 83 — 초월자 트랙): 기반 키 = 'transcendent' 또는 키웠던 캐릭터의 종족 id */
export interface BasisChangeRecord {
  at: number;
  from: string;
  to: string;
}

/** 초월 조각 기록 (GDD 12-4 v6.048, C.441 — 형식 85, 초월자 트랙): 원정에서 얻음(gain) · 전용 블록 강화(upgrade: 블록·오른 강·쓴 조각) */
export type KitShardRecord =
  | { at: number; kind: 'gain'; runId: number; amount: number }
  | { at: number; kind: 'upgrade'; blockId: string; level: number; cost: number };

/** 대장장이·장비 재료 기록 (C.663, GDD 9-2 v6.390 — 형식 114): craft = 전설 제작(legend·uid·star) · reroll = 랜덤 옵션 다시 굴리기(uid) · enhance = 전설 강화(uid·plus, 재료 + 골드) ·
 *  item = 소모품 제작(itemId·count) · mat = 재료 얻음(drop = 원정 강적·보스 승리, from 상대 등급). mats = 쓰거나 얻은 재료 id → 개수, gold = 쓴 골드 */
export type SmithRecord = {
  at: number;
  factionId: string;
  /** reroll·enhance = 옛 기록(형식 118 전 — 랜덤 옵션 다시 굴리기·장비 하나 강화). convert·refine·optUp = 전설 공통 효과 줄 변환·세공·강화(GDD 9-1 v6.407, 형식 118) */
  kind: 'craft' | 'reroll' | 'enhance' | 'item' | 'mat' | 'convert' | 'refine' | 'optUp';
  mats: Record<string, number>;
  gold?: number;
  legend?: string;
  uid?: string;
  star?: number;
  plus?: number;
  itemId?: string;
  count?: number;
  source?: 'drop';
  from?: 'normal' | 'elite' | 'boss';
  runId?: number;
  /** 공통 효과 줄 번호 0~2 · 바뀐 뒤 효과·세공 위치·줄 강화 · 바뀌기 전 효과·세공 위치 (convert·refine·optUp) */
  line?: number;
  key?: string;
  q?: number;
  up?: number;
  prevKey?: string;
  prevQ?: number;
};

/** 노력치 품목 기록 (GDD 8-1 v6.266, C.582): 쓸 때 한 건(쓴 품목·능력치·개수·바뀐 노력치 부호 있음·쓰기 전 노력치) · 얻을 때 한 건(보스전·토벌전 보상·우라하라 — 상점 구매는 shopPurchases) */
export type EvItemRecord =
  | { at: number; factionId: string; kind: 'use'; itemId: string; stat: string; count: number; delta: number; before: number }
  | { at: number; factionId: string; kind: 'gain'; itemId: string; source: 'bossRush' | 'raid' | 'wanderer'; count: number };

/** 특성 초기화권 사용 기록 (코딩393, GDD 8-6 — 형식 120): 비운 특성 id (히든 조건용) */
export interface TraitResetRecord { at: number; factionId: string; id: string }

/** 속성 스킨 얻음 기록 (GDD 15절 '속성 스킨', C.850, 형식 137): 숨은 조건을 채운 뒤 홈에 와서 받은 순간 — 스킨 id·속성·그때 누적 흡수 수·단계 */
export interface SkinUnlockRecord {
  at: number;
  skinId: string;
  element: string;
  absorbs: number;
  tierIndex: number;
}

export interface RunLog {
  /** 속성 스킨 얻음 기록 (C.850, 형식 137). 선택 필드 — 없으면 없음(옛 세이브 그대로) */
  skinUnlocks?: SkinUnlockRecord[];
  /** 튜토리얼 건너뛰기 (GDD 13-1 v6.334, C.623): 건너뛴 시각 · 건너뛴 자리(home 홈 안내 · expedition 첫 모험 · recover 회복 안내 · room '다음 할 일'). 끝까지 한 튜토리얼은 없음.
   *  건너뛰어도 튜토리얼에서 생기는 기록(첫 모험 원정·전투·흡수 연습 등)은 그대로 남는다 — 이 칸만 다르다. 선택 필드(옛 세이브 그대로) */
  tutorialSkipped?: { at: number; from: 'home' | 'expedition' | 'recover' | 'room' };
  /** 노력치 초기화권·책 사용·얻음 기록 (GDD 8-1 v6.266, C.582). 선택 필드 — 없으면 없음(옛 세이브 그대로) */
  evItems?: EvItemRecord[];
  /** 특성 초기화권 기록 — 비운 특성 (코딩393, 형식 120). 선택 필드 — 없으면 없음 */
  traitResets?: TraitResetRecord[];
  /** 대장장이·장비 재료 기록 (C.663, 형식 114). 선택 필드 — 없으면 없음 */
  smith?: SmithRecord[];
  /** 초월 조각 얻음·전용 블록 강화 기록 (GDD 12-4 v6.048, 형식 85). 캐릭터 트랙·없으면 없음 */
  kitShards?: KitShardRecord[];
  /** 초월자 트랙이면 시작 기록 (GDD 12-4 v6.028, 형식 82). 캐릭터 트랙은 없음 */
  transcendence?: TranscendenceRecord;
  /** 초월자 전투 기반 바꾼 기록 (GDD 12-4 v6.037, 형식 83). 캐릭터 트랙·바꾼 적 없으면 없음 */
  basisChanges?: BasisChangeRecord[];
  absorbs: AbsorbRecord[];
  /** 속성 보너스 완성 기록 — 같은 속성 3개 보너스가 C.150 에 삭제돼 더 쌓이지 않는다 (GDD 94장 B 후속). 자리만 남김 */
  lineages: LineageRecord[];
  risk: RiskRecord;
  battles: BattleRecord[];
  tiers: TierRecord;
  rankChanges: RankChangeRecord[];
  /** 등급전 기록 (C.49, 세이브 형식 15) */
  rankBattles: RankBattleRecord[];
  runs: RunRecord[];
  /** 수련 기록 (C.54, 세이브 형식 18) */
  trainings: TrainingRecord[];
  /** 수련 강화 도전 기록 (C.1011, 세이브 형식 161). 옛 세이브엔 없음 */
  trainingUpgrades?: TrainingUpgradeRecord[];
  /** 수련권 획득 기록 (C.354, 세이브 형식 65, GDD 216장 3) */
  trainingTickets: TrainingTicketRecord[];
  /** 전투 재시작 기록 (C.365, 세이브 형식 69, GDD 222장 6) */
  battleRestarts: BattleRestartRecord[];
  /** 아란칼화 / 만해 구상화 도전 기록 (C.220, 세이브 형식 57, GDD 126장 3 — 지금은 보스전 임시). 옛 세이브엔 없음 */
  ascensions?: AscensionRecord[];
  /** 환생 기록 (C.56, 세이브 형식 20) */
  rebirths: RebirthRecord[];
  /** 보스전·스토리 화 기록 (C.58, 세이브 형식 22) */
  bossBattles: BossBattleRecord[];
  storyRuns: StoryRunRecord[];
  /** 상점 구매 기록 (C.60, 세이브 형식 24, GDD 25-9): 한 번 살 때마다 */
  shopPurchases: ShopPurchaseRecord[];
  /** 팔기 기록 (C.388, 세이브 형식 71, GDD 236장 5): 한 번 팔 때마다 무엇·개수·받은 골드 */
  sales: SaleRecord[];
  /** 도전의 탑 전투 기록 (C.85, 세이브 형식 30, GDD 36장) */
  towerBattles: TowerBattleRecord[];
  /** C.427 (형식 81): 특수던전 주간던전·보스전 입장 기록. 형식 81 이전 세이브는 빈 목록 */
  specialRuns: SpecialRunRecord[];
  /** 튜토리얼 보상 기록 (C.120, 세이브 형식 37, GDD 67장): 첫 원정 튜토리얼의 흡수(시스템상 흡수 아님) */
  tutorialRewards: TutorialRewardRecord[];
  /** 돌봄 요청 기록 (C.133, 세이브 형식 38, GDD 82장): 쓰다듬기·재우기 요청에 응답·거절(요청 없이 누름)·놓침 횟수 */
  care: CareRecord;
  /** 돌봄 상태 기록 (C.175, 세이브 형식 46, GDD 102장·9장 — 히든 조건용): 쓰러짐(미접속·원정 패배)·사망·부활·약 */
  vitals: VitalRecord[];
  /** 우라하라 기록 (C.140, 세이브 형식 41, GDD 85장 5번): 옴(숨은 티어·기다린 바퀴)·삼·떠남 */
  wanderer: WandererRecord[];
  /** 대기 모드 기록 (C.140, 세이브 형식 41, GDD 85장 6번·88장 7번): 돌아올 때마다 요약 1건 — 바퀴·전투를 낱낱이 남기지 않는다 */
  idle: IdleRecord[];
  /** 펫 기록 (C.144, 세이브 형식 42, GDD 90장 7번): 얻음·데리고 감·두고 감·친밀도 오름 */
  pets: PetRecord[];
  /** 장비 기록 (C.150, 세이브 형식 44, GDD 91장 8번): 얻음·장착·해제·강화·판매 */
  gear: GearRecord[];
  /** 고유 무기 기록 (C.583, 세이브 형식 104, GDD 9-1 v6.269): 강화·각인 박기/빼기·각인석 얻음·제련석 얻음 */
  weapon: WeaponRecord[];
  /** 홈 회복 기록 (C.198, 세이브 형식 55, GDD 123장 4·9장): 온천에 있다 나옴(들어간 시각·분·체력·배부름·나온 까닭)·체력 포션 */
  homeHeals: HomeHealRecord[];
  /** 칭호 해금 기록 (C.106, 세이브 형식 32, GDD 9장 — 특별 태그 지급 등): 해금 순간의 트랙 상태 */
  titleUnlocks?: TitleUnlockRecord[];
  /** 기능 해금 기록 (C.394, GDD 241-0·9장): 열린 순간의 종족·단계·환생 수. 옛 세이브에서 이미 쓰던 것(시각 모름)은 남기지 않는다 */
  unlocks?: FeatureUnlockRecord[];
  /** 합체 기록 — 저장은 슬롯 단위(SaveData.slotLog)이고, 칭호 평가 때만 이 자리에 넣어 읽는다 (C.59) */
  fusions?: FusionRecord[];
}

/** 돌봄 요청 누계 (GDD 82장·9장): answered = 요청에 응답, refused = 요청이 없거나 다른 요청일 때 눌러 거절당함, missed = 유지 시간 안에 응답하지 못해 사라진 요청 */
export interface CareRecord {
  answered: { pet: number; sleep: number };
  refused: { pet: number; sleep: number };
  missed: number;
  /** 눌러서 말 걸기 누계 (GDD 241-C 7, C.406): 좋아함(교감 +) · 싫어하는 티 · 싫어함(교감 −). 옛 기록엔 없음 = 0 */
  touch?: { like: number; dislike: number; hate: number };
}

/** 돌봄 상태 1건 (GDD 102장·9장, C.175): collapse = 빈사(cause: absence 미접속 · defeat 원정 패배), death = 사망(빈사 시간이 다 됨, cause defeat = 빈사로 짐),
 *  revive = 부활(evLoss = 노력치 손실 비율, 그 전 단계·진화체), cure = 약으로 상태 풀림(status), recover = 원정을 마치고 쇠약·피곤 풀림(status).
 *  spit = 10분 한도를 넘겨 먹이를 뱉음(food = 먹이 종류, C.181 GDD 109장 6). refuse = 같은 먹이 10분 한도로 거절(먹이는 그대로, C.387 GDD 234장 3). full = 배부름 가득이라 안 먹음(먹이 그대로, C.411 GDD 243장 6) — spit·refuse·full 은 C.915 한도 삭제로 더 안 쌓임(옛 기록만).
 *  overfed = 배부름 가득에서 과식 패널티를 받음(food, C.915 GDD 3-5 v6.631).
 *  bond = 그 순간 교감, hours = 비운 시간(미접속 쓰러짐·사망) */
export interface VitalRecord {
  at: number;
  factionId: string;
  kind: 'collapse' | 'death' | 'revive' | 'cure' | 'recover' | 'spit' | 'refuse' | 'full' | 'overfed';
  /** spit·refuse: 뱉은·거절한 먹이 종류 */
  food?: string;
  /** tutorial = 튜토리얼 원정 뒤 회복 안내의 빈사 복귀 (GDD 123장 5 수정, C.199) */
  cause?: 'absence' | 'defeat' | 'tutorial';
  /** 원정 밖 전투에서 빈사로 져 사망했을 때 그 곳 (tower·rank) */
  where?: string;
  status?: 'collapsed' | 'weak' | 'tired';
  bond: number;
  hours?: number;
  runId?: number;
  evLoss?: number;
  tierIndex?: number;
  formId?: string | null;
}

/** 홈 회복 1건 (GDD 123장 4, C.198): spa = 온천에 있다 나옴(at = 나온 시각, since = 들어간 시각, reason = full 체력 상한 · hungry 배부름 0 · left 뒤로 · away 끊김),
 *  potion = 옛 체력 포션(C.223 전 기록). evolution = 진화 순간 체력 가득(GDD 145장 2) · item = 원정 걷기 중 회복 물건(GDD 144장 3, itemId·원정 체력 비율, 형식 57).
 *  hpFrom·hpTo = 최대 체력 대비 비율, fullness = 배부름(온천만). dying = 빈사 중(상한 10%) */
export interface HomeHealRecord {
  at: number;
  factionId: string;
  kind: 'spa' | 'potion' | 'evolution' | 'item';
  /** kind 'item': 쓴 회복 물건 품목 id */
  itemId?: string;
  hpFrom: number;
  hpTo: number;
  since?: number;
  minutes?: number;
  fullnessFrom?: number;
  fullnessTo?: number;
  reason?: 'full' | 'hungry' | 'left' | 'away';
  dying?: boolean;
  /** 튜토리얼이 준 회복 (C.199 회복 안내) */
  tutorial?: boolean;
}

/** 우라하라 1건 (GDD 5-5·16-2): arrive = 모험 중 마주침(C.549 — lap·cell = 마주친 바퀴·칸, 옛 C.140 기록은 원정 귀환 때 옴·waited = 기다린 바퀴 수), buy = 품목 구매,
 *  leave = 머무는 15분이 끝나 떠남(at = 떠난 시각, unsold = 안 팔린 칸 수 — 옛 기록은 다음 원정 귀환 때 떠남) */
export interface WandererRecord {
  at: number;
  factionId: string;
  kind: 'arrive' | 'buy' | 'leave';
  /** 숨은 티어 1~4 */
  tier: number;
  runId?: number;
  /** 옛 기록(C.140~C.548)만: 기다린 바퀴 수 */
  waited?: number;
  /** 마주친 바퀴·칸 (C.549~, 테스트 패널로 부르면 없음) */
  lap?: number;
  cell?: number;
  itemId?: string;
  price?: number;
  unsold?: number;
  /** arrive 만: 처음 마주친 방문(품목 고정·반값, GDD 5-5 v6.333 C.618) */
  first?: true;
}

/** 기능 해금 기록 1건 (GDD 241-0, C.394): featureId = engine/unlocks FeatureId */
export interface FeatureUnlockRecord {
  at: number;
  factionId: string;
  featureId: string;
  tierIndex: number;
  rebirths: number;
}

/** 펫 기록 1건 (GDD 90장 7번·9장, C.144): get = 얻음(source: lap 바퀴 끝 보상 · wanderer 우라하라 · evolution 옛 첫 진화 선물 · rebirth 첫 환생 선물, GDD 241-0),
 *  take = 데리고 감, leave = 두고 감, level = 친밀도 오름(level = 오른 뒤 값), dupGold = 바퀴 끝 보상이 이미 가진 펫이라 골드로 바뀜 */
export interface PetRecord {
  at: number;
  factionId: string;
  kind: 'get' | 'take' | 'leave' | 'level' | 'dupGold' | 'upgrade' | 'traitGet' | 'traitEnhance' | 'traitEquip' | 'traitUnequip' | 'skin';
  /** ↑ C.650 (형식 112, GDD 9-4 v6.377): upgrade = 펫 강화(up 축·level 오른 뒤 단계·gold) · traitGet = 공통 특성 얻음(trait 종류·uid·gold, petId 는 그때 본 펫 — 뽑기는 '') ·
   *  traitEnhance = 공통 특성 강화(uid·level·gold — 같은 특성 1개도 씀. draw 가 붙은 옛 줄 = C.945 때 뽑기에서 또 나와 저절로 오름) · traitEquip/traitUnequip = 끼기·빼기(uid·slot) · skin = 펫 스킨 바꿈(petId = 겉모습 펫, 없애면 '') */
  petId: string;
  up?: string;
  trait?: string;
  uid?: string;
  slot?: number;
  source?: 'lap' | 'wanderer' | 'evolution' | 'rebirth';
  level?: number;
  runId?: number;
  gold?: number;
  draw?: true;
}

/** 장비 기록 1건 (GDD 91장 8번·9장, C.150): get = 얻음(source: drop 원정 드롭 · shop 기본 상점 · wanderer 우라하라 · idle 대기 보상 · unlock 장비 해금 때 낡은 장비(GDD 243장 3), from = 드롭한 상대 등급),
 *  equip/unequip = 장착·해제(slot), enhance = 강화(plus = 오른 뒤 단계, gold = 쓴 골드), sell = 판매, autoSell = 보관함이 가득 차 얻자마자 골드로 */
export interface GearRecord {
  at: number;
  factionId: string;
  kind: 'get' | 'equip' | 'unequip' | 'enhance' | 'sell' | 'autoSell';
  uid?: string;
  gearKind: string;
  grade: string;
  star?: number;
  /** 전설 이름 장비 id (GDD 9-1 v6.268, 형식 103 — 선택) */
  legend?: string;
  source?: 'drop' | 'shop' | 'wanderer' | 'idle' | 'unlock' | 'special' | 'craft' | 'stage' | 'tower'; // craft = 대장장이 전설 제작 (C.663) · stage = 챕터 보스 어려움 첫 클리어 (C.712) · tower = 탑 10층마다 영웅 장신구 (C.715 코딩 F)
  from?: 'normal' | 'elite' | 'boss';
  slot?: string;
  plus?: number;
  gold?: number;
  runId?: number;
  lap?: number;
}

/** 고유 무기 기록 1건 (C.583, GDD 9-1 v6.269): enhance = 강화(level = 오른 뒤 단계, gold·stones = 쓴 골드·제련석) · engrave/unengrave = 각인 칸 slot 에 각인석 stone 박기/빼기 ·
 *  stone = 각인석 얻음(source drop/wanderer/test, from = 드롭한 상대 등급) · refine = 제련석 얻음(amount, source daily/boss/raid/wanderer/test) */
export interface WeaponRecord {
  at: number;
  factionId: string;
  /** plus = 각인석 강화(stone = 강화된 각인석 id · level = 강화 수치) · fuse = 각인석 합성(stone = 나온 것 · success · mats = 재료 3개) — C.796 형식 132 */
  kind: 'enhance' | 'engrave' | 'unengrave' | 'stone' | 'refine' | 'plus' | 'fuse';
  /** 강화한 부위 (GDD 9-1 v6.297, C.595 형식 105 — 손잡이·코등이·칼날·각인). 옛 기록(형식 104 무기 강화)에는 없음 = 칼날 */
  part?: 'handle' | 'guard' | 'blade' | 'engrave';
  level?: number;
  gold?: number;
  stones?: number;
  slot?: number;
  stone?: string;
  success?: boolean;
  mats?: string[];
  amount?: number;
  source?: 'drop' | 'wanderer' | 'daily' | 'boss' | 'raid' | 'shop' | 'test'; // shop = 뽑기 상점 각인석 뽑기 (C.931)
  from?: 'normal' | 'elite' | 'boss';
  runId?: number;
}

/** 대기 모드 요약 1건 (GDD 85장 6번): 꺼 둔 구간·실제로 돈 시간·지급량. 시간은 시간 단위(소수 둘째 자리) */
export interface IdleRecord {
  at: number;
  factionId: string;
  /** 마지막 접속 시각 (구간 시작) */
  from: number;
  /** 꺼 둔 시간 (최대 24) · 자동 모험이 돈 시간(허기·쇠약 반영) */
  hours: number;
  activeHours: number;
  share: number;
  laps: number;
  steps: number;
  gold: number;
  /** 실제로 오른 노력치 합 (상한에 막힌 만큼 빠짐) */
  ev: number;
  tiles: string[];
  food: number;
  /** 받은 장비 수 (C.193, GDD 119장 5 — 하나하나는 gear 기록 source 'idle'. C.777 부터 가방이 차면 팔지 않고 남김) */
  gear: number;
  /** 받은 뒤에도 가방이 차서 남긴 장비 수 (C.777, GDD 3-8 v6.505, 선택 — 없으면 0). share = 그때 효율(교감 0.6~1, 남긴 장비만 받은 기록은 0) */
  gearHeld?: number;
}

/** 상점 구매 1건 (GDD 25-9·9장, 세이브 형식 24): 시각·트랙 종족·품목 id·화폐·가격. 꾸밈 착용 변화는 남기지 않는다 */
/** 팔기 1건 (GDD 236장 5): itemId = 판 물건(먹이 food-<id> · 소모품 id · 장비 gear:<등급>:<종류> · 특성 trait-<id> · 펫 공통 특성 pettrait-<종류>), where = 판 상점 */
export interface SaleRecord {
  at: number;
  factionId: string;
  itemId: string;
  count: number;
  gold: number;
  where: string;
}

export interface ShopPurchaseRecord {
  at: number;
  factionId: string;
  itemId: string;
  currency: 'gold' | 'jade';
  price: number;
  /** 뽑기 결과 (C.120, 형식 37): 타일 뽑기·희귀 타일이면 나온 타일 id · 특성 뽑기 = 특성 id · 각인석 뽑기 = 각인석 id (C.931) */
  result?: string;
}

/** 합체 기록의 캐릭터 한 명 요약 (GDD 22-3, C.59): 합체로 사라진 캐릭터가 어떤 몸이었나 */
export interface FusionCharacterSummary {
  factionId: string;
  tierIndex: number;
  formId: string | null;
  elements: string[];
  category: string;
  hidden: boolean;
  rebirths: number;
  /** 합체 순간의 번호 (1 = 맨 위) */
  rank: number | null;
  /** 마친 원정 수·이긴 강적 수 (그 캐릭터의 런 로그) */
  runs: number;
  elitesDefeated: number;
  evTotal: number;
}

/** 합체 기록 (GDD 22-3·9장, 세이브 형식 23): 슬롯 단위 — 캐릭터 트랙이 새로 시작해도 남는다 */
export interface FusionRecord {
  at: number;
  /** 이 슬롯의 몇 번째 합체 (1부터) */
  index: number;
  transcendentId: string;
  /** 조건이 맞아서 정해졌나 (false = 조건 맞는 미보유가 없어 표 아래쪽부터 채움) */
  matched: boolean;
  characters: FusionCharacterSummary[];
  /** 이번 합체까지 6~10단계 개발에 쓴 영혼 결정 (C.414 전: 2단계 게이지에 먹인 수) */
  soulSpent: number;
  jade: number;
  /** 초월자 트랙의 바탕 캐릭터 종족 (GDD 12-4 v6.028, 형식 82). 그 전 기록은 없음 */
  baseFactionId?: string;
}

/** 붕옥 개발 기록 (GDD 12-3, C.414 형식 79 → C.425 형식 80): 한 강 올릴 때마다 — 트랙·오른 강·바친 재료 3종(그 트랙 재료만 0 아님)·그때 트랙 종족(누른 쪽) */
export interface HogyokuDevRecord {
  at: number;
  /** 강화한 트랙 = 재료 id (형식 80). 없으면 옛 10단계 기록 */
  track?: string;
  /** 올라간 강 (트랙 1~50) — 옛 기록은 단계 (1~10) */
  level: number;
  soul: number;
  shard: number;
  essence: number;
  factionId: string;
  /** 몇 번째 합체를 향한 개발인가 (지금까지 합체 수 + 1) */
  cycle: number;
}

/** 붕옥 재료를 얻은 기록 (GDD 12-3, C.414 형식 79 → C.425): 재료 3종 모두 (C.425 전에는 파편·정수만) */
export interface HogyokuMaterialRecord {
  at: number;
  /** 재료 = 강화 트랙 id (soul 고순도 윤활제 · shard 혼백 여과기 · essence 영압 결정). 'soul' 은 C.425 부터 */
  kind: 'soul' | 'shard' | 'essence';
  amount: number;
  /** 얻은 곳 (GDD 12-3 v6.015): hunt 사냥 드롭 · wanderer 우라하라 · weekly 특수던전 주간던전 · bossRush 특수던전 보스전(C.427). 옛 기록(C.425 전): episode 화 첫 클리어 · chapter 장 보스 · tower 탑 층 · evolution 진화 · ascension 승급 · resonance 공명 */
  source: 'hunt' | 'wanderer' | 'weekly' | 'daily' | 'bossRush' | 'raid' | 'episode' | 'chapter' | 'tower' | 'evolution' | 'ascension' | 'resonance';
  factionId: string;
}

/** 다른 종족 트랙이 열린 기록 (GDD 22-3, 형식 23) */
export interface TrackOpenRecord {
  at: number;
  /** 열린 트랙의 종족 */
  factionId: string;
  /** 연 캐릭터의 종족 (5단계에 닿은 쪽, 마이그레이션이면 그 세이브의 종족) */
  byFactionId: string;
}

/** 이름·성별을 정하거나 바꾼 기록 (GDD 199장 6~8·9장, C.326, 형식 63): source = new 새 게임 · old 옛 세이브에서 처음 정함 · settings 설정에서 바꿈.
 *  그때 트랙 종족·단계도 남긴다 (나중 조건용) */
export interface IdentityRecord {
  at: number;
  name: string;
  gender: Gender;
  source: 'new' | 'old' | 'settings';
  factionId: string;
  tierIndex: number;
}

/** 슬롯 단위 런 로그 (GDD 9장·22-3, 형식 23): 캐릭터 트랙마다의 RunLog 와 따로, 슬롯 하나에 하나 */
export interface SlotLog {
  fusions: FusionRecord[];
  trackOpens: TrackOpenRecord[];
  /** C.326 (형식 63): 이름·성별 기록. 형식 63 이전 세이브는 빈 목록 */
  identities: IdentityRecord[];
  /** C.414 (형식 79, GDD 244장 6): 붕옥 개발 단계·쓴 재료. 형식 79 이전 세이브는 빈 목록 */
  hogyokuDev: HogyokuDevRecord[];
  /** C.414 (형식 79, GDD 244장 3): 붕옥 파편·공명의 정수를 얻은 기록 */
  hogyokuMaterials: HogyokuMaterialRecord[];
}

export function emptySlotLog(): SlotLog {
  return { fusions: [], trackOpens: [], identities: [], hogyokuDev: [], hogyokuMaterials: [] };
}

export function emptyRunLog(): RunLog {
  return {
    absorbs: [],
    lineages: [],
    risk: { peak: 0, breakthroughs: 0, survivedBreakthroughs: 0 },
    battles: [],
    tiers: { skipped: false, evolutions: [], defeatedWhileAtTier: {}, deferrals: [], cancels: [] },
    rankChanges: [],
    rankBattles: [],
    runs: [],
    trainings: [],
    trainingTickets: [],
    battleRestarts: [],
    rebirths: [],
    bossBattles: [],
    shopPurchases: [],
    sales: [],
    storyRuns: [],
    towerBattles: [],
    specialRuns: [],
    tutorialRewards: [],
    care: { answered: { pet: 0, sleep: 0 }, refused: { pet: 0, sleep: 0 }, missed: 0 },
    vitals: [],
    wanderer: [],
    idle: [],
    pets: [],
    gear: [],
    weapon: [],
    homeHeals: [],
  };
}
