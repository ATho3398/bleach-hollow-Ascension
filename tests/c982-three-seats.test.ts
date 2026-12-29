// GDD 8-3·16-3 (사용자 2026-12-24 "슬롯에 흐리게 참 권 귀 블록 띄워놓고, 그 위에 넣으면 덮어씌어지게." · 2026-12-25 "서브칸 3개뿐 아님?"): 서브 칸 = 모든 단계 3개
import { describe, expect, it } from 'vitest';
import { FORM_TABLE } from '../src/data/evolution';
import { FACTIONS } from '../src/data/factions';
import { cloneBuild, fitSlots, gainTrait, heldBlockIds, newBuild, setBlank, slotKind, type BuildState } from '../src/engine/absorb';
import { formMainTraitId, syncFormMain } from '../src/engine/evolution';
import { rebirthBuild } from '../src/engine/rebirth';
import { SAVE_MIGRATIONS } from '../src/game/migrations';
import { migrateSave, newSaveData, type SaveData } from '../src/game';

const build = (slots: (string | null)[], o: Partial<BuildState> = {}): BuildState => ({ ...newBuild(), slots, owned: slots.filter((x): x is string => !!x && !x.startsWith('t-normal')), enhance: { fire: 12, normal: 4 }, ...o });
const FIVE = ['t-fire-a', 't-fire-b', 't-fire-c', 't-water-a', 't-blood'];

describe('칸 수', () => {
  it('모든 종족 × 진화체: 서브 3 + 메인 블록이 있으면 1, 진화·되돌리기·환생을 거쳐도 블록을 잃지 않는다', () => {
    for (const f of FACTIONS) for (const form of [null, ...FORM_TABLE.map((x) => x.id)]) {
      const b = newBuild();
      for (const id of ['t-water-a', 't-earth-b', 't-thunder-c']) gainTrait(b, id);
      const held = heldBlockIds(b);
      syncFormMain(b, form, f.id);
      expect(b.slots, `${f.id} ${form}`).toHaveLength(formMainTraitId(form, f.id) ? 4 : 3);
      for (const next of [rebirthBuild(b), (() => { const c = cloneBuild(b); syncFormMain(c, null, f.id); return c; })()]) {
        expect(next.slots).toHaveLength(3);
        for (const id of held) expect(heldBlockIds(next)).toContain(id);
      }
    }
  });
});

describe('넘치는 칸 옮기기 (fitSlots)', () => {
  it('빈 서브 칸이 있으면 그 자리로(같은 계열 먼저), 없으면 보유로', () => {
    const b = build(['t-fire-a', null, null, 't-water-c', 't-blood']);
    fitSlots(b);
    expect(b.slots).toEqual(['t-fire-a', 't-blood', 't-water-c']);
    const full = build(FIVE);
    fitSlots(full);
    expect(full.slots).toEqual(FIVE.slice(0, 3));
    expect(full.owned).toEqual(FIVE);
  });
  it('빈 블록이 낀 자리는 비어 있지 않다 · 넘치는 칸의 빈 블록은 가방으로', () => {
    const b = build([null, 't-fire-b', 't-fire-c', 't-water-a'], { blank: 0 });
    fitSlots(b);
    expect([b.slots, b.blank]).toEqual([[null, 't-fire-b', 't-fire-c'], 0]);
    const far = build([null, null, null, null, null], { blank: 4 });
    fitSlots(far);
    expect([far.slots, far.blank]).toEqual([['t-normal-a', 't-normal-b', 't-normal-c'], undefined]);
  });
});

describe('형식 157 → 158', () => {
  const save157 = (o: Partial<SaveData['evolution']>, b: BuildState): SaveData => {
    const s = newSaveData('hollow', 0);
    s.meta.format = 157;
    Object.assign(s.evolution, o);
    s.build = b;
    return s;
  };
  it('4단계 속성·노멀 진화체: 넘친 블록은 빈 자리 → 보유, 강화·빈 블록 그대로, 다시 열어도 같다', () => {
    const s = save157({ tierIndex: 3, formId: 't4:fire:physical' }, build(['t-fire-a', 't-water-a', null, 't-water-c', 't-earth-b', 't-blood'], { main: 't-fire-a' }));
    s.shared.blankBlock = 3;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.build.slots).toEqual(['t-fire-a', 't-water-a', 't-earth-b', 't-water-c']);
    expect(new Set(m.build.owned)).toEqual(new Set(['t-fire-a', 't-water-a', 't-water-c', 't-earth-b', 't-blood']));
    expect(m.build.enhance).toEqual({ fire: 12, normal: 4 });
    expect(m.shared.blankBlock).toBe(3);
    expect(migrateSave(JSON.parse(JSON.stringify(m)))!.build).toEqual(m.build);
    const n = migrateSave(JSON.parse(JSON.stringify(save157({ tierIndex: 3, formId: 't4:normal:physical' }, build(['t-normal-a', null, 't-water-b', null, 't-earth-a', 't-blood'], { main: 't-normal-a' })))))!;
    expect(n.build.slots.map((_, i) => slotKind(n.build, i))).toEqual(['main', 'locked', 'block', 'block']);
    expect(n.build.slots).toEqual(['t-normal-a', null, 't-water-b', 't-earth-a']);
    expect(n.build.owned).toContain('t-blood');
  });
  it('쉬는 트랙 · 전투 기반별 빌드 · 원정 중간 저장(지면 돌아갈 바퀴 시작 칸 포함)', () => {
    const s = save157({ tierIndex: 2, formId: 't3:fire' }, build(FIVE));
    const exp = { build: build(['t-fire-a', 't-fire-b', 't-fire-c', 't-water-a', null]), lapStartSlots: ['t-fire-a', null, null, 't-water-a', null], lapStartBlank: 4 };
    (s as unknown as { activeExpedition: unknown }).activeExpedition = { exp };
    const rest = JSON.parse(JSON.stringify(s)) as SaveData;
    (rest.evolution as unknown as { basis: unknown }).basis = { current: 'x', builds: { hollow: { factionId: 'hollow', formId: null, build: build(['t-fire-a', ...FIVE.slice(1), null], { main: 't-fire-a' }) } } };
    s.otherTracks = [{ ...rest, parkedAt: 0 }];
    SAVE_MIGRATIONS[157]!(s);
    for (const t of [s, s.otherTracks[0]!]) {
      expect(t.build.slots).toEqual(FIVE.slice(0, 3));
      expect(t.build.owned).toEqual(FIVE);
      const e = (t.activeExpedition as unknown as { exp: typeof exp }).exp;
      expect(e.build.slots).toEqual(['t-fire-a', 't-fire-b', 't-fire-c']);
      expect(e.build.owned).toContain('t-water-a');
      expect(e.lapStartSlots).toEqual(['t-fire-a', 't-water-a', 't-normal-c']);
      expect('lapStartBlank' in e).toBe(false);
    }
    const b = (s.otherTracks[0]!.evolution as unknown as { basis: { builds: Record<string, { build: BuildState }> } }).basis.builds.hollow!.build;
    expect(b.slots).toEqual(['t-fire-a', 't-fire-b', 't-fire-c', 't-water-a']);
    expect(b.owned).toContain('t-blood');
  });
  it('빈 블록은 진화로 메인 칸이 생겨도 같은 자리에 남는다', () => {
    const b = newBuild();
    setBlank(b, 1);
    syncFormMain(b, 't4:fire:physical', 'hollow');
    expect(slotKind(b, 2)).toBe('blank');
  });
});
