// 블록 하나의 눈에 보이는 시간줄 (C.985): 누름 0 → 몸 타격(= 피해) → 이펙트 닿음 → 마지막 이펙트 사라짐. 화면 run()·pixelInst 와 같은 식(fitFxToHit·fxTime)
import { attackCueOf, fitFxToHit, fxTime, instContactMs, planContactMs } from '../../src/ui/attackFx';
import { pixelPlan } from '../../src/ui/pixelAttack';
import { blockEvent, type BodyRig } from './blockMotionLength';

/** 시트가 눈에 보이는 끝(ms, 1배): 밝기 합이 가장 밝은 프레임의 5% 아래로 떨어지는 시각 — public/fx 그림을 재서 얻은 값 */
export const FX_VISIBLE_END_MS: Readonly<Record<string, number>> = {
  'melee/claw-swipe': 594, 'custom/bite': 561, 'custom/bleed-burst': 627, 'impacts/hit-spark': 396, 'custom/cero': 495, 'custom/cero-oscuras': 957,
  'custom/ki-gather': 759, 'melee/sword-slash': 429, 'impacts/crit-hit': 462, 'melee/spear-sweep': 1023, 'custom/fist': 297, 'custom/punch': 231,
  'custom/uppercut': 330, 'melee/thrust': 396, 'custom/byakurai': 330, 'arcane/arcane-missiles': 1485,
};

export function fxTimeline(b: BodyRig, family: string, chain: number, hitMs: number): { start: number; contact: number; end: number } | null {
  const px = attackCueOf(blockEvent(family, chain), 3, b.familyFx)?.pixel;
  if (!px) return null;
  const plan = pixelPlan(px.stage, b.slot);
  const fit = fitFxToHit(planContactMs(plan), hitMs);
  const ends = plan.insts.map((i) => {
    if (i.flightMs !== null) return i.start + i.flightMs;
    const v = FX_VISIBLE_END_MS[i.L.fx];
    if (v === undefined) throw new Error(`${i.L.fx}: FX_VISIBLE_END_MS·FX_CONTACT_MS 에 시각을 넣어야 한다`);
    return i.start + v / i.rate;
  });
  const touch = plan.insts.map((i) => instContactMs(i)).filter((x): x is number => x !== null);
  if (!touch.length) return null;
  return { start: fxTime(fit, Math.min(...plan.insts.map((i) => i.start))), contact: fxTime(fit, planContactMs(plan)), end: fxTime(fit, Math.max(...ends)) };
}
