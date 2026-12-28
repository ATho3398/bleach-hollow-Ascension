// 도트 이펙트가 '닿는 순간' 과 시간 맞춤 (GDD 7절 '블록 시간줄', C.985) — DOM 없는 순수 함수
// 블록 피해 = 몸 타격 순간이고, 이펙트는 그 순간에 닿게 미리 시작한다(옛: 타격 순간에 이펙트가 시작돼 날아가는 탄·기 모으는 세로는 피해 숫자보다 0.1~0.3초 늦게 닿았다).

import type { PixelInst, PixelPlan } from '../pixelAttack';

/** 시트 안에서 맞는 쪽에 닿는 시각(ms, 시트 1배 — 그림 프레임으로 잰 값). null = 닿지 않는 이펙트(기 모으기). 표에 없으면 0 = 시작하자마자 닿음 */
export const FX_CONTACT_MS: Readonly<Record<string, number | null>> = {
  'melee/claw-swipe': 66,
  'custom/bite': 231,
  'custom/bleed-burst': 0,
  'impacts/hit-spark': 0,
  'impacts/crit-hit': 0,
  'custom/cero': 33,
  'custom/cero-oscuras': 198,
  'custom/ki-gather': null,
  'melee/sword-slash': 33,
  'melee/spear-sweep': 33,
  'melee/thrust': 99,
  'custom/fist': 99,
  'custom/punch': 0,
  'custom/uppercut': 99,
  'custom/byakurai': 0,
  'arcane/arcane-missiles': 792,
};

/** 이펙트 조각이 닿는 시각(ms, 이펙트 시간줄 기준): 투사체 = 도착, 그 밖 = 시트의 닿는 프레임. null = 닿지 않음 */
export function instContactMs(i: Pick<PixelInst, 'L' | 'start' | 'rate' | 'flightMs'>): number | null {
  if (i.flightMs !== null) return i.start + i.flightMs;
  const c = FX_CONTACT_MS[i.L.fx];
  return c === null ? null : i.start + (c ?? 0) / i.rate;
}

/** 블록 이펙트가 처음 닿는 시각(ms, 이펙트 시간줄 기준): 닿는 이펙트가 있는 가장 앞 타격에서 — 일부러 앞당긴(늦춤 < 0) 조각만 있으면 그것, 섞여 있으면 제때 시작하는 조각. 없으면 첫 맞음 반응 */
export function planContactMs(plan: Pick<PixelPlan, 'insts' | 'reactAt'>): number {
  const touching = plan.insts.map((i) => ({ i, at: instContactMs(i) })).filter((x): x is { i: PixelInst; at: number } => x.at !== null);
  if (!touching.length) return plan.reactAt[0] ?? 0;
  const first = Math.min(...touching.map((x) => x.i.hit));
  const same = touching.filter((x) => x.i.hit === first);
  const onTime = same.filter((x) => x.i.L.delay >= 0);
  return Math.min(...(onTime.length ? onTime : same).map((x) => x.at));
}

/** 이펙트 시간줄 맞춤: base = 시작까지 기다림(ms), lead = 닿기 전 구간(ms), k = 그 구간에 곱하는 값(1 이하) */
export interface FxFit {
  base: number;
  lead: number;
  k: number;
}

/** 이펙트가 타격 순간(hitInMs)에 닿게: 시간이 넉넉하면 늦게 시작, 모자라면(짧은 블록·장비 '모션 시간') 닿기 전 구간만 빨리 감는다. 닿은 뒤는 늘 1배 */
export function fitFxToHit(contactMs: number, hitInMs: number): FxFit {
  const hit = Math.max(0, hitInMs);
  if (contactMs <= hit) return { base: hit - contactMs, lead: contactMs, k: 1 };
  return { base: 0, lead: contactMs, k: hit / contactMs };
}

/** 이펙트 시간줄 t(ms) → 화면 시각(ms) */
export const fxTime = (f: FxFit, t: number): number => f.base + (t <= f.lead ? t * f.k : f.lead * f.k + t - f.lead);
