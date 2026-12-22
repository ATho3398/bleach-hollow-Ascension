// 돌진·맞음 계획과 전투 배율 (attackFx.ts 에서 나눔, C.935)

import { FX_RATE_MAX, FX_RATE_MIN, GHOST_OPACITY, HIT_FLASH_MIN_MS, GUARDED_HIT_RATIO, REACH_RATIO, type AttackFxLevel } from '../attackFxConfig';

/** 제자리 발사(cast)의 몸 반동: 뒤로 살짝 젖혔다가 앞으로 튕기고 제자리. 전체 길이 = travelMs 와 맞춘다 */
export function castPlan(level: AttackFxLevel, dir: 1 | -1, travelMs: number): LungePlan {
  const wind = Math.max(60, level.backMs);
  const total = wind + Math.max(travelMs, 120) + level.returnMs;
  const at = (x: number, sc: number): string => `translateX(${(x * dir).toFixed(1)}px) scale(${sc})`;
  return {
    durationMs: total,
    hitAtMs: wind + travelMs,
    ghosts: 0,
    keyframes: [
      { offset: 0, transform: at(0, 1), easing: 'ease-out' },
      { offset: wind / total, transform: at(-level.backPx * 0.6, 1.03), easing: 'cubic-bezier(.2,.9,.3,1.4)' },
      { offset: (wind + 70) / total, transform: at(level.backPx * 0.5, 1), easing: 'ease-out' },
      { offset: 1, transform: at(0, 1) },
    ],
  };
}

/** 배속 → 재생 속도 (1~4배) */
export function fxRate(speed: number): number {
  return Number.isFinite(speed) ? Math.max(FX_RATE_MIN, Math.min(FX_RATE_MAX, speed)) : FX_RATE_MIN;
}

/** 연출 방식: full = 몸통박치기, flash = 돌진 없이 번쩍임만(모션 줄이기·화면 흔들림 끔) */
export type FxMode = 'full' | 'flash';

export function fxModeOf(reducedMotion: boolean, shakeOn: boolean): FxMode {
  return reducedMotion || !shakeOn ? 'flash' : 'full';
}

/** 마무리 체인 착탄 안전장치 (GDD 224장 2): 마지막 동작 타격 예상 시각 + 이만큼(ms) 지나도 onHit 이 안 오면 그때 넣는다 */
export const FINAL_HIT_SAFETY_MS = 400;

// ───────────────────────── 애니메이션 계획 (순수) ─────────────────────────

export interface LungePlan {
  keyframes: Keyframe[];
  /** 기본 속도(1배)에서의 전체 길이(ms) */
  durationMs: number;
  /** 부딪히는 시각(ms, 1배 기준) */
  hitAtMs: number;
  ghosts: number;
  /** 시작 전에 기다리는 ms (GDD 214장: 엔진 착탄이 계획의 닿는 시각보다 늦을 때 그만큼) — durationMs·hitAtMs 에 이미 더해져 있다. 음수 = 그만큼 건너뛰고 시작(224장 3) */
  leadMs?: number;
}

/** 계획의 닿는 시각을 hitInMs 에 맞춘다 (GDD 214장): 더 늦게 닿아야 하면 그만큼 기다렸다 시작, 더 일찍이면 앞을 건너뛴다(224장 3) */
export function alignPlan(plan: LungePlan, hitInMs: number | undefined): LungePlan {
  if (hitInMs === undefined || hitInMs === plan.hitAtMs) return plan;
  // 더 일찍 맞아야 하면 앞을 건너뛴다 (GDD 224장 3, C.367 — 동작 그림 hitInMs 와 같은 규칙): leadMs 음수 = 그만큼 진행된 채 시작. 안 그러면 피해가 닿기 전에 뜬다
  if (hitInMs < plan.hitAtMs) {
    const skip = plan.hitAtMs - Math.max(0, hitInMs);
    return { ...plan, durationMs: plan.durationMs - skip, hitAtMs: plan.hitAtMs - skip, leadMs: (plan.leadMs ?? 0) - skip };
  }
  const lead = hitInMs - plan.hitAtMs;
  return { ...plan, durationMs: plan.durationMs + lead, hitAtMs: hitInMs, leadMs: (plan.leadMs ?? 0) + lead };
}

/**
 * 몸통박치기 키프레임. dir = +1(오른쪽으로 돌진) / -1(왼쪽), reach = 돌진 거리(px).
 * 살짝 물러남(예비) → 튀어나가 부딪힘 → 잠깐 머묾 → 제자리 복귀.
 */
export function lungePlan(level: AttackFxLevel, dir: 1 | -1, reach: number): LungePlan {
  const total = level.backMs + level.lungeMs + level.holdMs + level.returnMs;
  const o1 = level.backMs / total;
  const o2 = (level.backMs + level.lungeMs) / total;
  const o3 = (level.backMs + level.lungeMs + level.holdMs) / total;
  const tilt = level.tiltDeg;
  const back = level.backPx;
  const at = (x: number, scale: number, deg: number): string => `translateX(${(x * dir).toFixed(1)}px) rotate(${(deg * dir).toFixed(1)}deg) scale(${scale})`;
  const keyframes: Keyframe[] = [
    { offset: 0, transform: at(0, 1, 0), easing: 'ease-out' },
    { offset: o1, transform: at(-back, 1, -tilt), easing: 'cubic-bezier(.55,0,1,.45)' },
    { offset: o2, transform: at(reach, level.scale, tilt), easing: 'linear' },
    { offset: o3, transform: at(reach, level.scale, tilt), easing: 'ease-out' },
    { offset: 1, transform: at(0, 1, 0) },
  ];
  return { keyframes, durationMs: total, hitAtMs: level.backMs + level.lungeMs, ghosts: Math.min(2, Math.max(0, level.ghosts)) };
}

/** 돌진 거리: 두 그림 사이 간격(px)의 일부. 간격이 없으면 0 */
export function reachOf(gapPx: number): number {
  return Math.max(0, gapPx) * REACH_RATIO;
}

/** el 의 offsetLeft 를 other 와 같이 쓰는 가장 가까운 offsetParent 까지 더한 값 (변형(transform) 영향 없는 레이아웃 좌표) */
export function leftInCommon(el: HTMLElement, other: HTMLElement): number {
  const chain = new Set<Element>();
  for (let e: Element | null = other.offsetParent; e; e = (e as HTMLElement).offsetParent) chain.add(e);
  let x = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    if (e.offsetParent && chain.has(e.offsetParent)) break;
  }
  return x;
}

export interface HitPlan {
  /** 뒤로 튕김 (transform) */
  keyframes: Keyframe[];
  /** 흰 실루엣 깜빡임 (filter) */
  blink: Keyframe[];
  durationMs: number;
}

/**
 * 기본 피격 연출 (GDD 26-4c, v5.19 — hit 애니가 없는 쪽): **흰색 실루엣 깜빡임 2번 + 뒤로 한 번 튕김**.
 * 깜빡임(blink)은 필터, 튕김(keyframes)은 transform 이라 따로 재생한다(깜빡임은 뚝뚝 끊기고 튕김은 부드럽게).
 * 막으면 약하게(깜빡임 1번, 튕김 40%), flash 모드(모션 줄이기·흔들림 끔)는 튕김 없이 깜빡임만.
 */
export function hitPlan(level: AttackFxLevel, dir: 1 | -1, mode: FxMode, guarded: boolean): HitPlan {
  const k = guarded ? GUARDED_HIT_RATIO : 1;
  const push = mode === 'full' ? level.knockPx * k : 0;
  const at = (x: number): string => `translateX(${(x * dir).toFixed(1)}px)`;
  const NEUTRAL = 'brightness(1) invert(0)';
  const WHITE = 'brightness(0) invert(1)';
  const STEP = 'steps(1, end)';
  const blink: Keyframe[] = guarded
    ? [
      { offset: 0, filter: WHITE, easing: STEP },
      { offset: 0.3, filter: NEUTRAL },
      { offset: 1, filter: NEUTRAL },
    ]
    : [
      { offset: 0, filter: WHITE, easing: STEP },
      { offset: 0.2, filter: NEUTRAL, easing: STEP },
      { offset: 0.35, filter: WHITE, easing: STEP },
      { offset: 0.55, filter: NEUTRAL },
      { offset: 1, filter: NEUTRAL },
    ];
  return {
    durationMs: Math.max(level.hitMs, HIT_FLASH_MIN_MS),
    keyframes: [
      { offset: 0, transform: at(0), easing: 'ease-out' },
      { offset: 0.25, transform: at(push), easing: 'ease-in-out' },
      { offset: 1, transform: at(0) },
    ],
    blink,
  };
}

/** 잔상 i(0부터)의 투명도 */
export const ghostOpacity = (i: number): number => GHOST_OPACITY[Math.min(i, GHOST_OPACITY.length - 1)] ?? 0.2;

/** 길이 값(px)에 화면 배율을 곱한 단계 값 */
export function scaled(level: AttackFxLevel, unit: number): AttackFxLevel {
  return unit === 1 ? level : { ...level, backPx: level.backPx * unit, knockPx: level.knockPx * unit };
}

/** 몸동작 실제 재생 배율 (GDD 7절 v6.167, C.519): cue.pace(실제 길이 ÷ 기준 길이)의 하한 1배 — 긴 동작만 빠르게 줄이고 짧은 동작은 1배(남는 시간 = 기본 대기 동작). 엔진 blockHitDelayOf 의 몸 몫 ÷ max(1, 배율)과 같은 규칙 */
export function bodyPace(pace: number | undefined): number {
  // 짧은 동작은 늘이지 않는다 (GDD 7절 v6.320 '바라처럼 준비 → 타격 → 돌아옴', C.610 — 옛 C.603 은 늘여 교·조 마무리가 슬로우): 긴 동작만 빠르게, 남는 시간은 타격 앞 준비 자세(엔진 blockMotionOf hold)
  return pace && pace > 1 ? pace : 1;
}

/** 몸통박치기·발사 움직임 시간을 재생 배율로 (블록 모션 길이 통일, GDD 7절 v6.106, C.476): 물러남·돌진·머묾·복귀 ÷ pace. 맞음 반응(hitMs)은 그대로 */
export function paced(level: AttackFxLevel, pace: number): AttackFxLevel {
  return pace === 1 || !(pace > 0) ? level : { ...level, backMs: level.backMs / pace, lungeMs: level.lungeMs / pace, holdMs: level.holdMs / pace, returnMs: level.returnMs / pace };
}
