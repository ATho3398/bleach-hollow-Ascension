// 진화 판정 (GDD 126장 4단계 개편, C.220). 종족 무관 순수 함수: 진화 상태 + 장착 특성 + 돌보기 상태 → 진화체.
// 2단계 = base. 3단계 = 장착 최다 속성(노멀·원소) · 망한 진화체(강제) · 히든 통로(가중 랜덤). 4단계 = 속성 × 장착 최다 공격 타입,
// 혈·독 = 그 속성 블록 흡수 + 추가 조건(balance specialPaths, GDD 8-5 v6.164 — C.532). 우선순위 일반 < 혈·독 < 히든(조건을 채운 히든이 있으면 그중 가중 랜덤). 난수는 그 단계 진입 때 정한 시드(stageSeed)로 고정.

import { BALANCE } from '../../config/balance';
import { ELEMENTAL_IDS, NORMAL_ELEMENT } from '../../data/elements';
import { FORM_TABLE } from '../../data/evolution';
import { fusionPairs } from '../../data/evolution/build';
import { topStat } from '../../data/evolution/generate';
import { getTrait } from '../../data/traits';
import { STAT_IDS, type AttackCategory, type FormDef, type StatId } from '../../data/schema';
import { basicSeatFamilies, enhanceLevel, equipRecency, familyCategory, heldBlockIds, heldCategoryCounts, heldElementCounts, type BuildState } from '../absorb/build';
import { createRng, nextFloat } from '../rng';
import type { EvolutionState } from './evolution';

const H = BALANCE.provisional.evolution.hidden;
const W = BALANCE.provisional.evolution.weight;
const SPECIAL_PATHS = BALANCE.provisional.evolution.specialPaths;
export type SpecialPath = (typeof SPECIAL_PATHS)[number];

export interface JudgeContext {
  factionId: string;
  build: BuildState;
  /** 진화 순간 돌보기 상태 (둥지 귀환 직후). hunger 0 = 배부름 100 */
  hunger: number;
  condition: number;
  /** 지금까지 환생한 횟수 (각성형). 없으면 0 */
  rebirths?: number;
  /** 진화 순간 리스크 게이지(폭주형, C.391 GDD 239장 4 — 옛 안정 수치 대신). 없으면 조건을 못 채운 것으로 본다 */
  risk?: number;
  /** 진화 순간 교감 (안정형). 없으면 0 */
  bond?: number;
  /** 실패형(망한 진화체 포함)을 거친 적 있는 계보 (각성형) */
  failLineage?: boolean;
  /** 진화 순간 능력치 합계 (각성형 — 4단계 종족값 합계와 비교). 없으면 0 */
  statTotal?: number;
  /** 진화 순간 빈사 (둥지 빈사 상태로 귀환, C.497). 없으면 false — 허무형 조건에서는 빠졌다(GDD 8-8 v6.166, C.531), 기록(snapshot)용. 혈 진화 조건(8-5 v6.164, C.532)은 진화 순간이 아니라 그 단계 합계(진화 상태 collapsedReturns)를 읽는다 */
  collapsed?: boolean;
}

export interface EvolutionCandidate {
  formId: string;
  /** 가중치 (일반 1) */
  weight: number;
  /** 조건 초과량 (값 ÷ 기준 − 1, 일반은 0) */
  excess: number;
}

/** 진화 순간 스냅샷 (런 로그 EvolutionRecord.snapshot, GDD 9장) */
export interface EvolutionSnapshot {
  steps: number;
  absorbs: number;
  releases: number;
  elementAbsorbs: Record<string, number>;
  breakthroughs: number;
  elitesDefeated: number;
  hunger: number;
  condition: number;
  /** 장착 특성 최다 속성 / 최다 공격 분류 */
  equippedElement: string;
  equippedCategory: AttackCategory;
  /** 판정 후보와 가중치. forced 면 실패형 강제 */
  candidates: EvolutionCandidate[];
  forced: boolean;
  /** 가중 랜덤 값 (0~1) */
  roll: number;
  /** 정해진 고유 특성 방향 */
  ability: StatId;
  /** C.497 (옛 GDD 8-5 진화 미루기 — C.568 에 폐지): 그 단계에서 미룬 횟수. 옛 기록에만 있다 */
  deferrals?: number;
  /** C.568 (GDD 8-5 v6.254 진화 연출 취소): 그 단계에서 취소한 횟수 · 진화 순간 배제 목록(없으면 빈 목록 — 강제 진화는 배제를 푼 뒤라 비어 있다). 옛 기록엔 없음 */
  cancels?: number;
  excluded?: string[];
  /** C.497: 진화 순간 빈사. 옛 기록엔 없음 */
  collapsed?: boolean;
  /** C.532 (GDD 8-5 v6.164 혈·독 일반 진화 조건): 그 단계에서 빈사로 귀환한 원정 수 · 지속 피해로 적을 쓰러뜨린 수(속성 → 수). 옛 기록엔 없음 */
  collapsedReturns?: number;
  dotKills?: Record<string, number>;
}

/** 진화 판정용 속성 개수 (GDD 111장 후속 결정 ②, C.184 후속 · C.798 가진 블록 전부 — 사용자 2026-12-10 "내가 안끼우고 가지고만 있어도, 최대치면 그 진화체로" · "가진 블록 전부로 판정"):
 *  가진 블록(칸 + 가방) 개수 + 노멀 강화 1↑이면 노멀 블록이 나오는 빈 자리 하나를 노멀 1개로 센다
 *  (노멀 skill 특성은 기본 블록이라 칸에 안 든다 — basicPerEmptySlot 과 같은 생각). 빈 칸에는 장착 순서가 없어 동률이면 장착한 특성이 이긴다 */
export function judgeElementCounts(build: BuildState): Record<string, number> {
  const counts = heldElementCounts(build);
  const empty = enhanceLevel(build, NORMAL_ELEMENT) > 0 ? basicSeatFamilies(build).length : 0;
  if (empty > 0) counts[NORMAL_ELEMENT] = (counts[NORMAL_ELEMENT] ?? 0) + empty;
  return counts;
}

/** 가진 블록 중 가장 많은 속성 (C.798 — 옛 '장착 특성'). 동률이면 가장 최근에 장착한 블록의 속성, 블록이 없으면 노멀 (GDD 20-5) */
export function dominantElement(build: BuildState): string {
  const counts = judgeElementCounts(build);
  return pickTop(counts, build, (id) => getTrait(id).element) ?? NORMAL_ELEMENT;
}

/** 3단계 일반 진화의 속성 (GDD 126장 4): 3단계 진화체(t3:속성)가 표에 있는 속성 중 가진 블록 최다(C.798). 혈·독·허는 3단계에 없어 세지 않는다.
 *  동률은 최근 장착, 맞는 장착이 없으면 노멀 */
export function tier3Element(build: BuildState, table: readonly FormDef[] = FORM_TABLE): string {
  const counts = Object.fromEntries(Object.entries(judgeElementCounts(build)).filter(([el]) => table.some((f) => f.id === `t3:${el}`)));
  return pickTop(counts, build, (id) => getTrait(id).element) ?? NORMAL_ELEMENT;
}

/** 가진 공격 블록 중 가장 많은 분류 (C.798 — 옛 '장착한 공격 특성'). 동률이면 최근 장착, 공격 블록이 없으면 혼합 */
export function dominantCategory(build: BuildState, factionId: string): AttackCategory {
  const counts = heldCategoryCounts(build, factionId);
  const catOf = (id: string): string | null => {
    const t = getTrait(id);
    return t.kind === 'skill' && t.role === 'attack' && t.family ? familyCategory(factionId, t.family) : null;
  };
  return (pickTop(counts, build, catOf) as AttackCategory | null) ?? 'mixed';
}

function pickTop(counts: Record<string, number>, build: BuildState, keyOf: (traitId: string) => string | null): string | null {
  const max = Math.max(0, ...Object.values(counts));
  if (max <= 0) return null;
  const tied = Object.keys(counts).filter((k) => counts[k] === max);
  if (tied.length === 1) return tied[0]!;
  // 동률: 가장 최근에 장착한 블록의 값 (가진 블록 전부 중 — 장착한 적 없는 블록은 가장 오래된 것으로)
  let best: { key: string; rec: number } | null = null;
  for (const id of heldBlockIds(build)) {
    const k = keyOf(id);
    if (k === null || !tied.includes(k)) continue;
    const rec = equipRecency(build, id);
    if (!best || rec > best.rec) best = { key: k, rec };
  }
  return best?.key ?? tied.sort()[0]!;
}

function shareOf(e: EvolutionState, el: string): number {
  const total = Object.values(e.elementAbsorbs).reduce((a, b) => a + b, 0);
  return total > 0 ? (e.elementAbsorbs[el] ?? 0) / total : 0;
}

/** 그 단계 흡수의 최다 속성 비율 (흡수가 없으면 1 — 망함 판정 안 함) */
function topShare(e: EvolutionState): number {
  const total = Object.values(e.elementAbsorbs).reduce((a, b) => a + b, 0);
  return total > 0 ? Math.max(...Object.values(e.elementAbsorbs)) / total : 1;
}

/** 흩어지게 먹음 (GDD 126장 4 망한 진화체 · 7 실패형): 흡수 minAbsorbs 이상인데 최다 속성이 failTopShare 미만 */
export function isScattered(e: EvolutionState): boolean {
  return e.absorbs >= H.minAbsorbs && topShare(e) < H.failTopShare;
}

/** 가중치 = 1 + (max − 1) × min(1, 초과량 ÷ fullExcess) */
export function hiddenWeight(excess: number): number {
  return 1 + (W.max - 1) * Math.min(1, Math.max(0, excess) / W.fullExcess);
}

function hidden(formId: string, excess: number): EvolutionCandidate {
  return { formId, weight: hiddenWeight(excess), excess: Math.max(0, excess) };
}

/** 가진 블록이 없거나(C.798 — 옛 '장착 특성') 돌보기 실패(허기·컨디션 나쁨) → 망한 진화체(3단계)·실패형(4단계) 강제 */
export function isCareFailure(ctx: JudgeContext): boolean {
  // C.184 (GDD 111장 1): 노멀 skill 특성은 기본 블록이라 슬롯에 들지 않는다 — 노멀을 한 번이라도 흡수했으면(노멀 강화 1↑) 기본 블록을 장착한 것으로 본다
  const any = heldBlockIds(ctx.build).length > 0 || enhanceLevel(ctx.build, NORMAL_ELEMENT) > 0; // C.798: 가진 블록 전부 (옛 '장착')
  return !any || ctx.hunger >= H.failHunger || ctx.condition <= H.failCondition;
}

/** 이 단계 기록의 새 칸 (C.220, 옛 세이브엔 없을 수 있다) */
const faintsOf = (e: EvolutionState): number => e.faints ?? 0;
const longAbsencesOf = (e: EvolutionState): number => e.longAbsences ?? 0;
const hunterRunsOf = (e: EvolutionState): number => e.hunterRuns ?? 0;
/** 이 단계에서 흡수한 허무형 조건 속성(balance hidden.void.element = 허무) 블록 수 (GDD 8-8 v6.166, C.531): 블록 갈래(둘 다·속성만)로 그 속성 적을 흡수한 수 = 단계 기록 elementAbsorbs.
 *  능력치만 흡수는 블록을 얻지 않아 세지 않는다(recordEvolutionAbsorb countElement) */
export const voidBlockAbsorbsOf = (e: Pick<EvolutionState, 'elementAbsorbs'>): number => e.elementAbsorbs[H.void.element] ?? 0;
/** 이 단계에서 진화를 미룬 수 (C.497, GDD 8-5 — 옛 세이브엔 없음 = 0) */
export const cancelsOf = (e: Pick<EvolutionState, 'cancels'>): number => e.cancels ?? 0;

/** 이 단계에서 빈사로 귀환한 원정 수 · 그 속성 지속 피해로 적을 쓰러뜨린 수 (C.532, GDD 8-5 v6.164 — 옛 세이브엔 없음 = 0) */
export const collapsedReturnsOf = (e: Pick<EvolutionState, 'collapsedReturns'>): number => e.collapsedReturns ?? 0;
export const dotKillsOf = (e: Pick<EvolutionState, 'dotKills'>, element: string): number => e.dotKills?.[element] ?? 0;

/** 혈·독 일반 진화 길의 조건을 채웠는가 (GDD 8-5 v6.164·v6.165, C.532): 그 단계 합계로 그 속성 블록 absorbs 개 이상 흡수 + 추가 조건(빈사로 귀환 / 그 속성 지속 피해 처치). 없는 칸은 조건 아님 */
export function specialPathMet(e: Pick<EvolutionState, 'elementAbsorbs' | 'collapsedReturns' | 'dotKills'>, path: SpecialPath): boolean {
  return (e.elementAbsorbs[path.element] ?? 0) >= path.absorbs
    && (path.collapsedReturns === undefined || collapsedReturnsOf(e) >= path.collapsedReturns)
    && (path.dotKills === undefined || dotKillsOf(e, path.element) >= path.dotKills);
}

/** 조건을 채운 혈·독 길의 4단계 일반 진화체 (없으면 null). 둘 다 채웠으면 그 속성 흡수 수가 많은 쪽, 같으면 balance 표의 앞쪽.
 *  판정에서 빠진 진화체(retired)·히든은 길이 아니다 */
export function specialPathForm(e: Pick<EvolutionState, 'elementAbsorbs' | 'collapsedReturns' | 'dotKills'>, table: readonly FormDef[] = FORM_TABLE): FormDef | null {
  let best: { form: FormDef; absorbs: number } | null = null;
  for (const path of SPECIAL_PATHS) {
    if (!specialPathMet(e, path)) continue;
    const form = table.find((f) => f.tier === 4 && !f.hidden && !f.retired && f.label.elements[0] === path.element);
    const absorbs = e.elementAbsorbs[path.element] ?? 0;
    if (form && (!best || absorbs > best.absorbs)) best = { form, absorbs };
  }
  return best?.form ?? null;
}

/** 노력치가 고른가 (각성형 ③): 가장 낮은 값 ≥ 가장 높은 값 × awakenedEvBalance. 노력치가 전부 0 이면 아니다 */
export function evBalanced(e: Pick<EvolutionState, 'ev'>): boolean {
  const vals = STAT_IDS.map((s) => e.ev[s]);
  const max = Math.max(...vals);
  return max > 0 && Math.min(...vals) >= max * H.awakenedEvBalance;
}

/** 4단계 히든 후보 (GDD 126장 7·협의 답): 그 단계(3단계) 기록과 진화 순간 상태 */
export function tier4HiddenCandidates(e: EvolutionState, ctx: JudgeContext): EvolutionCandidate[] {
  const out: EvolutionCandidate[] = [];
  const rebirths = ctx.rebirths ?? 0;
  if (e.absorbs >= H.minAbsorbs) {
    for (const [a, b] of fusionPairs()) {
      const m = Math.min(shareOf(e, a), shareOf(e, b));
      if (m >= H.fusionShare) out.push(hidden(`h4:fusion:${a}+${b}`, m / H.fusionShare - 1));
    }
    const elementalMin = Math.min(...ELEMENTAL_IDS.map((el) => shareOf(e, el)));
    if (elementalMin >= H.completeShare) out.push(hidden('h4:complete', elementalMin / H.completeShare - 1));
    if (isScattered(e)) out.push(hidden('h4:fail', H.failTopShare / Math.max(0.01, topShare(e)) - 1));
  }
  if (e.breakthroughs >= H.breakthroughs && ctx.risk !== undefined && ctx.risk >= H.frenzyRiskAtLeast) out.push(hidden('h4:frenzy', e.breakthroughs / H.breakthroughs - 1));
  // 절제형 (GDD 8-8 v6.429, C.701): 놓아준 수 ≥ 흡수 수 × 2 (흡수 0 이면 놓아준 1↑) + 배부름 50 이하
  if (e.releases > 0 && e.releases >= e.absorbs * H.restraintReleaseRatio && 100 - ctx.hunger <= H.restraintFullnessMax) out.push(hidden('h4:restraint', e.releases / Math.max(1, e.absorbs * H.restraintReleaseRatio) - 1));
  if ((ctx.bond ?? 0) >= H.stableBond && faintsOf(e) === 0 && e.breakthroughs === 0 && longAbsencesOf(e) === 0) out.push(hidden('h4:stable', 0));
  if (hunterRunsOf(e) >= H.hunterRuns) out.push(hidden('h4:hunter', hunterRunsOf(e) / H.hunterRuns - 1));
  // 허무형 (GDD 8-8 v6.166, C.531 — 옛 C.497 '미루기 0회 + 빈사 귀환' 폐기): 그 단계(3단계)에서 허무 블록 absorbs 개 이상 흡수 + 진화 취소 cancels 회 이상(v6.254 — 옛 미루기 자리, C.568). 리스크·빈사 무관
  if (voidBlockAbsorbsOf(e) >= H.void.absorbs && cancelsOf(e) >= H.void.cancels) out.push(hidden('h4:void', 0));
  const tier4Total = BALANCE.provisional.stats.tierTotals[3] ?? Infinity;
  if (ctx.failLineage && rebirths >= H.awakenedRebirths && (e.practices ?? 0) >= H.awakenedPractices && evBalanced(e) && (ctx.statTotal ?? 0) >= tier4Total) {
    out.push(hidden('h4:awakened', (e.practices ?? 0) / H.awakenedPractices - 1));
  }
  return out;
}

/** 3단계 히든 통로 후보 (협의 답 — 2단계 동안 4단계 조건의 약 60%): 문턱 하나라도 넘으면 h3:passage 하나, 초과량은 가장 크게 넘은 것.
 *  실패형·각성형·허무형(허무 블록 10개 흡수 + 진화 취소 2회, C.531·C.568·C.571)은 통로 없이 4단계에서 직접 */
export function passageCandidates(e: EvolutionState, ctx: JudgeContext): EvolutionCandidate[] {
  const P = H.passage;
  const excess: number[] = [];
  if (e.absorbs >= H.minAbsorbs) {
    for (const [a, b] of fusionPairs()) {
      const m = Math.min(shareOf(e, a), shareOf(e, b));
      if (m >= P.fusionShare) excess.push(m / P.fusionShare - 1);
    }
    const elementalMin = Math.min(...ELEMENTAL_IDS.map((el) => shareOf(e, el)));
    if (elementalMin >= P.completeShare) excess.push(elementalMin / P.completeShare - 1);
  }
  if (e.breakthroughs >= P.breakthroughs) excess.push(e.breakthroughs / P.breakthroughs - 1);
  if (e.releases > 0 && e.releases >= e.absorbs * P.restraintRatio) excess.push(e.releases / Math.max(1, e.absorbs * P.restraintRatio) - 1);
  if ((ctx.bond ?? 0) >= P.stableBond && faintsOf(e) === 0 && e.breakthroughs === 0 && longAbsencesOf(e) === 0) excess.push(0);
  if (hunterRunsOf(e) >= P.hunterRuns) excess.push(hunterRunsOf(e) / P.hunterRuns - 1);
  return excess.length > 0 ? [hidden('h3:passage', Math.max(...excess))] : [];
}

/** 4단계 일반 진화체 (GDD 8-5): 속성 = 3단계 속성(통로·망함이면 가진 블록 최다 — 원소·노멀만), 타입 = 가진 블록 최다(C.798) 공격 분류.
 *  혈·독 = 장착과 무관하게 그 단계 합계 조건(그 속성 블록 10개 흡수 + 빈사로 귀환 / 독 지속 피해 처치 3회, balance specialPaths — v6.164, C.532)을 채우면
 *  그 속성의 단 하나 타입 진화체가 우선(일반 < 혈·독 < 히든). 못 채우면 혈·독을 아무리 장착해도 3단계 속성을 잇는다. 망한 진화체에서 오면 실패형.
 *  판정에서 빠진 진화체(retired — GDD 8-5 옛 허 t4:kyo:mixed, 허무 일반 진화체는 없다 — 속성 데이터 hiddenFormOnly)는 후보가 아니다 */
export function tier4Normal(e: EvolutionState, ctx: JudgeContext, table: readonly FormDef[] = FORM_TABLE): FormDef {
  const find = (id: string) => table.find((x) => x.id === id);
  const cur = e.formId ? find(e.formId) : undefined;
  if (cur?.label.kind === 'fail') return find('h4:fail')!;
  const special = specialPathForm(e, table);
  if (special) return special;
  const el = cur?.label.kind === 'element' && cur.elements?.[0] ? cur.elements[0] : tier3Element(ctx.build, table);
  return find(`t4:${el}:${dominantCategory(ctx.build, ctx.factionId)}`) ?? find(`t4:${NORMAL_ELEMENT}:mixed`)!;
}

/** 이번 진화의 일반 후보와 히든 후보 (판정 전 미리보기·점검 도구용). priority = 히든이 있으면 일반을 빼고 히든끼리 고른다(4단계) */
export function evolutionCandidates(e: EvolutionState, ctx: JudgeContext, table: readonly FormDef[] = FORM_TABLE): { normal: FormDef; hidden: EvolutionCandidate[]; forced: FormDef | null; priority: boolean } {
  const tier = e.tierIndex + 2;
  const find = (id: string) => {
    const f = table.find((x) => x.id === id);
    if (!f) throw new Error(`진화체가 없다: ${id}`);
    return f;
  };
  const ok = (c: EvolutionCandidate) => table.some((x) => x.id === c.formId && !x.retired);
  if (tier <= 2) return { normal: find(`t${tier}:base`), hidden: [], forced: null, priority: false };
  if (tier === 3) {
    if (isCareFailure(ctx) || isScattered(e)) return { normal: find('h3:fail'), hidden: [], forced: find('h3:fail'), priority: false };
    return { normal: find(`t3:${tier3Element(ctx.build, table)}`), hidden: passageCandidates(e, ctx).filter(ok), forced: null, priority: false };
  }
  if (isCareFailure(ctx)) return { normal: find('h4:fail'), hidden: [], forced: find('h4:fail'), priority: false };
  return { normal: tier4Normal(e, ctx, table), hidden: tier4HiddenCandidates(e, ctx).filter(ok), forced: null, priority: true };
}

/** 고유 특성 방향: 노력치가 가장 높은 능력치. 동률(모두 0 포함)이면 진화체 종족값이 높은 쪽 → STAT_IDS 순 */
export function abilityFor(ev: Record<StatId, number>, form: FormDef): StatId {
  const max = Math.max(...STAT_IDS.map((s) => ev[s]));
  const tied = STAT_IDS.filter((s) => ev[s] === max);
  if (tied.length === 1) return tied[0]!;
  const top = topStat(form.stats);
  if (tied.includes(top)) return top;
  return tied.reduce((best, s) => (form.stats[s] > form.stats[best] ? s : best), tied[0]!);
}

/** 판정 후보 (가중치 포함): 실패형은 강제 하나, 4단계는 히든이 있으면 히든끼리, 아니면 일반 + 히든.
 *  진화 배제 목록(GDD 8-5 v6.254, C.568 — 진화 연출을 취소한 순간 후보였던 진화체)은 뺀다: 강제 실패형이 배제됐으면 후보 없음(돌봄이 나아질 때까지),
 *  4단계 히든이 모두 배제됐으면 일반 하나(배제 안 됐을 때). 빈 목록 = 지금은 진화 연출이 나오지 않는다 */
export function judgeCandidates(e: EvolutionState, ctx: JudgeContext, table: readonly FormDef[] = FORM_TABLE): EvolutionCandidate[] {
  const { normal, hidden: hiddenAll, forced, priority } = evolutionCandidates(e, ctx, table);
  const ex = new Set(e.excluded ?? []);
  if (forced) return ex.has(forced.id) ? [] : [{ formId: forced.id, weight: 1, excess: 0 }];
  const hiddenList = hiddenAll.filter((c) => !ex.has(c.formId));
  const normalOk = !ex.has(normal.id);
  if (hiddenList.length === 0) return normalOk ? [{ formId: normal.id, weight: 1, excess: 0 }] : [];
  if (priority || !normalOk) return hiddenList;
  return [{ formId: normal.id, weight: W.normal, excess: 0 }, ...hiddenList];
}

/** 진화 판정: 후보(일반 1 + 히든) 가중 랜덤, 실패형은 강제. 배제 목록을 뺀 후보가 없으면 던진다 — 부르는 쪽(evolve)이 먼저 judgeCandidates 로 확인 */
export function judgeEvolution(e: EvolutionState, ctx: JudgeContext, table: readonly FormDef[] = FORM_TABLE): { form: FormDef; snapshot: EvolutionSnapshot } {
  const { forced } = evolutionCandidates(e, ctx, table);
  const candidates = judgeCandidates(e, ctx, table);
  if (candidates.length === 0) throw new Error('진화 후보가 없다 (모두 배제됨)');
  const rng = createRng(e.stageSeed ^ Math.imul(e.tierIndex + 7, 0x2545f491));
  const roll = nextFloat(rng);
  const totalW = candidates.reduce((a, c) => a + c.weight, 0);
  let acc = 0;
  let chosen = candidates[0]!;
  for (const c of candidates) {
    acc += c.weight / totalW;
    if (roll < acc) {
      chosen = c;
      break;
    }
  }
  const form = table.find((f) => f.id === chosen.formId)!;
  return {
    form,
    snapshot: {
      steps: e.steps,
      absorbs: e.absorbs,
      releases: e.releases,
      elementAbsorbs: { ...e.elementAbsorbs },
      breakthroughs: e.breakthroughs,
      elitesDefeated: e.elitesDefeated,
      hunger: ctx.hunger,
      condition: ctx.condition,
      equippedElement: dominantElement(ctx.build),
      equippedCategory: dominantCategory(ctx.build, ctx.factionId),
      candidates,
      forced: forced !== null,
      roll,
      ability: abilityFor(e.ev, form),
      cancels: cancelsOf(e),
      excluded: [...(e.excluded ?? [])],
      collapsed: ctx.collapsed === true,
      ...(collapsedReturnsOf(e) > 0 ? { collapsedReturns: collapsedReturnsOf(e) } : {}),
      ...(e.dotKills && Object.keys(e.dotKills).length > 0 ? { dotKills: { ...e.dotKills } } : {}),
    },
  };
}
