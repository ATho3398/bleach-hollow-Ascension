// C.866 (GDD 11-4 v6.580, 사용자 2026-12-14 "환생할 떄, 가지고 갈 블록 이거 없애. 걍 내가 지금까지 먹은건 다 강화되있는거임"):
// 환생 = 블록 고르기 없음, 흡수한 블록·속성 강화 전부 이어진다 · 문구는 rebirthCopy.json 한 곳(provisional)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import REBIRTH_COPY from '../src/data/rebirthCopy.json';
import { FACTIONS } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { gainTrait, newBuild } from '../src/engine/absorb';
import { inheritableTraits, rebirthBuild } from '../src/engine/rebirth';
import { migrateSave, newSaveData, performRebirth } from '../src/game';
import { firstJadeLine, rebirthCountLine } from '../src/ui/rebirthView';

const src = (p: string) => readFileSync(p, 'utf8');
const ids = TRAITS.filter((t) => !t.boss && t.element !== 'normal').slice(0, 5).map((t) => t.id);

function tier4(): ReturnType<typeof newSaveData> {
  const s = newSaveData('hollow', 1000);
  s.evolution.tierIndex = 3;
  s.build = newBuild();
  for (let i = 0; i < 3; i++) s.build.slots.push(null); // 진화로 늘어난 칸
  for (const id of ids) gainTrait(s.build, id);
  return s;
}

describe('환생 블록: 고르기 없이 전부 이어진다', () => {
  it('보유 블록 전부·속성 강화가 남고, 칸은 1단계 칸 수로 돌아가 앞에서부터 장착', () => {
    const s = tier4();
    s.build.enhance = { fire: 30, water: 4 };
    const equipped = s.build.slots.filter(Boolean);
    expect(performRebirth(s, 10).ok).toBe(true);
    expect(new Set(s.build.owned)).toEqual(new Set(ids));
    expect(s.build.slots).toEqual(equipped.slice(0, BALANCE.absorb.slotCount));
    expect(s.build.enhance).toEqual({ fire: 30, water: 4 });
    expect(s.runLog.rebirths[0]!.keptTraitIds).toEqual(inheritableTraits({ slots: equipped, owned: ids }));
  });
  it('진화체 메인 잠금은 풀린다', () => {
    const b = newBuild();
    gainTrait(b, ids[0]!);
    b.main = ids[0]!;
    expect(rebirthBuild(b).main).toBeUndefined();
    expect(rebirthBuild(b).owned).toEqual([ids[0]]);
  });
  it('옛 기록(keptTraitId 하나)도 그대로 불러온다', () => {
    const s = newSaveData('hollow', 1);
    s.runLog.rebirths.push({ at: 1, count: 1, factionId: 'hollow', prevFormId: null, prevTierIndex: 3, prevElements: [], keptTraitId: ids[0]!, carry: {}, runsCompleted: 0 });
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.runLog.rebirths[0]!.keptTraitId).toBe(ids[0]);
  });
});

describe('환생 문구 (provisional 안 A, 데이터 한 곳)', () => {
  it('제목·n회째·한 줄·완료·첫 환생 영옥 줄', () => {
    expect(REBIRTH_COPY.provisional).toBe(true);
    expect([REBIRTH_COPY.title, REBIRTH_COPY.tagline, REBIRTH_COPY.doneTitle]).toEqual(['환생', '처음부터, 더 강하게', '환생 완료']);
    expect(rebirthCountLine(2)).toBe('2회째 환생');
    expect(firstJadeLine()).toBe('첫 환생 기념 영옥 지급 (최대 1회)');
  });
  it('종족 이름 들어간 "n단계 …부터 다시 시작"·블록 고르기 문구는 없다', () => {
    const view = src('src/ui/rebirthView.ts');
    for (const old of ['가지고 갈 블록', '가지고 가지 않는다', 'rebornText', 'rebirth.cutin']) expect(view).not.toContain(old);
    for (const f of FACTIONS) expect(Object.keys(f.rebirth)).toEqual(['name']);
    for (const p of ['src/data/factions/hollow.json', 'src/data/factions/shinigami.json']) expect(src(p)).not.toContain('부터 다시 시작');
  });
  it('첫 환생 영옥 줄은 첫 환생 확인 창에만', () => {
    expect(src('src/ui/rebirthView.ts')).toContain('info.append(firstJadeRow(RB.firstJade, save.rebirth.count === 0))');
  });
});
