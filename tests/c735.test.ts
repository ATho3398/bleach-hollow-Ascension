// C.735 (GDD 6-2 v6.465, 마스터AW 결정 2026-12-09): 옛 스토리 장 첫 완주 영옥 → 스토리 모험 1·2·3챕터 마지막 스테이지 보스 첫 처치 영옥 5·5·15
// (일반 갈래, 트랙마다 한 번, 4~8챕터 없음). 결과 창 보상 칸 = stageSettled.jade 에 합쳐 표시
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { CHAPTERS } from '../src/data/adventure';
import { DIFF_BIT, newAdventureState, settleStageClear } from '../src/engine/adventure';

const JX = BALANCE.provisional.adventure.jade;
const lastOf = (no: number) => CHAPTERS[no - 1]!.stages[CHAPTERS[no - 1]!.stages.length - 1]!.id;
const upTo = (no: number) => {
  const a = newAdventureState();
  for (const c of CHAPTERS.slice(0, no)) for (const s of c.stages) if (s.id !== lastOf(no)) { a.cleared[s.id] = DIFF_BIT.normal; a.jadeTaken[s.id] = DIFF_BIT.normal; }
  return a;
};

describe('챕터 보스 첫 처치 영옥 → C.837 삭제 (영옥 = 스테이지 클리어 1개뿐)', () => {
  it('표 비움', () => {
    expect(BALANCE.provisional.adventure.chapterBossJade).toEqual({});
  });
  it('챕터 마지막 스테이지도 클리어마다 perClear 만, 챕터 영옥 없음', () => {
    for (const no of [1, 2, 3, 4]) {
      const a = upTo(no);
      const r = settleStageClear(a, lastOf(no), 'normal')!;
      expect(r.jade, `${no}`).toBe(JX.perClear);
      expect(r.chapterJade).toBeUndefined();
      expect(settleStageClear(a, lastOf(no), 'normal')!.jade).toBe(JX.perClear);
    }
  });
  it('어려움도 클리어마다 perClear', () => {
    const a = upTo(1);
    a.cleared[lastOf(1)] = DIFF_BIT.normal; a.jadeTaken[lastOf(1)] = DIFF_BIT.normal;
    for (const s of CHAPTERS[0]!.stages.slice(0, -1)) a.cleared[s.id] = (a.cleared[s.id] ?? 0) | DIFF_BIT.hard;
    const r = settleStageClear(a, lastOf(1), 'hard')!;
    expect(r.jade).toBe(JX.perClear);
    expect(r.chapterJade).toBeUndefined();
  });
});
