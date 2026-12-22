// 타격 시각·몸 동작 길이 계산 (attackFx.ts 에서 나눔, C.935)

import { blockHitKey, type HitDelayParams, type MotionParams, type MotionSpec } from '../../engine/combat';
import type { AnimAction } from '../../data/art/anim';
import type { PixelFxStage } from '../../engine/faction';
import { bodyMotionSpec, hasPixelStage, pixelPlan, type PixelBodySlot, type PixelPlan } from '../pixelAttack';
import type { AnimPlayer } from '../bha/animPlayer';
import { ATTACK_FX, FAMILY_STAGE_FX } from '../attackFxConfig';
import { type AttackCue, familyMotion, type FamilyFxSpec, chainTier, applyFamilySpec, heavyCue } from './cue';
import { animActionOf } from './types';

/** 동작 시각만 보는 재생기 조각 (hitDelaysOf 용 — 재생하지 않는다) */
export type AnimTiming = Pick<AnimPlayer, 'has' | 'peek'>;

/**
 * 이 연출에서 맞는 쪽이 처음 맞는 시각(ms, 1배, 시작부터) (GDD 214장, C.357) — run() 과 같은 규칙:
 * 도트 연출 연결 동작이면 그 계획의 첫 반응, 아니면 동작(peek 타격 시각 — 변형 중 가장 늦은 것) 또는 몸통박치기·발사 계획의 닿는 시각 + 도트 연출 첫 반응.
 * 엔진은 이 값만큼 피해를 미루고, run() 은 cue.hitInMs 로 다시 이 시각에 맞춘다
 */
/**
 * 도트 연결 동작을 처음부터 보일 때(GDD 224장 2) 첫 동작의 휘두르기 길이(ms, 1배): 첫 동작이 '타격 프레임부터'(bodyFromHit)면 그 동작의 타격 시각 ÷ 빠르기, 아니면 0.
 * 몸은 원래 시작 시각(body.at)보다 이만큼 먼저 시작해 도구가 정한 순간(= 첫 맞음 반응)에 타격 프레임이 온다
 */
export function bodySwingMs(body: PixelPlan['body'], anim: AnimTiming | null): number {
  const first = body?.chain[0];
  if (!body || !first || !body.bodyFromHit || !anim) return 0;
  const r = 'pose' in anim ? anim.peek('skill', { rigMotion: first.id }) : anim.peek(first.id as AnimAction);
  const rate = (first.rate > 0 ? first.rate : 1) * body.speed;
  return r ? r.hitAtMs / rate : 0;
}

/**
 * 연결 동작의 마지막 동작 타격 시각(ms, 1배, 몸 시작부터) (GDD 224장 2): 앞 동작 길이 합 + 마지막 동작 타격 — 각 동작 ÷ 빠르기.
 * fromStart 가 아니고 첫 동작이 '타격 프레임부터'면 첫 동작은 타격 뒤만 센다. 알 수 없으면 null
 */
export function bodyLastHitMs(body: PixelPlan['body'], anim: AnimTiming | null, fromStart: boolean): number | null {
  if (!body || !anim || !body.chain.length) return null;
  let t = 0;
  for (const [i, st] of body.chain.entries()) {
    const r = 'pose' in anim ? anim.peek('skill', { rigMotion: st.id }) : anim.peek(st.id as AnimAction);
    if (!r) return null;
    const k = (st.rate > 0 ? st.rate : 1) * body.speed;
    const skip = i === 0 && body.bodyFromHit && !fromStart ? r.hitAtMs : 0;
    if (i === body.chain.length - 1) return t + (r.hitAtMs - skip) / k;
    t += (r.durationMs - skip) / k;
  }
  return null;
}

/** 휘두르기가 연출 시작(0) 앞으로 넘치는 만큼(ms) — 이펙트·맞음 반응·피해를 이만큼 뒤로 민다 */
export const bodyLeadMs = (body: PixelPlan['body'], anim: AnimTiming | null): number => (body ? Math.max(0, bodySwingMs(body, anim) - body.at) : 0);

export function cueHitMs(cue: Pick<AttackCue, 'tier' | 'fx' | 'ult' | 'pixel' | 'motion' | 'rigMotion' | 'bodyWindup'>, anim: AnimTiming | null, slot: PixelBodySlot): number {
  const r = cueHitParts(cue, anim, slot);
  return r.bodyMs + r.fxMs;
}

/**
 * cueHitMs 를 몸 몫과 이펙트 몫으로 (GDD 7절 v6.150, 사용자 2026-11-20 "모션만 속도 따라가는거지, 이펙은 정상속도로", C.512):
 * bodyMs = 몸동작이 타격까지 걸리는 시간(동작 타격 시각·몸통박치기 휘두르기·각본 연결 동작 휘두르기 — 블록 모션 배율을 받는다),
 * fxMs = 그 뒤 이펙트 시간줄의 첫 반응(도트 이펙트 reactAt[0]·발사 비행 — 늘 1배).
 * hitMs = 몸동작 타격 프레임 시각(1배, 블록을 쓴 순간부터) — 블록 피해·맞음 반응 시각 (GDD 7절 v6.225 '블록 피해 = 몸동작 타격 순간에 바로', C.551):
 * 도트 연결 동작 = 휘두르기 넘침 + 몸 시간줄 첫 타격(body.at + 첫 동작 타격), 스킬·공격 동작 = 그 타격, 동작 그림이 없으면 대신 동작(몸통박치기·발사 움직임) 타격.
 * 이펙트(도트 이펙트 reactAt)는 기다리지 않는다. 엔진 블록 타격 지연 = hitMs ÷ 배율
 */
export function cueHitParts(cue: Pick<AttackCue, 'tier' | 'fx' | 'ult' | 'pixel' | 'motion' | 'rigMotion' | 'bodyWindup'>, anim: AnimTiming | null, slot: PixelBodySlot): { bodyMs: number; fxMs: number; hitMs: number } {
  const act = anim ? animActionOf(cue, (a) => anim.has(a)) : null;
  const pplan = cue.pixel && hasPixelStage(cue.pixel.stage, slot) ? pixelPlan(cue.pixel.stage, slot) : null;
  const chainBody = !!pplan?.body && !!anim;
  const level = ATTACK_FX[cue.tier];
  const motion = cue.fx ? familyMotion(cue.fx) : null;
  // 연결 동작은 blockBodyMs 가 처음부터 휘두르는 몸으로 잰다(C.610 — 휘두르기 포함) → 따로 휘두르기 몫을 더하지 않는다 (옛: 각본만 bodyLeadMs)
  const clipHit = chainBody ? 0 : act && anim ? anim.peek(act, { motion: cue.motion, rigMotion: cue.rigMotion })?.hitAtMs ?? null : null;
  const cast = clipHit === null && motion?.move === 'cast';
  const bodyMs = clipHit !== null ? clipHit : cast ? Math.max(60, level.backMs) : level.backMs + level.lungeMs;
  const travel = cast ? motion!.travelMs : 0;
  const chainHit = chainBody ? blockBodyMs(cue, anim, slot)?.hitMs ?? 0 : 0; // 엔진 몸동작 표(motionsOf)와 같은 재기 — 연결 동작을 못 재면 스킬 동작 타격
  return { bodyMs, fxMs: travel + (pplan ? pplan.reactAt[0] ?? 0 : 0), hitMs: bodyMs + travel + chainHit };
}

/** 맞음 반응 시각들(ms, 이펙트 시간줄 0 기준) (GDD 7절 v6.225, C.551): bodyHitIn = 몸 타격 시각이면 첫 반응 = 몸 타격, 나머지는 이펙트 반응 간격 그대로.
 *  null 이면 옛 식 = 이펙트 반응(투사체 도착) 시각 그대로 (적 공격·각본 마무리 체인) */
export function blockReactTimes(reactAt: readonly number[], bodyHitIn: number | null): number[] {
  if (bodyHitIn === null || reactAt.length === 0) return [...reactAt];
  const first = reactAt[0]!;
  return reactAt.map((r) => bodyHitIn + r - first);
}

/** 도트 연결 동작의 첫 타격 시각(ms, 이펙트 시간줄 0 기준 = body.at + 첫 동작 타격, 첫 동작이 '타격 프레임부터'면 body.at) — 동작 길이를 모르면 fallbackMs (C.551) */
export function chainBodyHitMs(body: PixelPlan['body'], anim: AnimTiming, fallbackMs = 0): number {
  if (!body) return 0;
  return bodyMotionSpec(body, body.chain.map((st) => peekStep(anim, st.id)))?.hitMs ?? fallbackMs;
}

/**
 * 엔진 타격 지연 표(초) (GDD 214장, C.357): 실제 동작 데이터로 — 내 평타·블록(계열:단계·콤보·해방)·적 기본 공격·강공격·반격.
 * 동작이 없는 쪽은 몸통박치기 계획의 닿는 시각. fallback 은 표에 없는 키의 값(balance 기본)
 */
export function hitDelaysOf(o: {
  player: AnimTiming | null;
  enemy: AnimTiming | null;
  slot: PixelBodySlot;
  familyIds: readonly string[];
  familyFx?: (familyId: string, stage: number) => FamilyFxSpec | null | undefined;
  fallback: HitDelayParams;
  /** 블록 도트 연결 동작을 처음부터 (GDD 224장 2 — 튜토리얼 각본 전투) */
  bodyWindup?: boolean;
  /** 적 강공격 도트 연출 (강적 = 빨간 세로, GDD 227장) */
  heavyPixel?: PixelFxStage | null;
}): HitDelayParams {
  const sec = (ms: number) => Math.round(ms) / 1000;
  const blockBy: Record<string, number> = { ...(o.fallback.blockBy ?? {}) };
  for (const id of o.familyIds) {
    for (let stage = 1; stage <= FAMILY_STAGE_FX.length; stage++) {
      // 블록은 늘 처음부터 휘두르는 몸으로 잰다 (GDD 7절 v6.320 '준비 → 타격 → 돌아옴', C.610 — 옛: 각본 전투만 bodyWindup) — 엔진 몸동작 표(blockBodyMs)와 같은 기준
      const cue: AttackCue = { side: 'player', tier: chainTier(stage, FAMILY_STAGE_FX.length), guarded: false, instant: true, bodyWindup: true };
      applyFamilySpec(cue, id, stage, o.familyFx?.(id, stage), null);
      // 블록 피해 = 몸동작 타격 순간 (GDD 7절 v6.225, C.551 — 옛 C.512 '몸 몫 + 1배 이펙트 몫(blockFxBy)' 폐기)
      blockBy[blockHitKey(id, stage)!] = sec(cueHitParts(cue, o.player, o.slot).hitMs);
    }
  }
  const blockHit = (cue: Pick<AttackCue, 'tier' | 'ult'>) => sec(cueHitParts(cue, o.player, o.slot).hitMs);
  blockBy.combo = blockHit({ tier: 'special', ult: true });
  blockBy.liberation = blockHit({ tier: 'chain1' });
  return {
    basic: sec(cueHitMs({ tier: 'basic' }, o.player, o.slot)),
    block: blockHit({ tier: 'chain1' }),
    blockBy,
    enemy: sec(cueHitMs({ tier: 'basic' }, o.enemy, o.slot)),
    heavy: sec(cueHitMs(heavyCue(false, o.heavyPixel), o.enemy, o.enemy && 'pose' in o.enemy ? 'male' : 'frames')), // 적 칸 (GDD 227장 보충 4)
    counter: sec(cueHitMs({ tier: 'chain1' }, o.enemy, o.slot)),
  };
}

/** 연결 동작 한 동작의 1배 길이·타격 (종이인형 = 동작 id, 프레임 그림 = 동작 이름) */
export const peekStep = (anim: AnimTiming, id: string) => ('pose' in anim ? anim.peek('skill', { rigMotion: id }) : anim.peek(id as AnimAction));

/**
 * 블록 몸동작의 실제 길이·첫 타격(ms, 1배) (GDD 7-2·7절 v6.106, C.448·C.476) — 엔진 몸동작 표(motionsOf)와 화면 재생 배율(cue.pace)이 같은 값을 쓴다.
 * 몸동작만 잰다(이펙트 시간줄 제외 — '모션과 이펙트는 따로 계산'): 도트 연결 동작이 있으면 그 시간줄(bodyMotionSpec), 아니면 스킬·공격 동작(변형 중 가장 긴 것),
 * 동작 그림이 없으면 대신 쓰는 몸통박치기·발사 움직임. 몸 그림이 없으면(재생기 없음 — 그림 한 장) null = 몸동작 없음(길이 0)
 */
export function blockBodyMs(cue: Pick<AttackCue, 'tier' | 'fx' | 'ult' | 'pixel' | 'motion' | 'rigMotion'>, anim: AnimTiming | null, slot: PixelBodySlot): { totalMs: number; hitMs: number } | null {
  if (!anim) return null;
  const pplan = cue.pixel && hasPixelStage(cue.pixel.stage, slot) ? pixelPlan(cue.pixel.stage, slot) : null;
  // 첫 동작은 처음부터 (GDD 7절 v6.320 '준비 → 타격 → 돌아옴', C.610): '타격 프레임부터'(조 할퀴기)도 준비 동작까지 잰다 — 블록 시간줄이 처음부터 휘두른다
  const body = pplan?.body ? bodyMotionSpec({ ...pplan.body, bodyFromHit: false }, pplan.body.chain.map((st) => peekStep(anim, st.id))) : null;
  if (body) return body;
  const act = animActionOf(cue, (a) => anim.has(a));
  const r = act ? anim.peek(act, { motion: cue.motion, rigMotion: cue.rigMotion }) : null;
  if (r) return { totalMs: r.durationMs, hitMs: r.hitAtMs };
  const level = ATTACK_FX[cue.tier];
  const motion = cue.fx ? familyMotion(cue.fx) : null;
  if (motion?.move === 'cast') {
    const wind = Math.max(60, level.backMs);
    return { totalMs: wind + Math.max(motion.travelMs, 120) + level.returnMs, hitMs: wind + motion.travelMs };
  }
  return { totalMs: level.backMs + level.lungeMs + level.holdMs + level.returnMs, hitMs: level.backMs + level.lungeMs };
}

/**
 * 엔진 몸동작 표(초) (GDD 7-2 '빠른 간격의 모션'·'모션 중엔 평타 없음', C.448): 실제 동작 데이터로 — 내 평타·블록(계열:단계·콤보·해방).
 * 블록은 blockBodyMs(실제 몸동작 길이) — 엔진이 기준 길이(blockLength)로 늘이거나 줄인다(C.476). 몸 그림이 없으면 블록 몸동작 0(줄에 안 섬). 평타를 모르면 fallback 값
 */
export function motionsOf(o: {
  player: AnimTiming | null;
  slot: PixelBodySlot;
  familyIds: readonly string[];
  familyFx?: (familyId: string, stage: number) => FamilyFxSpec | null | undefined;
  fallback: MotionParams;
}): MotionParams {
  const sec = (ms: number) => Math.round(ms) / 1000;
  const clipSpec = (cue: Pick<AttackCue, 'tier' | 'fx' | 'ult' | 'motion' | 'rigMotion'>): MotionSpec | null => {
    const act = o.player ? animActionOf(cue, (a) => o.player!.has(a)) : null;
    const r = act && o.player ? o.player.peek(act, { motion: cue.motion, rigMotion: cue.rigMotion }) : null;
    return r ? { total: sec(r.durationMs), hit: sec(r.hitAtMs) } : null;
  };
  // 몸 그림이 없는 몸(그림 한 장 — 재생기 없음): 블록 몸동작 길이 0 = 줄에 안 섬, 평타가 안 멈춘다 (GDD 7절 v6.106)
  if (!o.player) return { ...o.fallback, block: { total: 0, hit: 0 }, blockBy: {} };
  const spec = (cue: Pick<AttackCue, 'tier' | 'fx' | 'ult' | 'pixel' | 'motion' | 'rigMotion'>): MotionSpec | null => {
    const r = blockBodyMs(cue, o.player, o.slot);
    return r ? { total: sec(r.totalMs), hit: sec(r.hitMs) } : null;
  };
  const blockBy: Record<string, MotionSpec> = { ...(o.fallback.blockBy ?? {}) };
  for (const id of o.familyIds) {
    for (let stage = 1; stage <= FAMILY_STAGE_FX.length; stage++) {
      const cue: AttackCue = { side: 'player', tier: chainTier(stage, FAMILY_STAGE_FX.length), guarded: false, instant: true };
      applyFamilySpec(cue, id, stage, o.familyFx?.(id, stage), null);
      const v = spec(cue);
      if (v) blockBy[blockHitKey(id, stage)!] = v;
    }
  }
  const combo = spec({ tier: 'special', ult: true });
  if (combo) blockBy.combo = combo;
  const lib = spec({ tier: 'chain1' });
  if (lib) blockBy.liberation = lib;
  return { ...o.fallback, basic: clipSpec({ tier: 'basic' }) ?? o.fallback.basic, block: spec({ tier: 'chain1' }) ?? o.fallback.block, blockBy };
}
