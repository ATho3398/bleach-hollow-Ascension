// 아란칼화 / 만해 구상화 도전의 규칙 (GDD 8-5, C.1008): 12개 중 진짜를 찾아 이긴다. 종족 무관 — 문구·그림·이름은 종족 설정 ascension.trial, 수치는 balance ascension.trial.
// 여기는 순수 함수만. 세이브 반영(시작·결과·이어하기)은 src/game/ascensionTrial.ts, 화면은 src/ui/ascensionTrialView.ts
import { BALANCE } from '../config/balance';
import ascensionFoeRaw from '../data/enemies/ascension.json';
import { parseEnemy } from '../data/enemies';
import type { EnemyDef } from '../data/schema';
import { evoCarryOut, liberationStartGaugeOf, type CombatParams, type CombatState } from './combat';
import { uniqueRiskMult } from './combat/legendUnique';
import { createRng, nextFloat, nextInt } from './rng';

/** 진행 중인 도전 (세이브 evolution.trial — 이번 생·이 트랙의 것, 환생하면 새 몸이라 없음) */
export interface AscensionTrial {
  /** 배치·정답 시드 */
  seed: number;
  /** 대상 수 (시작 때 고정 — 밸런스 값이 바뀌어도 하던 도전은 그대로) */
  spots: number;
  /** 진짜의 자리 0 ~ spots-1 */
  answer: number;
  /** 이겨서 사라진 자리 */
  gone: number[];
  /** 끝난 전투 수 */
  fights: number;
  /** '더 강하게 느껴진다' 안내를 봤다 */
  hinted?: true;
  /** 이어지는 체력 비율 0~1 (빈사면 빈사 최대 대비) */
  hp: number;
  /** 이어지는 해방 게이지. 없으면 아직 첫 전투 전 = 보통 시작값 */
  gauge?: number;
  /** 이어지는 리스크 게이지 */
  risk: number;
  /** 이어지는 진화체 고유 스택 (원정 evoCarry 와 같은 것) */
  evoCarry?: Record<string, number>;
  /** 남은 소모품 횟수 (도전 전체 합계) */
  itemsLeft: number;
  /** 쓴 전투 시간 합(초) */
  seconds: number;
  /** 싸우는 중: 다시 켜면 이 전투를 같은 시드로 처음부터 — 소모품은 들어가기 직전으로 되돌린다 */
  battle: TrialBattle | null;
  startedAt: number;
}
export interface TrialBattle {
  spot: number;
  seed: number;
  /** 들어가기 직전의 전투 소모품 개수·끼운 것·남은 횟수 */
  items: Record<string, number>;
  slot: string | null;
  itemsLeft: number;
}

const TX = BALANCE.provisional.ascension.trial;
export const ASCENSION_FOE: EnemyDef = parseEnemy(ascensionFoeRaw);

/** 새 도전. 정답은 배치와 다른 난수 흐름에서 뽑는다 — 놓인 모습으로 정답을 알 수 없다 */
export function newTrial(seed: number, risk: number, nowMs: number): AscensionTrial {
  const s = seed >>> 0;
  return { seed: s, spots: TX.spots, answer: nextInt(createRng((s ^ 0x3c6ef372) >>> 0), TX.spots), gone: [], fights: 0, hp: 1, risk, itemsLeft: TX.items, seconds: 0, battle: null, startedAt: nowMs };
}

export interface TrialSpot {
  /** 필드 가로 자리 0~1 (칸마다 하나 — 누르는 범위가 안 겹친다) */
  x: number;
  /** 앞뒤 0 = 뒤(작고 위) ~ 1 = 앞(크고 아래) */
  depth: number;
  flip: boolean;
  /** 기울기 -1 ~ 1 */
  tilt: number;
  /** 고른 그림 번호 (artCount 가 모자라면 돌려 쓴다) */
  art: number;
}

/** 배치 (시드에서만 나온다 — 정답을 모른다): 칸을 spots 로 나눠 칸 가운데에서 조금씩 흩고, 이웃끼리 앞뒤가 다르게 */
export function trialLayout(seed: number, spots: number, artCount: number): TrialSpot[] {
  const rng = createRng((seed ^ 0x51ed270b) >>> 0);
  const order = Array.from({ length: Math.max(1, artCount) }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const near = nextInt(rng, 2);
  return Array.from({ length: spots }, (_, i) => ({
    x: (i + 0.5 + (nextFloat(rng) - 0.5) * TX.jitter) / spots,
    depth: ((i + near) % 2) * 0.55 + nextFloat(rng) * 0.45,
    flip: nextFloat(rng) < 0.5,
    tilt: nextFloat(rng) * 2 - 1,
    art: order[i % order.length]!,
  }));
}

/** 아직 고를 수 있는 자리인가 */
export function trialSpotOpen(t: Pick<AscensionTrial, 'spots' | 'gone'>, spot: number): boolean {
  return Number.isInteger(spot) && spot >= 0 && spot < t.spots && !t.gone.includes(spot);
}

/** 영압이 뚜렷해졌나 = 전투 hintAfter 번을 마쳤다 */
export function trialClear(t: Pick<AscensionTrial, 'fights'>): boolean {
  return t.fights >= TX.hintAfter;
}

/** 고른 대상에서 느껴지는 것 (종족 설정 ascension.trial 의 글 키) */
export function trialSense(t: Pick<AscensionTrial, 'fights' | 'answer'>, spot: number): 'same' | 'real' | 'fake' {
  if (!trialClear(t)) return 'same';
  return spot === t.answer ? 'real' : 'fake';
}

/** 필드로 돌아왔을 때 '더 강하게 느껴진다' 안내를 띄울 차례인가 (한 번) */
export function trialHintDue(t: Pick<AscensionTrial, 'fights' | 'hinted'>): boolean {
  return trialClear(t) && !t.hinted;
}

/** 상대 — 두 종족이 같은 능력치·행동. 진짜만 더 세다. name = 종족 설정의 상대 이름 */
export function trialEnemy(real: boolean, name: string): EnemyDef {
  const k = real ? TX.real : TX.fake;
  const p = ASCENSION_FOE.pattern!;
  return { ...ASCENSION_FOE, name: { '*': name }, hpInAttacks: k.hpInAttacks, attackInAttacks: k.attackInAttacks, pattern: p.kind === 'heavy-seal' ? { ...p, heavyInAttacks: k.heavyInAttacks } : p };
}

/** 이어 온 값을 전투 재료에 싣는다: 체력 · 해방 게이지 · 리스크 · 진화체 고유 스택 (블록 바·체인·막기는 전투마다 새로) */
export function applyTrialCarry(params: Partial<CombatParams>, t: AscensionTrial): void {
  params.playerStartHpFraction = t.hp;
  params.liberationStartGauge = t.gauge ?? liberationStartGaugeOf();
  params.riskStart = t.risk;
  if (params.evo) params.evo = { ...params.evo, carry: { ...(t.evoCarry ?? {}) } };
  if (params.trait4) params.trait4 = { ...params.trait4, conds: { ...params.trait4.conds, risk: t.risk } };
}

/** 끝난 전투의 값을 도전에 이어 적는다. 가짜를 이겼으면 최대 체력의 healFraction 회복 */
export function carryTrial(t: AscensionTrial, s: CombatState, fakeWon: boolean): void {
  const hp = s.player.maxHp > 0 ? s.player.hp / s.player.maxHp : t.hp;
  t.hp = Math.min(1, Math.max(0, hp) + (fakeWon ? TX.healFraction : 0));
  t.gauge = s.liberation.gauge;
  const kit = s.params.kit;
  t.risk = s.kit && (kit?.riskRelease || kit?.riskDrain) ? s.kit.risk
    : Math.min(BALANCE.provisional.risk.limit, Math.max(0, t.risk + s.riskGained + s.liberation.risk * uniqueRiskMult(s.params.unique)));
  const evo = evoCarryOut(s);
  if (evo) t.evoCarry = evo;
}

/** 세이브에서 읽은 도전이 멀쩡한가 (아니면 버린다 — 잃는 것 없음) */
export function parseTrial(v: unknown): AscensionTrial | null {
  const rec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const nat = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
  const counts = (x: unknown): boolean => rec(x) && Object.values(x).every((n) => num(n) && n >= 0);
  if (!rec(v)) return null;
  if (!nat(v.seed) || !nat(v.spots) || v.spots < 1 || !nat(v.answer) || v.answer >= v.spots) return null;
  const spots = v.spots;
  if (!Array.isArray(v.gone) || !v.gone.every((n) => nat(n) && n < spots) || new Set(v.gone).size !== v.gone.length || v.gone.includes(v.answer)) return null;
  if (!nat(v.fights) || !num(v.hp) || v.hp <= 0 || v.hp > 1 || !num(v.risk) || v.risk < 0 || !nat(v.itemsLeft) || !num(v.seconds) || !num(v.startedAt)) return null;
  if (v.gauge !== undefined && !(num(v.gauge) && v.gauge >= 0)) return null;
  if (v.evoCarry !== undefined && !counts(v.evoCarry)) return null;
  if (v.hinted !== undefined && v.hinted !== true) return null;
  const b = v.battle;
  if (b !== null && !(rec(b) && nat(b.spot) && b.spot < spots && !v.gone.includes(b.spot) && nat(b.seed) && counts(b.items) && (b.slot === null || typeof b.slot === 'string') && nat(b.itemsLeft))) return null;
  return v as unknown as AscensionTrial;
}
