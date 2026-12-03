// 흡수 제안: 전투 승리 뒤 흡수 가능 여부와 특성 후보 (GDD 4장, 4-1). 시드 고정 가능(rng 를 받는다).

import { BALANCE } from '../../config/balance';
import { TRAITS, getTrait, isPlayerTrait } from '../../data/traits';
import { NORMAL_ELEMENT, SPECIAL_ELEMENT_IDS, elementName, isEnemyOnlyElement } from '../../data/elements';
import { fixParticles } from '../josa';
import type { EnemyDef, StatId, TraitDef } from '../../data/schema';
import type { CombatState } from '../combat/combat';
import type { SpecialGate } from '../enemyPool';
import { nextInt, type Rng } from '../rng';
import type { BuildState } from './build';

const AX = BALANCE.provisional.absorb;

/** 흡수 화면이 열린 이유 (화면 문구·런 로그용). C.125 (GDD 71장): 흡수 조건(우위 마무리·우위 체인3·첫 흡수 보장)을 없애 이기면 늘 'victory'.
 *  'story-objective'·'tutorial' 은 옛 세이브의 진행 중 흡수 화면 호환으로 남긴다 */
export type AbsorbReason = 'victory' | 'story-objective' | 'tutorial';

/** 전투 결과에서 흡수 화면 판정·화면 문구에 쓰는 부분 */
export type AbsorbInput = Pick<CombatState, 'status' | 'finisher' | 'chain3Count' | 'weakChain3Count'>;

export function absorbReasons(c: Pick<AbsorbInput, 'status'>): AbsorbReason[] {
  return c.status === 'won' ? ['victory'] : [];
}

/** 이긴 전투면 언제나 흡수할 수 있다 (C.125, GDD 71장: 흡수 조건 삭제). 런 로그 absorbable 은 그대로 남겨 이기면 늘 true */
export function canAbsorb(c: Pick<AbsorbInput, 'status'>): boolean {
  return c.status === 'won';
}

export interface AbsorbOffer {
  enemyId: string;
  /** 흡수한 적의 속성 (진화 히든 판정의 단계 속성 분포에 쌓인다) */
  element: string;
  /** 흡수하면 오르는 노력치 (적 데이터 ev, GDD 20-4) */
  ev: Partial<Record<StatId, number>>;
  elite: boolean;
  /** 적 강함(hpInAttacks, 바퀴 강화 포함): 리스크 상승량의 기준 */
  strength: number;
  /** 특성 후보(1~2개). 비어 있으면 얻을 특성이 없다(흡수 효과만) */
  candidates: string[];
  /** 흡수 조건을 채운 이유 (화면 문구용) */
  reasons: AbsorbReason[];
  /** 그 전투의 체인3 횟수와 마무리 일격 속성 (화면 문구용) */
  chain3Count: number;
  weakChain3Count: number;
  finisherElement: string | null;
  /** 다시 뽑기권으로 후보를 다시 뽑았나 (GDD 25-9, 흡수 1번에 1장) */
  rerolled?: boolean;
  /** 특수 속성(혈·독·허) 적이었다면 그 적의 등장 숨김이 풀린 까닭 (런 로그용, GDD 75장·9장). 부르는 쪽(원정)이 채운다 */
  specialGates?: SpecialGate[];
  /** 노력치 흡수·놓아주기만 (GDD 12-4 v6.048, C.441 — 초월자 전용 블록 몸): 특성 후보 없음, 흡수 갈래는 'stat' 만 */
  statOnly?: boolean;
  /** 적 전용 속성 적 (C.516 장치 — 지금 적 전용 속성 없음: 허무는 C.531 부터 흡수해야만 나오는 블록, GDD 8-2 v6.168): 블록으로 흡수할 수 없다 — 특성 후보 없음, 흡수 갈래는 'stat'(능력치만)·놓아주기만.
   *  화면은 둘 다·속성만 갈래를 흐리게 + 이유 한 줄 (statOnly 는 갈래를 숨긴다) */
  blockless?: boolean;
}

/** 허무 적 흡수 화면의 이유 한 줄 (GDD 8-3 v6.154): '허무는 블록으로 흡수할 수 없다'. 속성 이름은 속성 데이터, 행위 이름(포식·정화 흡수)은 종족 설정 absorbActionName — 엔진 거절 문구는 '흡수' */
export function blocklessReason(element: string, factionId = '*', actionName = '흡수'): string {
  return fixParticles(`${elementName(element, factionId)}은(는) 블록으로 ${actionName}할 수 없다`);
}

/** 이 흡수 화면에서 능력치만·놓아주기만 되는가 (초월자 전용 블록 몸 statOnly · 허무 적 blockless) */
export function statAbsorbOnly(offer: Pick<AbsorbOffer, 'statOnly' | 'blockless'>): boolean {
  return offer.statOnly === true || offer.blockless === true;
}

/** 특수 속성(혈·독·허무) 특성인가 */
export function isSpecialTrait(t: Pick<TraitDef, 'element'>): boolean {
  return SPECIAL_ELEMENT_IDS.includes(t.element);
}

/** 그 속성을 이미 가졌나 (GDD 94장 B, C.147): 노멀은 기본 블록(노멀 조·탄·교)을 늘 가진 것으로 보고, 다른 속성은 그 속성 특성(보스 특성 제외)을 하나라도 가졌으면.
 *  C.176(GDD 106장 1)부터 후보 거르기에는 쓰지 않는다 — 화면 문구(가진 속성 안내)용 */
export function ownsElement(build: Pick<BuildState, 'owned'>, element: string): boolean {
  return element === NORMAL_ELEMENT || build.owned.some((id) => {
    const t = getTrait(id);
    return !t.boss && t.element === element;
  });
}

/** 후보 풀 (C.176, GDD 106장 1 — C.147 의 '가진 속성 후보 빼기' 폐기): 그 적 속성(elements)의 보스 아닌 특성 전부. 이미 가진 특성도 나온다 —
 *  고르면 새 블록 없이 그 속성 강화 +1 만(chooseAbsorb). 화면은 가진 것 = 'n강 → n+1강', 안 가진 것 = '새 블록' */
function offerPool(elements: readonly string[]): TraitDef[] {
  // C.220 (GDD 126-1 수정 1 "특성은 블록으로 먹는거 아냐"): 흡수는 블록(skill)과 그 강화만 — 패시브·파츠는 후보에서 뺀다(이미 가진 것은 그대로)
  // 적 전용 속성 특성은 후보에 넣지 않는다 (C.516 장치 — 지금 적 전용 속성 없음, 허무·혈·독은 흡수해야만 나오는 블록 GDD 8-2 v6.168)
  return TRAITS.filter((t) => !t.boss && t.kind === 'skill' && elements.includes(t.element) && isPlayerTrait(t));
}

function pick<T>(rng: Rng, list: T[]): T {
  return list[nextInt(rng, list.length)]!;
}

/** 공격 skill 특성의 계열 (아니면 null) */
export function attackFamilyOf(id: string): string | null {
  const t = getTrait(id);
  return t.kind === 'skill' && t.role === 'attack' ? (t.family ?? null) : null;
}

/** 장착한 공격 특성의 계열 모음 (GDD 18-8 ③) */
export function equippedAttackFamilies(build: BuildState): Set<string> {
  const out = new Set<string>();
  for (const id of build.slots) {
    const f = id ? attackFamilyOf(id) : null;
    if (f) out.add(f);
  }
  return out;
}

/** 후보 만들기 (C.47 → C.125 GDD 70장): **그 적의 속성(elements) 특성에서만** 뽑는다 — 아직 없는 특성 중에서. 후보는 보스 특성이 아닌 특성에서 무작위(희귀 개체·희귀 특성은 C.213 에 삭제 — GDD 136장 1).
 *  그 속성 특성이 모자라면 후보 수를 줄인다(다른 속성으로 채우지 않는다). elements = 적 속성(보스는 속성 바뀜 기믹의 속성까지, offerElementsOf) */
/** extraCandidates: 원정 시너지·바퀴 변이의 흡수 후보 +n (GDD 25-5). bossTrait: 보스를 이긴 흡수 화면의 보스 특성 (GDD 25-3, 아직 없고 elements 안 속성이면 첫 후보로 확정).
 *  보스 특성(boss: true)은 그 밖의 후보에는 나오지 않는다 */
/** candidateMult: 기본 후보 수 배율 (포식자 둥지 사냥꾼 승리, C.124 GDD 65장) */
/** C.127 (GDD 75장): 특수 속성(혈·독·허) 특성 숨김(옛 49-7 ①)은 없앴다 — 숨김은 적 등장 쪽(enemyPool gateSpecialEnemies). 혈·독·허 적을 잡으면 그 속성 특성이 늘 후보 */
export function buildOffer(rng: Rng, enemy: EnemyDef, build: BuildState, combat: AbsorbInput, extraCandidates = 0, bossTrait: string | null = null, candidateMult = 1, elements: readonly string[] = [enemy.element]): AbsorbOffer {
  const elite = enemy.class === 'elite';
  // 106장 1: 가진 속성이어도 그 속성 조·탄·교 등이 평소처럼 후보로 — 가진 특성은 고르면 강화만. 보스 특성은 보스 보상이라 그대로(아직 없을 때만)
  // 허무 적(GDD 8-3 v6.154): 블록 흡수 없음 — 후보 0, 능력치만·놓아주기만
  const blockless = isEnemyOnlyElement(enemy.element);
  const pool = blockless ? [] : offerPool(elements);
  const candidates: string[] = [];
  const bossAdded = !blockless && bossTrait !== null && !build.owned.includes(bossTrait) && elements.includes(getTrait(bossTrait).element) && isPlayerTrait(getTrait(bossTrait));
  if (bossAdded) candidates.push(bossTrait);
  const own = pool.filter((t) => !candidates.includes(t.id));
  const want = (elite ? AX.candidatesElite : 1 + nextInt(rng, AX.candidatesNormalMax)) * candidateMult + extraCandidates + (bossAdded ? 1 : 0);
  while (candidates.length < want && own.length > 0) {
    const t = pick(rng, own);
    candidates.push(t.id);
    own.splice(own.indexOf(t), 1);
  }
  mixAttackFamilies(rng, candidates, pool, build);
  return {
    enemyId: enemy.id,
    element: enemy.element,
    ev: { ...enemy.ev },
    elite,
    strength: enemy.hpInAttacks,
    candidates,
    reasons: absorbReasons(combat),
    chain3Count: combat.chain3Count,
    weakChain3Count: combat.weakChain3Count,
    finisherElement: combat.finisher?.element ?? null,
    ...(blockless ? { blockless: true } : {}),
  };
}

/**
 * 다시 뽑기 (GDD 25-9 다시 뽑기권, C.60): 확정 후보(보스 특성)는 그대로 두고 나머지 후보를 같은 수만큼 새로 뽑는다.
 * 지금 후보와 겹치지 않게 뽑고(모자라면 겹침 허용), buildOffer 와 같이 그 적의 속성(elements) 특성에서만(C.125 GDD 70장 — 모자라면 줄인다)·공격 계열 섞임
 */
export function rerollCandidates(rng: Rng, offer: Pick<AbsorbOffer, 'candidates' | 'element'>, build: BuildState, bossTrait: string | null = null, elements: readonly string[] = [offer.element]): string[] {
  const fixed = offer.candidates.filter((id) => id === bossTrait || getTrait(id).boss === true);
  const want = offer.candidates.length - fixed.length;
  const usable = offerPool(elements);
  const free = usable.filter((t) => !fixed.includes(t.id));
  const unseen = free.filter((t) => !offer.candidates.includes(t.id));
  const enough = unseen.length >= want;
  const list = [...(enough ? unseen : free)];
  const out = [...fixed];
  for (let n = 0; n < want && list.length > 0; n++) {
    const t = pick(rng, list);
    out.push(t.id);
    list.splice(list.indexOf(t), 1);
  }
  // 공격 계열 섞임도 지금 후보와 겹치지 않는 특성에서 (속성 안 풀이 작아 옛 후보로 되돌아가지 않게)
  mixAttackFamilies(rng, out, enough ? usable.filter((t) => !offer.candidates.includes(t.id) || fixed.includes(t.id)) : usable, build);
  return out;
}

/**
 * 공격 계열 섞임 (GDD 18-8 ③, C.41, 임시): 한 원정에서 공격 계열이 1가지로만 보이던 문제(옛 데이터는 한 계통에 공격 특성이 0~1개였다)를 막는다.
 * 장착한 공격 특성의 계열이 attackFamilyGuarantee 가지 미만이면, 후보에 "장착하지 않은 계열의 공격 특성"이 없을 때 하나를 끼워 넣는다
 * (후보가 2개 이상이면 보스 특성이 아닌 마지막 후보를 바꾸고, 하나뿐이면 그것을 바꾼다). 첫 흡수(장착 skill 특성 없음)는 서로 다른 계열 공격 후보 2개를 낸다.
 * 맞는 특성이 없으면 아무것도 바꾸지 않는다. pool 은 그 적 속성의 아직 없는 특성(C.125 GDD 70장: 다른 속성 공격 특성을 끼워 넣지 않는다)이다.
 */
function mixAttackFamilies(rng: Rng, candidates: string[], pool: TraitDef[], build: BuildState): void {
  const equipped = equippedAttackFamilies(build);
  if (equipped.size >= AX.attackFamilyGuarantee) return;
  const isNewAttack = (id: string) => {
    const f = attackFamilyOf(id);
    return f !== null && !equipped.has(f);
  };
  const fresh = (): TraitDef[] => pool.filter((t) => !candidates.includes(t.id) && isNewAttack(t.id));
  if (!candidates.some(isNewAttack)) {
    const list = fresh();
    if (list.length > 0) {
      const t = pick(rng, list);
      const at = candidates.map((id, i) => ({ id, i })).filter((c) => !getTrait(c.id).boss).map((c) => c.i).pop();
      if (at === undefined) candidates.push(t.id);
      else candidates[at] = t.id;
    }
  }
  const firstAbsorb = !build.slots.some((id) => id && getTrait(id).kind === 'skill');
  if (firstAbsorb) {
    const have = new Set(candidates.map(attackFamilyOf).filter((f): f is string => f !== null));
    const list = fresh().filter((t) => !have.has(t.family!));
    if (have.size < 2 && list.length > 0) {
      const t = pick(rng, list);
      // 공격이 아닌 보스 아닌 후보가 있으면 그것을 바꾸고, 없으면 같은 계열이 겹친 뒤쪽 후보를 바꾸고(C.47: 둘째 후보가 다른 속성에서 같은 계열로 나올 수 있다), 그것도 없으면 후보가 1개일 때만 덧붙인다
      const rows = candidates.map((id, i) => ({ id, i, fam: attackFamilyOf(id), boss: getTrait(id).boss === true }));
      const nonAttack = rows.filter((c) => !c.boss && c.fam === null).map((c) => c.i).pop();
      const dup = rows.filter((c, k) => !c.boss && c.fam !== null && rows.slice(0, k).some((p) => p.fam === c.fam)).map((c) => c.i).pop();
      const at = nonAttack ?? dup;
      if (at !== undefined) candidates[at] = t.id;
      else if (candidates.length < 2) candidates.push(t.id);
    }
  }
}
