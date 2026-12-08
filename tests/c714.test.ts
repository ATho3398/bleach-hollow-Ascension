// C.714 (GDD 8-6·12-3 v6.444, 마스터AW 결정): 합체 뒤 붕옥 데미지 최고 기록 유지 · 뇌 혼합 히든 '고양' 대체 효과
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { traitFx } from '../src/engine/evolution/traitPool';
import { hogyokuDamageOf } from '../src/engine/transcend';
import { hogyokuDamageOfSave, migrateSave, newSaveData } from '../src/game';

describe('합체 뒤 붕옥 데미지 = 합체 직전 +150% 유지', () => {
  it('엔진: fused 면 세 트랙 50강 몫 아래로 안 떨어진다', () => {
    expect(hogyokuDamageOf({ soul: 30, shard: 30, essence: 30 })).toBeCloseTo(0.9);
    expect(hogyokuDamageOf({ soul: 30, shard: 30, essence: 30 }, true)).toBeCloseTo(1.5);
    expect(hogyokuDamageOf({ soul: 50, shard: 50, essence: 50 }, true)).toBeCloseTo(1.5);
  });
  it('이미 합체한 옛 세이브도 불러오면 +150% (세이브 칸 없음 — 합체 기록으로)', () => {
    const s = newSaveData('hollow', 1);
    s.hogyoku.tracks = { soul: 30, shard: 30, essence: 30 };
    expect(hogyokuDamageOfSave(s)).toBeCloseTo(0.9);
    (s.slotLog.fusions as unknown[]).push({ at: 1 });
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.slotLog.fusions.length).toBe(1);
    expect(hogyokuDamageOfSave(m)).toBeCloseTo(1.5);
  });
});

describe("뇌 혼합 히든 '고양'", () => {
  it('전투 2초마다 힘·지능 +1%(최대 8%) — 옛 해방 연장 아님', () => {
    expect(traitFx('goyang')).toHaveLength(1);
    expect(traitFx('goyang')[0]).toMatchObject({ kind: 'timeRamp', per: 0.01, every: 2, max: 0.08 });
    expect(BALANCE.provisional.trait4.fx.goyang).toBeDefined();
  });
});
