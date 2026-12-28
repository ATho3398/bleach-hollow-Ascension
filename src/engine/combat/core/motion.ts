// 블록 몸동작 길이·타격 시각 계산

import type { CombatParams, MotionFit, MotionParams, MotionSpec } from './paramTypes';

/** 블록 모션 기준 길이(초) (GDD 7절 v6.226, C.552): 아란칼화/구상화 뒤 → 진화 단계 키 → default, 체인 1~3(넘으면 마지막 값 — 값 하나면 체인 무관). 표가 없으면 null.
 *  장비 '모션 시간'(blockCut)만큼 짧다 — 화면 재생 배율도 이 값으로 셈한다 */
export function blockMotionTarget(m: Pick<MotionParams, 'blockLength' | 'tier' | 'ascended' | 'blockCut'> | undefined, chain: number): number | null {
  const v = fullTarget(m, chain);
  return v === null ? null : v * cutRate(m);
}

/** 블록 모션 시간에 곱하는 값 (장비 '모션 시간' −) */
const cutRate = (m: Pick<MotionParams, 'blockCut'> | undefined): number => 1 - Math.max(0, Math.min(0.9, m?.blockCut ?? 0));

/** 장비 몫을 빼기 전 기준 길이 */
function fullTarget(m: Pick<MotionParams, 'blockLength' | 'tier' | 'ascended'> | undefined, chain: number): number | null {
  const t = m?.blockLength;
  if (!t) return null;
  const row = (m!.ascended ? t.ascended : undefined) ?? (m!.tier !== undefined ? t.byTier?.[String(m!.tier)] : undefined) ?? t.default;
  if (!row.length) return null;
  const v = row[Math.max(1, Math.min(row.length, Math.floor(chain) || 1)) - 1]!;
  return v > 0 ? v : null;
}

/** 블록 키 → 체인 수 ('계열:단계' 의 단계, 그 밖 1) */
function chainOfKey(key: string | null): number {
  const n = key ? Number(key.slice(key.lastIndexOf(':') + 1)) : NaN;
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** 기준 길이에 맞춘 블록 몸동작 (GDD 7절 v6.106, C.476): total = 기준 길이, rate = 실제 길이 ÷ 기준 길이(배율), hit = 실제 타격 시각 ÷ max(1, 배율).
 *  몸동작은 느리게 재생하지 않는다(배율 하한 1배, GDD 7절 v6.167, C.519): 기준보다 짧은 동작은 1배 그대로(타격 = 원래 시각), 남는 시간은 화면이 기본 대기 동작으로 채운다 — 줄 길이는 그대로 기준 길이.
 *  몸동작이 없으면(실제 길이 0 — 그림 없는 몸) null = 줄에 안 섬. 기준 길이 표가 없으면 실제 길이 그대로(rate 1) */
export function blockMotionOf(p: Pick<CombatParams, 'motion'>, key: string | null, chain = chainOfKey(key)): BlockMotion | null {
  const u = unifiedMotion(p, key, chain);
  if (u) return u;
  const b = fullMotionOf(p, key, chain);
  const f = cutRate(p.motion);
  if (!b || f === 1) return b;
  // 장비 '모션 시간' −: 길이·타격 시각을 같은 비율로. 돌아오는 동작이 남은 자리에 안 들어가면 hold 가 음수 = 그만큼 빨리 돌아온다
  const n = motionSpecOf(p, key)!;
  const total = b.total * f, hit = b.hit * f, rate = Math.max(1, n.total / total);
  return { total, hit, rate, hold: b.hold === undefined ? 0 : total - hit - Math.max(0, n.total - n.hit) / rate };
}

/** 같은 단계 = 같은 타격 시각 (GDD 7절 v6.699, C.985): 총 길이 × blockHitRatio 에 타격 — 준비 동작은 거기까지 늘이거나 빠르게, 돌아오는 동작은 남은 시간에(길면 빠르게 = rate, 짧으면 hold 만큼 느리게).
 *  긴 연출(cineMinSeconds 이상 — 무월 등)과 비율·기준 길이가 없는 params 는 null = 옛 식 */
function unifiedMotion(p: Pick<CombatParams, 'motion'>, key: string | null, chain: number): BlockMotion | null {
  const n = motionSpecOf(p, key);
  const total = blockMotionTarget(p.motion, chain);
  if (!n || !(n.total > 0) || total === null || !unifies(p.motion, n)) return null;
  const hit = total * p.motion!.blockHitRatio!;
  const post = Math.max(0, n.total - n.hit);
  const rate = Math.max(1, post / (total - hit));
  return { total, hit, rate, hold: total - hit - post / rate, extra: hit - n.hit };
}

const unifies = (m: Pick<MotionParams, 'blockHitRatio' | 'cineMinSeconds'> | undefined, n: MotionSpec): boolean =>
  !!m?.blockHitRatio && n.total < (m.cineMinSeconds ?? Infinity);

/** 화면 재생 배율 (엔진 rate 와 같은 식, 하한 없음 — 1 미만은 화면이 1배로 보고 hold 로 채운다): 타격 시각을 맞춘 블록 = 타격 뒤 길이 ÷ 남은 시간, 그 밖 = 실제 길이 ÷ 기준 길이. 기준 길이가 없으면 null */
export function blockPaceOf(m: MotionParams | undefined, n: MotionSpec, chain: number): number | null {
  const total = blockMotionTarget(m, chain);
  if (total === null || !(n.total > 0)) return null;
  return unifies(m, n) ? Math.max(1e-3, (n.total - n.hit) / (total * (1 - m!.blockHitRatio!))) : n.total / total;
}

type BlockMotion = MotionSpec & { rate: number; /** 짧은 동작의 타격 뒤 남는 시간(초, C.610 — 돌아오는 동작을 그만큼 느리게, 음수면 빠르게) */ hold?: number; /** 준비 동작에 더한 시간(초, C.610 — C.985 부터 음수 = 빠르게) */ extra?: number };

/** 장비 몫을 빼기 전 블록 몸동작 */
function fullMotionOf(p: Pick<CombatParams, 'motion'>, key: string | null, chain: number): BlockMotion | null {
  const n = motionSpecOf(p, key);
  if (!n || !(n.total > 0)) return null;
  const target = fullTarget(p.motion, chain);
  if (target === null) return { total: n.total, hit: n.hit, rate: 1 };
  const k = n.total / target;
  // 긴 동작은 빠르게 (GDD 7절 v6.106·v6.295): 타격 = 그림 타격 비율 × 기준 길이
  if (k >= 1) return { total: target, hit: Math.min(target, Math.max(0, n.hit) / k), rate: k };
  // 짧은 동작 = 바라처럼 '준비 → 타격 → 돌아옴' (GDD 7절 v6.320 정정, C.610 — 옛 C.603 '모션 전체를 느리게 늘임'은 교·조의 마무리가 슬로우):
  // 남는 시간(기준 길이 − 동작 길이)을 먼저 준비 동작(타격 앞)에 — 최대 windupStretchMax 배까지 — 나머지는 타격 자세 멈춤(이펙트가 보이는 동안). 돌아오는 동작은 원래 빠르기.
  // 타격 = 늘인 준비 동작 끝 · hold = 타격 뒤 멈춤(초)
  const spare = target - n.total;
  const h = Math.max(0, n.hit);
  const windupExtra = Math.min(spare, h * Math.max(0, (p.motion?.windupStretchMax ?? 2) - 1));
  return { total: target, hit: Math.min(target, h + windupExtra), rate: 1, hold: spare - windupExtra, extra: windupExtra };
}

/**
 * 간격(interval 초)이 모션보다 짧으면 최대 fastMax 배속까지 빨리 감고, 그래도 넘치면 넘치는 만큼 앞부분(준비 동작 = 첫 타격 전)을 자른다 (GDD 7-2, 모든 몸·모든 모션 공통).
 * 예: 0.6초 모션 → 1.5배속 0.4초 → 간격 0.3초면 앞 0.1초(재생 시간) 자름. 타격 프레임은 자르지 않는다 — 준비 동작을 다 잘라도 넘치면 타격부터 끝까지 재생(그만큼 다음 동작이 덮는다).
 * interval 이 null(뒤에 기다리는 것 없음)이면 원래 속도
 */
export function fitMotion(m: MotionSpec, interval: number | null, fastMax: number): MotionFit {
  const total = Math.max(0, m.total);
  const hit = Math.min(total, Math.max(0, m.hit));
  if (interval === null || interval >= total || total <= 0) return { rate: 1, trim: 0, length: total, hitIn: hit };
  const rate = Math.max(1, Math.min(fastMax, total / Math.max(1e-6, interval)));
  const scaled = total / rate;
  const cut = Math.min(Math.max(0, scaled - interval), hit / rate);
  return { rate, trim: cut * rate, length: scaled - cut, hitIn: hit / rate - cut };
}

/** 블록 키의 몸동작 (없으면 기본값). params.motion 이 없으면 null */
export function motionSpecOf(p: Pick<CombatParams, 'motion'>, key: string | null): MotionSpec | null {
  const m = p.motion;
  if (!m) return null;
  return (key ? m.blockBy?.[key] : undefined) ?? m.block;
}

/** 타격 지연 틱 수 (0 이면 바로). 올림 (GDD 224장 3, C.367): 반올림이면 모션 타격 프레임보다 최대 반 틱(50ms) 먼저 들어갈 수 있다 — 화면은 늦은 쪽에 모션을 맞춘다 */
export function hitDelayTicks(p: Pick<CombatParams, 'tickSeconds'>, seconds: number): number {
  return Math.max(0, Math.ceil((seconds > 0 ? seconds : 0) / p.tickSeconds - 1e-6));
}

/** 블록 공격의 타격 지연(초): 계열·단계 키 → 기본값(= 몸동작 타격 프레임 시각, 1배). 블록 모션 기준 길이(GDD 7절 v6.106, C.476)가 있으면 그 배율로.
 *  블록 피해 = 몸동작 타격 순간에 바로 (GDD 7절 v6.225, 사용자 2026-11-27 "스킬은 쓰면 그냥 모션에 맞춰서 딜 들어가게 하자", C.551):
 *  지연 = 몸 몫 ÷ max(1, 배율)만 — 이펙트·투사체 도착 시각을 기다리지 않는다(옛 C.512 '+ 1배 이펙트 몫' 폐기). 이펙트는 화면에서 1배로 보이기만 */
export function blockHitDelayOf(p: Pick<CombatParams, 'hitDelay' | 'motion'>, key: string | null, chain = chainOfKey(key)): number {
  const m = fullMotionOf(p, key, chain);
  const f = cutRate(p.motion);
  // 블록 피해 = 몸 타격 순간 (GDD 7절 v6.225·v6.320, C.610 — 옛 C.603 '타격 지연 표 ÷ 배율(늘임 포함)') · 모든 계열 같은 타격 시각 (v6.699, C.985)
  const d = (key ? p.hitDelay.blockBy?.[key] : undefined) ?? p.hitDelay.block;
  if (!m) return d; // 몸동작 없는 몸
  const u = d > 0 ? unifiedMotion(p, key, chain) : null; // 표가 0 = 바로
  if (u) return u.hit;
  if (!(m.rate > 0) || fullTarget(p.motion, chain) === null) return d * f; // 기준 길이가 없으면 타격 지연 표 그대로(옛 동작)
  // 긴 동작 = ÷ 배율 · 짧은 동작 = 원래 타격 + 준비 동작에 더한 시간 (= 몸동작 표 타격과 같은 값 — 타격 지연 표도 처음부터 휘두르는 몸으로 잰다)
  return (d / Math.max(1, m.rate) + (m.extra ?? 0)) * f;
}

/** 블록 공격 타격 지연 키: 계열 공격 = `계열:단계(1~3)`, 콤보 'combo', 해방 블록 'liberation', 그 밖(계열 없는 기본 블록) null */
export function blockHitKey(family: string | null, chain: number): string | null {
  return family ? `${family}:${Math.max(1, Math.min(3, chain))}` : null;
}
