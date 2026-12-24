// C.755 (GDD 8-3 v6.485 — 사용자 2026-12-09 "블록 시발뭔데 이게. 문제점 파악해서 고쳐. 테스트기능도"):
// 블록 칸·보유 = 공격 블록만(패시브·외형 파츠 삭제 — C.220 부터 정상 경로 없음) · 옛 세이브 128 → 129 = 하나당 그 속성 강화 +1(상한 100)
// · 가방 슬롯 탭 칸·카드·상세 창 · 테스트 블록 탭(얻을 수 있는 블록만·속성 강화·모두 보유·칸 비우기)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRAITS, retiredKindElement, retiredTraitElement, traitName, traitNameWithElement } from '../src/data/traits';
import { convertRetiredKindTraits, gainTrait, isBasicBlockTrait, isSlotBlockTrait, newBuild, setSlot } from '../src/engine/absorb';
import { SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, migrateRetiredKindBlocks, migrateSave, newSaveData } from '../src/game';
import { clearTestSlots, newTestSave, ownAllTestBlocks, setTestEnhance, setTraitSlots, testBlockIds } from '../src/engine/testMode';
import { getFaction } from '../src/data/factions';
import { traitBlockName } from '../src/ui/buildPanel';

const read = (p: string) => readFileSync(p, 'utf8');

describe('① 블록 칸·보유 = 공격 블록만 (패시브·파츠 삭제)', () => {
  it('데이터에 skill 아닌 특성이 없다 · 옛 id 는 속성으로 읽는다', () => {
    expect(TRAITS.every((t) => t.kind === 'skill')).toBe(true);
    expect(TRAITS.every((t) => isSlotBlockTrait(t.id))).toBe(true);
    expect(retiredKindElement('t-poison-part')).toBe('poison');
    expect(retiredKindElement('t-normal-passive')).toBe('normal');
    expect(retiredKindElement('t-fire-a')).toBeNull();
    expect(retiredTraitElement('t-fire-rare')).toBe('fire');
    expect(isSlotBlockTrait('t-blood-part')).toBe(false);
    // 런 로그 옛 기록 이름
    expect(traitName('t-blood-part', 'hollow')).toBe('혈 강화(옛 기록)');
    expect(traitNameWithElement('t-normal-passive', 'shinigami')).toBe('노멀 강화(옛 기록)');
  });
  it('setSlot 은 보유에 끼어 든 skill 아닌 id 를 칸에 넣지 않는다 · gainTrait 는 공격 블록을 그대로 받는다', () => {
    const b = newBuild();
    b.owned.push('t-poison-part');
    expect(setSlot(b, 0, 't-poison-part').ok).toBe(false);
    expect(b.slots[0]).toBeNull();
    expect(gainTrait(b, 't-water-a').ok).toBe(true);
    expect(b.slots[0]).toBe('t-water-a');
  });
});

describe('② 옛 세이브 128 → 129: 패시브·파츠 → 그 속성 강화 +1 (상한 100)', () => {
  it('convertRetiredKindTraits: 칸·보유·장착 순서에서 빼고 하나당 +1, 노멀 → 노멀 강화, 100 넘게는 안 올린다', () => {
    const b = newBuild();
    b.owned = ['t-poison-part', 't-blood-part', 't-normal-passive', 't-fire-a', 't-fire-passive', 't-water-part'];
    b.slots = [null, 't-poison-part', 't-blood-part', 't-fire-a'];
    b.equipOrder = ['t-poison-part', 't-blood-part', 't-fire-a'];
    b.enhance = { blood: 3, fire: 99, water: 150 };
    expect(convertRetiredKindTraits(b)).toBe(5);
    expect(b.owned).toEqual(['t-fire-a']);
    expect(b.slots).toEqual([null, null, null, 't-fire-a']);
    expect(b.equipOrder).toEqual(['t-fire-a']);
    expect(b.enhance).toEqual({ blood: 4, poison: 1, normal: 1, fire: 100, water: 150 });
  });
  it('형식 129 · 단계 표 128 · 사용자 화면과 같은 세이브(2번 독 파츠·3번 혈 파츠·노멀 패시브)를 이어 쓴다', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(129); // C.767 형식 130
    expect(typeof SAVE_MIGRATIONS[128]).toBe('function');
    const s = newSaveData('hollow', 0);
    s.build.owned = ['t-poison-part', 't-blood-part', 't-normal-passive'];
    s.build.slots = [null, 't-poison-part', 't-blood-part', null];
    s.build.equipOrder = ['t-poison-part', 't-blood-part'];
    s.build.enhance = { blood: 3 };
    s.runLog.absorbs.push({ traitId: 't-blood-part' } as never); // 런 로그 옛 기록은 그대로
    const raw = JSON.parse(JSON.stringify(s));
    raw.meta.format = 128;
    const m = migrateSave(raw)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.build.slots).toEqual([null, null, null]); // C.982: 서브 3칸
    expect(m.build.owned).toEqual([]);
    expect(m.build.enhance).toEqual({ blood: 4, poison: 1, normal: 1 });
    expect((m.runLog.absorbs.at(-1) as { traitId?: string }).traitId).toBe('t-blood-part');
  });
  it('원정 중간 저장도: 빌드·한 바퀴 시작 칸·얻은 블록·흡수 후보·제단 강화에서 뺀다', () => {
    const s = newSaveData('shinigami', 0);
    const exp = {
      build: { owned: ['t-fire-part', 't-fire-a'], slots: ['t-fire-part', 't-fire-a', null], equipOrder: [], enhance: {} },
      lapStartSlots: ['t-fire-part', 't-fire-a', null],
      acquiredTraits: [{ traitId: 't-fire-part', lap: 1 }, { traitId: 't-fire-a', lap: 1 }],
      traitBoosts: { 't-fire-part': 1, 't-fire-a': 2 },
      absorbOffer: { element: 'fire', candidates: ['t-fire-passive', 't-fire-c'] },
    };
    (s as unknown as { activeExpedition: unknown }).activeExpedition = { exp };
    migrateRetiredKindBlocks(s);
    expect(exp.build.owned).toEqual(['t-fire-a']);
    expect(exp.build.slots).toEqual([null, 't-fire-a', null]);
    expect(exp.build.enhance).toEqual({ fire: 1 });
    expect(exp.lapStartSlots).toEqual([null, 't-fire-a', null]);
    expect(exp.acquiredTraits).toEqual([{ traitId: 't-fire-a', lap: 1 }]);
    expect(exp.traitBoosts).toEqual({ 't-fire-a': 2 });
    expect(exp.absorbOffer.candidates).toEqual(['t-fire-c']);
  });
});

describe('③ 테스트 블록 탭', () => {
  it('목록 = 얻을 수 있는 블록만(공격·보스) — 노멀·패시브·파츠 없음, 이름은 서로 다르다', () => {
    const ids = testBlockIds();
    expect(ids.some(isBasicBlockTrait)).toBe(false);
    expect(ids.some((id) => id.startsWith('boss-'))).toBe(true);
    for (const fid of ['hollow', 'shinigami']) {
      const names = ids.map((id) => (id.startsWith('boss-') ? traitName(id, fid) : traitNameWithElement(id, fid)));
      expect(new Set(names).size, fid).toBe(names.length);
    }
    const p = read('src/ui/testModePanel.ts');
    expect(p).toContain("group: t.boss ? '보스 블록' : `${elementName(t.element, fid)} 속성`");
    expect(p).not.toContain("group: t.boss ? '보스' : t.kind");
  });
  it('칸에 패시브·파츠 id 를 넣어도 빈칸 · 속성 강화 0~100 · 모두 보유(중복 없음, 칸 그대로) · 칸 모두 비우기(보유 그대로)', () => {
    const s = newTestSave('hollow', 1);
    expect(setTraitSlots(s, ['t-poison-part', 't-normal-passive', 't-water-a', null])).toEqual(['t-normal-a', null, 't-water-a', null]); // 메인 칸 잠금 · 2번째 칸 = 착용 불가(GDD 8-3)
    expect(setTestEnhance(s, 'water', 140)).toBe(100);
    expect(setTestEnhance(s, 'fire', -3)).toBe(0);
    expect(s.build.enhance).toMatchObject({ water: 100, fire: 0 });
    const n = ownAllTestBlocks(s);
    expect(n).toBe(testBlockIds().length - 1);
    expect(ownAllTestBlocks(s)).toBe(0);
    expect(new Set(s.build.owned).size).toBe(s.build.owned.length);
    expect(s.build.slots).toEqual(['t-normal-a', null, 't-water-a', null]);
    clearTestSlots(s);
    expect(s.build.slots).toEqual(['t-normal-a', null, null, null]); // C.798: 메인 블록(1번 칸 잠금)은 남긴다
    expect(s.build.owned).toContain('t-water-a');
  });
});

describe('④ 가방 슬롯 탭 화면', () => {
  it('이름 = 속성 + 계열(보스는 자기 이름) · 카드 설명 없음 · 머리 = 안 낀 블록 n개 · 상세 창 속성 강화 한 번', () => {
    const h = getFaction('hollow');
    expect(traitBlockName(h, 't-fire-a')).not.toBe(traitBlockName(h, 't-water-a'));
    expect(traitBlockName(h, 'boss-sand-maw')).toBe(traitName('boss-sand-maw', 'hollow'));
    const src = read('src/ui/buildPanel.ts');
    expect(src).toContain('`안 낀 블록 ${spare.length}개`');
    expect(src).not.toContain('detail: traitBrief(faction, id, formId)');
    expect(src).not.toContain('have: `속성 강화');
  });
  it('칸 CSS 되살림: 칸 사이 토큰 간격 · 선택 테두리는 칸 안쪽 · 로고는 이름과 다른 줄', () => {
    const css = read('src/ui/bha/screens-lcd.css');
    expect(css).toMatch(/\.bha-chest-page \.bha-sgrow \{[^}]*gap: var\(--bha-sp-2\)/);
    expect(css).toMatch(/\.bha-sgcell:focus-visible, \.bha-sgcell\.is-target \{[^}]*outline-offset: -4px/);
    expect(css).toMatch(/\.bha-sgcell > \.bha-eldot \{ position: absolute; top: var\(--bha-sp-1\)/);
  });
});
