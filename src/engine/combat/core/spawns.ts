// 블록을 바에 넣기 — 생성·시작 블록·해방 블록·체인 보너스·콤보

import type { ChainBonus } from '../../../data/schema';
import type { Block } from '../tray';
import { evoOnSpawn, evoVoidOnly, evoOriginalFor, evoSpawnOriginal, evoNoSpawn, evoPrismElement } from '../evoUnique';
import type { CombatState } from './stateTypes';
import { BASIC_SKILL_ID, KIT_TRAIT_PREFIX, emit, isBasicBlockId, kitBlockOf, ticksOf } from './base';
import { kitRiskOf, kitStanceBlockOf, liberationActive, trayFull } from './status';
import { spawnIntervalOf } from './stats';
import { drawPhysFamily, drawSpawn, drawSpawnEvo, isOwnEntry, sourceOf, spawnTableOf } from './pool';
import { proc } from './damage';
import { addGauge } from './gauge';

/** 고유 블록 1개를 바로 놓는다 (전설 향전의 발톱): 초월자 = 전용 블록 하나, 진화체 = 고유 블록. 고유 블록이 없거나 바가 차 있으면 false */
export function spawnOwnBlock(s: CombatState): boolean {
  const p = s.params;
  if (s.tray.length >= p.trayCapacity) return false;
  if (p.kit) return grantExtraBlocks(s, 1) > 0;
  const own = spawnTableOf(p).entries.filter((e) => isOwnEntry(p, e)).sort((a, b) => b.chance - a.chance)[0];
  return !!own?.source && spawn(s, 'skill', own.source.id, own.family);
}

/** 끝없는 흐름의 고유 블록 1개: 고유(전용) 블록(spawnOwnBlock — 전설 향전의 발톱과 같은 길) / 그게 없으면 물리 고유 블록 · 1번 칸 장착 블록 / 그것도 없으면 평소 출현표(폭주 빼고). 만든 블록엔 flow 표시 */
export function spawnFlowBlock(s: CombatState): boolean {
  if (s.tray.length >= s.params.trayCapacity) return false;
  const p = s.params;
  const uid = s.nextUid;
  const fb = p.formBlock;
  let ok = spawnOwnBlock(s);
  if (!ok && !p.kit) {
    const own = p.skills[0];
    if (fb?.element === null) ok = spawn(s, 'skill', BASIC_SKILL_ID, fb.family ?? drawPhysFamily(s));
    else ok = !!own && spawn(s, 'skill', own.id, own.family ?? null);
  }
  if (!ok) ok = grantExtraBlocks(s, 1) > 0;
  const made = s.tray.find((b) => b.uid === uid);
  if (made) made.flow = true;
  return ok;
}

/** 연쇄: 체인 N 을 쓰면 다음 블록이 간격 × perChain × (N−1) 만큼 빨리 */
export function applyChainHaste(s: CombatState, chain: number): void {
  const h = s.params.abilityEffects.chainHaste;
  if (!h || chain < 2) return;
  s.spawnTimer = Math.max(1, s.spawnTimer - Math.round(ticksOf(s.params, spawnIntervalOf(s)) * h * (chain - 1)));
  proc(s, 'chainHaste');
}

export function spawn(s: CombatState, kind: Block['kind'], traitId: string | null, family: string | null = null): boolean {
  if (trayFull(s)) return false;
  const kit = s.params.kit;
  const kb0 = kind === 'skill' ? kitBlockOf(s.params, traitId) : undefined;
  if (kit && kb0) {
    // 초월자 전용 블록 (GDD 12-4 v6.048·v6.052): 해방 중이면 치환 블록(붕옥 → 프라고르, 경화수월 → 귀도), 레일 최대 개수(경화수월 2)를 넘으면 상한 없는 다른 블록(귀도)으로
    let kb = liberationActive(s) && kb0.releaseSwap ? kit.blocks.find((x) => x.id === kb0.releaseSwap) ?? kb0 : kb0;
    if (kb.maxOnRail !== undefined && s.tray.filter((x) => x.traitId === KIT_TRAIT_PREFIX + kb.id).length >= kb.maxOnRail) {
      const alt = kit.blocks.find((x) => x !== kb && !x.releaseOnly && !x.voidSlot && x.maxOnRail === undefined);
      if (!alt) return false;
      kb = alt;
    }
    s.tray.push({ uid: s.nextUid++, kind, traitId: KIT_TRAIT_PREFIX + kb.id, family: null, element: null, ...(kb.solo ? { solo: true } : {}) });
    emit(s, { kind: 'spawn', index: s.tray.length - 1, block: kind });
    if (s.evo) evoOnSpawn(s, s.tray[s.tray.length - 1]!);
    return true;
  }
  // 블록의 속성 (C.118, GDD 66장): 체인은 같은 계열 + 같은 속성끼리만. skill 블록은 그 특성(기본 블록은 물공 속성)의 속성, 나머지는 없음
  const src0 = kind === 'skill' ? sourceOf(s.params, traitId) : undefined;
  const element = kind === 'skill' ? ((src0?.prism ? evoPrismElement(s) : null) ?? src0?.element ?? null) : null; // 속성이 바뀌는 전용 블록(C.808) = 지금 속성
  // 오리지널 블록 (GDD 8-8 v6.160 ③, C.531): 이 진화체에서 그 속성 흡수 블록(허무 블록)은 진화체 특수 블록으로 바뀐다 — spawn = 대신 그 특수 블록, fixed = 고정 칸으로 이미 있어 안 생김
  const ob = kind === 'skill' && s.evo && !isBasicBlockId(traitId) ? evoOriginalFor(s.params, element) : null;
  if (ob) return ob.mode === 'spawn' ? evoSpawnOriginal(s, ob.special) : false;
  s.tray.push({ uid: s.nextUid++, kind, traitId, family, element });
  emit(s, { kind: 'spawn', index: s.tray.length - 1, block: kind });
  // 진화체 고유 능력 블록 생김 규칙 (GDD 8-7 1차, C.499)
  if (s.evo) evoOnSpawn(s, s.tray[s.tray.length - 1]!);
  return true;
}

/** 진화체 고유 능력이 블록을 놓는다 (특수 블록·잔상, C.499): 바가 차 있으면 null. front = 맨 앞(고정 특수 블록) */
export function placeEvoBlock(s: CombatState, b: Omit<Block, 'uid'>, front = false): Block | null {
  if (trayFull(s)) return null;
  const block: Block = { uid: s.nextUid++, ...b };
  if (front) {
    const at = s.tray.filter((x) => x.fixed).length;
    s.tray.splice(at, 0, block);
    emit(s, { kind: 'spawn', index: at, block: block.kind });
  } else {
    s.tray.push(block);
    emit(s, { kind: 'spawn', index: s.tray.length - 1, block: block.kind });
  }
  if (s.evo && !b.fixed) evoOnSpawn(s, block);
  return block;
}

/** 진화체 '블록 1개'(평소 출현표, 허 제외 — GDD 8-7 1차 백련): 물공 몫이면 물공 블록 */
export function spawnEvoDraw(s: CombatState): boolean {
  if (trayFull(s)) return false;
  const entries = spawnTableOf(s.params, liberationActive(s), kitRiskOf(s), kitStanceBlockOf(s)).entries.filter((e) => e.kind !== 'void');
  const total = entries.reduce((a, y) => a + y.chance, 0);
  if (entries.length === 0 || total <= 0) return false;
  const e = drawSpawnEvo(s, entries.map((x) => ({ ...x, chance: x.chance / total })));
  if (!e) return false;
  if (e.phys) return spawn(s, 'skill', BASIC_SKILL_ID, drawPhysFamily(s));
  return !!e.source && spawn(s, 'skill', e.source.id, e.family);
}

export function applyChainBonus(s: CombatState, bonus: ChainBonus): void {
  const p = s.params;
  // 옛 stagger(적 행동 지연)는 C.705 에 삭제 (사용자 2026-12-08 "없애")
  if (bonus.kind === 'reflect') {
    s.guard.reflect = Math.max(s.guard.reflect, bonus.value);
  } else {
    // 정화: 봉인 해제 + 해방 게이지 +value (C.118: SP → 저장 게이지, C.134: 저장 게이지 → 해방 게이지, GDD 83장)
    s.sealTicks = 0;
    addGauge(s, bonus.value);
  }
}

/** 블록 하나를 쓴 뒤 콤보 규칙을 갱신한다 (GDD 17-3): 쓴 것이 규칙의 계열·단계를 채우면 연속 +1, 아니면(다른 블록·모자란 체인) 0.
 *  연속이 repeat 에 닿으면 콤보 블록이 바 맨 오른쪽에 생긴다. family 가 null 이면 계열 체인이 아닌 블록(필살·공허·콤보·막기·회복·기본)이다 */
export function updateCombos(s: CombatState, family: string | null, chain: number): void {
  for (const rule of s.params.combos) {
    const hit = family !== null && family === rule.family && chain >= rule.minChain;
    const n = hit ? (s.comboStreaks[rule.id] ?? 0) + 1 : 0;
    s.comboStreaks[rule.id] = n;
    if (n >= rule.repeat && spawn(s, 'combo', rule.id)) {
      s.comboStreaks[rule.id] = 0;
      s.combosTriggered++;
      emit(s, { kind: 'combo', comboId: rule.id });
    }
  }
}

/** 출현표 뽑기 한 번 (블록 생성 타이머가 다 됐을 때 · 전투 시작 블록, GDD 84장 6번·7절 v6.295): 공허·물공·흡수 특성·기본 공격·고유 블록 몫 그대로 하나 */
export function spawnFromTable(s: CombatState): void {
  const p = s.params;
  if (evoNoSpawn(p)) return; // 진화체 '블록이 저절로 안 생김' (C.643 칼마 — 평타 n번마다 규칙으로만)
  const e = drawSpawnEvo(s, spawnTableOf(p, liberationActive(s), kitRiskOf(s), kitStanceBlockOf(s)).entries);
  if (e?.kind === 'void') spawn(s, 'void', null);
  else if (evoVoidOnly(p)) {
    // 진화체 '허 블록 말고는 저절로 안 생김' (GDD 8-7 1차 백련, C.499): 허가 아니면 이번 생성은 없다
  } else if (e?.phys) {
    // 물공 생성원 (GDD 49-11): 그 속성 물공 블록(기본 공격 블록) 1개, 계열은 종족 계열 표에서 고르게
    if (spawn(s, 'skill', BASIC_SKILL_ID, drawPhysFamily(s))) s.physSpawned = (s.physSpawned ?? 0) + 1;
  } else if (e?.source) spawn(s, 'skill', e.source.id, e.family);
}

/** 전투 시작 블록 (GDD 7절 v6.295, 사용자 2026-12-01 "전투 첫 시작하면, 블록 계산식 맞춰서 3개 주고 시작하고"): 출현표 평소 뽑기로 n개(폭주 몫 포함, 칸 수 상한)
 *  — 생성 타이머는 0부터(간격 하나 다 기다림). 각본(튜토리얼) 전투는 각본이 블록을 정한다 */
export function grantStartBlocks(s: CombatState): void {
  if (s.script) return;
  const n = s.params.startBlocks;
  for (let i = 0; i < n && s.tray.length < s.params.trayCapacity; i++) spawnFromTable(s);
  s.spawnTimer = ticksOf(s.params, spawnIntervalOf(s));
}

/** 해방 순간 지급 (GDD 95장 B2 C.166 후속·106장 4): 평소 출현표(공허 빼고)에서 n개를 바로 넣어 첫 블록까지 공백을 없앤다. 바가 차 있으면 맨 오른쪽 옛 블록을 밀어낸다.
 *  다음 생성은 해방 간격 한 번 뒤 */
export function grantLiberationBlocks(s: CombatState, n: number): void {
  if (s.script) return; // 각본 전투(GDD 241-B 1)는 난수 없이 — 해방 뒤 블록은 각본이 3개 놓는다
  if (evoVoidOnly(s.params) || evoNoSpawn(s.params)) return; // 진화체 '저절로 안 생김' (GDD 8-7 1차 백련, C.499 · C.643 칼마): 해방 순간 지급도 없음
  grantExtraBlocks(s, n, true);
  s.spawnTimer = ticksOf(s.params, spawnIntervalOf(s));
}

/** 블록 추가 생성 (GDD v6.055 7절): 능력으로 '블록 n개를 추가로 생성' — 평소 출현표(공허 빼고)에서 n개를 바로 넣는다. 타이머를 거치지 않으므로 상한(1초)과 무관, 생성 타이머는 그대로.
 *  push = 바가 차 있으면 맨 오른쪽 옛 블록을 밀어낸다(해방 순간 지급), 아니면 바가 차면 멈춘다. 넣은 개수를 돌려준다 */
export function grantExtraBlocks(s: CombatState, n: number, push = false): number {
  const entries = spawnTableOf(s.params, liberationActive(s), null, kitStanceBlockOf(s)).entries.filter((e) => e.source);
  if (entries.length === 0) return 0;
  const total = entries.reduce((a, y) => a + y.chance, 0);
  let made = 0;
  for (let k = 0; k < n; k++) {
    if (trayFull(s)) {
      if (!push) break;
      s.tray.splice(s.tray.length - 1, 1);
    }
    const e = drawSpawn(s, entries.map((x) => ({ ...x, chance: x.chance / total })));
    if (e?.source && spawn(s, 'skill', e.source.id, e.family)) made++;
  }
  return made;
}

// 진화체 고유 능력 장치가 쓰는 엔진 안쪽 동작 (GDD 8-7 1차, C.499 — evoUnique.ts 는 combat.ts 를 import 하지 않는다)
/** 그 속성·계열 블록 (GDD 8-7 1차 니에블라 '물·탄 블록 3개'): 흡수 생성원 중 맞는 것 → 없으면 기본 블록(내 속성이 맞을 때). 계열이 없으면 평소 출현표에서 고른 계열 */
export function evoSpawnMade(s: CombatState, element: string | null, family: string | null): boolean {
  const p = s.params;
  const want = element === 'self' ? p.playerElements[0] ?? null : element;
  const fam = family ?? spawnTableOf(p).entries.find((e) => e.kind === 'skill' && e.family)?.family ?? null;
  const own = p.skills.find((x) => x.role === 'attack' && (want === null || x.element === want) && (family === null || x.family === family));
  if (own) return spawn(s, 'skill', own.id, own.family ?? fam);
  if (want !== null && want !== (p.playerElements[0] ?? null)) return false;
  return spawn(s, 'skill', BASIC_SKILL_ID, fam);
}

/** 바에 있는 속성이 바뀌는 전용 블록(C.808 t-prism)을 지금 속성으로 맞춘다 — 같은 속성끼리라 서로 체인이 그대로 묶인다 */
export function syncPrismBlocks(s: CombatState): void {
  const el = evoPrismElement(s);
  if (!el) return;
  for (const b of s.tray) if (b.kind === 'skill' && sourceOf(s.params, b.traitId)?.prism) b.element = el;
}
