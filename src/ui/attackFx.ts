// 공격 연출(몸통박치기) 로직 (GDD 17-4, R-4, C.35).
// 위쪽은 DOM 이 없는 순수 함수(사건 → 강도 단계, 연출 큐, 애니메이션 계획)라 단위 테스트한다 (tests/attackfx.test.ts).
// 아래쪽 attackFx() 가 Web Animations 로 그림 한 장을 움직인다. 엔진 틱·결과는 건드리지 않고, 사건이 났을 때 연출만 얹는다.
// 본문은 src/ui/attack/ 에 구역별로 나뉘어 있다 (C.940 — docs/code-map.md).
import type { AttackCtx } from './attack/ctx';
import { makeDriver } from './attack/driver';
import { setupRun } from './attack/run';
import { setupSpawn } from './attack/spawn';
import type { AttackFxDriver, AttackFxOptions } from './attack/types';

export { type Side, type AttackCue, type FamilyFxSpec, tierRank, chainTier, attackCueOf, heavyCue, familyStage, type FamilyHit, familyHits, landAtMs, familyShakes, familyMotion } from './attack/cue';
export { castPlan, fxRate, type FxMode, fxModeOf, type LungePlan, alignPlan, lungePlan, reachOf, leftInCommon, type HitPlan, hitPlan, ghostOpacity, scaled, bodyPace, paced } from './attack/plan';
export { FX_CONTACT_MS, instContactMs, planContactMs, fitFxToHit, fxTime, type FxFit } from './attack/contact';
export { AttackQueue } from './attack/queue';
export { type AnimTiming, bodySwingMs, bodyLastHitMs, bodyLeadMs, cueHitMs, cueHitParts, blockReactTimes, chainBodyHitMs, hitDelaysOf, blockBodyMs, motionsOf } from './attack/timing';
export { type AttackActor, canPlayHitAnim, animActionOf, type AttackFxDriver, type AttackFxOptions, offsetOrigin } from './attack/types';

export function attackFx(opts: AttackFxOptions): AttackFxDriver {
  const ctx = { opts } as AttackCtx; // 나머지는 아래 setup* 이 차례로 채운다
  setupSpawn(ctx);
  setupRun(ctx);
  return makeDriver(ctx);
}
