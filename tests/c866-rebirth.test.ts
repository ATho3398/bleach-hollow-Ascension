// C.866 (GDD 11-4 v6.580, 사용자 2026-12-14 "환생할 떄, 가지고 갈 블록 이거 없애. 걍 내가 지금까지 먹은건 다 강화되있는거임"):
// 환생 = 블록 고르기 없음, 흡수한 블록·속성 강화 전부 이어진다 · 문구는 rebirthCopy.json 한 곳(provisional)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { gainTrait, newBuild } from '../src/engine/absorb';
import { evCapGainMax, inheritableTraits, legacyEvCapBonus, rebirthBuild, rebirthEvCapGain, splitByWeight, statSum } from '../src/engine/rebirth';
import { evCapsOf, zeroStats } from '../src/engine/evolution';
import { migrateSave, newSaveData, performRebirth, SAVE_FORMAT_VERSION } from '../src/game';
import { firstJadeLine } from '../src/ui/rebirthView';
import { uiSource } from './helpers/uiSource';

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
    expect(new Set(s.build.owned)).toEqual(new Set(ids.filter((x) => !x.startsWith('t-normal'))));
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

describe('환생 연출·결과에 글자 없음 (C.870 — 사용자 "그 애니에 텍스트 자체를 띄우지마")', () => {
  it('첫 환생 영옥 줄', () => {
    expect(firstJadeLine()).toBe('첫 환생 기념 영옥 지급 (최대 1회)');
  });
  it('연출 문구·환생 완료·"…부터 다시 시작"·블록 고르기 문구는 없다', () => {
    const view = src('src/ui/rebirthView.ts');
    for (const old of ['가지고 갈 블록', '가지고 가지 않는다', 'rebornText', 'rebirth.cutin', '환생 완료', '처음부터, 더 강하게', "'bha-evolve__line'", 'bha-evolve__title']) expect(view).not.toContain(old);
    for (const f of FACTIONS) expect(Object.keys(f.rebirth)).toEqual(['name']);
    for (const p of ['src/data/factions/hollow.json', 'src/data/factions/shinigami.json']) expect(src(p)).not.toContain('부터 다시 시작');
  });
  it('첫 환생 영옥 줄은 첫 환생 확인 창에만 보이고, 결과는 지급 창으로만', () => {
    const view = src('src/ui/rebirthView.ts');
    expect(view).toContain('firstJadeRow(RB.firstJade, save.rebirth.count === 0)');
    expect(view).toContain('if (reward.jade) {');
  });
  it('연출 중엔 버튼이 없다 (선택 커서가 남지 않게, C.871) · 1단계 모습이 빛 속에서 드러난다', () => {
    const view = src('src/ui/rebirthView.ts');
    const scene = view.slice(view.indexOf('export function rebirthView'), view.indexOf("const result = h('section'", view.indexOf('export function rebirthView')));
    expect(scene).not.toContain('button(');
    expect(scene).toContain('bha-evolve__fig--reveal');
    expect(uiSource('app')).toContain('rebirthView(root, faction, r.record, r, nestScreen, evolvedArtOf(roomOf(faction), s))');
  });
});

describe('환생 노력치 상한 = 능력치별·이번 생 노력치 비례 (C.870, GDD 8-1·11-4 v6.584)', () => {
  const RB = BALANCE.provisional.rebirth;
  function full(): ReturnType<typeof newSaveData> {
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 3;
    s.evolution.formId = 't4:fire:physical';
    s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical'];
    return s;
  }
  it('최대 몫 합 = 340, 다 찍으면 +340 그대로', () => {
    const s = full();
    expect(statSum(evCapGainMax(s.evolution))).toBe(RB.evCapPerRebirth);
    const caps = evCapsOf(s.evolution);
    const room = splitByWeight(caps.total, caps.perStatOf);
    s.evolution.ev = { ...room };
    expect(statSum(rebirthEvCapGain(s.rebirth, s.evolution))).toBe(RB.evCapPerRebirth);
  });
  it('덜 찍으면 덜 오른다: 체력만 다 찍으면 체력 몫만, 아무것도 안 찍으면 0', () => {
    const s = full();
    expect(statSum(rebirthEvCapGain(s.rebirth, s.evolution))).toBe(0);
    const caps = evCapsOf(s.evolution);
    const room = splitByWeight(caps.total, caps.perStatOf);
    s.evolution.ev = { hp: room.hp, atk: Math.floor(room.atk / 2), int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 };
    const g = rebirthEvCapGain(s.rebirth, s.evolution);
    const max = evCapGainMax(s.evolution);
    expect(g.hp).toBe(max.hp);
    expect(g.atk).toBe(Math.floor(max.atk * (Math.floor(room.atk / 2) / room.atk)));
    expect(g.def).toBe(0);
  });
  it('환생하면 세이브에 쌓이고 총 상한에 더해진다 · 5회 뒤엔 안 오른다 · 런 로그에 기록', () => {
    const s = full();
    s.evolution.ev = { hp: 300, atk: 0, int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 };
    const g = rebirthEvCapGain(s.rebirth, s.evolution);
    expect(performRebirth(s, 1).ok).toBe(true);
    expect(s.rebirth.evCapBonus).toEqual(g);
    expect(s.evolution.evCapBonus).toBe(statSum(g));
    expect(s.runLog.rebirths[0]!.evCapGain).toEqual(g);
    expect(rebirthEvCapGain({ count: RB.evCapRebirthMax }, full().evolution)).toEqual(zeroStats());
  });
  it('세이브 형식 138 → 139: 옛 횟수 × 340(5회까지)을 똑같이 나눠 이어 쓴다', () => {
    const s = newSaveData('hollow', 0);
    const old = JSON.parse(JSON.stringify(s));
    old.meta.format = 138;
    old.rebirth.count = 7;
    delete old.rebirth.evCapBonus;
    for (const t of Object.values(old.tracks ?? {}) as Record<string, Record<string, unknown>>[]) if (t.rebirth) delete t.rebirth.evCapBonus;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(statSum(m.rebirth.evCapBonus)).toBe(5 * RB.evCapPerRebirth);
    expect(Math.max(...Object.values(m.rebirth.evCapBonus)) - Math.min(...Object.values(m.rebirth.evCapBonus))).toBeLessThanOrEqual(1);
    expect(legacyEvCapBonus(2)).toEqual(splitByWeight(680, {}));
  });
});
