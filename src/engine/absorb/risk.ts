// 리스크 게이지(호로 광기 / 사신 호로화, 이름은 종족 설정) 순수 로직 (GDD 5장, 4-1).
// 폭주(호로화) = 폭주 (GDD 23-2, 원정당 1회): 남은 원정 주는·받는 피해 증가(expedition applyFrenzy), 공허 생성 증가, 귀환 때 컨디션 하락, 게이지 60.

import { riskGainMultOf, type UniqueFx } from '../../data/uniqueFx';
import { kitRiskDrainOf, kitRiskFloorOf, kitRiskPenaltyFree } from '../transcendKit';
import { BALANCE } from '../../config/balance';
import { traitGrowthOf } from '../evolution/traitPool';
import type { NestAction } from '../faction';
import type { StatId } from '../../data/schema';

const RX = BALANCE.provisional.risk;
const AX = BALANCE.provisional.absorb;

/** 흡수 갈래 (GDD 52, C.108): 둘 다(특성·속성 + 노력치) / 속성만(특성·속성 카운트) / 스탯만(노력치 ×2). '흡수 안 함'은 chooseRelease */
export type AbsorbMode = 'both' | 'trait' | 'stat';
export const ABSORB_MODES: readonly AbsorbMode[] = ['both', 'trait', 'stat'];
/** 갈래 규칙: ev = 적 노력치 배율, risk = 리스크 상승 배율 (balance.ts provisional) */
export function absorbModeRule(mode: AbsorbMode): { ev: number; risk: number } {
  return AX.modes[mode];
}

export type RiskCause = 'void-block' | 'absorb' | 'late-lap' | 'release' | 'rest' | 'nest-action' | 'liberation' | 'synergy' | 'altar' | 'kit-release' | 'evo-ability';

/** 엔진 공통 이벤트. 화면이 비워 가며(drainEvents) 연출한다 */
export type EngineEvent =
  | { kind: 'breakthrough'; lap: number; cell: number; risk: number }
  /** 진화 임박 알림 (GDD 20-5 v4.1): level 1 = 남은 걸음 20%, 2 = 10%. 수치는 화면에 보이지 않는다 */
  | { kind: 'evolution-near'; level: number }
  /** 뼈 표식/수련 말뚝 승리 노력치 (C.124, GDD 65장): amount 0 = 상한이라 못 올림 */
  | { kind: 'tile-ev'; stat: StatId; amount: number }
  /** 우라하라와 마주침 (GDD 5-5, C.549): 자유 모험에서 이 칸에 들어설 때. at = 마주친 실제 시각(ms) — 화면이 확인 창을 띄우고 game.ts 가 방문을 세운다 */
  | { kind: 'wanderer-meet'; lap: number; cell: number; at: number };

/** 리스크를 들고 있는 상태(원정 상태가 이를 확장한다) */
export interface RiskState {
  lap: number;
  pos: number;
  /** 리스크 게이지 값 (0 ~ limit) */
  risk: number;
  /** 이번 원정의 최고치 */
  riskPeak: number;
  /** 이번 원정에서 폭주(호로화)가 일어났는가 → 남은 동안 임시 페널티 */
  breakthrough: { lap: number; cell: number } | null;
  events: EngineEvent[];
  /** 초월자 전용 블록 상태 (원정 진화 상태) — 그 초월자 데이터가 riskPenaltyFree 면 돌파(폭주)가 일어나지 않는다 (GDD 12-4 v6.050) */
  evolution?: { kit?: { id: string } | null; abilities?: { equipped: string[] } };
  /** 리스크 오르는 양 배율 (어려움 모험 — GDD 6-9 v6.423, balance adventure.modes.risk). 없으면 1 */
  riskGainMult?: number;
  /** 원정에 싣고 온 장비·칭호 합계 — 고유 효과 '리스크 오름 −' 를 읽는다 (GDD 9-1) */
  gear?: { fx?: UniqueFx[] } | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 리스크 변화. 한계값 이상이 되면 (원정당 1번) breakthrough 이벤트. 값은 한계값에서 멈춘다 */
export function changeRisk(s: RiskState, delta: number, _cause: RiskCause): void {
  // 게이지 소모형 초월자(이치고 호로화, GDD 12-4 v6.069 — 데이터 kit.riskDrain): 깎이기만 한다 — 타일·흡수·공허 등 어떤 상승도 없음
  if (delta > 0 && kitRiskDrainOf(s.evolution?.kit?.id)) return;
  // 4단계 육성 특성 냉정 (GDD 8-6, 코딩381): 리스크 오르는 양 −n%
  if (delta > 0) delta *= Math.max(0, 1 - traitGrowthOf(s.evolution?.abilities?.equipped).risk);
  if (delta > 0 && s.riskGainMult) delta *= s.riskGainMult; // 어려움 모험 (v6.423)
  if (delta > 0 && s.gear?.fx) delta *= riskGainMultOf(s.gear.fx); // 전설 고유 효과·칭호 (GDD 9-1·11-3)
  // 리스크 최솟값이 있는 초월자(아이젠 붕옥 감응도 20, GDD 12-4 v6.054 — 데이터 kit.riskFloor): 어떤 감소도 그 밑으로 안 간다
  s.risk = clamp(s.risk + delta, kitRiskFloorOf(s.evolution?.kit?.id), RX.limit);
  s.riskPeak = Math.max(s.riskPeak, s.risk);
  // 리스크 패널티 없는 초월자(아이젠, GDD 12-4 v6.050): 게이지는 쌓이지만 폭주(돌파)는 없다
  if (s.risk >= RX.limit && s.breakthrough === null && !kitRiskPenaltyFree(s.evolution?.kit?.id)) {
    s.breakthrough = { lap: s.lap, cell: s.pos };
    s.events.push({ kind: 'breakthrough', lap: s.lap, cell: s.pos, risk: s.risk });
  }
}

/** 강한 적을 흡수했을 때의 상승량: 적 강함(hpInAttacks)에 비례 — 강적이 일반 적의 약 2배. 갈래(GDD 52)마다 배율(속성만 ×0.7·스탯만 ×0.5) */
export function absorbRisk(strength: number, mode: AbsorbMode = 'both'): number {
  return strength * RX.absorbPerHpAttack * absorbModeRule(mode).risk;
}

/** 5바퀴째부터 칸을 지날 때마다 오르는 양 (GDD 5장 "5바퀴 이후") */
export function lateLapRisk(lap: number, lateLapStart: number): number {
  return lap >= lateLapStart ? (lap - lateLapStart + 1) * RX.lateLapPerTile : 0;
}

/** 놓아주기: 리스크 하락 (안정 수치 상승은 C.391 GDD 239장 4 에서 삭제) */
export function releaseEffect(s: RiskState): void {
  changeRisk(s, -RX.releaseRelief, 'release');
}

/** 돌파 임시 페널티: 그 원정 남은 동안 공허 생성률 가산 */
export function breakthroughSpawnBonus(s: RiskState): number {
  return s.breakthrough ? RX.breakthroughSpawnBonus : 0;
}

/** 둥지 쪽 수치 (저장 구조 NestState 가 들고 있다) */
export interface NestRisk {
  risk: number;
}

/** 둥지 행동: 리스크 하락 (GDD 5장 "둥지 쓰다듬기" 등, 행동별 수치는 임시. 안정 수치 상승은 C.391 에서 삭제) */
export function nestRiskAction(n: NestRisk, action: NestAction): void {
  const e = RX.nestActions[action];
  n.risk = clamp(n.risk + e.risk, 0, RX.limit);
}

/** 원정이 끝나 둥지로 돌아올 때: 게이지 값을 둥지 저장값으로 합친다.
 *  돌파했으면 게이지는 riskAfterBreakthrough 아래로 가라앉는다(바로 또 돌파하지 않게). 옛 '안정 수치 하락'은 C.391 (GDD 239장 4) 에서 삭제 */
export function settleRiskToNest(n: NestRisk, s: RiskState): void {
  n.risk = s.risk;
  if (s.breakthrough) n.risk = Math.min(n.risk, RX.riskAfterBreakthrough);
}
