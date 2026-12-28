// 블록 생성표 — 어떤 블록이 몇 초마다 나오나, 뽑기

import { NORMAL_ELEMENT } from '../../../data/elements';
import { nextFloat } from '../../rng';
import { uniqueSpawnEntries } from '../legendUnique';
import { evoForcedUsed, evoSpawnRulesOf } from '../evoUnique';
import type { CombatKit, CombatKitBlock, CombatParams, CombatSkill, ComboRule, PoolEntry, SpawnEntry } from './paramTypes';
import type { CombatState } from './stateTypes';
import { BASIC_GUARD_ID, BASIC_HEAL_ID, BASIC_SKILL_ID, KIT_TRAIT_PREFIX, isBasicBlockId } from './base';

/** 쓴 블록이 진화체 고유 블록인가 (C.757 — 엔진 formBlock.ts isFormBlock 과 같은 규칙: 기본 블록 = 대상 속성 없음·같은 계열, 흡수 블록 = 같은 속성·계열, 계열 없는 블록은 속성만) */
export function isFormBlockUse(p: Pick<CombatParams, 'formBlock'>, id: string | null, family: string | null | undefined, element: string | null | undefined): boolean {
  const t = p.formBlock;
  if (!t) return false;
  const basic = isBasicBlockId(id) || element === NORMAL_ELEMENT; // 노멀 흡수 블록 = 기본 블록과 같은 것 (C.798 노멀 진화체 메인 칸 — formBlock.ts isFormBlock 과 같은 규칙)
  if (t.element === null) return basic && (t.family === null || family === t.family);
  if (basic || element !== t.element) return false;
  return !family || !t.family || family === t.family;
}

/** 물공 몸 보정이 켜졌나 (C.757, 마스터AW 결정 A ②): 물공 몸이고 진화체 고유 블록을 가졌을 때 — 노멀 물리(고유 블록 = 기본 공격 블록)는 늘, 그 밖은 같은 속성·계열 흡수 블록을 칸에 꼈을 때 */
export function physBodyOn(p: Pick<CombatParams, 'physBlock' | 'formBlock' | 'skills'>): boolean {
  if (!p.physBlock || !p.formBlock) return false;
  if (p.formBlock.element === null) return true;
  return p.skills.some((x) => x.role === 'attack' && isFormBlockUse(p, x.id, x.family, x.element));
}

/** 기본 블록 5종의 생성원 (GDD 44장): 공격(계열은 블록마다 풀이 정한다)·막기·회복. 막기·회복 세기 = 같은 역할 흡수 특성 기본값 × 비율 */
export function basicSources(p: CombatParams): CombatSkill[] {
  const bp = p.blockPool;
  // 물공 특수 블록 (GDD 49-1 2번): 기본 공격 블록 3계열 전부 = 그 속성 · 물리 분류 · 표의 피해 배율. 계열(체인)·막기·회복은 그대로
  // C.757 (GDD 8-7 v6.487): 물공 몸도 기본 공격 블록은 그대로 — 바뀌는 것은 진화체 고유 블록(formBlock) 하나의 이름·기술뿐(옛 '3계열 전부 물공 속성·위력')
  const attack: CombatSkill = { id: BASIC_SKILL_ID, element: null, category: 'mixed', family: null, role: 'attack', powerInAttacks: p.basicBlockPowerInAttacks, chainBonus: p.basicBlockChainBonus, powerMultiplier: p.basicAttackEnhance ?? 1 };
  return [
    attack,
    { id: BASIC_GUARD_ID, element: null, category: 'mixed', family: null, role: 'guard', powerInAttacks: bp.basicRoleBlocks.guard.powerInAttacks, chainBonus: { ...bp.basicRoleBlocks.guard.chainBonus }, powerMultiplier: bp.basicGuardRatio * (p.guardHealEnhance ?? 1) },
    { id: BASIC_HEAL_ID, element: null, category: 'mixed', family: null, role: 'heal', powerInAttacks: bp.basicRoleBlocks.heal.powerInAttacks, chainBonus: { ...bp.basicRoleBlocks.heal.chainBonus }, powerMultiplier: bp.basicHealRatio * (p.guardHealEnhance ?? 1) },
  ];
}

/** 블록 생성원: 장착 흡수 skill 특성들 + 기본 블록 5종(공격·막기·회복 생성원 3개) */
export function blockSources(p: CombatParams): CombatSkill[] {
  return [...p.skills, ...basicSources(p)];
}

/** 성향 특성 보정 곱 (GDD 44장 4번, 44-1): 기본 블록 가중 배율과 흡수 타이머 속도 배율 */
export function temperamentOf(p: CombatParams): { attack: number; guard: number; heal: number; absorbedSpawn: number } {
  const m = { attack: 1, guard: 1, heal: 1, absorbedSpawn: 1 };
  for (const d of p.dispositions) {
    const t = p.blockPool.temperament[d];
    if (!t) continue;
    m.attack *= t.attack ?? 1;
    m.guard *= t.guard ?? 1;
    m.heal *= t.heal ?? 1;
    m.absorbedSpawn *= t.absorbedSpawn ?? 1;
  }
  return m;
}

/** 노멀 블록이 나오는 자리의 계열 (GDD 7-6): 비어 있는 노멀 자리. 빌드를 거치지 않은 전투(각본·시험)는 종족 계열 전부 */
export function basicFamiliesOf(p: CombatParams): (string | null)[] {
  if (p.basicFamilies) return [...p.basicFamilies];
  const fams = Object.keys(p.families);
  return fams.length > 0 ? fams : [null];
}

/** 찬 칸 수에 따른 블록 하나의 간격(초) — 블록 가속·계열 겹침·성향 보정 전 */
export function filledSpawnSecondsOf(p: CombatParams): number {
  const n = p.filledSlots ?? p.skills.length;
  const t = p.blockPool.filledSpawnSeconds;
  return n <= 0 ? p.blockPool.basicSpawnSeconds : t[Math.min(n, t.length) - 1]!;
}

/**
 * 기본 블록 풀 (GDD 44장): 충전(뇌 특성)처럼 '노멀 블록 하나'를 뽑을 때 쓴다 (합 1). 지금 나오는 노멀 블록 — 흐린 자리마다 하나 + 노멀 진화체 메인 — 이 고르게.
 * 노멀 블록을 모두 덮은 몸·메인 100% 인 몸은 빈 목록(노멀 메인은 남는다)
 */
export function blockPoolOf(p: CombatParams): PoolEntry[] {
  const atk = basicSources(p)[0]!;
  const list: { source: CombatSkill; family: string | null }[] = [
    ...p.skills.filter((x) => x.role === 'attack' && x.element === NORMAL_ELEMENT).map((x) => ({ source: x, family: x.family ?? null })),
    ...(mainShareOf(spawnTableOf(p).entries) >= 1 - 1e-9 ? [] : basicFamiliesOf(p)).map((family) => ({ source: atk, family })), // 메인 100% 면 서브는 충전으로도 안 나온다
  ];
  return list.map((x) => ({ ...x, chance: 1 / list.length }));
}

/** 초당 블록 생성 기대치 (바가 차거나 봉인·막기 중이 아닐 때, 출현표 기준 — GDD 84장 6번): 흡수 특성 블록 합 / 기본 공격 블록 / 물공 블록 / 기본 막기·회복(고정 몫).
 *  absorbedShare = 공격 블록 중 끼운 블록(메인 포함) 몫. 비율 표·테스트용 */
export function spawnRatesOf(p: CombatParams): { absorbed: number; basic: number; absorbedShare: number; phys: number; role: number } {
  const t = spawnTableOf(p);
  const total = 1 / t.seconds;
  const r = { absorbed: 0, basic: 0, phys: 0, role: 0 };
  for (const e of t.entries) {
    if (e.kind !== 'skill' || !e.source) continue;
    const rate = e.chance * total;
    if (e.phys) r.phys += rate;
    else if (e.source.role !== 'attack') r.role += rate;
    else if (isBasicBlockId(e.source.id)) r.basic += rate;
    else r.absorbed += rate;
  }
  const atk = r.absorbed + r.basic + r.phys;
  return { ...r, absorbedShare: atk > 0 ? r.absorbed / atk : 0 };
}

/** 노멀 블록 하나를 뽑는다 (전투 난수). 나오는 노멀 블록이 없으면 평소 출현표(폭주 빼고)에서 */
export function drawBasic(s: CombatState, pool: PoolEntry[] = blockPoolOf(s.params)): PoolEntry | null {
  if (pool.length === 0) {
    const list = spawnTableOf(s.params).entries.filter((e) => e.source);
    const sum = list.reduce((a, e) => a + e.chance, 0);
    pool = list.map((e) => ({ source: e.source!, family: e.family, chance: e.chance / sum }));
  }
  let r = nextFloat(s.rng);
  for (const e of pool) {
    if (r < e.chance) return e;
    r -= e.chance;
  }
  return pool[pool.length - 1] ?? null;
}

/**
 * 블록 출현표 (GDD 7-6): **타이머 하나 + 확률표 한 장**. 메인이 있는 몸은 메인 몫을 먼저 떼고(mainBaseShareOf) 나머지를 지금 보이는 서브 칸이, 메인이 없는 몸은 보이는 칸끼리 나눈다.
 * 같은 계열 겹침(familySpawnSlowdown)·성향(absorbedSpawn)은 서브끼리의 몫에만 쓴다 — 메인은 무엇을 끼워도 줄지 않는다. 그 위에 메인 블록 확률 보너스 → 견성겸. 착용 불가·빈 블록 칸은 몫이 없다.
 * 공허 블록 (GDD 101장): 블록 하나가 생길 때 그 자리가 voidChanceOf 확률로 공허가 된다(나머지 칸은 × (1 − 공허 확률)) — 간격은 그대로, 쓸 블록만 준다.
 * 해방 중에도 이 표 그대로, 간격만 해방 생성 배율로 줄인다.
 * 돌려주는 seconds = 블록 하나가 나오는 평균 간격(초)
 */
export function spawnTableOf(p: CombatParams, releasing = false, kitRisk: number | null = null, stanceBlock: string | null = null): { seconds: number; entries: SpawnEntry[] } {
  if (p.kit) return kitSpawnTableOf(p, p.kit, releasing, kitRisk, stanceBlock);
  const atk = basicSources(p)[0]!;
  const absorbed = temperamentOf(p).absorbedSpawn;
  const cells: { source: CombatSkill; family: string | null; speed: number }[] = [
    ...p.skills.map((source) => ({ source, family: source.family ?? null, speed: absorbed })),
    ...basicFamiliesOf(p).map((family) => ({ source: atk, family, speed: 1 })),
  ];
  const subs = p.skills.filter((x) => !x.main);
  const weightOf = (c: (typeof cells)[number]): number => {
    const same = c.source !== atk && c.family ? subs.filter((x) => x.family === c.family).length : 1;
    return c.speed / (1 + p.familySpawnSlowdown * (same - 1));
  };
  const subSum = Math.max(1e-6, cells.reduce((a, c) => a + (c.source.main ? 0 : weightOf(c)), 0));
  const base = mainBaseShareOf(p, cells.length);
  const shareOf = (c: (typeof cells)[number]): number => (c.source.main ? base : ((1 - base) * weightOf(c)) / subSum);
  // 성향은 몫뿐 아니라 총 속도도 바꾼다: 칸 평균만큼 (계열 겹침은 속도에 안 쓴다)
  const speed = cells.reduce((a, c) => a + c.speed, 0) / Math.max(1, cells.length);
  const rate = speed * p.blockSpawnMultiplier / (filledSpawnSecondsOf(p) * Math.max(0.1, 1 - (p.blockPool.freedRoleShare ?? 0))); // 막기·회복이 블록에서 빠진 몫을 돌려준다 (GDD 105장)
  const v = Math.max(0, voidChanceOf(p));
  const entries: SpawnEntry[] = cells.map((c) => ({ kind: 'skill', source: c.source, family: c.family, chance: shareOf(c) * (1 - v) }));
  if (v > 0) entries.push({ kind: 'void', source: null, family: null, chance: v });
  const natural = mainShareOf(entries);
  const cap = Math.max(natural, p.blockPool.mainShareMax);
  const boosted = uniqueSpawnEntries(p, moveToMain(entries, p.mainBlockShareBonus ?? 0, p.blockPool.mainShareMax), (e) => isOwnEntry(p, e)); // 고유 블록 몫 (전설 견성겸)
  return { seconds: 1 / rate, entries: mainShareOf(boosted) > cap ? setMainShare(boosted, cap) : boosted };
}

/** 옵션을 더하기 전 메인 블록 몫 (GDD 7-6): 서브 한 칸 몫 = (1 − 메인 몫) ÷ 끼울 수 있는 서브 칸 수. 빈 블록으로 막은 칸의 몫은 모두 메인으로 간다. 메인이 없으면 0.
 *  노멀 진화체(메인 = 노멀 블록)는 메인 몫이 따로다. 빌드를 거치지 않은 전투(subSeats 없음)는 보이는 서브 칸 수를 쓴다 */
function mainBaseShareOf(p: CombatParams, cells: number): number {
  const main = p.skills.find((x) => x.main);
  if (!main) return 0;
  const visible = cells - 1;
  if (visible <= 0) return 1;
  const own = main.element === NORMAL_ELEMENT ? p.blockPool.mainShareNormal : p.blockPool.mainShare;
  return 1 - ((1 - own) * visible) / Math.max(visible, p.subSeats ?? visible);
}

/** 폭주를 뺀 블록 가운데 메인 블록 몫 (메인이 없으면 0) */
export function mainShareOf(entries: readonly SpawnEntry[]): number {
  const blocks = entries.filter((e) => e.kind === 'skill');
  const sum = blocks.reduce((a, e) => a + e.chance, 0);
  return sum > 0 ? blocks.reduce((a, e) => a + (e.source?.main ? e.chance : 0), 0) / sum : 0;
}

/** 고른 블록들의 몫 합을 share(폭주 뺀 블록 중)로 맞춘다 — 고른 쪽·나머지 모두 지금 비율대로, 폭주 몫은 그대로 */
function setShare(entries: SpawnEntry[], picked: (e: SpawnEntry) => boolean, share: number): SpawnEntry[] {
  const total = (own: boolean) => entries.reduce((a, e) => a + (e.kind === 'skill' && picked(e) === own ? e.chance : 0), 0);
  const mine = total(true), rest = total(false);
  if (mine <= 0 || rest <= 0) return entries;
  const all = mine + rest;
  return entries.map((e) => (e.kind !== 'skill' ? e : { ...e, chance: e.chance * (picked(e) ? (share * all) / mine : ((1 - share) * all) / rest) }));
}
const setMainShare = (entries: SpawnEntry[], share: number): SpawnEntry[] => setShare(entries, (e) => !!e.source?.main, share);

/** 메인 블록 확률 +bonus (GDD 7-6 — 코등이·각인석·장신구): 다른 칸 몫에서 비율대로 떼어 메인 블록에만 준다, 상한까지. 메인이 없으면 효과 없음 (사용자 2026-12-24 "장착블록이 아니라 메인 블록 확률을 유도한거였어 난.") */
function moveToMain(entries: SpawnEntry[], bonus: number, max: number): SpawnEntry[] {
  const now = mainShareOf(entries);
  return bonus > 0 && now > 0 ? setMainShare(entries, Math.min(Math.max(now, max), now + bonus)) : entries;
}

/** 출현표 칸이 진화체 고유 블록인가 */
export const isOwnEntry = (p: CombatParams, e: SpawnEntry): boolean => e.source !== null && isFormBlockUse(p, e.source.id, e.family, e.source.element);

/** 이 몸에 고유 블록이 있나 (진화체 고유 블록 · 초월자 전용 블록) — 고유 블록 효과 설명용 */
export const hasOwnBlock = (p: CombatParams): boolean => !!p.kit || spawnTableOf(p).entries.some((e) => isOwnEntry(p, e));

/** 초월자 전용 블록 출현표 (GDD 12-4 v6.048, C.441 → v6.052 C.443): 일반 블록(기본·흡수·물공)이 없고 전용 블록만. 간격 = 흡수 0칸 몸의 기본 간격(같은 가속 보정).
 *  해방 밖 = releaseOnly·voidSlot 아닌 블록끼리 weight 로 나눔, 해방 중 = releaseSwap 가 없는 블록(바뀌어 사라지는 블록 빼고 releaseOnly 포함)끼리.
 *  voidSlot 블록(붕옥)이 있으면 폭주 블록 자리를 그 블록이 받는다: 확률 = 고정 기본 몫 base + 폭주 블록 공식 × voidScale(C.489), 게이지(kitRisk)가 가득이면 0, 해방 중엔 없음(바뀐 블록이 weight 로 나옴).
 *  voidSlot 블록이 없으면 허 몫 그대로 */
function kitSpawnTableOf(p: CombatParams, kit: CombatKit, releasing: boolean, kitRisk: number | null, stanceBlock: string | null): { seconds: number; entries: SpawnEntry[] } {
  const seconds = spawnTableOf({ ...p, kit: null, skills: [], basicFamilies: undefined, filledSlots: 0, physBlock: null }).seconds;
  // 자세 모드 (GDD 12-4 천년혈전, C.460): 지금 자세의 블록만, 공허 블록 없음 (리스크 패널티 없음)
  if (kit.stance) {
    const id = stanceBlock ?? kit.stance.stances[0]!.block;
    const b = kit.blocks.find((x) => x.id === id);
    return { seconds, entries: b ? [{ kind: 'skill', source: kitSkillOf(p, b), family: null, chance: 1 }] : [] };
  }
  const slots = kit.blocks.filter((b) => b.voidSlot).sort((a, b) => a.voidSlot!.order - b.voidSlot!.order);
  const picks = releasing
    ? kit.blocks.filter((b) => !b.releaseSwap && !b.voidSlot)
    : kit.blocks.filter((b) => !b.releaseOnly && !b.voidSlot);
  const total = Math.max(1e-6, picks.reduce((a, b) => a + b.weight, 0));
  const full = kitRisk !== null && !!kit.riskRelease && kitRisk >= kit.riskRelease.limit;
  const base = Math.max(0, voidChanceOf(p));
  const entries: SpawnEntry[] = [];
  let rest = 1;
  // 게이지 소모형(GDD 12-4 v6.069 이치고): 전용 블록만 — 공허 블록 없음(게이지가 오르지 않는다)
  if (!slots.length && base > 0 && !kit.riskDrain) {
    entries.push({ kind: 'void', source: null, family: null, chance: base });
    rest = 1 - base;
  }
  // 허 공식 몫 블록마다 따로 굴림 (v6.066): 앞 블록이 안 걸린 몫(rest) × 이 블록 확률. 해방 중엔 없음, 게이지를 올리는 블록은 게이지 가득이면 없음
  for (const b of slots) {
    // 확률 = 고정 기본 몫 base + 폭주 블록 공식 × voidScale (C.489 GDD v6.121 — 공식만이면 기본 2%라 거의 안 나옴)
    const v = releasing || (full && b.voidSlot!.riskGain) ? 0 : Math.min(1, (b.voidSlot!.base ?? 0) + base * b.voidSlot!.voidScale);
    if (v <= 0) continue;
    entries.push({ kind: 'skill', source: kitSkillOf(p, b), family: null, chance: rest * v });
    rest *= 1 - v;
  }
  for (const b of picks) entries.push({ kind: 'skill', source: kitSkillOf(p, b), family: null, chance: (b.weight / total) * rest });
  const at = (e: SpawnEntry): number => (e.source ? kit.blocks.findIndex((b) => KIT_TRAIT_PREFIX + b.id === e.source!.id) : -1);
  entries.sort((x, y) => at(x) - at(y)); // 데이터 순서로 (뽑기 확률은 순서와 무관)
  return { seconds, entries };
}

/** 전용 블록의 생성원 모양 (출현표·화면 공용 — 피해는 kitDamageOf 가 따로 계산) */
export function kitSkillOf(p: CombatParams, b: CombatKitBlock): CombatSkill {
  return { id: KIT_TRAIT_PREFIX + b.id, element: null, category: 'mixed', family: null, role: 'attack', powerInAttacks: b.power, chainBonus: p.basicBlockChainBonus, powerMultiplier: b.mult };
}

/** 출현표에서 하나를 뽑는다 (전투 난수) */
export function drawSpawn(s: CombatState, entries: readonly SpawnEntry[]): SpawnEntry | null {
  let r = nextFloat(s.rng);
  for (const e of entries) {
    if (r < e.chance) return e;
    r -= e.chance;
  }
  return entries.filter((e) => e.chance > 0).at(-1) ?? null; // 반올림으로 끝까지 온 때 — 0% 블록(메인 100% 의 서브)은 고르지 않는다
}

/** 출현표 항목의 블록 속성: 물공 = 내 속성, 생성원 = 그 속성(기본 블록은 내 속성) */
function spawnEntryElement(p: CombatParams, e: SpawnEntry): string | null {
  if (e.kind === 'void') return 'void';
  if (e.phys || isBasicBlockId(e.source?.id)) return e.source?.element ?? p.playerElements[0] ?? NORMAL_ELEMENT;
  return e.source?.element ?? null;
}

/**
 * 진화체 고유 능력 출현표 손질 (GDD 8-7 2차, C.515) 뒤 뽑기 — 고유 능력이 없으면 그대로 drawSpawn.
 * ① 다음 블록 강제(비보라 forceNext): 그 속성 항목만(공허 제외)으로 뽑고 대기 −1 (그 속성 생성원이 없으면 평소대로, 대기 그대로)
 * ② 저절로 안 생기는 속성(추파카브라 spawnExclude): 그 항목을 빼고 남은 몫 그대로 — 그 몫이 뽑히면 이번엔 안 생김(다른 블록 몫은 평소대로)
 * ③ 자기 블록 확률 +p(브라사 selfBlock·selfSpawn): 다른 스킬 블록 몫에서 bonus 만큼 자기 블록 몫으로 옮긴다(공허 몫 그대로)
 */
export function drawSpawnEvo(s: CombatState, entries: readonly SpawnEntry[]): SpawnEntry | null {
  if (!s.params.evo || !s.evo) return drawSpawn(s, entries);
  const p = s.params;
  const rule = evoSpawnRulesOf(s);
  if (rule.forced) {
    const only = entries.filter((e) => e.kind === 'skill' && spawnEntryElement(p, e) === rule.forced);
    const sum = only.reduce((a, e) => a + e.chance, 0);
    if (only.length > 0 && sum > 0) {
      const e = drawSpawn(s, only.map((x) => ({ ...x, chance: x.chance / sum })));
      if (e) evoForcedUsed(s);
      return e;
    }
  }
  let list = entries.map((e) => ({ ...e }));
  // ④ 오리지널 블록으로 바뀐 속성(공화 낙화 블록 originalBlock fixed, C.531): 그 흡수 블록 항목을 빼고 그 몫을 남은 스킬 블록에 비율대로 — 남은 스킬 블록이 없으면 그 몫은 이번엔 안 생김
  if (rule.drop) {
    const isDrop = (e: SpawnEntry) => e.kind === 'skill' && !e.phys && !isBasicBlockId(e.source?.id) && spawnEntryElement(p, e) === rule.drop;
    const gone = list.filter(isDrop).reduce((a, e) => a + e.chance, 0);
    const rest = list.filter((e) => e.kind === 'skill' && !isDrop(e)).reduce((a, e) => a + e.chance, 0);
    if (gone > 0) list = rest > 0
      ? list.filter((e) => !isDrop(e)).map((e) => (e.kind === 'skill' ? { ...e, chance: e.chance * (rest + gone) / rest } : e))
      : list.map((e) => (isDrop(e) ? { ...e, kind: 'void' as const, source: null, excluded: true } : e));
  }
  if (rule.exclude.length > 0) list = list.map((e) => (e.kind === 'skill' && rule.exclude.includes(spawnEntryElement(p, e) ?? '') ? { ...e, kind: 'void' as const, source: null, chance: e.chance, excluded: true } : e));
  if (rule.self) {
    const isSelf = (e: SpawnEntry & { excluded?: boolean }) => e.kind === 'skill' && !e.excluded && e.family === rule.self!.family && spawnEntryElement(p, e) === rule.self!.element;
    const mine = list.filter(isSelf).reduce((a, e) => a + e.chance, 0);
    const other = list.filter((e) => e.kind === 'skill' && !(e as { excluded?: boolean }).excluded && !isSelf(e)).reduce((a, e) => a + e.chance, 0);
    const move = Math.min(other, rule.self.bonus);
    if (mine > 0 && move > 0) list = list.map((e) => (isSelf(e) ? { ...e, chance: e.chance * (mine + move) / mine } : e.kind === 'skill' && !(e as { excluded?: boolean }).excluded ? { ...e, chance: e.chance * (other - move) / other } : e));
  }
  // ⑤ 속성 블록 출현 가중 (C.643 아르코이리스 주속성 ×(1 + 값)): 그 속성 스킬 블록 몫을 늘리고 전체를 다시 1 로 (공허 몫 그대로)
  const wkeys = Object.keys(rule.weight).filter((k) => rule.weight[k]! !== 0);
  if (wkeys.length > 0) {
    const skillSum = list.filter((e) => e.kind === 'skill' && !(e as { excluded?: boolean }).excluded).reduce((a, e) => a + e.chance, 0);
    const scaled = list.map((e) => (e.kind === 'skill' && !(e as { excluded?: boolean }).excluded ? { ...e, chance: e.chance * Math.max(0, 1 + (rule.weight[spawnEntryElement(p, e) ?? ''] ?? 0)) } : e));
    const newSum = scaled.filter((e) => e.kind === 'skill' && !(e as { excluded?: boolean }).excluded).reduce((a, e) => a + e.chance, 0);
    if (newSum > 0) list = scaled.map((e) => (e.kind === 'skill' && !(e as { excluded?: boolean }).excluded ? { ...e, chance: e.chance * skillSum / newSum } : e));
  }
  const e = drawSpawn(s, list) as (SpawnEntry & { excluded?: boolean }) | null;
  return e?.excluded ? null : e;
}

/** 물공 블록의 계열: 종족 계열 표에서 하나를 고르게 뽑는다 (계열 표가 없으면 계열 없음) */
export function drawPhysFamily(s: CombatState): string | null {
  const fams = Object.keys(s.params.families);
  if (fams.length === 0) return null;
  return fams[Math.min(fams.length - 1, Math.floor(nextFloat(s.rng) * fams.length))] ?? null;
}

export function comboOf(p: CombatParams, id: string | null): ComboRule | undefined {
  return p.combos.find((c) => c.id === id);
}

export function sourceOf(p: CombatParams, traitId: string | null): CombatSkill | undefined {
  return blockSources(p).find((x) => x.id === traitId);
}

/** 블록 하나가 공허 블록으로 바뀔 확률 (GDD 101장): 기본 몫 + 리스크 게이지·환경·바퀴·돌파 가산 (상한 있음, C.513 컨디션 가산 폐기). 가산은 전투 시작 때 원정 리스크로 정한다(riskBonus) */
export function voidChanceOf(p: CombatParams): number {
  return Math.min(p.voidChanceMax, (p.voidChance + p.voidChanceBonus) * (p.unique?.voidMult ?? 1));
}
