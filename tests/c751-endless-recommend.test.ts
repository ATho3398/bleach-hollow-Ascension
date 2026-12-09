// C.751 (GDD 6-18 v6.481, 사용자 2026-12-09 "클리어해야 난이도 선택되게 하지말고, 무한은 걍 난이도 맘대로 선택할 수 있게해. 그리고 내 현재스펙 계산해서 추천하는 난이도에 추천난이도 표기하고"):
// 난이도 잠금 삭제(세이브 형식 128 — endless.open 버림) · 추천 난이도 endlessRecommend = 자동 진행 약 3바퀴 도는 가장 높은 난이도
// 맞춘 점 = C.738 측정표(scripts/endless-calibrate.ts): 환생 직후 1단계 → 1 · 등급 상 → 10~12 · 풀강 초월체 → 20
import { describe, expect, it } from 'vitest';
import { endlessBodyScore, endlessRecommend, newEndlessState, settleEndless } from '../src/engine/endless';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { RUNGS, rungBodies } from '../scripts/lib/ladder';
import { currentStats } from '../src/engine/evolution';
import type { Stats } from '../src/data/schema';

/** 사다리 칸 대표 몸들의 추천 난이도 (몸마다 → 가운데 값) */
function recOf(id: string): number {
  const r = id === 'E20' ? { ...RUNGS.find((x) => x.id === 'L13')!, id: 'E20', pet: false } : RUNGS.find((x) => x.id === id)!;
  const ds = rungBodies(r).map((b) => { const p = b.params(100); return endlessRecommend({ stats: p.playerStats as Stats, hogyokuDamage: p.hogyokuDamage ?? 0 }); }).sort((a, b) => a - b);
  return ds[Math.floor(ds.length / 2)]!;
}

describe('C.751 추천 난이도', () => {
  it('측정표에 맞음: 1단계 → 1 · 등급 상 → 10~12 · 환생 5회 → 18~20 · 풀강 초월체 → 20', () => {
    expect(recOf('L1')).toBe(1);
    const l8 = recOf('L8');
    expect(l8).toBeGreaterThanOrEqual(10);
    expect(l8).toBeLessThanOrEqual(12);
    const l10 = recOf('L10');
    expect(l10).toBeGreaterThanOrEqual(18);
    expect(l10).toBeLessThanOrEqual(20);
    expect(recOf('E20')).toBe(20);
  });
  it('몸이 세질수록 추천도 오른다(사다리 순서) · 1~20 안', () => {
    let prev = 0;
    for (const id of ['L1', 'L3', 'L5', 'L7', 'L8', 'L10', 'L12', 'E20']) {
      const d = recOf(id);
      expect(d).toBeGreaterThanOrEqual(prev);
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(20);
      prev = d;
    }
  });
  it('붕옥 데미지·능력치가 점수에 들어간다 · 빈 몸 = 1', () => {
    const st = currentStats(newSaveData('hollow', 0).evolution, 'hollow', 0);
    expect(endlessBodyScore({ stats: st, hogyokuDamage: 1 })).toBeCloseTo(endlessBodyScore({ stats: st }) * 2);
    expect(endlessRecommend({ stats: st })).toBe(1);
    const zero = Object.fromEntries(Object.keys(st).map((k) => [k, 0])) as Stats;
    expect(endlessRecommend({ stats: zero })).toBe(1);
  });
});

describe('C.751 난이도 잠금 삭제 · 세이브 형식 128', () => {
  it('정산에 열림 없음 · 기록·첫 깸 영옥 그대로', () => {
    const s = newEndlessState();
    const r = settleEndless(s, 17, 3, 0); // 처음부터 17 도 고를 수 있다
    expect(r).toMatchObject({ level: 17, firstClear: true, jade: 17 });
    expect(r).not.toHaveProperty('opened');
    expect(s).toEqual({ levels: { '17': { laps: 3, boss: 0 } } });
  });
  it('126 → 최신: endless.open 버림, 기록 그대로', () => {
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 0)));
    old.meta.format = 126;
    old.endless = { open: 5, levels: { '4': { laps: 3, boss: 1 } } };
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.endless).toEqual({ levels: { '4': { laps: 3, boss: 1 } } });
  });
});
