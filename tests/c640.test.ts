// C.640 (GDD 6-8 v6.367, 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해."): 일반 모험 맨 위 ★ '다 키운 몸'
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { STAT_IDS } from '../src/data/schema';
import {
  clampDifficulty, clampExpeditionDifficulty, difficultyEnemyScale, difficultyGoldMultiplier, difficultyRefStat, difficultyRewardMultiplier, isPeakDifficulty,
  MAX_DIFFICULTY, MAX_EXPEDITION_DIFFICULTY, PEAK_DIFFICULTY, peakRefStat, recommendedDifficulty, unlockedByTier,
} from '../src/engine/difficulty';
import { evCaps, refStatOf, STAT_MAX } from '../src/engine/evolution';
import { maxEvAllocation, maxInvest } from '../scripts/lib/peakDifficulty';
import { evoProfileTargets } from '../scripts/lib/evoProfile';
import { chooseDifficulty, createExpedition, restoreExpedition, serializeExpedition } from '../src/engine/expedition';
import { difficultyLabels } from '../src/engine/faction';
import { towerStar } from '../src/engine/tower';
import { newSaveData, sanitizeDifficulty, unlockDifficultyFor } from '../src/game';
import { difficultyButtonText, difficultyDetail, difficultyFoeText, difficultyInfo } from '../src/ui/planView';

const DX = BALANCE.provisional.difficulty;
const DECK = ['prey-nest-a', 'prey-nest-a', 'elite-den-a', 'rest-a'];
const mk = (difficulty?: number) => createExpedition({ factionId: 'hollow', seed: 11, hunger: 10, condition: 100, deck: DECK, ...(difficulty !== undefined ? { difficulty } : {}) });

describe("C.640 '다 키운 몸' ★ — 범위·기준 능력치", () => {
  it('★ 단계 수 + 1 = 일반 모험 맨 위 ★. 탑·스토리 등은 ★1~단계 수 그대로', () => {
    expect(MAX_DIFFICULTY).toBe(4);
    expect(PEAK_DIFFICULTY).toBe(5);
    expect(MAX_EXPEDITION_DIFFICULTY).toBe(5);
    expect(clampDifficulty(5)).toBe(4);
    expect(clampExpeditionDifficulty(5)).toBe(5);
    expect(clampExpeditionDifficulty(9)).toBe(5);
    expect(isPeakDifficulty(5)).toBe(true);
    expect(isPeakDifficulty(4)).toBe(false);
    // 탑 41~50층은 계속 ★4 (탑은 건드리지 않음)
    expect(towerStar(50)).toBe(4);
    // 권장 ★ 는 단계 그대로 — '다 키운 몸' ★ 는 기본 선택이 아니다
    expect(recommendedDifficulty(3)).toBe(4);
  });

  it('C.642 기준 능력치 = 마지막 단계 기준 능력치 + 노력치 실제 총 상한(3200) ÷ 능력치 수 (진화체 능력 기준 472 가 아님)', () => {
    expect(evCaps(3).total).toBe(3200);
    const want = refStatOf(3) + evCaps(3).total / STAT_IDS.length;
    expect(peakRefStat()).toBeCloseTo(want, 9);
    expect(difficultyRefStat(5)).toBeCloseTo(want, 9);
    expect(difficultyRefStat(4)).toBe(refStatOf(3));
    expect(peakRefStat()).toBeGreaterThan(refStatOf(3));
  });

  it('적 배율 = hpGrowth·attackGrowth 식 × peak 보정 (일반·강적 따로), ★4 보다 세다', () => {
    const k = peakRefStat() / refStatOf(0);
    const n = difficultyEnemyScale(5, 'normal');
    expect(n.hp).toBeCloseTo((1 + (k - 1) * DX.hpGrowth) * DX.peak.normal.hp, 9);
    expect(n.attack).toBeCloseTo((1 + (k - 1) * DX.attackGrowth) * DX.peak.normal.attack, 9);
    const e = difficultyEnemyScale(5, 'elite');
    expect(e.hp).toBeCloseTo((1 + (k - 1) * DX.hpGrowth) * DX.peak.elite.hp, 9);
    expect(e.attack).toBeCloseTo((1 + (k - 1) * DX.attackGrowth) * DX.peak.elite.attack, 9);
    expect(n.hp).toBeGreaterThan(difficultyEnemyScale(4, 'normal').hp);
    expect(e.hp).toBeGreaterThan(difficultyEnemyScale(4, 'elite').hp);
    // ★4 이하 배율은 peak 보정과 무관
    expect(difficultyEnemyScale(4, 'normal').hp).toBeCloseTo(1 + (refStatOf(3) / refStatOf(0) - 1) * DX.hpGrowth, 9);
  });

  it('보상 배율은 6-8 식 그대로 ★ 하나 더 (먹이·노력치 +25%p·골드 +10%p), 연속 배율도 그대로', () => {
    expect(difficultyRewardMultiplier(5)).toBeCloseTo(1 + 4 * DX.rewardPerStar, 9);
    expect(difficultyGoldMultiplier(5)).toBeCloseTo(1 + 4 * DX.goldPerStar, 9);
    expect(difficultyRewardMultiplier(5, 3)).toBeCloseTo(1 + 4 * DX.rewardPerStar + 3 * DX.streak.foodPerClear, 9);
    expect(difficultyRewardMultiplier(5)).toBeGreaterThan(difficultyRewardMultiplier(4));
  });
});

describe("C.642 측정 '최대치' 칸 = 게임에서 끝까지 키운 4단계", () => {
  it('노력치 = 공격·공속·지능 능력치 상한까지 + 남은 총 상한은 체력 (합 3200), 블록 강화 = 최대', () => {
    const ev = maxEvAllocation(3);
    const room = Math.floor(STAT_MAX - refStatOf(3));
    expect(ev.atk).toBe(room);
    expect(ev.aspd).toBe(room);
    expect(ev.int).toBe(room);
    expect(ev.hp).toBe(evCaps(3).total - 3 * room);
    expect(Object.values(ev).reduce((a, b) => a + (b ?? 0), 0)).toBe(evCaps(3).total);
    const t = evoProfileTargets()[0]!;
    expect(maxInvest(t)).toMatchObject({ skills: 2, enhance: BALANCE.provisional.absorb.enhance.max });
  });
});

describe("C.640 '다 키운 몸' ★ — 열림 (마지막 단계에 처음 닿으면 영구)", () => {
  it('unlockedByTier: 1~3단계 = ★n, 4단계 = ★5', () => {
    expect(unlockedByTier(0)).toBe(1);
    expect(unlockedByTier(2)).toBe(3);
    expect(unlockedByTier(3)).toBe(5);
  });

  it('4단계에 닿으면 열리고, 옛 세이브(연 ★ 4)도 로드 보정에서 열린다. 3단계 몸은 안 열림', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 3;
    s.difficulty.unlocked = 4;
    expect(unlockDifficultyFor(s)).toBe(true);
    expect(s.difficulty.unlocked).toBe(5);
    const old = newSaveData('hollow', 2);
    old.evolution.tierIndex = 3;
    expect(sanitizeDifficulty({ ...old, difficulty: { unlocked: 4, last: 4, streak: { star: 4, count: 2 } } }).unlocked).toBe(5);
    const t3 = newSaveData('hollow', 3);
    t3.evolution.tierIndex = 2;
    expect(sanitizeDifficulty({ ...t3, difficulty: { unlocked: 3, last: 3 } }).unlocked).toBe(3);
  });

  it('환생해도 유지: 4단계에서 1단계로 돌아가도 연 ★ 는 그대로 (마지막 선택 ★5·연속도 보존)', () => {
    const s = newSaveData('hollow', 4);
    s.evolution.tierIndex = 0;
    s.rebirth.count = 1;
    const d = sanitizeDifficulty({ ...s, difficulty: { unlocked: 5, last: 5, streak: { star: 5, count: 3 } } });
    expect(d).toEqual({ unlocked: 5, last: 5, streak: { star: 5, count: 3 } });
  });
});

describe("C.640 '다 키운 몸' ★ — 원정", () => {
  it('출발 ★5 가능 · 열린 범위 밖이면 거부 · ★6 은 없음', () => {
    expect(mk(5).difficulty).toBe(5);
    const a = mk();
    expect(() => chooseDifficulty(a, 5, 4)).toThrow();
    chooseDifficulty(a, 5, 5);
    expect(a.difficulty).toBe(5);
    expect(() => chooseDifficulty(mk(), 6)).toThrow();
  });

  it('중간 저장 사본에 ★5 가 그대로 남는다', () => {
    const e = mk(5);
    const back = restoreExpedition(JSON.parse(JSON.stringify(serializeExpedition(e, 1, 1))));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.exp.difficulty).toBe(5);
  });
});

describe("C.640 '다 키운 몸' ★ — 문구 = 종족 설정", () => {
  for (const fid of ['hollow', 'shinigami']) {
    it(`${fid}: 버튼·한 줄 설명·ⓘ 가 종족 설정 difficulty.peak·peakFoe 로`, () => {
      const f = getFaction(fid);
      const L = difficultyLabels(f);
      expect(L.peak).toBe('다 키운 몸');
      expect(difficultyButtonText(f, 5)).toBe(`★5 ${L.peak}`);
      expect(difficultyButtonText(f, 4)).toBe('★4');
      const foe = difficultyFoeText(f, 5);
      expect(foe).toContain(`4단계(${f.tierNames[3]})`);
      expect(foe).not.toContain('{');
      expect(difficultyInfo(f, 5, 3)).toContain(foe);
      expect(difficultyInfo(f, 5, 3)).not.toContain('권장');
      expect(difficultyDetail(f, 5).title).toBe(`★5 ${L.peak}`);
    });
  }
});
