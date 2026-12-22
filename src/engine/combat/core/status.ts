// 지금 할 수 있나 판정 — 해방·키트·자세·연출 정지·막기·아이템 (상태를 바꾸지 않는다)

import { hasSpecialActions } from '../../../data/enemies';
import type { EnemyDef, EnemyPattern } from '../../../data/schema';
import type { Block } from '../tray';
import { evoChainCapOf, evoSpecialOf } from '../evoUnique';
import type { CombatParams, CombatStance } from './paramTypes';
import type { CombatInput, CombatState } from './stateTypes';
import { KIT_TRAIT_PREFIX, LIBERATION_GAUGE_MAX } from './base';

/** 회피 치명 버프가 켜져 있는가 (화면: 버프 칩) */
export function kitEvadeBuffOn(s: Pick<CombatState, 'params' | 'kit' | 'tick'>): boolean {
  return !!s.params.kit?.evadeBuff && !!s.kit && s.tick <= s.kit.evadeBuffUntil;
}

/** 회피 치명 버프 남은 초 (없으면 0) */
export function kitEvadeBuffSecondsLeft(s: Pick<CombatState, 'params' | 'kit' | 'tick'>): number {
  if (!kitEvadeBuffOn(s)) return 0;
  return (s.kit!.evadeBuffUntil - s.tick) * s.params.tickSeconds;
}

/** 해방 중이라 기본 장치(회피·되살아나기·스택)가 꺼져 있는가 (GDD 12-4 v6.052 융합 중 — kit.releaseBare) */
export function kitBare(s: Pick<CombatState, 'params' | 'liberation'>): boolean {
  return !!s.params.kit?.releaseBare && liberationActive(s as CombatState);
}

/** 지금 게이지 값 (게이지 모드 해방 kit 만 — 붕옥 감응도, 아니면 null) */
export function kitRiskOf(s: Pick<CombatState, 'params' | 'kit'>): number | null {
  return (s.params.kit?.riskRelease || s.params.kit?.riskDrain) && s.kit ? s.kit.risk : null;
}

/** 게이지 소모형이 수련 게이지로 바뀌었는가 (GDD 12-4 v6.069 — 호로화 0 → 무월수련). 화면: 게이지 칩 이름·값 */
export function kitMasteryOn(s: Pick<CombatState, 'params' | 'kit'>): boolean {
  return !!s.params.kit?.riskDrain && !!s.params.kit.mastery && !!s.kit && s.kit.risk <= 0;
}

/** 두 번째 해방(무월) 중인가 (GDD 12-4 v6.069) */
export function kitSecondOn(s: Pick<CombatState, 'params' | 'kit'>): boolean {
  return !!s.params.kit?.mastery && !!s.kit?.second;
}

/** 다음 해방이 두 번째 해방(무월)인가: 수련 게이지 모드면 (가득 여부와 상관없이 — 버튼 이름) */
export function kitNextReleaseIsSecond(s: Pick<CombatState, 'params' | 'kit'>): boolean {
  return kitMasteryOn(s) || kitSecondOn(s);
}

export function maxChain(p: CombatParams): number {
  const top = p.chainMultipliers.length;
  return Math.max(1, Math.min(top, Math.floor(p.maxChain ?? top)));
}

/** 지금 체인 상한 (C.514): 기본 maxChain, 진화체 고유 능력 chainExtend 가 있으면 그 값(해방 중 값 포함 — 현음 4·만해 5). 바 묶음·사용·봇·화면이 다 이것을 쓴다 */
export function chainCapOf(s: Pick<CombatState, 'params' | 'liberation'>): number {
  const base = maxChain(s.params);
  return s.params.evo ? evoChainCapOf(s, base) : base;
}

/** 지금 스택이 줄이는 생성 주기(초) (영창 — 스택 1당 cutPerStack, 최대 maxCut) */
export function kitSpawnCutOf(s: Pick<CombatState, 'params' | 'kit'>): number {
  const st = s.params.kit?.blocks.find((b) => b.stack)?.stack;
  if (!st || !s.kit) return 0;
  return Math.min(st.maxCut, st.cutPerStack * s.kit.stack);
}

/** 반격 창이 열려 있는가 (화면: 반격 블록 테두리 발광) */
export function kitCounterOpen(s: Pick<CombatState, 'kit' | 'tick'>): boolean {
  return !!s.kit && s.tick <= s.kit.counterUntil;
}

/** 해방 중인가 */
export function liberationActive(s: CombatState): boolean {
  return s.liberation.ticksLeft > 0;
}

/** 지금 해방할 수 있는가: 켜짐 + 게이지 가득 + 해방 중이 아님 (한 전투에 여러 번) */
/** 각본 전투 (GDD 123장 5): 지금 단계가 이 입력을 받지 않으면 그 버튼은 잠긴 모습(흐림) — 해방·소모품·장비가 '준비됨'으로 빛나지 않게 */
function scriptLocked(s: CombatState, type: CombatInput['type']): boolean {
  return !!s.script && !s.script.allow.includes(type);
}

export function canLiberate(s: CombatState): boolean {
  if (s.status !== 'playing' || scriptLocked(s, 'liberate') || !s.params.liberationEnabled || liberationActive(s)) return false;
  // 게이지 모드 해방 (GDD 12-4 v6.052 붕옥 융합): 해방 게이지 대신 붕옥 감응도가 문턱 이상이면 언제든
  const rr = s.params.kit?.riskRelease;
  if (rr) return (kitRiskOf(s) ?? 0) >= rr.minRisk;
  // 자세 모드 (GDD 12-4 천년혈전, C.460): 지금 자세 스택이 releaseAt 이상이면 그 자세의 만해 (해방 게이지 없음)
  const sk = s.params.kit?.stance;
  if (sk) return !!s.kit && (s.kit.stanceStacks[s.kit.stance] ?? 0) >= sk.releaseAt;
  // 게이지 소모형 (GDD 12-4 v6.069): 게이지 0 이면 해방 게이지 대신 수련 게이지가 가득일 때 두 번째 해방(무월)
  const ms = s.params.kit?.mastery;
  if (s.params.kit?.riskDrain && s.kit && s.kit.risk <= 0) return !!ms && s.kit.mastery >= ms.full;
  return s.liberation.gauge >= LIBERATION_GAUGE_MAX;
}

/** 해방을 처음 쓴 시각(초), 안 썼으면 null (런 로그) */
export function liberationUsedAt(s: CombatState): number | null {
  return s.liberation.usedAtTick === null ? null : Math.round(s.liberation.usedAtTick * s.params.tickSeconds * 10) / 10;
}

/** 고유 효과(레스렉시온/만해)가 지금 켜져 있는가 */
export function uniqueActive(s: CombatState): boolean {
  return s.params.liberationUnique && liberationActive(s);
}

/** 일반 적 강공격 (GDD 7-10 v6.614, C.901): 특수 행동이 없는 일반 적(class normal)에 패턴 종류별 강공격을 붙인 사본. 한 방 = 그 적 일반 공격(바퀴 강화가 든 값) × heavyPerAttack — 엔진 강공격 처리 그대로 */
export function withNormalHeavy(def: EnemyDef, table: CombatParams['normalHeavy']): EnemyDef {
  if (!table || def.class !== 'normal' || def.testOnly || hasSpecialActions(def.pattern)) return def;
  const kind = def.pattern?.kind ?? 'basic';
  if (kind !== 'basic' && kind !== 'swift' && kind !== 'sturdy') return def;
  const h = table[kind];
  if (!h) return def;
  const heavy = { everySeconds: h.everySeconds, castSeconds: h.castSeconds, heavyInAttacks: def.attackInAttacks * h.heavyPerAttack, keepAttackTimer: true, provisional: true };
  const pattern: EnemyPattern = def.pattern && 'attackSeconds' in def.pattern ? { kind: kind as 'swift' | 'sturdy', attackSeconds: def.pattern.attackSeconds, ...heavy } : { kind: 'basic', ...heavy };
  return { ...def, pattern };
}

/** 바가 찼나: 예약해 둔 '써도 바에 남는' 블록(고정 특수 블록 · 천쇄참월 불 켜기)이 돌아올 자리까지 센다 — 안 세면 돌아올 때 칸 수를 넘는다 */
export function trayFull(s: CombatState): boolean {
  let back = 0;
  if (s.useQueue?.length) {
    const st = stanceOf(s);
    const lantern = st?.lanterns && liberationActive(s) ? KIT_TRAIT_PREFIX + st.block : null;
    for (const q of s.useQueue) for (const b of q.blocks) if (evoSpecialOf(s.params, b.traitId)?.keep || (lantern !== null && b.traitId === lantern)) back++;
  }
  return s.tray.length + back >= s.params.trayCapacity;
}

/** 이 블록이 봉인돼 있나 (보스 기믹) */
export function blockSealed(b: Block | undefined): boolean {
  return !!b && (b.sealTicks ?? 0) > 0;
}

/** 막기를 지금 누를 수 있는가 (GDD 105장 수정 v5.233): 게이지가 다 찼고 막기 중이 아니면(공허 경직 중에도 된다) */
export function canGuard(s: CombatState): boolean {
  return s.status === 'playing' && !scriptLocked(s, 'guard') && s.guardGauge >= 1 && s.guard.ticks <= 0;
}

/** 소모품을 지금 쓸 수 있는가 (GDD 105장 수정 3·108장 3번): 칸에 든 전투용 소모품이 있고, 이 전투에서 안 썼고, 공격 불가(막기·경직) 중이 아니고,
 *  회복 소모품은 회복 잠김(폭주, noHealSpawn)이 아닐 때. 보관 개수는 부르는 쪽(화면·원정)이 확인해 battleItem 을 비운다 */
export function canUseItem(s: CombatState): boolean {
  const it = s.params.battleItem;
  if (s.status !== 'playing' || !it || (s.itemUses ?? (s.itemUsed ? 1 : 0)) >= itemUsesMaxOf(s.params) || halted(s) || scriptLocked(s, 'item')) return false;
  return !(it.effect === 'heal' && (s.params.noHealSpawn || s.player.hp >= s.player.maxHp)); // 체력이 가득이면 회복약을 못 쓴다 — 약과 모험당 횟수만 사라졌다
}

/** 이 전투에서 소모품을 쓸 수 있는 횟수 (C.650): battleItemUses(부르는 쪽) 또는 1 + 회복 소모품이면 회복력 공통 특성 추가 수 */
export function itemUsesMaxOf(p: Pick<CombatParams, 'battleItem' | 'battleItemUses' | 'petTraits'>): number {
  if (p.battleItemUses !== undefined) return Math.max(0, p.battleItemUses);
  return 1 + (p.battleItem?.effect === 'heal' ? p.petTraits?.healItems ?? 0 : 0);
}

/** 장비 발동을 지금 쓸 수 있는가 (GDD 105장 수정 4): 발동 장비가 있고 쿨다운이 끝났고 공격 불가 중이 아닐 때 */
export function canUseGear(s: CombatState): boolean {
  return s.status === 'playing' && !scriptLocked(s, 'gear') && !!s.params.activeGear && s.gearCooldown <= 0 && !halted(s);
}

// ── 자세 모드 (GDD 12-4 이치고 천년혈전, C.460). 엔진은 장치(stance·speedPerStack·powerPerStack·clones·fixed·hold·draw·parry·lanterns)만 본다 — 초월자·자세 id 분기 없음 ──

/** 지금 자세 (자세 모드가 아니면 null) */
export function stanceOf(s: Pick<CombatState, 'params' | 'kit'>): CombatStance | null {
  const sk = s.params.kit?.stance;
  return sk && s.kit ? sk.stances[s.kit.stance] ?? null : null;
}

/** 지금 자세의 블록 id (출현표) */
export function kitStanceBlockOf(s: Pick<CombatState, 'params' | 'kit'>): string | null {
  return stanceOf(s)?.block ?? null;
}

/** 자세 스택 (i 없으면 지금 자세) */
export function kitStanceStackOf(s: Pick<CombatState, 'params' | 'kit'>, i?: number): number {
  if (!s.params.kit?.stance || !s.kit) return 0;
  return s.kit.stanceStacks[i ?? s.kit.stance] ?? 0;
}

/** 자세 만해 중인가 (지속 시간 없는 해방 + 자세 모드) */
export function stanceReleaseOn(s: CombatState): boolean {
  return !!s.params.kit?.stance && liberationActive(s) && s.liberation.endless === true;
}

/** [자세]를 지금 누를 수 있는가: 자세 모드 · 만해 중 아님 · 재사용 대기 끝 */
export function canSwitchStance(s: CombatState): boolean {
  return !!s.params.kit?.stance && !!s.kit && s.status === 'playing' && !scriptLocked(s, 'stance') && !liberationActive(s) && s.tick >= s.kit.stanceReadyAt;
}

/** [자세] 남은 대기 초 (0 = 누를 수 있음) */
export function stanceSwitchWaitOf(s: CombatState): number {
  if (!s.kit || !s.params.kit?.stance) return 0;
  return Math.max(0, (s.kit.stanceReadyAt - s.tick) * s.params.tickSeconds);
}

/** 소도 스택 공격속도 (지금 자세 스택만) */
export function stanceSpeedBonusOf(s: CombatState): number {
  const st = stanceOf(s);
  return st?.speedPerStack ? st.speedPerStack * kitStanceStackOf(s) : 0;
}

/** 고정 평타 간격 (대도 1초 · 만해 중 0.8초). 없으면 null */
export function stanceFixedSecondsOf(s: CombatState): number | null {
  const fx = stanceOf(s)?.fixed;
  if (!fx) return null;
  return liberationActive(s) ? fx.releaseAttackSeconds : fx.attackSeconds;
}

/** 대도 유지 보너스 (1초마다 +perSecond, 최대 max — 자세를 바꾸면 0) */
export function stanceHoldBonusOf(s: Pick<CombatState, 'params' | 'kit'>): number {
  const h = stanceOf(s)?.hold;
  if (!h || !s.kit) return 0;
  return Math.min(h.max, h.perSecond * Math.floor(s.kit.holdTicks * s.params.tickSeconds + 1e-9));
}

/** 혈쇄참월 분신 수: 바의 지금 자세 블록 perChain 개마다 1명(최대 max) */
export function stanceCloneCountOf(s: Pick<CombatState, 'params' | 'kit' | 'tray'>): number {
  const st = stanceOf(s);
  if (!st?.clones) return 0;
  const n = s.tray.filter((b) => b.traitId === KIT_TRAIT_PREFIX + st.block).length;
  return Math.min(st.clones.max, Math.floor(n / Math.max(1, st.clones.perChain)));
}

/** 발도 충전 중인가 (화면: 누르는 블록 강조·충전 배율) — 지금 누른 시간 기준 예상 배율 */
export function stanceDrawPreviewOf(s: CombatState): number | null {
  const d = stanceOf(s)?.draw;
  const k = s.kit;
  if (!d || !k?.draw) return null;
  const held = Math.max(0, (s.tick - k.draw.startTick) * s.params.tickSeconds);
  return 1 + (d.maxPower - 1) * Math.min(1, held / Math.max(1e-6, d.fullSeconds));
}

/** 자세 무너짐 중 받는 피해 추가 비율 (아니면 0) */
export function stanceBreakTakenOf(s: Pick<CombatState, 'params' | 'kit' | 'tick'>): number {
  const k = s.kit;
  if (!k || s.tick >= k.brokenUntil) return 0;
  return s.params.kit?.stance?.stances.find((x) => x.draw)?.draw?.breakTaken ?? 0;
}

/** 천쇄참월 불 켠 블록 수 */
export function stanceLitCountOf(s: Pick<CombatState, 'tray'>): number {
  return s.tray.filter((b) => b.lit).length;
}

/** 천쇄참월 중 강공격 피격 배율 (1 + 불 켠 블록 × perTaken) */
export function lanternTakenOf(s: CombatState): number {
  const ln = stanceOf(s)?.lanterns;
  return ln && stanceReleaseOn(s) ? 1 + ln.perTaken * stanceLitCountOf(s) : 1;
}

/** 막기·경직 중인가: 내 자동 공격·블록 생성·블록 사용이 멈춘다 (GDD 84장 2번·101장 추가 결정 2번·105장 1번) */
export function halted(s: CombatState): boolean {
  return s.guard.ticks > 0 || (s.stunTicks ?? 0) > 0 || kitCineOn(s);
}

/** 마무리 평타 연출 중인가 (C.473, GDD 12-4 v6.102): 무적·적 정지·내 평타·블록 생성·사용 멈춤 */
export function kitCineOn(s: CombatState): boolean {
  return !!s.kit?.cine && s.status === 'playing';
}
