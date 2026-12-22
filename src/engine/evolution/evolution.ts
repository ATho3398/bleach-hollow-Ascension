// 진화 엔진 (GDD 20-5 v3.7~v4.2). 종족 무관 순수 로직 — 이름·문구는 데이터/종족 설정이 정한다. 수치는 모두 임시(provisional).
// 진화 타이밍 = 그 단계에서 원정으로 걸은 칸 수(숨김). 흡수는 진화 결과(속성·노력치·히든)만 정한다. 어떤 진화체로 가는지는 judge.ts.
// 사망·퇴화·단계 스킵은 없다. 진화는 둥지로 돌아올 때 자동으로 일어난다(원정 중에는 일어나지 않는다).

import { combatKitOf, type KitState } from '../transcendKit';
import { detachedOf, detachTotals, type DetachTotals } from '../traitShop';
import { BALANCE } from '../../config/balance';
import { combosAtTier, FORM_TABLE, formHasUniqueRelease, formName, formRelease, getForm, tryGetForm } from '../../data/evolution';
import { distribute, failLineTotal } from '../../data/evolution/generate';
import { NORMAL_ELEMENT, NORMAL_FORM_ELEMENT_IDS } from '../../data/elements';
import { getFaction } from '../../data/factions';
import { formCategoryOf, STAT_IDS, type FormDef, type StatId, type Stats } from '../../data/schema';
import { ELEMENT_DAMAGE_IDS, speedFactorOf, zeroElementDamage, type ComboRule, type CombatParams } from '../combat/combat';
import type { EvoParams } from '../combat/evoUnique';
import { evoFormEntry, evoNumsOf, evoReleaseBlocked, evoReleaseNums } from '../../data/evolution/uniques';
import { cloneBuild, familyCategory, familyTable, type BuildState } from '../absorb/build';
import { resolveMaxChain } from '../faction';
import { tryGetTranscendent } from '../../data/transcendents';
import type { EvolutionRecord } from '../runLog';
import { createRng, nextFloat } from '../rng';
import { T4_PREFIX, trait4ParamsOf, traitGrowthOf, traitPoolDef } from './traitPool';
import { formBlockTarget, formBlockText, syncFormMain, type FormMainSync } from './formBlock';
import { abilityEffectsOf, equippedAbilitiesOf, type FormAbilities, evGainMultOf, formAbilitiesOf, gainEvolutionAbility, newAbilityLoadout, physBlockOf, physSpawnSecondsFor, type AbilityGain, type AbilityLoadout } from './formAbilities';
import { abilityFor, judgeCandidates, judgeEvolution, type JudgeContext } from './judge';
import { pickLook } from './tierLook';
import { lookUnitName } from './lookDex';

const EV = BALANCE.provisional.evolution;
const SX = BALANCE.provisional.stats;

/** 육성 단계 수 (GDD 126장 확정 1, C.220: 5 → 4). index 0~3 */
export const TIER_COUNT = 4;
export const MAX_TIER_INDEX = TIER_COUNT - 1;

/** 진화 연출 차례 (GDD 8-5 v6.254, C.568): 그 원정을 마친 몸 상태 · 원정 id · 강제 진화(취소 뒤 원정 7번 — 터치 취소 없음) */
export interface EvolutionPending {
  hunger: number;
  condition: number;
  runId: number;
  forced?: boolean;
}

/** 저장 구조(SaveData.evolution)이자 원정 중 사본 (C.47, 세이브 형식 14) */
export interface EvolutionState {
  /** 현재 육성 단계 (0 ~ 3) */
  tierIndex: number;
  /** 현재 진화체 id. 처음 단계는 null */
  formId: string | null;
  /** 지금까지 진화한 진화체 id (순서대로) */
  formHistory: string[];
  /** 이 단계에서 원정으로 걸은 칸 수 (진화 타이밍, 화면에 보이지 않는다) */
  steps: number;
  /** 이 단계에서 띄운 진화 임박 알림 수 (0~2: 남은 20%, 10%) */
  alerts: number;
  /** 이 단계의 진화 난수 시드 (단계 진입 때 정한다 → 같은 상태 = 같은 결과, v4.2) */
  stageSeed: number;
  /** 이 단계 기록 (진화하면 0): 흡수 수, 놓아준 수, 흡수한 적의 속성별 수, 폭주(호로화) 수, 강적 처치 수 */
  absorbs: number;
  releases: number;
  elementAbsorbs: Record<string, number>;
  /** 이 몸이 흡수한 속성별 누적 수 (GDD 15절 '속성 스킨', C.850, 형식 137): elementAbsorbs 와 같이 오르고 진화해도 0 이 되지 않는다(새 몸 = 환생은 처음부터). 옛 세이브는 마이그레이션이 런 로그에서 채운다 */
  lifeElementAbsorbs?: Record<string, number>;
  breakthroughs: number;
  elitesDefeated: number;
  /** 노력치 (GDD 20-4): 흡수로 오르고 진화해도 유지된다. 단계별 상한 */
  ev: Stats;
  /** 노력치 중 상한 밖 몫 (GDD 217장 2, 형식 67): 튜토리얼 보상(+3 × 6). ev 에 이미 들어 있고(능력치 값엔 더함) 단계 합계·능력치 하나 상한 계산에서만 뺀다.
   *  진화해도 그대로, 부활은 ev 와 같은 비율로 깎이고, 환생하면 ev 와 같이 0(계승분은 ev 전체 기준). 없으면 0 */
  evFree?: Stats;
  /** 지금 진화체의 고유 특성 방향 (진화 순간 노력치 최고 능력치, v4.0). 1단계는 null */
  ability: StatId | null;
  /** 단계 외형 스킨 id (GDD 53, 형식 33): 진화 순간 종족 설정 tierLooks 표로 정해 고정한다. 없거나 null = 기존 단계 그림 */
  look?: string | null;
  /** 환생 계승 노력치 (GDD 22-7, 형식 20): 이 생을 시작할 때 받은 값(정수). 단계 상한과 따로 더해진다. 없으면 0 */
  carry?: Stats;
  /** 이 단계 기록 (C.220, GDD 126장 7 안정형·사냥꾼 — 진화하면 0, 옛 세이브엔 없음 = 0): 빈사가 된 수, 24시간 넘게 꺼 둔 수, 원정 5바퀴째(이상) 강적 2마리↑ 처치 원정 수 */
  faints?: number;
  longAbsences?: number;
  hunterRuns?: number;
  /** 이 단계 동안 교감한 수 (GDD 241-C 4, C.406 — 숨은 모습 조건): 쓰다듬기 요청에 응답 + 눌러서 말 걸기(좋아함). 진화하면 0, 옛 세이브엔 없음 = 0 */
  bondCare?: number;
  /** 이 단계에서 진화를 취소한 수 (GDD 8-5 v6.254 진화 연출 3번 터치 취소, C.568 — 형식 101, 옛 진화 미루기 수 deferrals 자리): 상한 없음, 진화하면 0.
   *  허무형 판정(취소 2회↑, 8-8 v6.259 — C.571)이 읽는다. 단계별 기록은 런 로그 tiers.cancels·진화 기록 cancels */
  cancels?: number;
  /** 진화 배제 목록 (GDD 8-5 v6.254, C.568 — 형식 101): 진화 연출을 취소한 순간 후보였던 진화체 id(누적). 판정은 이것을 뺀 후보로 — 다 빠지면 진화 연출 없음. 진화하면 비움 */
  excluded?: string[];
  /** 마지막 취소 뒤 둥지로 돌아온 원정 수 (GDD 8-5 v6.254, C.568 — 패배 포함, 튜토리얼·특수던전 제외). balance evolution.cancel.forceAfterRuns 번째 귀환에도
   *  진화하지 못하면 배제를 풀고 강제 진화. 취소·진화하면 0 */
  cancelRuns?: number;
  /** 이 단계 기록 (GDD 8-5 v6.164 혈·독 일반 진화 조건, C.532 — 형식 97, 진화하면 0, 옛 세이브엔 없음 = 0):
   *  collapsedReturns = 빈사로 귀환한 원정 수(원정 정산 뒤 둥지가 빈사 — 져서 빈사가 됐거나 빈사로 떠나 빈사로 돌아옴, 튜토리얼 빈사는 안 셈) ·
   *  dotKills = 원정 전투에서 지속 피해로 적을 쓰러뜨린 수(그 지속 피해의 속성 → 수, 독 = 독 속성) */
  collapsedReturns?: number;
  dotKills?: Record<string, number>;
  /** 진화 연출을 보여 줄 차례 (GDD 8-5 v6.254, C.568 — 형식 101, 옛 C.508 묻는 중 choice 자리): 진화 기준에 닿아 돌아왔고 연출이 아직 끝나지 않았다.
   *  연출 도중 껐다 켜도 방에서 연출을 다시 튼다(공짜 취소 막음). hunger·condition = 그 원정을 마친 몸 상태(진화 판정이 읽는다), runId = 그 원정,
   *  forced = 취소 뒤 원정 7번 강제 진화(터치 취소 없음). 진화하거나 취소하면 지운다. 없으면 연출 차례 아님 */
  pending?: EvolutionPending;
  /** 이번 생 훈련 인형 전투 수 (C.220, 각성형 ②) — 진화해도 유지, 환생하면 0 */
  practices?: number;
  /** 마지막 모습으로 굳었다 (GDD 12-4 v6.028, C.429 — 초월자 트랙): 진화 판정·걸음 수·임박 알림 없음, 노력치 상한 = 마지막 단계 상한.
   *  트랙 종류 설정(evolution: false)에서 정해 넣는다 — 엔진은 이 표시만 본다. 없으면 false */
  final?: boolean;
  /** 특성 보유·장착 (C.220, GDD 126-1 수정): 진화할 때 얻고 환생해도 넘긴다. 없으면(점검 도구가 만든 옛 모양) 지금 진화체 특성을 전부 쓴다 */
  abilities?: AbilityLoadout;
  /** 아란칼화 / 만해 구상화를 깼다 (C.220, GDD 126장 3): 이번 생의 레스렉시온/만해 해금 · 외형(종족 설정 ascension.lookChange). 환생하면 false */
  ascended?: boolean;
  /** 전투 기반 (GDD 12-4 v6.037, C.435 — 초월자 트랙만): 합체 순간 저장한 기반별 빌드와 지금 고른 기반. 없으면 캐릭터(자기 진화체 그대로) */
  basis?: CombatBasis;
  /** 초월 특성 (GDD 12-4 v6.039, C.436 — 형식 84): 가진 초월 특성의 초월자 id. 전투 기반과 상관없이 늘 붙는다(기반을 바꿔도 그대로, 기반 특성 칸과 별도).
   *  효과는 초월자 데이터 trait.effect 에서 읽는다. 없으면 빈 목록 */
  transcendentTraits?: string[];
  /** 초월자 전용 블록 (GDD 12-4 v6.048, C.441 — 형식 85): 초월자 트랙만 — 초월자 id·블록 강화 단계. '초월자' 전투 기반이고 그 초월자 데이터에 kit 이 있으면
   *  일반 블록 대신 전용 블록만 나온다(블록 [미정] 초월자는 이어받은 빌드 그대로). 없으면 캐릭터 */
  kit?: KitState;
  /** 테스트 모드 능력치 직접 입력 (C.575): carry 가 직접 입력 값(종족값과의 차, 음수 가능)이라 4단계 노력치 총력으로 자르지 않는다. 진짜 게임에는 없다 */
  customStats?: boolean;
  /** 테스트 모드(GDD 38장·48장 5번) 속성 피해 입력 %: 속성 id → %. 진짜 게임에는 없다(출처가 생기면 elementDamageOf 에 더한다) */
  testElementDamage?: Record<string, number>;
  /** 테스트 모드 추가 데미지 입력 % (GDD 7-3 v6.399, C.672): 일반 공격·블록. 진짜 게임에는 없다(원천이 생기면 extraDamageOf 에 더한다) */
  testExtraDamage?: { basic?: number; block?: number };
  /** 환생으로 오른 4단계 노력치 총 상한 몫 거울 (GDD 8-1·11-4 v6.584, C.870): 트랙 rebirth.evCapBonus(능력치별) 합 — 4단계 총 상한(evCaps)에 쓴다.
   *  진짜 값은 rebirth.evCapBonus(불러올 때·환생할 때 다시 맞춘다). 없으면 0. 옛 거울 rebirths(횟수, C.679)는 불러올 때 지운다 */
  evCapBonus?: number;
}

/** 전투 기반 키: 'transcendent'(초월자 — 합친 빌드) 또는 키웠던 캐릭터의 종족 id (GDD 12-4 v6.037) */
export const TRANSCENDENT_BASIS = 'transcendent';

/** 전투 기반 하나의 빌드 (GDD 12-4 v6.037): 공격 분류·속성을 정하는 진화체(종족·진화체·진화 기록·아란칼화) + 블록 빌드(보유·장착·속성 강화) + 특성. 능력치는 정하지 않는다(초월자 값 그대로) */
export interface CombatBasisBuild {
  factionId: string;
  formId: string | null;
  formHistory: string[];
  ascended?: boolean;
  build: BuildState;
  abilities: AbilityLoadout;
}

/** 전투 기반 상태: 지금 고른 기반(current)의 빌드·특성은 트랙의 build·evolution.abilities 에 들어 있고(편집하면 거기에), builds[current] 는 바꿀 때 갱신한다 */
export interface CombatBasis {
  current: string;
  builds: Record<string, CombatBasisBuild>;
}

export function cloneBasisBuild(b: CombatBasisBuild): CombatBasisBuild {
  return { ...b, formHistory: [...b.formHistory], build: cloneBuild(b.build), abilities: cloneLoadout(b.abilities) };
}

export function cloneBasis(b: CombatBasis): CombatBasis {
  return { current: b.current, builds: Object.fromEntries(Object.entries(b.builds).map(([k, v]) => [k, cloneBasisBuild(v)])) };
}

/** 지금 전투 기반 (없으면 null = 자기 진화체 그대로) */
export function currentBasisOf(e: Pick<EvolutionState, 'basis'>): CombatBasisBuild | null {
  return e.basis?.builds[e.basis.current] ?? null;
}

/** 전투에 쓰는 진화 상태: 능력치 밖의 것(공격 분류·속성·자기 속성 보정·콤보·특성·아란칼화)은 전투 기반의 진화체로 (GDD 12-4 v6.037) */
export function combatEvolutionOf(e: EvolutionState): EvolutionState {
  const b = currentBasisOf(e);
  if (!b) return e;
  const out: EvolutionState = { ...e, formId: b.formId, formHistory: b.formHistory };
  if (b.ascended) out.ascended = true; else delete out.ascended;
  return out;
}

/** 지금 전투에 초월자 전용 블록이 실리는가 (GDD 12-4 v6.048): 초월자 트랙 + '초월자' 전투 기반 + 그 초월자 데이터에 kit. 흡수 화면 제한(노력치·놓아주기만)도 이 조건 */
export function kitActive(e: Pick<EvolutionState, 'kit' | 'basis'>): boolean {
  if (!e.kit || (e.basis?.current ?? TRANSCENDENT_BASIS) !== TRANSCENDENT_BASIS) return false;
  return combatKitOf(e.kit) !== null;
}

/** 초월 특성 칸 (GDD 12-4 v6.039, C.436): 가진 초월 특성(초월자 id 순서) — 데이터에 없는 id 는 뺀다 */
export function transcendentTraitsOf(e: Pick<EvolutionState, 'transcendentTraits'>): { id: string; name: string; description: string; provisional: boolean; empty: boolean }[] {
  return (e.transcendentTraits ?? []).flatMap((id) => {
    const t = tryGetTranscendent(id)?.trait;
    if (!t) return [];
    const fx = t.effect;
    const empty = Object.keys(fx.abilities ?? {}).length === 0 && !fx.dealt && !fx.taken && !fx.maxHp && !fx.blockCrit;
    return [{ id, name: t.name, description: t.description, provisional: t.provisional === true, empty }];
  });
}

/** 초월 특성 효과 합 (데이터 trait.effect): 진화 특성 id → 세기(겹치면 더함) + 탈착 특성 모양 수치 */
export function transcendentTraitEffects(e: Pick<EvolutionState, 'transcendentTraits'>): { abilities: Record<string, number>; totals: { dealt: number; taken: number; maxHp: number; blockCrit: number } } {
  const abilities: Record<string, number> = {};
  const totals = { dealt: 0, taken: 0, maxHp: 0, blockCrit: 0 };
  for (const id of e.transcendentTraits ?? []) {
    const fx = tryGetTranscendent(id)?.trait.effect;
    if (!fx) continue;
    for (const [k, v] of Object.entries(fx.abilities ?? {})) abilities[k] = (abilities[k] ?? 0) + v;
    totals.dealt += fx.dealt ?? 0;
    totals.taken += fx.taken ?? 0;
    totals.maxHp += fx.maxHp ?? 0;
    totals.blockCrit += fx.blockCrit ?? 0;
  }
  return { abilities, totals };
}

/** 전투에 실리는 특성 묶음 (C.436): 전투 기반 진화체의 칸에 낀 특성(옛 모양이면 진화체 특성 전부) + 초월 특성(기반 무관). 전투·상태 화면 치명 계산이 같이 쓴다 */
export function combatAbilitiesOf(stat: EvolutionState): FormAbilities {
  const e = combatEvolutionOf(stat);
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  const fa = e.abilities ? equippedAbilitiesOf(form ?? null, e.abilities) : formAbilitiesOf(form ?? null, e.ev, e.ability);
  const extra = transcendentTraitEffects(stat).abilities;
  const ids = Object.keys(extra);
  if (ids.length > 0) {
    const x = equippedAbilitiesOf(form ?? null, { owned: extra, equipped: ids, slots: ids.length, tier4Ever: false });
    fa.dispositions.push(...x.dispositions);
    fa.elements.push(...x.elements);
    fa.uniques.push(...x.uniques);
    fa.physAbilities.push(...x.physAbilities.filter((p) => !fa.physAbilities.includes(p)));
    if (x.evoTraits?.length) (fa.evoTraits ??= []).push(...x.evoTraits);
  }
  return fa;
}

export function zeroStats(): Stats {
  return { hp: 0, atk: 0, int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 };
}

export function newEvolution(stageSeed = 0): EvolutionState {
  return {
    tierIndex: 0, formId: null, formHistory: [], steps: 0, alerts: 0, stageSeed: stageSeed >>> 0,
    absorbs: 0, releases: 0, elementAbsorbs: {}, breakthroughs: 0, elitesDefeated: 0, ev: zeroStats(), ability: null, cancels: 0,
  };
}

export function cloneEvolution(e: EvolutionState): EvolutionState {
  return { ...e, formHistory: [...e.formHistory], elementAbsorbs: { ...e.elementAbsorbs }, ...(e.lifeElementAbsorbs ? { lifeElementAbsorbs: { ...e.lifeElementAbsorbs } } : {}), ev: { ...e.ev }, ...(e.dotKills ? { dotKills: { ...e.dotKills } } : {}), ...(e.evFree ? { evFree: { ...e.evFree } } : {}), ...(e.abilities ? { abilities: cloneLoadout(e.abilities) } : {}), ...(e.carry ? { carry: { ...e.carry } } : {}), ...(e.testElementDamage ? { testElementDamage: { ...e.testElementDamage } } : {}), ...(e.testExtraDamage ? { testExtraDamage: { ...e.testExtraDamage } } : {}), ...(e.basis ? { basis: cloneBasis(e.basis) } : {}), ...(e.transcendentTraits ? { transcendentTraits: [...e.transcendentTraits] } : {}), ...(e.kit ? { kit: { ...e.kit, levels: { ...e.kit.levels } } } : {}), ...(e.pending ? { pending: { ...e.pending } } : {}), ...(e.excluded ? { excluded: [...e.excluded] } : {}) };
}

export function cloneLoadout(l: AbilityLoadout): AbilityLoadout {
  return { ...l, owned: { ...l.owned }, equipped: [...l.equipped], ...(l.detached ? { detached: [...l.detached] } : {}), ...(l.detachPlus ? { detachPlus: { ...l.detachPlus } } : {}) };
}

export function isMaxTier(e: EvolutionState): boolean {
  return e.tierIndex >= MAX_TIER_INDEX;
}

/** 노력치 상한을 정하는 단계: 마지막 모습으로 굳은 몸(final)은 마지막 단계 상한 (GDD 12-4 v6.028) */
export function capTierOf(e: Pick<EvolutionState, 'tierIndex' | 'final'>): number {
  return e.final ? MAX_TIER_INDEX : e.tierIndex;
}

/** 노력치 상한 (그 단계): 합계 total · 능력치 하나 perStat(1~3단계 = 합계 × 비율, 4단계 = 999 − 종족값 중 가장 큰 값 — 화면 한 줄용) · 능력치마다 perStatOf ·
 *  withCarry = 노력치 + 환생 계승분 합으로 상한을 센다 (GDD 8-1 v6.263, C.575 — 4단계(evCapPerStatFullFromTier)부터. 그 아래는 계승분을 따로).
 *  base = 그 몸 종족값(4단계 능력치 하나 상한 = statMax − 종족값). 없으면 0 으로 본다 */
export interface EvCaps {
  total: number;
  perStat: number;
  perStatOf: Record<StatId, number>;
  withCarry: boolean;
}
export function evCaps(tierIndex: number, base?: Partial<Stats>, capBonus = 0): EvCaps {
  const total = (SX.evCapTotal[Math.min(tierIndex, SX.evCapTotal.length - 1)] ?? 0) + (tierIndex >= SX.evCapTotal.length - 1 ? Math.max(0, Math.floor(Number.isFinite(capBonus) ? capBonus : 0)) : 0);
  if (tierIndex >= SX.evCapPerStatFullFromTier) {
    const perStatOf = Object.fromEntries(STAT_IDS.map((s) => [s, Math.max(0, STAT_MAX - Math.floor(base?.[s] ?? 0))])) as Record<StatId, number>;
    return { total, perStat: Math.max(...STAT_IDS.map((s) => perStatOf[s])), perStatOf, withCarry: true };
  }
  const perStat = Math.floor(total * SX.evCapPerStatRatio);
  return { total, perStat, perStatOf: Object.fromEntries(STAT_IDS.map((s) => [s, perStat])) as Record<StatId, number>, withCarry: false };
}

/** 4단계 노력치 총 상한 (환생으로 오른 몫 capBonus 합): 3200 + capBonus — 상태 화면·환생 확인 창 미리보기 (GDD 8-1·11-4 v6.584, C.870) */
export function lastTierEvCapTotal(capBonus: number): number {
  return evCaps(SX.evCapTotal.length - 1, undefined, capBonus).total;
}

/** 진화체 능력 effort·측정 몸의 노력치 기준 (C.575): 총 상한은 balance evoInvest.effortCapTotal(옛 4단계 472) 까지, 능력치 하나 = 그 × 옛 비율 —
 *  노력치 총력이 3200 으로 커져도 4단계 고유 능력의 '다 키움' 기준과 측정 몸(scripts/lib/evoProfile)은 그대로 */
export function evCapsForEffort(tierIndex: number): { total: number; perStat: number } {
  const total = Math.min(evCaps(tierIndex).total, BALANCE.provisional.evoInvest.effortCapTotal);
  return { total, perStat: Math.floor(total * SX.evCapPerStatRatio) };
}

/** 그 몸의 노력치 상한 (진화체 종족값으로 4단계 능력치 하나 상한을 정한다) */
export function evCapsOf(e: EvolutionState): EvCaps {
  return evCaps(capTierOf(e), evCapBaseOf(e), e.evCapBonus ?? 0);
}

/** 노력치 상한을 재는 종족값: 진화체 종족값(실패형 줄기 보정 포함). 진화체가 없으면(1단계) 0 — 1단계는 비율 상한이라 쓰지 않는다 */
function evCapBaseOf(e: EvolutionState): Partial<Stats> | undefined {
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  return form ? baseStatsOf(e, '') : undefined;
}

/** 노력치 획득 배율 (C.575): 1~3단계 = balance stats.evGainByTier, 마지막 단계 = (총 상한 − 앞 단계 상한) ÷ (목표 흡수 수 × ★ 평균 노력치) — 총 상한 숫자 하나로 따라온다 */
export function evGainMultOfTier(tierIndex: number): number {
  const last = SX.evCapTotal.length - 1;
  if (tierIndex >= last) {
    const room = (SX.evCapTotal[last] ?? 0) - (SX.evCapTotal[last - 1] ?? 0);
    const F = SX.evLastTierFill;
    return F.absorbs > 0 && F.refEvPerAbsorb > 0 ? Math.max(1, room / (F.absorbs * F.refEvPerAbsorb)) : 1;
  }
  return SX.evGainByTier[tierIndex] ?? 1;
}

/** 상한 안에서 실제로 능력치에 붙는 계승분 (GDD 11절 v6.263, C.575): 4단계(withCarry)면 노력치 + 계승 합이 능력치 하나 상한·총 상한을 넘지 않게 계승분을 자른다
 *  (능력치마다 먼저, 그래도 총 상한을 넘으면 계승분을 같은 비율로 줄여 내림). 그 아래 단계는 계승분 그대로 */
export function effectiveCarry(e: EvolutionState): Stats {
  const carry = zeroStats();
  for (const s of STAT_IDS) carry[s] = e.carry?.[s] ?? 0;
  const cap = evCapsOf(e);
  if (!cap.withCarry || e.customStats) return carry; // 테스트 모드 직접 입력은 그대로
  const counted = evCounted(e);
  // 음수(테스트 도구가 만든 옛 모양)는 그대로 두고 양수 몫만 자른다
  for (const s of STAT_IDS) if (carry[s] > 0) carry[s] = Math.min(carry[s], Math.max(0, cap.perStatOf[s] - counted[s]));
  const room = Math.max(0, cap.total - evTotal(counted));
  const sum = STAT_IDS.reduce((a, s) => a + Math.max(0, carry[s]), 0);
  if (sum > room) {
    const k = sum > 0 ? room / sum : 0;
    for (const s of STAT_IDS) if (carry[s] > 0) carry[s] = Math.floor(carry[s] * k);
  }
  return carry;
}

/** 그때의 총 노력치 상한을 다 채웠나 (GDD 11-3): 4단계는 계승분까지 — effectiveCarry 의 내림으로 몇 모자라 보이는 것은 채운 것으로 친다 */
export function evCapFilled(e: EvolutionState): boolean {
  const cap = evCapsOf(e);
  const counted = evCounted(e);
  const carry = cap.withCarry ? STAT_IDS.reduce((a, s) => a + Math.max(0, Math.min(e.carry?.[s] ?? 0, cap.perStatOf[s] - counted[s])), 0) : 0;
  return evTotal(counted) + carry >= cap.total - 1e-6;
}

export function evTotal(ev: Stats): number {
  return STAT_IDS.reduce((a, s) => a + ev[s], 0);
}

/** 상한에 세는 노력치 = ev − 상한 밖 몫(evFree, 튜토리얼 보상 — GDD 217장 2) */
export function evCounted(e: Pick<EvolutionState, 'ev' | 'evFree'>): Stats {
  const out = zeroStats();
  for (const s of STAT_IDS) out[s] = Math.max(0, e.ev[s] - (e.evFree?.[s] ?? 0));
  return out;
}

/** 상한 밖 노력치를 더한다 (튜토리얼 보상, GDD 217장 2): 능력치 값엔 그대로 더하고 상한 계산엔 안 센다. 더한 양을 돌려준다 */
export function addEvFree(e: EvolutionState, gain: Partial<Record<StatId, number>>): Partial<Record<StatId, number>> {
  const out: Partial<Record<StatId, number>> = {};
  for (const s of STAT_IDS) {
    const v = gain[s] ?? 0;
    if (v <= 0) continue;
    e.ev[s] += v;
    (e.evFree ??= zeroStats())[s] += v;
    out[s] = v;
  }
  return out;
}

/** 노력치를 더한다 (상한까지만 — 상한 밖 몫 evFree 는 세지 않는다). 실제로 오른 양을 돌려준다 */
export function addEv(e: EvolutionState, gain: Partial<Record<StatId, number>>, blocked?: Partial<Record<StatId, number>>, absorb = false): Partial<Record<StatId, number>> {
  const cap = evCapsOf(e);
  const out: Partial<Record<StatId, number>> = {};
  const mult = evGainMultOf(e.abilities) * evGainMultOfTier(capTierOf(e)); // 허우적·마구잡이 (GDD 149장 3·4) × 단계 배율 (4단계 ×2.75, C.575)
  // 4단계 육성 특성 (GDD 8-6, 코딩381): 성장(모든 능력치 +%) · 단련(체력·방어 +%) · 대지 수양(흡수로 얻는 체력·방어 +%) · 대성장(오를 때 n% 확률로 1 더 — 시드·노력치 합으로 결정적)
  const tg = traitGrowthOf(e.abilities?.equipped);
  const traitMult = (st: StatId): number => (1 + tg.ev) * (st === 'hp' || st === 'def' ? (1 + tg.evHpDef) * (absorb ? 1 + tg.absorbHpDef : 1) : 1);
  const bonusRoll = (st: StatId): number => {
    if (tg.evChance <= 0) return 0;
    const r = nextFloat(createRng((e.stageSeed ^ Math.imul(Math.round(evTotal(e.ev) * 100) + STAT_IDS.indexOf(st) + 1, 0x9e3779b1)) >>> 0));
    return r < tg.evChance ? 1 : 0;
  };
  const counted = evCounted(e);
  // 4단계(withCarry, GDD 11절 v6.263): 계승분도 상한 안에 센다 — 노력치 + 계승 합이 상한을 넘지 않게
  const carry = cap.withCarry && !e.customStats ? effectiveCarry(e) : zeroStats();
  const carryPos = STAT_IDS.reduce((a, k) => a + Math.max(0, carry[k]), 0);
  for (const s of STAT_IDS) {
    const base = (gain[s] ?? 0) * mult * traitMult(s);
    if (base <= 0) continue;
    const want = base + bonusRoll(s);
    const room = Math.max(0, Math.min(cap.perStatOf[s] - counted[s] - Math.max(0, carry[s]), cap.total - evTotal(counted) - carryPos));
    const v = Math.round(Math.min(want, room) * 100) / 100; // 배율(×1/4 등)이 붙으면 소수 — 둘째 자리까지
    // 상한에 막혀 못 오른 몫 (결과 화면 '가득' 표시, GDD 217장 3)
    if (blocked && want - v > 1e-9) blocked[s] = Math.round(((blocked[s] ?? 0) + want - v) * 100) / 100;
    if (v > 0) {
      e.ev[s] += v;
      counted[s] += v;
      out[s] = v;
    }
  }
  return out;
}

/** 흡수가 확정될 때: 단계 기록(흡수 수·속성별 흡수) + 노력치. countElement false(스탯만 흡수, GDD 52)면 속성 카운트는 안 올린다(흡수 수는 올린다) */
export function recordEvolutionAbsorb(e: EvolutionState, element: string, ev: Partial<Record<StatId, number>> = {}, countElement = true, blocked?: Partial<Record<StatId, number>>): Partial<Record<StatId, number>> {
  e.absorbs++;
  if (countElement) {
    e.elementAbsorbs[element] = (e.elementAbsorbs[element] ?? 0) + 1;
    (e.lifeElementAbsorbs ??= {})[element] = (e.lifeElementAbsorbs[element] ?? 0) + 1;
  }
  return addEv(e, ev, blocked, true);
}

export function recordEvolutionRelease(e: EvolutionState): void {
  e.releases++;
}

export function recordEvolutionBreakthrough(e: EvolutionState): void {
  e.breakthroughs++;
}

export function recordEvolutionElite(e: EvolutionState): void {
  e.elitesDefeated++;
}

/** 빈사가 됐다 (안정형 조건) */
export function recordEvolutionFaint(e: EvolutionState): void {
  e.faints = (e.faints ?? 0) + 1;
}

/** 빈사로 귀환했다 (GDD 8-5 v6.164 혈 진화 조건, C.532): 원정을 마치고 둥지가 빈사 상태 */
export function recordEvolutionCollapsedReturn(e: EvolutionState): void {
  e.collapsedReturns = (e.collapsedReturns ?? 0) + 1;
}

/** 지속 피해로 적을 쓰러뜨렸다 (GDD 8-5 v6.164 독 진화 조건, C.532): element = 그 지속 피해의 속성 */
export function recordEvolutionDotKill(e: EvolutionState, element: string): void {
  (e.dotKills ??= {})[element] = (e.dotKills[element] ?? 0) + 1;
}

/** 24시간 넘게 꺼 뒀다 돌아왔다 (안정형 조건) */
/** 이 단계에서 교감했다 (숨은 모습 조건, GDD 241-C 4) */
export function recordEvolutionBondCare(e: EvolutionState): void {
  e.bondCare = (e.bondCare ?? 0) + 1;
}

export function recordEvolutionLongAbsence(e: EvolutionState): void {
  e.longAbsences = (e.longAbsences ?? 0) + 1;
}

/** 원정 5바퀴째(이상)에 강적 2마리↑ 처치한 원정 (사냥꾼 조건) */
export function recordEvolutionHunterRun(e: EvolutionState): void {
  e.hunterRuns = (e.hunterRuns ?? 0) + 1;
}

/** 훈련 인형 전투 1판 (각성형 조건, 이번 생 누적) */
export function recordEvolutionPractice(e: EvolutionState): void {
  e.practices = (e.practices ?? 0) + 1;
}

/** 진화 연출을 취소했다 (GDD 8-5 v6.254, C.568): 그 순간 후보 진화체를 배제 목록에 더하고(중복 없이) 취소 수 +1, 마지막 취소 뒤 원정 수 0.
 *  그 단계에 머문다 — 걸음·흡수·노력치는 그대로 쌓인다. 이 단계 취소 수를 돌려준다 */
export function recordEvolutionCancel(e: EvolutionState, candidateIds: readonly string[]): number {
  const ex = new Set(e.excluded ?? []);
  for (const id of candidateIds) ex.add(id);
  e.excluded = [...ex];
  e.cancelRuns = 0;
  e.cancels = (e.cancels ?? 0) + 1;
  delete e.pending;
  return e.cancels;
}

/** 다음 진화까지 필요한 걸음 수 (마지막 단계면 null). 화면에는 보이지 않는다 */
export function stepsNeeded(e: EvolutionState): number | null {
  return isMaxTier(e) || e.final ? null : (EV.stepsNeeded[e.tierIndex] ?? null);
}

export function canEvolve(e: EvolutionState): boolean {
  const need = stepsNeeded(e);
  return need !== null && e.steps >= need;
}

/** 원정에서 한 칸 걸었다. 남은 걸음이 20%·10% 가 되는 순간이면 그 알림 번호(1, 2)를 돌려준다 (각각 한 번) */
export function recordEvolutionStep(e: EvolutionState): number | null {
  const need = stepsNeeded(e);
  if (need === null) return null;
  e.steps++;
  const left = need - e.steps;
  const next = EV.alertsAt[e.alerts];
  if (next !== undefined && left >= 0 && left <= Math.floor(need * next)) {
    e.alerts++;
    return e.alerts;
  }
  return null;
}

/** 그 단계 기준 능력치 = 종족값 합계 ÷ 6 (GDD 20-3). C.75(32-1)부터 적 쪽(원정 난이도 ★n = n단계 기준)에만 쓰고, 내 쪽은 worldRefStat 하나로 환산한다 */
export function refStatOf(tierIndex: number): number {
  return (SX.tierTotals[Math.min(tierIndex, SX.tierTotals.length - 1)] ?? SX.tierTotals[0]!) / STAT_IDS.length;
}

/** 세계 기준 능력치 (GDD 32-1): 1단계 기준 능력치 하나. 내 체력·평타 간격은 늘 이 값에 대한 비 — 단계가 올라도 나누는 값이 커지지 않는다 */
export function worldRefStat(): number {
  return refStatOf(0);
}

/** 실패형 줄기 (GDD 49-8, C.106): 지금까지 거친 진화체 중 실패형(label.kind fail)이 처음 나온 단계. 실패형을 안 거쳤으면 null */
export function failLineStartTier(e: Pick<EvolutionState, 'formHistory'>): number | null {
  for (const id of e.formHistory) {
    const f = tryGetForm(id);
    if (f?.label.kind === 'fail') return f.tier;
  }
  return null;
}

export function isFailLine(e: Pick<EvolutionState, 'formHistory'>): boolean {
  return failLineStartTier(e) !== null;
}

/** 지금 종족값: 진화체 값, 1단계는 종족 설정 baseStats.
 *  실패형 줄기(GDD 49-8 1번)는 진화체 값의 비율 그대로 합계만 실패형 합계(단계 오름분 × failLine.gainRatio)로 줄인다 — 5단계 아란칼도 같은 낮춤 */
export function baseStatsOf(e: EvolutionState, factionId: string): Stats {
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  if (!form) return { ...getFaction(factionId).baseStats };
  const start = failLineStartTier(e);
  if (start === null || form.tier < start) return { ...form.stats };
  const target = failLineTotal(SX.tierTotals, EV.failLine.gainRatio, form.tier, start);
  const sum = STAT_IDS.reduce((a, k) => a + form.stats[k], 0);
  if (sum === target) return { ...form.stats };
  const ref = sum / STAT_IDS.length;
  return distribute(target, Object.fromEntries(STAT_IDS.map((k) => [k, form.stats[k] / ref - 1])));
}

/** 표시 이름 (GDD 49-8 2번): 실패형 줄기는 4·5단계가 되어도 종족 설정 1단계 이름, 그 밖에는 진화체 이름(1단계는 1단계 이름) */
export function formDisplayName(e: EvolutionState, factionId: string): string {
  const fac = getFaction(factionId);
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  // GDD 198장: 아란칼화를 깨면(종족 설정 ascension.formNameKey) 레스렉시온 이름 — 실패형 줄기도 아란칼이 되면 그 이름
  if (form && e.ascended === true) {
    const key = fac.ascension.formNameKey;
    const released = key ? formRelease(form, factionId)?.[key] : undefined;
    if (released) return released;
  }
  if (isFailLine(e)) return fac.tierNames[0]!;
  // 모델 단위 진화체 (GDD 8-5 v6.096, C.469): 종족 설정 tierLooks[단계].lookUnit 단계는 외형 모델 이름(예 '거미형 아쥬커스')
  const byLook = form ? lookUnitName(fac, form, e.look) : null;
  if (byLook) return byLook;
  return form ? formName(form, factionId, playerElementsOf(e)) : fac.tierNames[e.tierIndex]!;
}

/** 표시 단계 이름 (GDD 49-8 2번): 실패형 줄기는 종족 설정 1단계 이름 그대로 */
export function tierDisplayName(e: Pick<EvolutionState, 'formHistory' | 'tierIndex'>, factionId: string, tierIndex: number = e.tierIndex): string {
  const fac = getFaction(factionId);
  return fac.tierNames[isFailLine(e) ? 0 : tierIndex] ?? `${tierIndex + 1}단계`;
}

/** 능력치 절대 상한 (GDD 22-1 v4.7, 6개 모두) */
export const STAT_MAX: number = SX.statMax;

/** 지금 능력치 = min(종족값 + 노력치 + 환생 계승, STAT_MAX) × (1 + 슬롯 보너스) (GDD 8-1·12-4 v6.406, C.679).
 *  statBonus = 초월자 보유 패시브 (0.05 = +5%, 반올림) — 999 에서 멈춘 뒤에 곱해 999 위로도 얹힌다(사용자 확정). 0 이면 예전과 같은 값 */
export function currentStats(e: EvolutionState, factionId: string, statBonus = 0): Stats {
  const base = baseStatsOf(e, factionId);
  const carry = effectiveCarry(e);
  for (const s of STAT_IDS) {
    const raw = base[s] + e.ev[s] + carry[s]; // 계승분 = 4단계면 상한 안으로 자른 값 (C.575)
    const capped = Math.min(STAT_MAX, raw);
    base[s] = statBonus > 0 ? Math.round(capped * (1 + statBonus)) : capped;
  }
  return base;
}

/** 직전 진화체 (5단계의 속성 잇기에 쓴다) */
function previousForm(e: EvolutionState): FormDef | undefined {
  const id = e.formHistory[e.formHistory.length - 2];
  return id ? tryGetForm(id) : undefined;
}

/** 아란칼이 바스트로데 히든(융합·완전체·특수·순수)의 성질을 잇는가: 일반 아란칼이고 직전이 그 속성을 가진 히든일 때 */
function inheritsHidden(form: FormDef, prev: FormDef | undefined): prev is FormDef {
  return form.label.kind === 'arrancar' && prev !== undefined && prev.hidden === true && prev.label.kind !== 'fail' && (prev.elements ?? []).includes(form.elements?.[0] ?? '');
}

/** 내 캐릭터 속성 (GDD 20-2 v3.5): 1단계 노멀. 속성을 잇는 진화체(아란칼 행동 히든)는 직전 진화체 속성, 융합 바스트로데에서 온 아란칼은 두 속성을 그대로 잇는다 */
export function playerElementsOf(e: EvolutionState): string[] {
  for (let i = e.formHistory.length - 1; i >= 0; i--) {
    const f = tryGetForm(e.formHistory[i]!);
    if (!f?.elements) continue;
    const prev = i > 0 ? tryGetForm(e.formHistory[i - 1]!) : undefined;
    return inheritsHidden(f, prev) ? [...prev.elements!] : [...f.elements];
  }
  return [NORMAL_ELEMENT];
}

/** 자기 속성 보정 배율: 진화체 stab(순수형), 아란칼은 직전 히든의 stab 을 잇는다. 없으면 BALANCE.elements.stab */
export function stabOf(e: EvolutionState): number {
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  if (!form) return BALANCE.elements.stab;
  const prev = previousForm(e);
  if (form.stab !== undefined) return form.stab;
  if (form.elements === undefined || inheritsHidden(form, prev)) return prev?.stab ?? BALANCE.elements.stab;
  return BALANCE.elements.stab;
}

export type EvolveResult =
  | { ok: true; form: FormDef; record: EvolutionRecord; slotsAdded: number; formMain: FormMainSync; abilityGain: AbilityGain; abilitySlotsAdded: number }
  | { ok: false; reason: string };

/** 단계 시드 다음 값 (결정적): 진화할 때마다 새 단계 시드를 만든다 */
export function nextStageSeed(seed: number, tierIndex: number): number {
  let x = (seed ^ Math.imul(tierIndex + 1, 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

/** 진화 확정 (둥지 귀환 때 자동). 슬롯 +1, 단계 기록 리셋(노력치는 유지), 고유 특성 결정. 런 로그 기록은 호출한 쪽이 record 를 더한다 */
export function evolve(e: EvolutionState, build: BuildState, ctx: Omit<JudgeContext, 'build'>, nowMs: number, table: readonly FormDef[] = FORM_TABLE, forceForm?: FormDef): EvolveResult {
  if (isMaxTier(e)) return { ok: false, reason: '이미 마지막 단계입니다' };
  if (!canEvolve(e)) return { ok: false, reason: '아직 진화할 때가 아닙니다' };
  // forceForm = 테스트 모드 '진화'(GDD 17절 v6.313)만: 판정 조건(속성·노력치·배제)을 무시하고 그 진화체로 — 다음 단계 진화체여야 한다. 진짜 게임은 넘기지 않는다
  if (forceForm && forceForm.tier !== e.tierIndex + 2) return { ok: false, reason: '다음 단계 진화체가 아닙니다' };
  if (!forceForm && judgeCandidates(e, { ...ctx, build }, table).length === 0) return { ok: false, reason: '취소해 배제한 진화체뿐입니다' }; // GDD 8-5 v6.254 (C.568)
  const fromTier = e.tierIndex;
  const fromFormId = e.formId;
  const judgeSeed = e.stageSeed; // 진화 판정 시드 — 4단계 특성 풀 뽑기도 이것으로 (GDD 8-6, 결정적)
  const statTotal = ctx.statTotal ?? STAT_IDS.reduce((a, k) => a + currentStats(e, ctx.factionId)[k], 0);
  // 고른 진화체(테스트)도 판정 기록(snapshot)은 그대로 남긴다 — 배제 목록은 무시(전부 배제돼도 던지지 않게), 고유 특성은 고른 진화체 기준
  const judged = judgeEvolution(forceForm ? { ...e, excluded: undefined } : e, { ...ctx, build, statTotal }, table);
  const form = forceForm ?? judged.form;
  const snapshot = forceForm ? { ...judged.snapshot, ability: abilityFor(e.ev, forceForm), excluded: [...(e.excluded ?? [])] } : judged.snapshot;
  const prevForm = fromFormId ? table.find((f) => f.id === fromFormId) ?? tryGetForm(fromFormId) : undefined;
  e.tierIndex = fromTier + 1;
  e.formId = form.id;
  e.formHistory.push(form.id);
  e.ability = snapshot.ability;
  e.look = pickLook(getFaction(ctx.factionId), form, e.ev, e.stageSeed, e.ascended === true);
  e.steps = 0;
  e.alerts = 0;
  e.absorbs = 0;
  e.releases = 0;
  e.elementAbsorbs = {};
  e.breakthroughs = 0;
  e.elitesDefeated = 0;
  delete e.faints;
  delete e.longAbsences;
  delete e.hunterRuns;
  delete e.bondCare;
  delete e.collapsedReturns;
  delete e.dotKills;
  const cancels = e.cancels ?? 0;
  e.cancels = 0;
  delete e.excluded; // 진화하면 배제 목록·원정 수는 0 (GDD 8-5 v6.254, C.568)
  delete e.cancelRuns;
  delete e.pending; // 진화했으니 연출 차례 아님
  e.stageSeed = nextStageSeed(e.stageSeed, e.tierIndex);
  for (let i = 0; i < EV.slotsPerEvolution; i++) build.slots.push(null);
  // 1번 칸 = 진화체 메인 블록 잠금 (C.798, GDD 8-7): 가졌으면 옮기고 없으면 1개 지급
  const formMain = syncFormMain(build, form.id, ctx.factionId);
  // 특성은 3·4단계 진화 때만 1개 (GDD 148·149·151장): 4단계에서는 특성 칸 +1(처음) · 3단계 특성 → 4단계 특성, 가진 것은 다시 안 받음, 칸이 꽉 차면 못 받음
  const loadout = (e.abilities ??= newAbilityLoadout());
  const abilitySlotsBefore = loadout.slots;
  const abilityGain = gainEvolutionAbility(loadout, form, prevForm, ctx.factionId, judgeSeed);
  const poolTrait = form.tier >= 4 && abilityGain.kind !== 'none' && abilityGain.id.startsWith(T4_PREFIX) ? { id: abilityGain.id, hidden: traitPoolDef(abilityGain.id)?.hidden === true } : null;
  return {
    ok: true,
    form,
    record: { fromTier, toTier: fromTier + 1, fromFormId, toFormId: form.id, formId: form.id, snapshot, at: nowMs, cancels, ...(abilityGain.kind !== 'none' ? { abilityGain } : {}), ...(poolTrait ? { poolTrait } : {}), ...(formMain.main ? { formMain: { id: formMain.main, granted: formMain.granted } } : {}) },
    slotsAdded: EV.slotsPerEvolution,
    formMain,
    abilityGain,
    abilitySlotsAdded: loadout.slots - abilitySlotsBefore,
  };
}

/** 이 육성 단계에서 켜진 콤보 규칙 (GDD 17-3, 진화 단계마다 1개씩 열림) */
export function comboRulesOf(e: Pick<EvolutionState, 'tierIndex'>): ComboRule[] {
  return combosAtTier(e.tierIndex).map((c) => ({ id: c.id, family: c.family, minChain: c.minChain, repeat: c.repeat, powerInAttacks: c.powerInAttacks }));
}

/** 고유 특성 효과를 전투 파라미터에 (BALANCE.provisional.abilities) */
function applyAbility(params: Partial<CombatParams>, ability: StatId | null): void {
  if (!ability) return;
  const a = BALANCE.provisional.abilities[ability] as Partial<Record<'maxHp' | 'physicalPower' | 'blockDamage' | 'blockSpawn' | 'physicalTaken' | 'specialTaken' | 'attackSpeed' | 'attackSecondsCut' | 'spawnSecondsCut', number>>;
  if (a.maxHp) params.playerMaxHp = (params.playerMaxHp ?? BALANCE.provisional.combat.playerMaxHp) * a.maxHp;
  if (a.blockSpawn) params.blockSpawnMultiplier = (params.blockSpawnMultiplier ?? 1) * a.blockSpawn;
  if (a.attackSpeed) params.attackSpeedMultiplier = (params.attackSpeedMultiplier ?? 1) * a.attackSpeed;
  // 속도 옵션 = 간격 −n초 (GDD v6.055 8절, C.447)
  if (a.attackSecondsCut) params.attackSecondsCut = (params.attackSecondsCut ?? 0) + a.attackSecondsCut;
  if (a.spawnSecondsCut) params.spawnSecondsCut = (params.spawnSecondsCut ?? 0) + a.spawnSecondsCut;
  // 지능 고유 특성 (GDD v6.055 8절, C.446): 블록 피해 배율 — 실패형 줄기 배율과 곱한다
  if (a.blockDamage) params.blockDamageMultiplier = (params.blockDamageMultiplier ?? 1) * a.blockDamage;
  const power = { physical: 1, special: 1, mixed: 1, ...params.categoryPower };
  const taken = { physical: 1, special: 1, mixed: 1, ...params.categoryTaken };
  if (a.physicalPower) power.physical *= a.physicalPower;
  if (a.physicalTaken) taken.physical *= a.physicalTaken;
  if (a.specialTaken) taken.special *= a.specialTaken;
  params.categoryPower = power;
  params.categoryTaken = taken;
}

/**
 * 진화 상태를 전투 파라미터에 싣는다: 세계 기준 능력치·내 능력치(종족값+노력치, 붕옥·초월자 보너스 statBonus)·내 속성·자기 속성 보정·고유 특성·콤보·체인 상한.
 * 전투 엔진은 종족을 모르고 이 값만 쓴다. buildCombatParams(빌드) 뒤에 부른다
 */
export function applyEvolutionToParams(params: Partial<CombatParams>, stat: EvolutionState, factionId: string, statBonus = 0, trained = false, hogyokuDamage = 0): void {
  // 전투 기반 (GDD 12-4 v6.037): 능력치는 이 트랙 값 그대로(stat), 나머지는 고른 기반의 진화체로(e). 기반 종족이 다르면 블록 계열 분류·체인 상한도 그 종족 설정으로
  const e = combatEvolutionOf(stat);
  const statFaction = factionId;
  const basisFaction = currentBasisOf(stat)?.factionId;
  if (basisFaction && basisFaction !== factionId) {
    params.families = familyTable(basisFaction);
    params.maxChain = resolveMaxChain(getFaction(basisFaction));
    if (params.skills) params.skills = params.skills.map((sk) => (sk.family ? { ...sk, category: familyCategory(basisFaction, sk.family) } : sk));
    factionId = basisFaction;
  }
  params.combos = comboRulesOf(e);
  // 블록 모션 기준 길이의 진화 단계 키 (GDD 7절 v6.226, C.552): 아란칼화/구상화 뒤 blockLength.ascended → byTier[단계] → 없으면 default
  params.motion = { ...(params.motion ?? BALANCE.provisional.combat.motion), tier: e.tierIndex, ascended: e.ascended === true };
  // 체인 묶음 상한 (GDD 19-2): 지금 진화체 값이 있으면 종족 기본값(buildCombatParams)보다 우선
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  if (form?.maxChain !== undefined) params.maxChain = form.maxChain;
  // 내 쪽 기준은 세계 기준(고정). 적 기준(refStat)은 원정 난이도가 정한다 (src/engine/difficulty.ts) — 여기서 내 단계로 덮어쓰지 않는다
  params.playerRefStat = worldRefStat();
  params.playerStats = currentStats(stat, statFaction, statBonus);
  params.playerElements = playerElementsOf(e);
  params.stabMultiplier = stabOf(e);
  // 해방 (GDD 83장 → 126장 3, C.220): 아란칼화 / 만해 구상화를 깨면 고유 효과(레스렉시온/만해). 수련 완료(22-4)면 능력치 배율이 더 크다
  const LB = BALANCE.provisional.liberation;
  const unique = hasUniqueLiberation(e, factionId);
  params.liberationUnique = unique;
  params.liberationAttackSpeed = unique ? LB.uniqueAttackSpeed : 1;
  params.liberationChainSpeed = unique ? LB.uniqueChainSpeed : 1;
  params.liberationStatMultiplier = unique ? (trained ? LB.trainedStatMultiplier : LB.uniqueStatMultiplier) : 1;
  // 특성 (GDD 39장 → 126-1 수정): 칸에 낀 것만. 보유·장착이 없는 옛 모양(점검 도구)이면 지금 진화체 특성 전부
  // 초월 특성 (GDD 12-4 v6.039, C.436): 기반과 상관없이 같이 실린다(combatAbilitiesOf)
  const fa = combatAbilitiesOf(stat);
  for (const d of fa.dispositions) applyAbility(params, d);
  // 블록 풀 성향 보정 (GDD 44장 4번)
  params.dispositions = [...fa.dispositions];
  // 고유 능력으로 옮긴 옛 4단계 한 줄 특성 (코딩381 GDD 8-6·8-7: 허무형 '소멸선'·사신 천평환 '치우치지 않는 힘') — 그 진화체 몸이면 늘 (센 값)
  const innate = form ? evoFormEntry(form.id, factionId)?.innateTrait : undefined;
  const faAll = innate ? { ...fa, evoTraits: [...(fa.evoTraits ?? []), { key: innate, home: true }] } : fa;
  const { effects, critChance } = abilityEffectsOf(faAll);
  params.abilityEffects = effects;
  // 4단계 특성 풀 (GDD 8-6, 코딩381): 칸에 든 t4: 특성 → 전투 효과 목록. 조건(교감·컨디션·배부름·리스크)은 원정이 덮어쓴다(없으면 꺼짐)
  params.trait4 = trait4ParamsOf((fa.poolTraits ?? []).map((k) => T4_PREFIX + k));
  // 물공 특수 블록 (GDD 49장, C.103): 5단계 물리 단일 속성 진화체의 기본 공격 블록이 전부 이 블록이 된다
  params.physBlock = physBlockOf(fa);
  params.physBlockSpawnSeconds = physSpawnSecondsFor(params.physBlock?.element ?? null);
  // 진화체 고유 블록 (GDD 8-7 v6.487, C.757): 지금 진화체에서 이름·기술이 바뀌는 블록(속성·계열) — 대응표 formBlockTarget
  const fbt = formBlockTarget(form?.id ?? null, factionId);
  const fbn = formBlockText(fbt, factionId)?.name;
  params.formBlock = fbt ? { element: fbt.element, family: fbt.family, ...(fbn ? { name: fbn } : {}) } : null;
  params.elementDamage = elementDamageOf(e);
  params.extraDamage = extraDamageOf(e); // 추가 데미지 (GDD 7-3 v6.399, C.672)
  if (hogyokuDamage > 0) params.hogyokuDamage = hogyokuDamage; else delete params.hogyokuDamage; // 붕옥 데미지 (GDD 12-3 v6.406, C.679) — 내 피해 곱
  // 4단계 한 줄 특성 속성 피해 + (C.514): 속성 피해 칸(%)에 더한다
  for (const [el, v] of Object.entries(effects.evoElementDamage ?? {})) params.elementDamage[el] = (params.elementDamage[el] ?? 0) + v * 100;
  // 실패형 줄기 (GDD 49-8 1번): 블록 관련 피해 배율
  params.blockDamageMultiplier = (params.blockDamageMultiplier ?? 1) * (isFailLine(e) ? EV.failLine.blockDamage : 1);
  // 공허 블록 피해 (GDD 101장 3번): 히든 진화체(진화체 데이터 hidden) 몸이면 큰 피해, 아니면 기본 공격 1회분
  const CB = BALANCE.provisional.combat;
  params.voidPowerInAttacks = form?.hidden ? CB.voidPowerHiddenInAttacks : CB.voidPowerInAttacks;
  // 폭주(리스크 돌파) 중 공허 위력 상한 (C.643 마스터AU 너프 ① — 4단계 히든 몸만 돌파가 이득이던 것): 4단계 이상 히든 진화체 몸만. 3단계 히든 통로는 그대로(사냥터 canyon 3단계 가드)
  params.voidPowerFrenzyCap = form?.hidden && form.tier >= 4 ? CB.voidPowerFrenzyMax : null;
  params.voidStunSeconds = form?.hidden ? 0 : CB.voidStunSeconds; // 101장 추가 결정 2번: 히든 진화체는 경직 없음
  if (critChance > 0) {
    params.critChance = (params.critChance ?? BALANCE.provisional.combat.critChance) + critChance;
    // 치명 상한 돌파 (GDD 45장 1번 · 7-4 v6.182): 치명 특성(물 '날카로운 물결')이 있는 몸만 상한 = 기본 상한(70%) + 그 특성 값
    params.critChanceMax = (params.critChanceMax ?? BALANCE.provisional.combat.critChanceMax) + critChance;
    // 치명 두 값 (C.220): 특성 치명은 블록 치명에도 같이 (진화체별 나눔은 2차)
    params.blockCritChance = (params.blockCritChance ?? BALANCE.provisional.combat.blockCritChance) + critChance;
    params.blockCritChanceMax = (params.blockCritChanceMax ?? BALANCE.provisional.combat.blockCritChanceMax) + critChance;
  }
  // 4단계 진화체 고유 능력·특수 블록·해방 변형 (GDD 8-7 1차, C.499): 진화체 × 종족(전투 기반) 데이터. 해방 없음 진화체는 해방 자체를 막는다
  params.evo = evoParamsOf(form, factionId);
  // 모양 손잡이 출처 effort (C.524): 능력치 트랙(stat)의 노력치 — 그 몸 타입의 주 노력치 투자율
  if (params.evo && form) {
    // C.655 (GDD 7-2 v6.382 능력치 환산): 몸 기본 평타 간격 = 노력치·장비 0 공속의 곡선 값 — 환산 이득 r 의 기준
    params.evo.baseAttackSeconds = statAttackSecondsOf(baseStatsOf(stat, statFaction).aspd);
    // C.530 (GDD 8-7 v6.186): 능력 데이터 effortBasis = 'attackInterval' 이면 노력치 투자율 대신 일반 공격 간격 기준(몸 기본 공속 → 지금 공속)
    params.evo.effort = params.evo.ability.effortBasis === 'attackInterval'
      ? evoIntervalEffortOf(baseStatsOf(stat, statFaction).aspd, currentStats(stat, statFaction, statBonus).aspd)
      : evoEffortOf(stat.ev, capTierOf(stat), formCategoryOf(form, factionId));
  }
  if (evoReleaseBlocked(form?.id, factionId)) {
    params.liberationEnabled = false;
    params.liberationUnique = false;
    params.liberationAttackSpeed = 1;
    params.liberationChainSpeed = 1;
    params.liberationStatMultiplier = 1;
  }
  params.detach = null; // 끼운 탈착 특성이 없으면 조건부 효과 없음 (같은 params 를 다시 쓸 때 남지 않게)
  applyDetachedTraits(params, detachedOf(e.abilities), e.abilities?.detachPlus);
  applyTraitTotals(params, transcendentTraitEffects(stat).totals);
  // 초월자 전용 블록 (GDD 12-4 v6.048, C.441): '초월자' 기반이면 일반 블록(기본·흡수·물공·콤보) 대신 전용 블록만 + 기본 회피율 + 해방 수치 = 진화체 만해와 같음
  const kit = kitActive(stat) ? combatKitOf(stat.kit) : null;
  params.kit = kit;
  if (kit) {
    params.skills = [];
    params.physBlock = null;
    params.formBlock = null; // 초월자 kit 몸 = 고유 블록 바뀜 없음 (마스터AW Q5)
    params.combos = [];
    if (kit.evadeChance > 0) params.evadeChance = Math.max(params.evadeChance ?? 0, kit.evadeChance);
    params.liberationUnique = true;
    params.liberationAttackSpeed = LB.uniqueAttackSpeed;
    params.liberationChainSpeed = LB.uniqueChainSpeed;
    params.liberationStatMultiplier = trained ? LB.trainedStatMultiplier : LB.uniqueStatMultiplier;
    params.evo = null; // 초월자 전용 블록 몸은 진화체 고유 능력 없음
  }
}

/** 진화체 × 종족 고유 능력 전투 재료 (GDD 8-7 1차, C.499): 4단계 진화체 데이터(uniques.json)에 ability 가 있을 때만. 수치 = balance evoUniques.forms */
export function evoParamsOf(form: FormDef | undefined | null, factionId: string): EvoParams | null {
  if (!form || form.tier < 4) return null;
  const ability = evoFormEntry(form.id, factionId)?.ability;
  if (!ability) return null;
  const n = evoNumsOf(form.id, factionId);
  const { release: _r, ...base } = n;
  return { formId: form.id, ability, nums: base as Record<string, number>, relNums: evoReleaseNums(n), effort: 0, element: evoElementOf(form) };
}

/** 진화체 속성 (출처 blockLv 의 '그 속성', C.524): 일반 진화체가 있는 속성(원소·혈·독)이면 그 속성, 노멀·속성 없음·허무(히든만 — 허무 블록은 오리지널 블록으로 바뀜, C.531) 등이면 null(모든 속성 공격 블록을 센다) */
export function evoElementOf(form: FormDef): string | null {
  const el = form.elements?.[0] ?? form.label.elements[0];
  return el && el !== NORMAL_ELEMENT && (NORMAL_FORM_ELEMENT_IDS as readonly string[]).includes(el) ? el : null;
}

/** 출처 effort (C.524 모양 손잡이, GDD 8-7): 그 몸 타입(category)의 주 노력치(balance evoInvest.mainStats) 합 ÷ floor(그 단계 노력치 상한 합계 × mainShare), 0~1.
 *  종족·진화체 분기 없음 — 타입은 진화체 데이터(formCategoryOf)가 정한다 */
export function evoEffortOf(ev: Partial<Record<StatId, number>>, capTier: number, category: string | null | undefined): number {
  const I = BALANCE.provisional.evoInvest;
  const main = I.mainStats[category ?? 'mixed'] ?? I.mainStats.mixed!;
  const denom = Math.floor(evCapsForEffort(capTier).total * I.mainShare); // C.575: 분모 총 상한은 옛 4단계 472 까지 (effortCapTotal)
  if (denom <= 0) return 0;
  return Math.min(1, Math.max(0, main.reduce((a, k) => a + (ev[k] ?? 0), 0) / denom));
}

/** 공속 능력치 하나로 낸 일반 공격 간격(초, 반올림·배율·옵션·상한 전) — 속도 곡선(GDD 7절)과 같은 식 */
export function statAttackSecondsOf(aspd: number): number {
  return BALANCE.provisional.combat.playerAttackSeconds * speedFactorOf(worldRefStat(), aspd);
}

/** 출처 effort — 공격 간격 기준 (C.530, GDD 8-7 v6.186 '공속 진화체 = 일반 공격 간격 0.6초가 다 키움'): 진화체 능력 데이터 effortBasis = 'attackInterval' 인 몸.
 *  그 몸 기본 간격(노력치·장비 0 공속) → 지금 간격(노력치·장비 포함 공속)이 evoInvest.intervalFull(0.6초)까지 줄어든 비율 0~1. 그보다 빠른 몫은 1 고정(장비 덤).
 *  기본 간격이 이미 intervalFull 이하면 1. 종족·진화체 분기 없음 — 능력치만 본다(특성 배율·간격 −초·해방은 세지 않는다) */
export function evoIntervalEffortOf(baseAspd: number, aspd: number): number {
  const full = BALANCE.provisional.evoInvest.intervalFull;
  const i0 = statAttackSecondsOf(baseAspd);
  if (i0 <= full) return 1;
  return Math.min(1, Math.max(0, (i0 - statAttackSecondsOf(aspd)) / (i0 - full)));
}

/** 간격 intervalFull 에 닿는 공속 능력치(올림) — 측정·설명용 */
export function evoIntervalFullAspd(): number {
  const C = BALANCE.provisional.combat;
  return Math.ceil(worldRefStat() * Math.pow(C.playerAttackSeconds / BALANCE.provisional.evoInvest.intervalFull, 1 / C.speedExponent));
}

/** 칸에 끼운 탈착 특성 (GDD 150장 3·4, C.227): 주는 피해·받는 피해(변이의 기운과 같은 자리에 더함) · 최대 체력 · 블록 치명(상한도 같이) */
export function applyDetachedTraits(params: Partial<CombatParams>, ids: readonly string[], plus?: Readonly<Record<string, number>>): void {
  if (ids.length === 0) return;
  applyTraitTotals(params, detachTotals(ids, plus));
}

/** 탈착 특성 모양 수치를 전투 파라미터에 (탈착 특성·초월 특성 공용): 주는/받는 피해(변이의 기운 자리에 더함) · 최대 체력 · 블록 치명(상한 70% 안 — 돌파는 물 치명 특성·지정 진화체만, GDD 7-4 v6.182 C.529)
 *  · 공격속도·블록속도(노력치 밖 몫 — 최종 상한은 그대로) · 조건부 효과(params.detach, GDD 5-6 → combat/detachFx.ts) */
export function applyTraitTotals(params: Partial<CombatParams>, t: Pick<DetachTotals, 'dealt' | 'taken' | 'maxHp' | 'blockCrit'> & Partial<DetachTotals>): void {
  if (t.dealt || t.taken) {
    const fx = { ...(params.abilityEffects ?? {}) };
    fx.mutation = { dealt: (fx.mutation?.dealt ?? 0) + t.dealt, taken: (fx.mutation?.taken ?? 0) + t.taken };
    params.abilityEffects = fx;
  }
  if (t.stats && params.playerStats && Object.keys(t.stats).length > 0) {
    // 고정 능력치 (1티어): 노력치 밖 몫 — 장비 능력치와 같은 자리(gear.ts applyGearToParams)
    const st = { ...params.playerStats };
    for (const [k, v] of Object.entries(t.stats) as [keyof typeof st, number][]) st[k] += v;
    params.playerStats = st;
    const g = params.gearSpeedStats ?? { aspd: 0, bspd: 0 };
    if (t.stats.aspd || t.stats.bspd) params.gearSpeedStats = { aspd: g.aspd + (t.stats.aspd ?? 0), bspd: g.bspd + (t.stats.bspd ?? 0) };
  }
  if (t.maxHp) params.playerMaxHp = (params.playerMaxHp ?? BALANCE.provisional.combat.playerMaxHp) * (1 + t.maxHp);
  if (t.blockCrit) {
    params.blockCritChance = (params.blockCritChance ?? BALANCE.provisional.combat.blockCritChance) + t.blockCrit;
  }
  if (t.aspd) params.attackSpeedMultiplier = (params.attackSpeedMultiplier ?? 1) * (1 + t.aspd);
  if (t.bspd) params.blockSpawnMultiplier = (params.blockSpawnMultiplier ?? 1) * (1 + t.bspd);
  if (t.combat && Object.keys(t.combat).length > 0) params.detach = { ...t.combat };
}

/** 레스렉시온/만해(고유 해방)를 쓸 수 있는가 (GDD 126장 3): 아란칼화 / 만해 구상화를 깬 생 */
export function hasUniqueLiberation(e: Pick<EvolutionState, 'ascended' | 'formId'>, factionId?: string): boolean {
  if (e.ascended !== true) return false;
  // 해방 없음 진화체 (GDD 8-7 프레네시, C.499)
  if (factionId && evoReleaseBlocked(e.formId, factionId)) return false;
  // GDD 198장: 종족 설정 liberation.formKey 칸이 없는 진화체는 깨도 고유 해방 없음(사신 둔도 — 한정 해제 그대로)
  if (!factionId) return true;
  return formHasUniqueRelease(e.formId ? tryGetForm(e.formId) : undefined, factionId);
}

/** 속성 피해 % (C.101, GDD 48장 → 7-5 v6.395): 출처를 모두 더한 값, 칸 = 내 속성 8종(ELEMENT_DAMAGE_IDS). 지금 출처는 테스트 모드 입력뿐이라 보통 모두 0 */
export function elementDamageOf(e: EvolutionState): Record<string, number> {
  const out = zeroElementDamage();
  for (const id of ELEMENT_DAMAGE_IDS) {
    const v = e.testElementDamage?.[id];
    if (typeof v === 'number' && Number.isFinite(v)) out[id]! += v;
  }
  return out;
}

/** 추가 데미지 비율 (GDD 7-3 v6.399, C.672): 일반 공격·블록 = balance 기본(0) + 테스트 입력 %. 원천(장신구·각인 등)은 [사용자 지정 대기] */
export function extraDamageOf(e: Pick<EvolutionState, 'testExtraDamage'>): { basic: number; block: number } {
  const base = BALANCE.provisional.combat.extraDamage;
  const t = e.testExtraDamage;
  const pct = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) / 100 : 0);
  return { basic: base.basic + pct(t?.basic), block: base.block + pct(t?.block) };
}

/** 진화체 하나 (외부에서 이름·속성 표시용) */
export function currentForm(e: EvolutionState): FormDef | null {
  return e.formId ? getForm(e.formId) : null;
}
