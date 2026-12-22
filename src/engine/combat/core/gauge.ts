// 해방 게이지·키트 상태 만들기·해방 끝내기

import { evoReleaseEnd } from '../evoUnique';
import type { CombatParams } from './paramTypes';
import type { CombatState, KitCombatState } from './stateTypes';
import { KIT_TRAIT_PREFIX, LIBERATION_GAUGE_MAX, emit } from './base';
import { liberationActive } from './status';

/** 전투 시작 초월자 kit 상태 */
export function newKitState(p: CombatParams): KitCombatState {
  const rr = p.kit?.riskRelease;
  const rd = p.kit?.riskDrain;
  const risk = rr ? Math.min(rr.limit, Math.max(rr.floor, p.riskStart ?? rr.floor)) : rd ? Math.min(rd.limit, Math.max(0, p.riskStart ?? rd.limit)) : 0;
  const mastery = rd && p.kit?.mastery && risk <= 0 ? Math.min(p.kit.mastery.full, Math.max(0, p.masteryStart ?? 0)) : 0;
  const n = p.kit?.stance?.stances.length ?? 0;
  return { counterUntil: -1, counterLost: 0, stack: 0, revived: false, counters: 0, finishers: 0, revives: 0, risk, riskSpent: 0, modeEnters: 0, modeExits: 0, readyShown: false, evadeBuffUntil: -1, evadeBuffs: 0, charges: 0, mastery, second: false, drainTimer: 0, basics: 0, finalStack: 0, secondEnters: 0, finals: 0,
    stance: 0, stanceStacks: Array.from({ length: n }, () => 0), stanceUntil: Array.from({ length: n }, () => -1), stanceReadyAt: 0, holdTicks: 0, draw: null, drawPower: 1, brokenUntil: -1, parryOpen: false, switches: 0, parries: 0, parryFails: 0, breaks: 0, cine: null };
}

/** 해방 게이지 적립 (GDD 83장, 옛 저장 게이지): 블록을 쓸 때 + 피해를 주고받을 때(95장 B2) 찬다. 해방 중에는 차지 않고(끝나면 0 부터), 100 에서 멈춘다 */
export function addGauge(s: CombatState, v: number): void {
  const lb = s.liberation;
  // 각본 전투는 해방 게이지가 차지 않는다 (C.199: 해방 버튼이 '준비됨'으로 빛나 체인 안내를 가리지 않게)
  if (s.script || !s.params.liberationEnabled || liberationActive(s) || lb.gauge >= LIBERATION_GAUGE_MAX) return;
  if (s.params.kit?.riskRelease) return; // 리스크 소모형 해방은 해방 게이지를 쓰지 않는다 (GDD 12-4 v6.050)
  lb.gauge = Math.min(LIBERATION_GAUGE_MAX, lb.gauge + v);
  if (lb.gauge >= LIBERATION_GAUGE_MAX) emit(s, { kind: 'liberation-ready' });
}

/** 해방이 시작·끝날 때 바의 전용 블록을 바꾼다 (GDD 12-4 v6.052 붕옥 융합): 시작 = releaseSwap 블록 → 그 대상(붕옥 → 프라고르, 경화수월 → 귀도),
 *  끝 = 해방 전용(releaseOnly) 블록만 원래 블록으로(프라고르 → 붕옥 — 귀도는 그대로). 레일 상한을 넘는 몫은 상한 없는 블록으로 */
export function kitSwapTray(s: CombatState, releasing: boolean): void {
  const kit = s.params.kit;
  if (!kit) return;
  for (const src of kit.blocks) {
    if (!src.releaseSwap) continue;
    const to = kit.blocks.find((x) => x.id === src.releaseSwap);
    if (!to) continue;
    if (!releasing && !to.releaseOnly) continue;
    const [from, dest] = releasing ? [src, to] : [to, src];
    const alt = kit.blocks.find((x) => x !== dest && !x.releaseOnly && !x.voidSlot && x.maxOnRail === undefined);
    const q = s.useQueue ?? [];
    let kept = s.tray.filter((b) => b.traitId === KIT_TRAIT_PREFIX + dest.id).length;
    for (const b of [...s.tray, ...q.flatMap((r) => r.blocks)]) { // 예약해 둔 블록도 같이 (GDD 12-4 v6.668)
      if (b.traitId !== KIT_TRAIT_PREFIX + from.id) continue;
      const over = dest.maxOnRail !== undefined && kept >= dest.maxOnRail;
      const use = over && alt ? alt : dest;
      if (!over) kept++;
      b.traitId = KIT_TRAIT_PREFIX + use.id;
      b.uid = s.nextUid++; // 다른 블록이 됐다 — 화면이 새 블록으로 그린다
      if (use.solo) b.solo = true; else delete b.solo;
    }
    // 단독 블록이 된 묶음은 한 개씩 쓴다. 줄을 쓰는 중에도 불리므로(advanceBlockMotion) 배열은 제자리에서 고친다
    if (q.some((r) => r.blocks.length > 1 && r.blocks.some((b) => b.solo))) q.splice(0, q.length, ...q.flatMap((r) => (r.blocks.some((b) => b.solo) ? r.blocks.map((b) => ({ blocks: [b] })) : [r])));
  }
}

/** 해방이 풀린다 (지속이 다 됐거나 전투가 끝났다): 능력치·최대 체력을 되돌리고 리스크 게이지가 오른다 (해방마다 한 번) */
export function endLiberation(s: CombatState): void {
  const lb = s.liberation;
  if (!liberationActive(s) && lb.base === null) return;
  // 진화체 레스렉시온/만해 끝 규칙 (GDD 8-7 1차, C.499): 아직 해방 중 값으로 (끝날 때 피해·자동 사용 등)
  if (s.evo && s.params.liberationUnique && liberationActive(s) && s.status === 'playing') evoReleaseEnd(s);
  if (lb.base) {
    s.player.stats = lb.base.stats;
    s.player.maxHp = lb.base.maxHp;
    s.player.hp = Math.min(s.player.hp, s.player.maxHp);
    lb.base = null;
  }
  lb.ticksLeft = 0;
  lb.gauge = 0;
  const endless = lb.endless === true;
  delete lb.endless;
  if (s.kit?.second) {
    s.kit.second = false;
    s.kit.finalStack = 0;
  }
  for (const b of s.tray) delete b.lit; // 천쇄참월 불 켠 블록 (C.460)
  kitSwapTray(s, false);
  // 각본 전투(튜토리얼 해방 안내, GDD 241-B 1)는 리스크를 올리지 않는다. 리스크 소모형 모드도 끝날 때 올리지 않는다(게이지를 쓰는 해방 — C.442 추천안)
  const risk = lb.scripted || endless ? 0 : s.params.liberationRisk;
  lb.risk += risk;
  s.events.push({ kind: 'liberation-end', risk, ...(endless ? { endless: true } : {}) });
}
