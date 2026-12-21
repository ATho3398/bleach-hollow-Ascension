// C.930 검수504 결정 C·D (GDD 6-2·6-8 v6.647): 종족별 스토리 이름 덮어쓰기 · 해방·장비 권장 안내
import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterName, gearHintText, getChapter, regionOf, storyNamesErrors, storyPlaceLabel } from '../src/data/adventure';
import { BALANCE } from '../src/config/balance';
import { collectFactions, getFaction } from '../src/data/factions';
import hollowRaw from '../src/data/factions/hollow.json';

describe('D. 종족 스토리 이름 덮어쓰기', () => {
  it('호로 = 공용 이름 그대로, 사신 = 덮어쓴 이름', () => {
    const hollow = getFaction('hollow');
    const shini = getFaction('shinigami');
    expect(storyPlaceLabel('1-1', hollow.storyNames)).toBe('웨코문도 1 · 사막숲');
    expect(storyPlaceLabel('1-1', shini.storyNames)).not.toContain('웨코문도');
    expect(storyPlaceLabel('5-1', shini.storyNames)).toMatch(/^웨코문도 5 · /);
    for (const c of CHAPTERS) {
      expect(chapterName(c, hollow.storyNames)).toBe(c.name);
      expect(chapterName(c, shini.storyNames).length).toBeGreaterThan(0);
      expect(regionOf(c, shini.storyNames).name.length).toBeGreaterThan(0);
    }
  });
  it('없는 키 = 공용 이름 (부분 덮어쓰기)', () => {
    const c4 = getChapter(4)!;
    expect(chapterName(c4, { chapters: { '1': 'X' } })).toBe(c4.name);
    expect(regionOf(c4, { regions: { hueco: 'Y' } }).name).toBe(regionOf(c4).name);
  });
  it('3번째 종족 = json 만으로 (알 수 없는 지역·챕터·빈 이름은 막는다)', () => {
    expect(storyNamesErrors({ regions: { hueco: '가' }, chapters: { '2': '나' } })).toEqual([]);
    expect(storyNamesErrors({ regions: { nowhere: '가' } })).toHaveLength(1);
    expect(storyNamesErrors({ chapters: { '99': '가' } })).toHaveLength(1);
    expect(storyNamesErrors({ chapters: { '1': ' ' } })).toHaveLength(1);
    const third = { ...(hollowRaw as Record<string, unknown>), id: 'third', storyNames: { chapters: { '1': '셋째 숲' } } };
    const list = collectFactions({ './hollow.json': { default: hollowRaw }, './third.json': { default: third } });
    expect(storyPlaceLabel('1-2', list.find((f) => f.id === 'third')!.storyNames)).toBe('웨코문도 1 · 셋째 숲');
    const bad = { ...third, storyNames: { chapters: { '0': '없음' } } };
    expect(() => collectFactions({ './bad.json': { default: bad } })).toThrow(/storyNames/);
  });
});

describe('C. 해방·장비 권장 안내', () => {
  it('balance 시작 챕터부터만, 종족 해방 이름', () => {
    const from = BALANCE.provisional.adventure.gearHintFromChapter;
    expect(from).toBe(6);
    expect(gearHintText(from - 1, '아란칼화')).toBeNull();
    expect(gearHintText(from, '아란칼화')).toContain('아란칼화');
    expect(gearHintText(8, '만해 구상화')).toMatch(/만해 구상화.*장비.*권장합니다$/);
  });
});
