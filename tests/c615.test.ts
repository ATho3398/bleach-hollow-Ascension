// C.615 (GDD 8-7 v6.329 '진화체 밸런스 = AI 재량', 사용자 2026-12-02 "진화체 밸런스는 뭐 니가 알아서 잡어"): 1차 — 흙 시간당 클리어 3칸 범위 안 · 사신 백련 시작 블록.
// 수치는 balance.ts provisional (흙 혼합·특수 방어막 줄임 · 3단계 되갚기 문턱만 낮춤), 시작 블록은 uniques.json 백련 'start' 규칙(종족 분기 없음).
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { tryGetForm } from '../src/data/evolution';
import { abilityEffectsOf, formAbilitiesOf } from '../src/engine/evolution/formAbilities';
import { createCombat } from '../src/engine/combat/combat';
import { ENEMIES } from '../src/data/enemies';
import { enemyAtDifficulty } from '../src/engine/difficulty';
import { evoBalParams, evoBalTargets } from '../scripts/lib/evoUniqueBalance';
import { EARTH_CLEAR_RATE_KNOWN } from '../scripts/lib/elementTimes';
import { zeroStats } from '../src/engine/evolution/evolution';

const U = BALANCE.provisional.evoUniques.forms;
const thornsOf = (formId: string) => abilityEffectsOf(formAbilitiesOf(tryGetForm(formId)!, zeroStats(), null)).effects.thorns;

describe('흙 되갚기 문턱 = 단계별 (thornsThresholdTier3)', () => {
  it('3단계 흙 = 최대 체력 1.5%, 4단계 흙 = 3.5% 그대로 · 되돌림은 같은 1.9 (4단계 ×1.5)', () => {
    const E = BALANCE.provisional.abilities.element.earth!;
    expect(E.thornsThresholdTier3).toBe(0.01); // C.636 PRD 뒤 0.015 → 0.01 · 되돌림 3단계 2.08
    expect(E.thornsReturnTier3).toBe(1.2); // C.996: 1.12 → 1.2 · C.983: 1.25 → 1.12 · C.980: 1.8 → 1.25 · C.705: 2.08 → 1.8 (체인3 적 행동 지연 삭제 뒤 흙 3단계 강적 시간당 클리어)
    expect(E.thornsThreshold).toBe(0.035);
    const t3 = thornsOf('t3:earth');
    expect(t3?.threshold).toBe(0.01);
    expect(t3?.ret).toBeCloseTo(1.2);
    const t4 = thornsOf('t4:earth:mixed');
    expect(t4?.threshold).toBe(0.035);
    expect(t4?.ret).toBeCloseTo(1.9 * 1.5);
  });
});

describe('흙 혼합·특수 방어막 (보스 시간당 클리어 ±10%)', () => {
  it('토르투가 체인당 0.6%·3초·반사 81%(다 키운 값 4.95 그대로) · 태산압정 체인당 0.7%·상한 4.5% · 무랄라 0.8/1.6/2.8%', () => {
    const tor = U['t4:earth:mixed']!.hollow as Record<string, number>;
    expect([tor.perChain, tor.shieldSeconds, tor.reflect]).toEqual([0.006, 3, 0.81]); // C.961 (옛 기대 0.025)
    expect(tor.reflect! * (1 + tor.reflectGrow!)).toBeCloseTo(4.95);
    const tae = U['t4:earth:mixed']!.shinigami as Record<string, number>;
    expect([tae.perChain, tae.cap]).toEqual([0.007, 0.045]); // C.961 (옛 기대 0.025·0.15)
    const mur = U['t4:earth:special']!.hollow as Record<string, number>;
    expect([mur.s1, mur.s2, mur.s3]).toEqual([0.008, 0.016, 0.028]); // C.961 (옛 기대 0.02·0.04·0.07)
    expect(mur.s1! * (1 + mur.shieldGrow!)).toBeCloseTo(0.012); // C.961 기울기 3 → 0.5 (옛 기대 0.08) // C.625 기울기 6 → 3 · C.621 기울기 21.5 → 6 (다 키운 값이 넘쳐 모양 넓이 +42%)
  });
  it('시간당 클리어 목표 미달로 남긴 칸 = C.645 측정 누적 제거로 생긴 4단계 4칸만 (옛 기대 = 없음)', () => {
    expect(Object.keys(EARTH_CLEAR_RATE_KNOWN).sort()).toEqual(['4단계 mixed 보스', '4단계 physical 강적', '4단계 physical 보스', '4단계 special 보스']);
    for (const why of Object.values(EARTH_CLEAR_RATE_KNOWN)) expect(why).toMatch(/C\.645/);
  });
});

describe('사신 백련 = 전투 시작 블록 받음', () => {
  const elite = ENEMIES.find((e) => e.class === 'elite')!;
  const trayAtStart = (formId: string, factionId: string, on = true, nonVoid = false) => {
    const t = evoBalTargets().find((x) => x.formId === formId && x.factionId === factionId)!;
    // 폭주(허) 블록은 백련도 저절로 받는다(평소 출현표 몫) — 그 밖의 블록만 센다
    return createCombat(1, { enemy: enemyAtDifficulty(elite, 4), params: { ...evoBalParams(t, on, false) } }).tray.filter((b) => !nonVoid || b.kind !== 'void').length;
  };
  it('백련 = 시작 블록 startBlocks(2)개 — 저절로 안 생기는 몸이라 공통 시작 블록 3개는 못 받는다', () => {
    expect((U['t4:normal:physical']!.shinigami as Record<string, number>).startBlocks).toBe(2);
    expect(trayAtStart('t4:normal:physical', 'shinigami', true, true)).toBe(2);
    expect(trayAtStart('t4:normal:physical', 'shinigami', false)).toBe(BALANCE.provisional.combat.startBlocks); // 능력 끔 = 보통 몸
    expect(trayAtStart('t4:normal:physical', 'hollow')).toBe(BALANCE.provisional.combat.startBlocks);
  });
});
