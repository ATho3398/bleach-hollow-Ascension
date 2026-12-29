// C.678 (GDD 6-8 v6.405, 레벨 디자인 v3 코딩 A): 연속 난이도 R·A — ★1~★5 는 별칭(옛 값 그대로), R 단조, 쉬움 < 노멀 < 어려움
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { difficultyEnemyScale, difficultyFactor, PEAK_DIFFICULTY, stageEnemyScale, stageRA, stageScaleFor, stageBalance } from '../src/engine/difficulty';

const DX = BALANCE.provisional.difficulty;
/** 옛 ★ 식 (C.676 까지의 difficultyEnemyScale 그대로) */
function oldScale(s: number, cls?: string) {
  const k = difficultyFactor(s);
  const ease = cls === 'elite' ? DX.eliteEase[s] : cls === 'normal' ? DX.normalEase[s] : undefined; // 일반 ★1 보정 = C.996
  const peak = s === PEAK_DIFFICULTY ? (cls === 'elite' ? DX.peak.elite : DX.peak.normal) : undefined;
  const be = cls === 'boss' ? DX.bossEase[s] : undefined; // C.908 ★별 보스 보정(★4)
  return { hp: (1 + (k - 1) * DX.hpGrowth) * (ease?.hp ?? 1) * (peak?.hp ?? 1) * (be?.hp ?? 1), attack: (1 + (k - 1) * DX.attackGrowth) * (ease?.attack ?? 1) * (peak?.attack ?? 1) * (be?.attack ?? 1) };
}

describe('C.678 연속 난이도 R·A', () => {
  it('★1~★5 × 일반·강적·보스 = 옛 값(소수 6자리)', () => {
    for (let s = 1; s <= PEAK_DIFFICULTY; s++) for (const cls of ['normal', 'elite', 'boss']) {
      const a = difficultyEnemyScale(s, cls), b = oldScale(s, cls);
      expect(a.hp).toBeCloseTo(b.hp, 6);
      expect(a.attack).toBeCloseTo(b.attack, 6);
    }
  });
  it('R 이 오르면 체력은 단조 증가 (일반·보스)', () => {
    let prev = 0;
    for (let R = 30; R <= 700; R += 3) { const h = stageEnemyScale(R, 1, 'normal').hp; expect(h).toBeGreaterThan(prev); prev = h; }
  });
  it('공격 지수 A = 공격에만 곱', () => {
    const a = stageEnemyScale(500, 1), b = stageEnemyScale(500, 2);
    expect(b.hp).toBe(a.hp);
    expect(b.attack).toBeCloseTo(a.attack * 2, 9);
  });
  it('스테이지 표 56줄 · 챕터 4·7·10·7·6·5·5·12 · R 단조 증가', () => {
    const st = BALANCE.provisional.adventure.stages;
    expect(st.length).toBe(56);
    const counts = [1, 2, 3, 4, 5, 6, 7, 8].map((c) => st.filter((s) => s.id.startsWith(`${c}-`)).length);
    expect(counts).toEqual([4, 7, 10, 7, 6, 5, 5, 12]);
    for (let i = 1; i < st.length; i++) expect(st[i]!.R).toBeGreaterThan(st[i - 1]!.R);
    expect(stageBalance('8-12')).toMatchObject({ R: 404, A: 5.3, kind: 'boss' }); // C.983 · C.982 · C.980 다시 맞춤 (옛 R 600·A 47 = 승률 0%)
  });
  it('일반 < 어려움 (C.695 — 어려움 = 따로 표, C.960 다시 잼: 모든 스테이지에서 체력·공격 둘 다 일반보다 세다)', () => {
    for (const { id } of BALANCE.provisional.adventure.stages) {
      const n = stageScaleFor(id, 'normal', 'normal'), h = stageScaleFor(id, 'hard', 'normal');
      expect(n.hp).toBeLessThan(h.hp);
      expect(n.attack).toBeLessThan(h.attack);
    }
    expect(stageRA('1-1', 'hard').R).toBeCloseTo(97.5, 0);
    expect(stageRA('8-12', 'hard')).toMatchObject({ R: 520, A: 5.3 });
    const H = BALANCE.provisional.adventure.hardStages;
    expect(H.map((x) => x.id)).toEqual(BALANCE.provisional.adventure.stages.map((x) => x.id));
    for (let i = 1; i < H.length; i++) expect(H[i]!.R).toBeGreaterThan(H[i - 1]!.R);
  });
});
