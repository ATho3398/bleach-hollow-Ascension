// 뽑기 상점 탈착 특성의 전투 장치 (GDD 5-6, 사용자 2026-12-22 특성 16개). 엔진은 효과 종류만 안다 — 특성 이름·종족 분기 없음.
// 재료 = params.detach (evolution.ts applyTraitTotals 가 끼운 특성 합으로 채움). 없으면 이 파일의 어떤 함수도 상태·난수를 바꾸지 않는다.
// 상시 값(피해·체력·속도)은 기존 파라미터에 바로 실리고, 여기엔 조건부 효과만 있다.
import type { CombatParams, CombatState } from './combat';

export interface DetachCombat {
  /** 강적·보스에게 주는 피해 + */
  strong?: number;
  /** 전투 시작 seconds 초 동안 주는 피해 + */
  opener?: { seconds: number; dealt: number };
  /** 3체인(이상) 블록 피해 + */
  chain3?: number;
  /** 치명 피해 배율에 더함 */
  critDmg?: number;
  /** 회피 확률 + (폭주·장비 회피와 더함) */
  evade?: number;
  /** 체력 비율 below 이하면 적 공격 피해 − */
  lowTaken?: { below: number; cut: number };
  /** 블록 every 개를 쓸 때마다 고유 블록 1개 */
  flow?: { every: number };
  /** 전투 첫 블록 = 반드시 치명 + 피해 × mult */
  first?: { mult: number };
  /** 체력 비율 below 이하가 되면 블록 칸을 가득 채움 (전투당 1번) */
  brink?: { below: number; /** 그때 최대 체력의 이만큼 회복 (강화) */ heal?: number };
}

export interface DetachState {
  /** 끝없는 흐름: 센 블록 수 */
  used: number;
  /** 첫 일격을 썼나 */
  firstDone: boolean;
  brinkDone: boolean;
  /** 지금 쓰는 블록의 체인 수 (블록 사용 중에만 > 0) */
  chain: number;
  /** 지금 쓰는 블록이 진화체 특수 블록인가 (피해가 블록 경로가 아니라 능력 타격으로 나간다) */
  special: boolean;
  /** 발동 횟수 (측정·테스트) */
  procs: { flow: number; first: number; brink: number };
}

export function newDetachState(p: Pick<CombatParams, 'detach'>): DetachState | undefined {
  if (!p.detach) return undefined;
  return { used: 0, firstDone: false, brinkDone: false, chain: 0, special: false, procs: { flow: 0, first: 0, brink: 0 } };
}

const hpRatio = (s: CombatState): number => s.player.hp / Math.max(1e-6, s.player.maxHp);

/** 내 공격 피해 배율 (일반 공격·블록·폭주 블록 공통): 강적·보스 · 전투 시작 몇 초 */
export function detachDealtMult(s: CombatState): number {
  const d = s.params.detach;
  if (!d) return 1;
  let m = 1;
  if (d.strong && (s.enemy.def.class === 'elite' || s.boss)) m *= 1 + d.strong;
  if (d.opener && s.tick * s.params.tickSeconds < d.opener.seconds) m *= 1 + d.opener.dealt;
  return m;
}

/** 이번 블록 타의 배율·치명 확정: 3체인 + · 전투 첫 블록(피해가 있는 첫 블록에서 한 번). 블록이 아니면 1 */
export function detachBlockHit(s: CombatState, block: boolean): { mult: number; crit: boolean } {
  const d = s.params.detach;
  const t = s.detach;
  if (!d || !t || s.script || !(block || t.special)) return { mult: 1, crit: false };
  let mult = d.chain3 && t.chain >= 3 ? 1 + d.chain3 : 1;
  const crit = !!d.first && !t.firstDone;
  if (crit) {
    t.firstDone = true;
    t.procs.first++;
    mult *= d.first!.mult;
  }
  return { mult, crit };
}

/** 적 공격 피해 배율: 체력이 낮으면 − */
export function detachTakenMult(s: CombatState): number {
  const l = s.params.detach?.lowTaken;
  return l && hpRatio(s) <= l.below ? 1 - l.cut : 1;
}

/** 블록을 쓴 뒤 (끝없는 흐름): 쓴 블록 수만큼 세고, every 개마다 give() 로 1개. 이 특성이 만든 블록(flow)은 세지 않아 자기 블록으로 다시 돌지 않는다.
 *  한 번 쓸 때 만드는 수 = 쓴 수 ÷ every 를 넘지 않는다(동기 반복 없음). 바가 가득 차 못 만들면 버린다 */
export function detachAfterUse(s: CombatState, counted: number, give: () => boolean): void {
  const f = s.params.detach?.flow;
  const t = s.detach;
  if (!f || !t || s.script || counted <= 0 || s.status !== 'playing') return;
  t.used += counted;
  while (t.used >= f.every - 1e-9) { // every 는 강화하면 소수(2.7개)
    t.used -= f.every;
    if (give()) t.procs.flow++;
  }
}

/** 매 틱 (벼랑 끝): 체력이 문턱 이하가 된 첫 순간 바를 채운다. 블록 생성이 봉인된 동안은 기다린다 */
export function detachBrink(s: CombatState, fill: () => void): void {
  const b = s.params.detach?.brink;
  const t = s.detach;
  if (!b || !t || t.brinkDone || s.script || s.sealTicks > 0 || s.player.hp <= 0 || hpRatio(s) > b.below) return;
  t.brinkDone = true;
  t.procs.brink++;
  if (b.heal) s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.maxHp * b.heal);
  fill();
}
