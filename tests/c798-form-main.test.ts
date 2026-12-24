// C.798 (GDD 8-3·8-5·8-7 v6.522, 사용자 2026-12-10 "그 진화체 메인블록은 못빼게 하자" · "가진 블록 전부로 판정"):
// 진화 판정 = 가진 블록 전부 · 1번 칸 = 진화체 메인 블록 잠금(가졌으면 옮기고 없으면 지급) · 노멀 진화체 = 그 계열 노멀 블록이 1번 칸에서 출현표 몫
import { describe, expect, it } from 'vitest';
import { buildCombatParams, gainTrait, heldBlockIds, isMainSlot, MAIN_LOCKED, newBuild, setSlot } from '../src/engine/absorb';
import { spawnRatesOf, createCombat, isFormBlockUse } from '../src/engine/combat';
import { ENEMIES } from '../src/data/enemies';
import { syncFormMain, formMainTraitId, dominantCategory, dominantElement } from '../src/engine/evolution';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, syncTrackFormMain } from '../src/game';
import { newTestSave, setForm } from '../src/engine/testMode';

describe('진화 판정 = 가진 블록 전부 (칸 + 가방)', () => {
  it('칸에 안 낀 블록도 속성·공격 분류 최다에 든다', () => {
    const b = newBuild();
    gainTrait(b, 't-water-a');
    gainTrait(b, 't-fire-a', 'owned');
    gainTrait(b, 't-fire-b', 'owned');
    expect(b.slots.filter(Boolean)).toEqual(['t-water-a']);
    expect(heldBlockIds(b).sort()).toEqual(['t-fire-a', 't-fire-b', 't-water-a']);
    expect(dominantElement(b)).toBe('fire'); // 옛 '장착 최다'면 물
    expect(dominantCategory(b, 'hollow')).toBe('physical'); // 호로 a = 물리 2(물 a·불 a) vs 혼합 1
  });
});

describe('메인 블록 = 진화체 고유 블록 (formMainTraitId)', () => {
  it('속성 진화체 = 그 속성·계열 흡수 블록, 노멀 = 그 계열 노멀 블록, 2·3단계·데이터 빈 곳 = 없음', () => {
    expect(formMainTraitId('t4:fire:physical', 'hollow')).toBe('t-fire-a');
    expect(formMainTraitId('t4:fire:physical', 'shinigami')).toBe('t-fire-b'); // 사신 물리 = 계열 b
    expect(formMainTraitId('t4:normal:physical', 'hollow')).toBe('t-normal-a');
    expect(formMainTraitId('t3:fire', 'hollow')).toBeNull();
    expect(formMainTraitId('t2:base', 'hollow')).toBeNull();
    expect(formMainTraitId('h4:complete', 'hollow')).toBe('t-prism'); // 히든 완성형(속성 없음+혼합) = 전용 고유 블록 (C.808)
    expect(formMainTraitId(null, 'hollow')).toBeNull();
  });
});

describe('1번 칸 잠금 (syncFormMain)', () => {
  it('가진 블록을 메인 칸으로 옮기고, 서브 칸 블록은 자기 자리 그대로', () => {
    const b = newBuild();
    gainTrait(b, 't-water-a');
    gainTrait(b, 't-fire-a', 'owned');
    const r = syncFormMain(b, 't4:fire:physical', 'hollow');
    expect(r).toEqual({ main: 't-fire-a', granted: false }); // 메인 칸이 앞에 들어오고 서브 칸은 자기 자리 그대로 (GDD 8-3)
    expect(b.slots).toEqual(['t-fire-a', 't-water-a', null]);
    expect(isMainSlot(b, 0)).toBe(true);
    expect(syncFormMain(b, 't4:fire:physical', 'hollow')).toEqual({ main: 't-fire-a', granted: false }); // 여러 번 불러도 같다
  });
  it('안 가졌으면 1개 지급 · 칸이 모자라면 맨 뒤 블록은 가방에', () => {
    const b = newBuild();
    for (const id of ['t-water-a', 't-water-b', 't-water-c']) gainTrait(b, id);
    const r = syncFormMain(b, 't4:thunder:special', 'hollow');
    expect(r).toEqual({ main: 't-thunder-c', granted: true, movedTo: null });
    expect(b.slots).toEqual(['t-thunder-c', 't-water-a', 't-water-b']);
    expect(b.owned).toContain('t-water-c'); // 가방에 남는다
  });
  it('빼기·바꾸기·흡수 교체 불가, 다른 칸은 그대로', () => {
    const b = newBuild();
    syncFormMain(b, 't4:fire:physical', 'hollow');
    expect(setSlot(b, 0, null)).toEqual({ ok: false, reason: MAIN_LOCKED });
    gainTrait(b, 't-water-a', 'owned');
    expect(setSlot(b, 0, 't-water-a')).toEqual({ ok: false, reason: MAIN_LOCKED });
    expect(setSlot(b, 1, 't-fire-a')).toEqual({ ok: false, reason: MAIN_LOCKED });
    expect(setSlot(b, 1, 't-water-a')).toEqual({ ok: true });
    gainTrait(b, 't-earth-a');
    expect(gainTrait(b, 't-thunder-a', 0)).toEqual({ ok: false, reason: MAIN_LOCKED });
    expect(gainTrait(b, 't-thunder-a', 2)).toEqual({ ok: true });
    expect(b.slots[0]).toBe('t-fire-a');
  });
  it('메인 블록 없는 몸이 되면 잠금만 풀린다 (흡수 블록은 칸에 남고, 노멀 메인은 빠진다)', () => {
    const b = newBuild();
    syncFormMain(b, 't4:fire:physical', 'hollow');
    syncFormMain(b, 't3:fire', 'hollow');
    expect(b.main).toBeUndefined();
    expect(b.slots[0]).toBe('t-fire-a');
    expect(setSlot(b, 0, null)).toEqual({ ok: true });
    const n = newBuild();
    syncFormMain(n, 't4:normal:physical', 'hollow');
    expect(n.slots[0]).toBe('t-normal-a');
    expect(n.owned).not.toContain('t-normal-a'); // 기본 블록 = 보유 목록엔 없다
    syncFormMain(n, null, 'hollow');
    expect(n.slots[0]).toBeNull();
  });
});

describe('노멀 진화체 = 1번 칸 노멀 블록이 출현표 몫을 받는다 (다른 진화체와 같게)', () => {
  it('칸의 노멀 메인 블록이 흡수 블록처럼 전투 블록 생성원에 든다', () => {
    const b = newBuild();
    syncFormMain(b, 't4:normal:physical', 'hollow');
    const p = buildCombatParams(b, 'hollow');
    expect(p.skills!.map((s) => s.id)).toContain('t-normal-a');
    const c = createCombat(1, { enemy: ENEMIES[1]!, params: { ...p, formBlock: { element: null, family: 'family-a' } } });
    expect(spawnRatesOf(c.params).absorbed).toBeGreaterThan(0);
    expect(isFormBlockUse(c.params, 't-normal-a', 'family-a', 'normal')).toBe(true); // 바뀐 고유 블록(이름·기술)도 그 블록
    expect(isFormBlockUse(c.params, 't-normal-b', 'family-b', 'normal')).toBe(false);
  });
});

describe('진화·세이브', () => {
  it('테스트 진화체 바꾸기 = 그 몸 메인 블록 잠금, 진화 기록에 formMain', () => {
    const s = newTestSave('hollow', 1);
    setForm(s, 't4:fire:special');
    expect(s.build.main).toBe('t-fire-c');
    expect(s.build.slots[0]).toBe('t-fire-c');
  });
  it('형식 134: 133 → 134 = 1번 칸에 메인 블록, 있던 블록은 빈 칸으로 (옛 블록 그대로 남음)', () => {
    expect(SAVE_FORMAT_VERSION).toBe(157) // C.919 형식 142 (옛 141) // C.915 형식 141;
    const s = newSaveData('hollow', 0);
    s.evolution.tierIndex = 3;
    s.evolution.formId = 't4:water:mixed';
    s.evolution.formHistory = ['t2:base', 't3:water', 't4:water:mixed'];
    s.build.slots = ['t-fire-a', null, null, null, null, null];
    s.build.owned = ['t-fire-a', 't-water-b'];
    const old = JSON.parse(JSON.stringify(s));
    old.meta.format = 133;
    delete old.build.main;
    const m = migrateSave(old)!;
    expect(m.build.main).toBe('t-water-b'); // 호로 혼합 = 계열 b
    expect(m.build.slots.slice(0, 2)).toEqual(['t-water-b', 't-fire-a']);
    expect(syncTrackFormMain(m)).toEqual({ main: 't-water-b', granted: false });
  });
});
