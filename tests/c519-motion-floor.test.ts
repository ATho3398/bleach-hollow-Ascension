// C.610 (GDD 7절 v6.320 정정 — 사용자 2026-12-02 "지금 모션 이상해. 바라는 딱 좋은데, 교는 박치기 하고 나서 이빨 표시 뜨고 돌아오는게 슬로우, 조는 쓰는 동시에 발톱 이펙트 뜨고
// 돌아오는게 슬로우. 바라처럼 행동 준비하는 모션-딜(타격 이펙트)-원래 자세로 돌아오는 모션 이렇게 해야지."): 블록 몸동작은 기준 길이를 채우되
// 짧은 동작은 준비 동작(타격 앞)만 늘이고(최대 windupStretchMax 배) 남는 시간은 타격 자세 멈춤 — 돌아오는 동작은 원래 빠르기. 긴 동작은 그대로 빠르게(배율).
// 첫 동작은 처음부터(조 할퀴기 '타격 프레임부터'도 휘두르기를 보인다). 엔진 타격 = 늘인 준비 동작 끝.
// 옛 C.603 기대값: bodyPace 하한 없음(0.136 그대로) · 재생기 lengthMs 꽉 채움(짧은 동작 1/3 배속) · 엔진 타격 = 원래 시각 ÷ 배율.
// 옛 C.519 기대값: bodyPace 하한 1 · 재생기 lengthMs 늘이지 않음 · 짧은 몸은 1배로 끝나고 대기 동작.
import './helpers/rigMotions'; // 종이인형 동작 데이터 채우기 (C.509)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { RIG_PACKS } from '../src/data/art/rig/pose';
import { blockHitDelayOf, blockHitKey, blockMotionOf, defaultCombatParams } from '../src/engine/combat/combat';
import type { PixelFxStage } from '../src/engine/faction';
import { createAnimPlayer } from '../src/ui/bha/animPlayer';
import { attackCueOf, blockBodyMs, bodyPace, cueHitParts, hitDelaysOf, motionsOf, paced, type AttackCue } from '../src/ui/attackFx';
import { ATTACK_FX } from '../src/ui/attackFxConfig';
import { pixelPlan } from '../src/ui/pixelAttack';
import { blockEvent, bodyRig, measureBlockMs } from './helpers/blockMotionLength';

const LEN = [1.2, 1.2, 1.2]; // C.552 (GDD 7절 v6.226): 기본(1·2단계) = 체인 무관 1.2초 — 옛 [0.8, 1.0, 1.2]
const ALL_LOOKS = RIG_PACKS.flatMap((p) => Object.keys(p.rig.looks));
const FACS = ['hollow', 'shinigami'] as const;
const STRETCH = BALANCE.provisional.combat.motion.windupStretchMax!;

describe('재생 배율: 긴 동작만 빠르게, 짧은 동작은 1배 (bodyPace — C.610)', () => {
  it('배율 < 1 이면 1(늘이지 않음 — 남는 시간은 엔진이 준비 동작·타격 멈춤에), 빠른 몸은 그대로, 값 없음 = 1', () => {
    expect(STRETCH).toBe(2);
    expect(bodyPace(0.136)).toBe(1); // 옛 C.603 0.136
    expect(bodyPace(0.999)).toBe(1);
    expect(bodyPace(1)).toBe(1);
    expect(bodyPace(1.333)).toBe(1.333);
    expect(bodyPace(undefined)).toBe(1);
    expect(bodyPace(0)).toBe(1);
  });
  it('몸통박치기: 짧으면 그대로, 길면 줄인다', () => {
    const lv = ATTACK_FX.chain3;
    expect(paced(lv, bodyPace(0.4)).holdMs).toBe(lv.holdMs); // 옛 C.603 ÷ 0.4
    expect(paced(lv, bodyPace(2)).holdMs).toBeCloseTo(lv.holdMs / 2, 9);
  });
  it('도트 연결 동작 몸 빠르기 = 시전 속도 × 배율(1 이상)', () => {
    const st: PixelFxStage = { hits: 1, gaps: [], speed: 1.25, layers: [], bodies: { male: { chain: [{ id: 'straight', rate: 1 }], bodyAt: 100, bodyFromHit: false } } };
    expect(pixelPlan(st, 'male', bodyPace(0.4)).body!.speed).toBeCloseTo(1.25, 9); // 옛 C.603 0.5
    expect(pixelPlan(st, 'male', bodyPace(2)).body!.speed).toBeCloseTo(2.5, 9);
  });
});

describe('엔진 블록 시간줄 (blockMotionOf): 짧은 동작 = 준비 동작 늘임(최대 2배) + 타격 멈춤, 긴 동작 = 배율', () => {
  const p = defaultCombatParams();
  const withSpec = (total: number, hit: number) => ({ ...p, motion: { ...p.motion!, blockHitRatio: undefined, blockBy: { 'family-a:1': { total, hit } } } }); // C.985: 옛 식(타격 비율 없는 params·긴 연출)만 본다 — 모든 계열 같은 타격 시각은 tests/c985-family-timing
  it('0.4초(타격 0.2) → 1.2초: 준비 0.2 → 0.4(2배) · 타격 0.4 · 멈춤 0.6 · 돌아옴 0.2(원래)', () => {
    const m = blockMotionOf(withSpec(0.4, 0.2), 'family-a:1', 1)!;
    expect(m).toMatchObject({ total: 1.2, rate: 1 });
    expect(m.hit).toBeCloseTo(0.4, 9);
    expect(m.extra).toBeCloseTo(0.2, 9);
    expect(m.hold).toBeCloseTo(0.6, 9);
    expect(m.hit + m.hold! + (0.4 - 0.2)).toBeCloseTo(1.2, 9); // 준비 + 멈춤 + 돌아옴 = 기준 길이
  });
  it('바라 같은 몸(0.933 · 타격 0.533) → 1.2초: 준비만 조금 늘고 멈춤 0', () => {
    const m = blockMotionOf(withSpec(0.933, 0.533), 'family-a:1', 1)!;
    expect(m.hit).toBeCloseTo(0.8, 9);
    expect(m.hold).toBeCloseTo(0, 9);
  });
  it('긴 동작(1.8 · 타격 0.9) → 배율 1.5, 타격 0.6 (옛 그대로)', () => {
    const m = blockMotionOf(withSpec(1.8, 0.9), 'family-a:1', 1)!;
    expect(m.rate).toBeCloseTo(1.5, 9);
    expect(m.hit).toBeCloseTo(0.6, 9);
    expect(m.hold).toBeUndefined();
  });
  it('엔진 타격 지연 = 타격 지연 표 ÷ 배율 + 준비 동작에 더한 시간 (표 = 몸동작 표 타격이면 같은 값)', () => {
    const q = withSpec(0.4, 0.2);
    q.hitDelay = { ...q.hitDelay, blockBy: { 'family-a:1': 0.2 } };
    expect(blockHitDelayOf(q, 'family-a:1', 1)).toBeCloseTo(0.4, 9);
  });
});

describe('재생기 준비 동작 길이(windupMs)·타격 멈춤(afterHitHoldMs)', () => {
  const clip = { action: 'skill', frames: ['a', 'b', 'c', 'd'], frameMs: [100, 100, 100, 100], hitFrame: 2, mode: 'once' } as never;
  const idle = { action: 'idle', frames: ['i1', 'i2'], frameMs: [150, 150], hitFrame: 0, mode: 'loop' } as never;
  it('프레임 그림: 타격 200ms 동작을 준비 400ms + 멈춤 400ms → 타격 400ms, 끝 1000ms(돌아옴 200ms 원래 빠르기)', () => {
    const p = createAnimPlayer({ skill: clip, idle }, 'still', { show: () => {} } as never);
    p.setLoop('idle');
    let end = -1;
    let hit = -1;
    let t = 0;
    const r = p.play('skill', { windupMs: 400, afterHitHoldMs: 400, onHit: () => { hit = t; }, onEnd: () => { end = t; } })!;
    expect(r).toEqual({ durationMs: 1000, hitAtMs: 400 });
    while (t < 1200) {
      t++;
      p.advance(1);
      if (t === 300) expect(p.playbackRate).toBeCloseTo(0.5, 9); // 준비 동작 = 반 빠르기
    }
    expect(Math.abs(hit - 400)).toBeLessThanOrEqual(2);
    expect(Math.abs(end - 1000)).toBeLessThanOrEqual(2);
    expect(p.playing).toBe('idle');
  });
  it('긴 동작은 줄인다: 400ms 동작에 200ms → 2배속 (lengthMs 그대로)', () => {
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

describe('실제 종족 데이터 전 외형(종이인형 × 호로·사신 × 계열 × 1~3체인): 준비 → 타격 → 돌아옴, 몸 타격 = 엔진 타격', () => {
  for (const look of ALL_LOOKS) {
    it(`${look}: 몸동작 = 기준 길이 · 몸 타격 = 엔진 타격 · 타격 = 총 길이 ÷ 3 (C.985)`, () => {
      for (const fac of FACS) {
        const b = bodyRig(look, fac);
        const p = defaultCombatParams();
        p.motion = motionsOf({ player: b.player, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.motion! });
        p.hitDelay = hitDelaysOf({ player: b.player, enemy: null, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.hitDelay });
        for (const fam of b.familyIds) {
          for (const c of [1, 2, 3]) {
            const r = measureBlockMs(bodyRig(look, fac), fam, c, true);
            const key = blockHitKey(fam, c)!;
            const m = blockMotionOf(p, key, c)!;
            const n = p.motion.blockBy![key]!;
            const tag = `${fac} ${fam} ${c}체인 ${r.kind} ${r.ms}ms`;
            expect(m.total).toBeCloseTo(LEN[c - 1]!, 9);
            // C.985 (GDD 7절 v6.699): 모든 계열·몸의 타격 = 총 길이 ÷ 3, 돌아오는 동작 = 남은 시간(길면 빠르게, 짧으면 느리게) — 옛: 준비 동작 늘임 ≤ 2배(계열마다 타격이 달랐다)
            if (n.total < 3) {
              expect(m.hit, tag).toBeCloseTo(m.total / 3, 9);
              expect(m.hit + m.hold! + (n.total - n.hit) / m.rate, tag).toBeCloseTo(m.total, 6); // 준비 + 멈춤 + 돌아옴(원래 빠르기) = 기준 길이
            }
            expect(Math.abs(blockHitDelayOf(p, key, c) - m.hit), tag).toBeLessThanOrEqual(0.003); // 엔진 피해 = 몸 타격
            const cue = attackCueOf(blockEvent(fam, c), 3, b.familyFx) as AttackCue;
            expect(Math.abs(cueHitParts(cue, b.player, b.slot).hitMs / 1000 - n.hit), tag).toBeLessThanOrEqual(0.003); // 타격 지연 표 = 처음부터 휘두르는 몸
            if (r.ms > 0 && look !== 'ichigo-bloody' && r.kind !== 'lunge') { // ichigo-bloody = 연결 동작 그림이 일부 없는 몸(재생 0~90ms — 측정 밖)
              expect(Math.abs(r.ms - LEN[c - 1]! * 1000), tag).toBeLessThanOrEqual(r.kind === 'chain' ? 60 : 6); // 서 있는 구간 없음
              if (r.hitMs >= 0) expect(Math.abs(r.hitMs - m.hit * 1000), tag).toBeLessThanOrEqual(r.kind === 'chain' ? 60 : 6); // 몸 타격 = 엔진 타격
            }
          }
        }
      }
    });
  }
});

describe('조 할퀴기 = 처음부터 휘두른다 (옛: 타격 프레임부터 — 쓰는 순간 발톱 이펙트·피해)', () => {
  it('아란칼 조 1체인: 엔진 타격 > 0 (누른 순간 아님) · 몸 타격이 그 순간', () => {
    const b = bodyRig('arrancar-base', 'hollow');
    const r = measureBlockMs(b, 'family-a', 1, true);
    expect(r.spec!.hit).toBeGreaterThan(0.1);
    expect(Math.abs(r.hitMs - r.spec!.hit * 1000)).toBeLessThanOrEqual(60);
  });
  it('긴 동작(사신 길리안 몸 참 3체인)은 빨라져 기준 길이 안에 끝난다', () => {
    const g = bodyRig('gillian-base', 'shinigami');
    const r = measureBlockMs(g, 'family-a', 3, true);
    expect(r.kind).toBe('chain');
    const nat = blockBodyMs(attackCueOf(blockEvent('family-a', 3), 3, bodyRig('gillian-base', 'shinigami').familyFx) as AttackCue, bodyRig('gillian-base', 'shinigami').player, 'male')!;
    expect(r.pace).toBeGreaterThan(1);
    expect(r.play).toBeCloseTo(r.pace, 9);
    expect(nat.totalMs).toBeGreaterThan(1200);
    expect(Math.abs(r.ms - 1200)).toBeLessThanOrEqual(60);
  });
});
