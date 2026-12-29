// 가방 블록 탭 (GDD 8-3, 사용자 2026-12-29 A안 — 장비창과 같은 틀)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { blockPowerInAttacks, buildCombatParams, elementCounts, equippedSkills, gainTrait, heldBlockIds, heldElementCounts, newBuild, setBlank, setSlot, slotKind, wearableBlocks, type BuildState } from '../src/engine/absorb';
import { defaultCombatParams, spawnTableOf } from '../src/engine/combat';
import { rebirthBuild } from '../src/engine/rebirth';
import { createRng, nextInt } from '../src/engine/rng';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { SAVE_MIGRATIONS } from '../src/game/migrations';
import { syncFormMain } from '../src/engine/evolution';
import { BLANK_ID, blockPowerText, canPlace, placeTrait, traitNumberLines } from '../src/ui/buildPanel';
import { BOSS_TAB, ETC_TAB, inBlockTab, sharePercents, sortBlocks } from '../src/ui/blockWear';

const read = (p: string) => readFileSync(p, 'utf8');
const sum = (x: number[]) => Math.round(x.reduce((a, b) => a + b, 0) * 10) / 10;

describe('등장 % 합 = 100', () => {
  it('75 · 12.5 · 12.5 와 1/3 셋, 빈 블록 0%', () => {
    expect(sharePercents([0.75, 0.125, 0.125])).toEqual([75, 12.5, 12.5]);
    expect(sharePercents([1 / 3, 1 / 3, 1 / 3])).toEqual([33.4, 33.3, 33.3]);
    expect(sharePercents([0.6, 0, 0.2, 0.2])).toEqual([60, 0, 20, 20]);
    for (const xs of [[3, 5, 7, 9], [1, 1, 1, 4], [2, 3, 6, 0]]) {
      const t = xs.reduce((a, b) => a + b, 0);
      expect(sum(sharePercents(xs.map((x) => x / t)))).toBe(100);
    }
  });
});

describe('위력 = 강화까지 넣은 전투 값', () => {
  it('착용 블록 = 전투 블록 위력 × 강화 배율, 상세 창 줄도 같은 값', () => {
    const b = newBuild();
    for (const id of ['boss-forest-lord', 't-water-a']) gainTrait(b, id);
    b.enhance = { thunder: 40, water: 3 };
    for (const s of equippedSkills(b, 'hollow')) {
      expect(blockPowerInAttacks(b, s.id)).toBeCloseTo(s.powerInAttacks * s.powerMultiplier!);
      expect(traitNumberLines(getFaction('hollow'), b, s.id)[0]).toContain(`${blockPowerText(blockPowerInAttacks(b, s.id))}회분`);
    }
    expect(blockPowerInAttacks(b, 'boss-forest-lord')).toBeGreaterThan(7.5);
  });
  it('노멀 블록도 같은 강화에서 다른 블록과 같은 위력·같은 상세 줄 (서브·메인·칸 구성과 상관없이)', () => {
    for (const lv of [0, 1, 5, 40]) {
      const b = newBuild();
      b.enhance = { normal: lv, fire: lv };
      gainTrait(b, 't-fire-a');
      for (const form of [null, 't4:normal:physical', 't4:normal:special']) {
        syncFormMain(b, form, 'hollow');
        const [n, f] = [equippedSkills(b, 'hollow').filter((s) => s.element === 'normal'), blockPowerInAttacks(b, 't-fire-a')];
        expect(n.length).toBeGreaterThan(0);
        for (const s of n) expect(s.powerInAttacks * s.powerMultiplier!).toBeCloseTo(f);
      }
      expect(traitNumberLines(getFaction('hollow'), b, 't-normal-a')).toEqual(traitNumberLines(getFaction('hollow'), b, 't-fire-a'));
    }
  });
  it('노멀 셋만 착용해도 블록이 나오는 간격은 흡수 블록 셋과 같다', () => {
    const at = (ids: string[]) => { const b = newBuild(); ids.forEach((id) => gainTrait(b, id)); return spawnTableOf({ ...defaultCombatParams(), ...buildCombatParams(b, 'hollow') }).seconds; };
    expect(at([])).toBeCloseTo(at(['t-fire-a', 't-water-b', 't-earth-c']));
  });
});

describe('서브 칸은 비지 않는다 · 노멀은 없앨 수 없다', () => {
  const blockIds = TRAITS.filter((t) => t.kind === 'skill' && !t.formOnly).map((t) => t.id);
  const forms = [null, 't4:fire:physical', 't4:normal:physical', 't4:normal:special', 't3:water'];
  it('아무 순서로 흡수·착용·빈 블록·진화·환생해도 (무작위 4000번)', () => {
    const rng = createRng(560);
    let b = newBuild(), blank = false;
    for (let n = 0; n < 4000; n++) {
      const id = blockIds[nextInt(rng, blockIds.length)]!, at = nextInt(rng, 5) - 1;
      const op = nextInt(rng, 7);
      if (op === 0) gainTrait(b, id, [undefined, null, 'owned', at][nextInt(rng, 4)] as never);
      else if (op <= 2) setSlot(b, at, id);
      else if (op === 3) { if (setBlank(b, at).ok) blank = true; }
      else if (op === 4) syncFormMain(b, forms[nextInt(rng, forms.length)], 'hollow');
      else if (op === 5) placeTrait(b, { area: 'body', index: at }, id);
      else if (nextInt(rng, 40) === 0) b = rebirthBuild(b);
      if (b.blank === undefined) blank = false;
      const empty = b.slots.flatMap((x, i) => (x === null && slotKind(b, i) !== 'locked' ? [i] : []));
      expect(empty, `${n}번째 ${op}`).toEqual(blank ? [b.blank] : []);
      const worn = b.slots.filter((x) => x !== null);
      expect(new Set(worn).size).toBe(worn.length);
      expect(b.owned.some((x) => x.startsWith('t-normal'))).toBe(false);
      expect(['t-normal-a', 't-normal-b', 't-normal-c'].filter((x) => x !== b.main && !wearableBlocks(b).includes(x))).toEqual([]);
    }
  });
  it('밀려난 노멀은 아무 서브 칸에나 다시 착용한다', () => {
    const b = newBuild();
    gainTrait(b, 't-fire-a');
    expect(setSlot(b, 2, 't-normal-a').ok).toBe(true);
    expect(b.slots).toEqual(['t-fire-a', 't-normal-b', 't-normal-a']);
  });
  it('노멀은 가진 블록 수·진화 쏠림에 안 들어간다 (메인이면 들어간다)', () => {
    const b = newBuild();
    expect([heldBlockIds(b), elementCounts(b), heldElementCounts(b)]).toEqual([[], {}, {}]);
    gainTrait(b, 't-fire-a');
    expect([heldBlockIds(b), elementCounts(b)]).toEqual([['t-fire-a'], { fire: 1 }]);
    syncFormMain(b, 't4:normal:physical', 'hollow');
    expect(heldBlockIds(b)).toEqual(['t-normal-a', 't-fire-a']);
  });
});

describe('옛 세이브: 비어 있던 서브 칸에 노멀 블록', () => {
  const old = (slots: (string | null)[], owned: string[], extra: Partial<BuildState> = {}): SaveData => {
    const s = newSaveData('hollow', 0);
    s.meta.format = 158;
    s.build = { owned, slots, equipOrder: [], enhance: { fire: 3 }, ...extra };
    return s;
  };
  it.each([
    [[null, null, null], ['t-normal-a', 't-normal-b', 't-normal-c'], {}],
    [['t-fire-c', null, null], ['t-fire-c', 't-normal-b', 't-normal-c'], {}],
    [[null, 't-fire-c', null], ['t-normal-a', null, 't-normal-c'], { blank: 1 }],
  ] as [(string | null)[], (string | null)[], Partial<BuildState>][])('%j', (from, to, extra) => {
    const slots = extra.blank === undefined ? from : from.map((x, i) => (i === extra.blank ? null : x));
    const s = old(slots, ['t-fire-c'], extra);
    if (extra.blank !== undefined) s.shared.blankBlock = 1;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect([m.build.slots, m.build.owned, m.build.enhance]).toEqual([to, ['t-fire-c'], { fire: 3 }]);
  });
  it('모험 중간 저장 · 바퀴 시작 칸 · 쉬는 트랙도', () => {
    const s = old(['t-fire-a', null, null], ['t-fire-a']);
    const exp = { build: { owned: ['t-fire-a'], slots: ['t-fire-a', null, null], enhance: {} }, lapStartSlots: [null, null, null] };
    (s as unknown as { activeExpedition: unknown }).activeExpedition = { exp };
    s.otherTracks = [JSON.parse(JSON.stringify({ ...newSaveData('shinigami', 1), build: s.build, activeExpedition: { exp } }))];
    SAVE_MIGRATIONS[158]!(s);
    for (const t of [s, s.otherTracks[0]!]) {
      const e = (t.activeExpedition as unknown as { exp: typeof exp }).exp;
      expect([t.build.slots, e.build.slots, e.lapStartSlots]).toEqual([['t-fire-a', 't-normal-b', 't-normal-c'], ['t-fire-a', 't-normal-b', 't-normal-c'], ['t-normal-a', 't-normal-b', 't-normal-c']]);
    }
  });
});

describe('분류 탭 · 정렬', () => {
  it('두 종족 모든 블록이 전체 말고도 한 탭 이상에 보인다', () => {
    for (const f of ['hollow', 'shinigami']) {
      const tabs = [BOSS_TAB, ETC_TAB, ...getFaction(f).families.map((x) => x.id)];
      for (const id of [...TRAITS.filter((t) => t.kind === 'skill').map((t) => t.id), BLANK_ID]) {
        expect(inBlockTab(id, 'all')).toBe(true);
        expect(tabs.some((t) => inBlockTab(id, t)), id).toBe(true);
      }
    }
    expect(inBlockTab('t-poison', ETC_TAB)).toBe(true);
    expect(inBlockTab('boss-sand-maw', BOSS_TAB) && inBlockTab('boss-sand-maw', 'family-a')).toBe(true);
  });
  it('위력순 · 강화순 · 속성순', () => {
    const b = newBuild();
    b.enhance = { water: 2, earth: 1 };
    const ids = ['t-earth-a', 't-water-a', 'boss-forest-lord'];
    expect(sortBlocks(b, ids, 'power')[0]).toBe('boss-forest-lord');
    expect(sortBlocks(b, ids, 'enhance')).toEqual(['t-water-a', 't-earth-a', 'boss-forest-lord']);
    expect(sortBlocks(b, ids, 'element')).toHaveLength(3);
  });
});

describe('칸 · 틀', () => {
  it('메인 칸에는 못 놓고 서브 칸끼리는 자리를 바꾼다', () => {
    const b = newBuild();
    for (const id of ['t-water-a', 't-earth-b']) gainTrait(b, id, 'owned');
    syncFormMain(b, 't4:fire:physical', 'hollow');
    const at = (index: number) => ({ area: 'body' as const, index });
    expect(canPlace(b, at(0))).toBe(false);
    placeTrait(b, at(1), 't-water-a');
    placeTrait(b, at(2), 't-earth-b');
    placeTrait(b, at(2), 't-water-a');
    expect(b.slots.slice(1)).toEqual(['t-earth-b', 't-water-a', 't-normal-c']);
  });
  it('착용 화면 공용 부품을 쓰고 종족 분기·옛 낱말이 없다', () => {
    const src = read('src/ui/blockWear.ts');
    for (const part of ['wearSlot(', 'wearCard(', 'wearRight(', 'wearFoot(', 'wearDrag(', 'wearKeys(']) expect(src).toContain(part);
    expect(src).not.toMatch(/faction(\.id)? === '/);
    expect(src).not.toMatch(/장착|끼우|더 있음|해제할|'해제'/);
  });
  it('보스 카드 = 금색 테두리 + 분류 탭과 같은 낱말, 카드 4열 같은 크기', () => {
    const css = read('src/ui/bha/block-wear.css');
    expect(css).toMatch(/\.bha-blkcard\.is-boss \{ box-shadow: inset 0 0 0 var\(--bha-px, 1px\) var\(--bha-rare\); \}/);
    expect(css).toMatch(/\.bha-blkgrid \{[^}]*grid-auto-rows: calc\(\(100% - var\(--bha-sp-5\)\) \/ 2\)/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
});
