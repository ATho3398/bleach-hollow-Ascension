// C.680 (GDD 6-1·6-9 v6.407, 레벨 디자인 v3 코딩 B): 8챕터 56스테이지 데이터 · 해금 · 영옥 정산 · 세이브 형식 118 마이그레이션 · 원정 스테이지 배율
import { describe, expect, it } from 'vitest';
import { CHAPTERS, STAGES, getStage, chapterOfStage } from '../src/data/adventure';
import { frontierStage, hardModeOpen, isDiffOpen, isStageOpen, newAdventureState, settleStageClear, migrateStarsToAdventure, stageForStar, mergeAdventure } from '../src/engine/adventure';
import { createExpedition, expEnemyScale, stageModeMult, stageRewardMult, branchMapOf } from '../src/engine/expedition';
import { mazeKindRange } from '../src/engine/expedition/maze';
import { migrateSave, newSaveData, recordExpedition } from '../src/game';
import { stageScaleFor } from '../src/engine/difficulty';

describe('챕터 데이터', () => {
  it('8챕터 · 4·7·10·7·6·5·5·12 · 지역·이름(사용자 확정) · 끝 = 보스', () => {
    expect(CHAPTERS.map((c) => c.stages.length)).toEqual([4, 7, 10, 7, 6, 5, 5, 12]);
    expect(STAGES.length).toBe(56);
    expect(CHAPTERS.map((c) => c.name)).toEqual(['사막숲', '가시무덤', '라스노체스', '카라쿠라 마을', '루콘가 외곽 지구', '정령정', '쌍극의 언덕', '무간']);
    expect(CHAPTERS.map((c) => c.region)).toEqual(['hueco', 'hueco', 'hueco', 'karakura', 'soulSociety', 'soulSociety', 'soulSociety', 'mugen']);
    for (const c of CHAPTERS) expect(c.stages.at(-1)!.kind).toBe('boss');
    expect(STAGES.filter((s) => s.kind === 'elite')).toEqual([]); // C.702: ◆ 강적 스테이지 삭제 → 모든 스테이지 '갈래마다 강적'
    for (const s of STAGES) { expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThanOrEqual(100); }
    expect(CHAPTERS.slice(0, 3).map((c) => c.groundId)).toEqual(['outskirts', 'canyon', 'forest']);
  });
});

describe('해금·영옥 정산', () => {
  it('처음 = 일반 1-1 만 · 일반 첫 클리어 영옥 1 한 번 · 어려움 = 일반 그 챕터를 다 깨야 · 어려움 첫 +1 (C.695)', () => {
    const a = newAdventureState();
    expect(isStageOpen(a, '1-1')).toBe(true);
    expect(isStageOpen(a, '1-2')).toBe(false);
    expect(isStageOpen(a, '1-1', 'hard')).toBe(false);
    expect(settleStageClear(a, '1-2', 'normal')).toBeNull(); // 잠긴 스테이지
    expect(settleStageClear(a, '1-1', 'normal')).toMatchObject({ jade: 1, firstClear: true, opened: '1-2' });
    expect(settleStageClear(a, '1-1', 'normal')).toMatchObject({ jade: 1, firstClear: false, opened: null }); // C.840: 다시 깨도 영옥 1
    expect(isStageOpen(a, '1-1', 'hard')).toBe(false); // 1챕터 보스 전
    expect(hardModeOpen(a)).toBe(false);
    for (const id of ['1-2', '1-3', '1-4']) settleStageClear(a, id, 'normal');
    expect(hardModeOpen(a)).toBe(true);
    expect(isStageOpen(a, '1-1', 'hard')).toBe(true);
    expect(isStageOpen(a, '1-2', 'hard')).toBe(false);
    expect(isStageOpen(a, '2-1', 'hard')).toBe(false); // 일반 2챕터 전
    expect(settleStageClear(a, '1-1', 'hard')).toMatchObject({ jade: 1, firstClear: true, opened: '1-2' });
    expect(settleStageClear(a, '1-1', 'hard')!.jade).toBe(1); // C.840: 클리어마다 1
    expect(frontierStage(a).id).toBe('2-1');
    expect(frontierStage(a, 'hard').id).toBe('1-2');
  });
  it('챕터 보스 노멀 클리어 → 다음 챕터 첫 스테이지', () => {
    const a = newAdventureState();
    for (const id of ['1-1', '1-2', '1-3']) settleStageClear(a, id, 'normal');
    expect(isStageOpen(a, '2-1')).toBe(false);
    expect(settleStageClear(a, '1-4', 'normal')!.opened).toBe('2-1');
  });
  it('★ 버튼 임시 연결 = 그 ★ 별칭의 가장 높은 열린 스테이지', () => {
    const a = newAdventureState();
    expect(stageForStar(a, 1)!.id).toBe('1-1');
    expect(stageForStar(a, 2)).toBeNull();
    migrateStarsToAdventure(a, 3);
    expect(stageForStar(a, 2)!.id).toBe('2-5'); // 2-6 R84 = ★3 별칭
    expect(stageForStar(a, 3)!.id).toBe('2-6');
  });
  it('초월자 트랙 = 합침(영옥 기록도)', () => {
    const a = newAdventureState(), b = newAdventureState();
    settleStageClear(a, '1-1', 'normal');
    migrateStarsToAdventure(b, 2);
    const m = mergeAdventure([a, b]);
    expect(frontierStage(m).id).toBe('2-2');
    expect(settleStageClear(m, '1-1', 'normal')!.jade).toBe(1); // C.840: 클리어마다 1 (받은 기록 jadeTaken 은 합침)
    expect(m.jadeTaken['1-1']! & 2).toBeTruthy();
  });
});

describe('세이브 형식 117 → 118', () => {
  const through: Record<number, [string, string, number]> = { 1: ['1-2', '1-3', 2], 2: ['2-1', '2-2', 5], 3: ['2-5', '2-6', 9], 4: ['3-1', '3-2', 12], 5: ['3-10', '4-1', 21] };
  for (const star of [1, 2, 3, 4, 5]) {
    it(`★${star} → ${through[star]![0]} 까지 노멀 클리어 · ${through[star]![1]} 열림 · 영옥 +${through[star]![2]}`, () => {
      const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
      s.meta.format = 117;
      delete s.adventure;
      s.difficulty = { unlocked: star, last: 1, streak: { star: 1, count: 4 } };
      s.shared.jade = 10;
      const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
      expect(m.meta.format).toBe(138); // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122)
      expect(isStageOpen(m.adventure, through[star]![1])).toBe(true);
      expect(frontierStage(m.adventure).id).toBe(through[star]![1]);
      expect(m.shared.jade).toBe(10 + through[star]![2]);
      expect(m.difficulty.streak.count).toBe(0);
      expect(m.adventure.chapterView).toBe(getStage(through[star]![1])!.chapter);
    });
  }
});

describe('원정 스테이지', () => {
  const s = newSaveData('hollow', 0);
  const mk = (id: string, diff: 'normal' | 'hard' = 'normal') => createExpedition({ factionId: 'hollow', seed: 7, hunger: 20, condition: 80, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff }, branch: true, difficulty: 1, streak: 3 });
  it('사냥터 = 챕터 사냥터 · 연속 0 · 적 배율 = 스테이지', () => {
    const e = mk('2-3', 'hard');
    expect(e.groundId).toBe(chapterOfStage('2-3')!.groundId);
    expect(e.streak).toBe(0);
    expect(expEnemyScale(e, 'normal')).toEqual(stageScaleFor('2-3', 'hard', 'normal'));
    expect(stageRewardMult(e)).toBe(1.5);
    expect(stageRewardMult(mk('1-1'))).toBe(1);
    expect(stageModeMult(e, 'hunger')).toBe(1.3);
    expect(e.riskGainMult).toBe(1.3);
    expect(stageModeMult(mk('1-1'), 'drop')).toBe(1);
  });
  it('C.702 → C.733 모든 스테이지: 어느 길이든 강적 ≥ 1 · 목적지 = 마지막 바퀴만 보스방, 그 전 바퀴 = 끝방 (v6.463 보스 위치 고정)', () => {
    for (const id of ['1-1', '2-3', '8-12']) {
      const m = branchMapOf(mk(id))!;
      // C.848: 1챕터는 스테이지 전체 강적 수 고정(1-1 = 0) — 그 밖은 바퀴마다 ≥ 1
      expect(mazeKindRange(m, 'elite').min).toBeGreaterThanOrEqual(id === '1-1' ? 0 : 1);
      const last = getStage(id)!.laps === 1;
      expect(m.goalKind).toBe(last ? 'boss' : 'exit');
      expect(Object.values(m.cells).some((c) => c.kind === 'boss')).toBe(last);
    }
  });
  it('목적지 클리어 정산 = 영옥 +1 · 런 로그 stage·diff·chapter·stageClear', () => {
    const sv = newSaveData('hollow', 0);
    const jade0 = sv.shared.jade;
    const e = createExpedition({ factionId: 'hollow', seed: 3, hunger: 20, condition: 80, deck: [], build: sv.build, evolution: sv.evolution, stage: { id: '1-1', diff: 'normal' }, branch: true });
    Object.assign(e, { phase: 'ended', outcome: 'returned', endReason: 'map-clear', lapsCompleted: 1 });
    recordExpedition(sv, e, 50);
    expect(sv.shared.jade).toBe(jade0 + 1);
    expect(e.stageSettled).toMatchObject({ stage: '1-1', jade: 1, opened: '1-2' });
    expect(sv.runLog.runs.at(-1)).toMatchObject({ stage: '1-1', stageDiff: 'normal', chapter: 1, stageClear: { first: true, jade: 1, opened: '1-2' } });
    expect(sv.adventure.last).toEqual({ stage: '1-1', diff: 'normal' });
  });
});
