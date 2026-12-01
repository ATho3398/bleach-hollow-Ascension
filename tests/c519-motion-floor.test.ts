// C.602 (GDD 7절 v6.295 — 사용자 2026-12-01 "모션 먼저 나오고, 딜레이 n초동안 멀뚱히 있다가 다음 공격 하거든?? 블록 누른 시점부터 선딜레이, 딜 들어가는 시점, 후딜레이 싹 맞추고,
// 그 딜레이동안 모션이 정확히 나오게 해서 기다린다는 느낌보단, 스킬 사용중이구나가 느껴지게"): 옛 C.519(v6.167 '배율 하한 1배 · 남는 시간 기본 대기')를 뒤집는다 —
// 블록 몸동작은 기준 길이를 꽉 채운다(짧은 동작은 느리게, 긴 동작은 빠르게). 타격 = 그림 타격 비율 × 기준 길이(엔진 몸 몫 ÷ 배율). 이펙트는 1배 그대로(C.512).
// 옛 C.519 기대값: bodyPace 하한 1 · 재생기 lengthMs 늘이지 않음 · 짧은 몸은 1배로 끝나고 대기 동작.
import './helpers/rigMotions'; // 종이인형 동작 데이터 채우기 (C.509)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { RIG_PACKS } from '../src/data/art/rig/pose';
import { blockHitDelayOf, blockHitKey, blockMotionOf, blockMotionTarget, defaultCombatParams } from '../src/engine/combat/combat';
import type { PixelFxStage } from '../src/engine/faction';
import { createAnimPlayer } from '../src/ui/bha/animPlayer';
import { attackCueOf, blockBodyMs, bodyPace, cueHitParts, hitDelaysOf, motionsOf, paced, type AttackCue } from '../src/ui/attackFx';
import { ATTACK_FX } from '../src/ui/attackFxConfig';
import { pixelPlan } from '../src/ui/pixelAttack';
import { blockEvent, bodyRig, measureBlockMs } from './helpers/blockMotionLength';

const LEN = [1.2, 1.2, 1.2]; // C.552 (GDD 7절 v6.226): 기본(1·2단계) = 체인 무관 1.2초 — 옛 [0.8, 1.0, 1.2]
const ALL_LOOKS = RIG_PACKS.flatMap((p) => Object.keys(p.rig.looks));
const FACS = ['hollow', 'shinigami'] as const;

describe('재생 배율 = 실제 길이 ÷ 기준 길이 그대로 (bodyPace — 옛 하한 1배 폐기)', () => {
  it('느린 몸(배율 < 1)은 그 배율로 느리게, 빠른 몸은 그대로, 값 없음 = 1', () => {
    expect(bodyPace(0.136)).toBeCloseTo(0.136, 9); // 옛 1
    expect(bodyPace(0.999)).toBeCloseTo(0.999, 9);
    expect(bodyPace(1)).toBe(1);
    expect(bodyPace(1.333)).toBe(1.333);
    expect(bodyPace(undefined)).toBe(1);
    expect(bodyPace(0)).toBe(1);
  });
  it('몸통박치기(holdMs 포함)도 기준 길이에 맞춰 늘거나 준다', () => {
    const lv = ATTACK_FX.chain3;
    expect(paced(lv, bodyPace(0.4)).holdMs).toBeCloseTo(lv.holdMs / 0.4, 9); // 옛: 그대로
    expect(paced(lv, bodyPace(2)).holdMs).toBeCloseTo(lv.holdMs / 2, 9);
  });
  it('도트 연결 동작 몸 빠르기 = 시전 속도 × 배율', () => {
    const st: PixelFxStage = { hits: 1, gaps: [], speed: 1.25, layers: [], bodies: { male: { chain: [{ id: 'straight', rate: 1 }], bodyAt: 100, bodyFromHit: false } } };
    expect(pixelPlan(st, 'male', bodyPace(0.4)).body!.speed).toBeCloseTo(0.5, 9); // 옛 1.25(하한)
    expect(pixelPlan(st, 'male', bodyPace(2)).body!.speed).toBeCloseTo(2.5, 9);
  });
});

describe('재생기 길이 맞춤(lengthMs) = 꽉 채움: 짧으면 늘이고 길면 줄인다', () => {
  const clip = { action: 'skill', frames: ['a', 'b', 'c', 'd'], frameMs: [100, 100, 100, 100], hitFrame: 2, mode: 'once' } as never;
  const idle = { action: 'idle', frames: ['i1', 'i2'], frameMs: [150, 150], hitFrame: 0, mode: 'loop' } as never;
  it('프레임 그림: 400ms 동작에 1200ms 를 주면 1/3 배속으로 1200ms 동안 — 끝난 뒤에야 대기(idle)', () => {
    const shown: string[] = [];
    const p = createAnimPlayer({ skill: clip, idle }, 'still', { show: (u: string) => shown.push(u) } as never);
    p.setLoop('idle');
    let end = -1;
    let t = 0;
    p.play('skill', { lengthMs: 1200, onEnd: () => { end = t; } });
    while (t < 1300) {
      t++;
      p.advance(1);
      if (t === 1100) expect(p.playing).toBe('skill'); // 옛: 400ms 에 끝나고 대기
    }
    expect(Math.abs(end - 1200)).toBeLessThanOrEqual(2);
    expect(p.playing).toBe('idle');
  });
  it('긴 동작은 줄인다: 400ms 동작에 200ms → 2배속', () => {
    const p = createAnimPlayer({ skill: clip }, 'still', { show: () => {} } as never);
    let end = -1;
    let t = 0;
    p.play('skill', { lengthMs: 200, onEnd: () => { end = t; } });
    while (t < 400) {
      t++;
      p.advance(1);
    }
    expect(Math.abs(end - 200)).toBeLessThanOrEqual(2);
  });
});

describe('실제 종족 데이터 전 외형(종이인형 × 호로·사신 × 계열 × 1~3체인): 몸동작 = 기준 길이 꽉 채움', () => {
  for (const look of ALL_LOOKS) {
    it(`${look}: 몸동작 = 기준 길이(서 있는 구간 0) · 엔진 타격 = 원래 시각 ÷ 배율`, () => {
      for (const fac of FACS) {
        const b = bodyRig(look, fac);
        const p = defaultCombatParams();
        p.motion = motionsOf({ player: b.player, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.motion! });
        p.hitDelay = hitDelaysOf({ player: b.player, enemy: null, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.hitDelay });
        for (const fam of b.familyIds) {
          for (const c of [1, 2, 3]) {
            const r = measureBlockMs(bodyRig(look, fac), fam, c, true);
            expect(r.play).toBeCloseTo(r.pace, 9); // 화면 재생 배율 = 배율 그대로
            // 옛: ≤ 기준 길이(짧은 몸은 남음). 도트 연결 동작(chain)은 이펙트가 몸보다 먼저 시작하는 앞 기다림(shift, 1배 — 몸 배율 밖)만큼 짧을 수 있다(최대 약 50ms, 몸이 움직이기 전 — 동작 뒤 서 있는 구간 아님).
            if (r.ms > 0 && look !== 'ichigo-bloody') { // ichigo-bloody = 연결 동작 그림이 일부 없는 몸(재생 0~90ms — 측정 밖)
              const d = r.ms - LEN[c - 1]! * 1000;
              expect(d, `${fac} ${fam} ${c}체인 ${r.kind} ${r.ms}ms`).toBeLessThanOrEqual(6);
              if (r.kind !== 'lunge') expect(d, `${fac} ${fam} ${c}체인 ${r.kind} ${r.ms}ms`).toBeGreaterThanOrEqual(r.kind === 'chain' ? -60 : -6);
            }
            const key = blockHitKey(fam, c)!;
            const m = blockMotionOf(p, key, c)!;
            const n = p.motion.blockBy![key]!;
            expect(m.total).toBeCloseTo(LEN[c - 1]!, 9);
            expect(m.hit).toBeCloseTo(Math.min(m.total, n.hit / m.rate), 9); // 옛 ÷ max(1, 배율)
            expect(Math.abs(m.rate - r.pace)).toBeLessThan(0.01);
            const cue = attackCueOf(blockEvent(fam, c), 3, b.familyFx) as AttackCue;
            const parts = cueHitParts(cue, b.player, b.slot);
            expect(Math.abs(blockHitDelayOf(p, key, c) - parts.hitMs / 1000 / m.rate)).toBeLessThanOrEqual(0.003);
            expect(Math.abs(blockHitDelayOf(p, key, c) - m.hit)).toBeLessThanOrEqual(0.003);
          }
        }
      }
    });
  }
});

/** 재생기가 블록 동작(대기 아님)을 트는 동안 실제 재생 배율(playbackRate)을 모은다 */
function watchRates(p: ReturnType<typeof bodyRig>['player']): number[] {
  const out: number[] = [];
  const adv = p.advance.bind(p);
  p.advance = (dt: number) => {
    if (p.playing && p.playing !== 'idle') out.push(p.playbackRate ?? 1);
    adv(dt);
  };
  return out;
}

describe('짧은 동작은 느리게 기준 길이 끝까지 (옛: 1배로 끝나고 대기 동작)', () => {
  const cases: [string, string, string, string, number][] = [
    ['아란칼 조 3체인(가장 짧은 몸 ×0.136)', 'arrancar-base', 'hollow', 'family-a', 3],
    ['사신 학생(평대원) 참 1체인', 'shinigami-base', 'shinigami', 'family-a', 1],
    ['길리안 교 3체인(손 모션 없음 — 대신 동작)', 'gillian-base', 'hollow', 'family-b', 3],
    ['덩치 조 3체인', 'brute-base', 'hollow', 'family-a', 3],
  ];
  for (const [name, look, fac, fam, c] of cases) {
    it(`${name}: 기준 길이 동안 블록 동작이 돌고 끝나야 대기`, () => {
      const b = bodyRig(look, fac);
      b.player.setLoop('idle');
      const target = blockMotionTarget(BALANCE.provisional.combat.motion, c)! * 1000;
      const r = measureBlockMs(b, fam, c, true);
      expect(r.pace).toBeLessThan(1);
      expect(r.play).toBeCloseTo(r.pace, 9);
      expect(r.ms).toBeLessThanOrEqual(target + 6);
      expect(r.ms).toBeGreaterThanOrEqual(target - (r.kind === 'chain' ? 60 : 6)); // 멀뚱히 서 있는 구간 없음 (연결 동작 앞 기다림만 — 위 설명)
    });
  }
  it('짧은 동작을 트는 동안 실제 재생 배율 < 1 (느리게)', () => {
    const b = bodyRig('arrancar-base', 'hollow');
    const rates = watchRates(b.player);
    measureBlockMs(b, 'family-a', 3, true);
    expect(rates.length).toBeGreaterThan(0);
    expect(Math.min(...rates)).toBeLessThan(1);
  });
  it('긴 동작(사신 길리안 몸 참 3체인, 배율 1.45)은 빨라져 기준 길이 안에 끝난다', () => {
    const g = bodyRig('gillian-base', 'shinigami');
    const rates = watchRates(g.player);
    const r = measureBlockMs(g, 'family-a', 3, true);
    expect(r.kind).toBe('chain');
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(r.play - 1e-6);
    const nat = blockBodyMs(attackCueOf(blockEvent('family-a', 3), 3, bodyRig('gillian-base', 'shinigami').familyFx) as AttackCue, bodyRig('gillian-base', 'shinigami').player, 'male')!;
    expect(r.pace).toBeGreaterThan(1);
    expect(r.play).toBeCloseTo(r.pace, 9);
    expect(nat.totalMs).toBeGreaterThan(1200);
    expect(Math.abs(r.ms - 1200)).toBeLessThanOrEqual(3);
  });
});
