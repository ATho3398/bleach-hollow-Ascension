// 칭호 분류·조건 공개 · 슈퍼 부대장 해금 (GDD 11-3, 사용자 2026-12-23)
import { describe, expect, it } from 'vitest';
import { TITLES, titleName, titlesForFaction } from '../src/data/titles';
import { getFaction } from '../src/data/factions';
import { createTestItem, newTestSave, testStorage } from '../src/engine/testMode';
import { grantGear, rollGear } from '../src/engine/gear';
import { checkTitles, loadSave, newSaveData, writeSave, type SaveData } from '../src/game';
import { titleConditionText } from '../src/titleText';

const ARMBAND = 'lg-super-armband';
const has = (s: SaveData): boolean => s.titles.some((t) => t.titleId === 'super-captain');
const give = (s: SaveData) => grantGear(s.shared.gear, rollGear({ grade: 'legendary', star: 1, legend: ARMBAND }, () => 0.5), 1)!;
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } };
};

describe('칭호 분류', () => {
  const names = (f: string, kind: string) => titlesForFaction(f).filter((t) => t.kind === kind).map((t) => titleName(t, f));
  it('히든 = 사용자가 조건을 정한 것, 에픽 = 나머지 특별 태그', () => {
    expect(names('hollow', 'hidden-rank')).toEqual(['에스파다 0번', '웨코문도의 왕', '에스파다 No.100', '최초의 호로', '모든 것을 먹은 자', '세군도 에타파', '슈퍼 부대장']);
    expect(names('shinigami', 'hidden-rank')).toEqual(['총대장', '0번대', '대귀도장', '은밀기동대장', '기술개발국장', '켄파치', '슈퍼 부대장']);
    expect(names('hollow', 'tag')).toEqual(['본능 지배', '붕옥 완성']);
    expect(names('shinigami', 'tag')).toEqual(['굴복', '붕옥 완성']);
    for (const t of TITLES) expect(t.hidden).toBe(t.kind === 'hidden-rank');
  });
  it('히든이 아닌 칭호는 전부 조건 글이 있고, 히든은 없다', () => {
    for (const f of ['hollow', 'shinigami']) for (const t of titlesForFaction(f)) {
      const text = titleConditionText(t, getFaction(f));
      if (t.hidden) expect(text).toBeNull();
      else expect(text, t.id).toMatch(/니다\.$/);
    }
  });
  it('조건 글의 수치·이름은 판정 데이터에서 나온다', () => {
    const text = (id: string, f: string) => titleConditionText(TITLES.find((t) => t.id === id)!, getFaction(f));
    expect(text('rank-3', 'hollow')).toBe('번호 쟁탈전에서 이겨 에스파다 No.4 이상이 됩니다.');
    expect(text('rank-4', 'shinigami')).toBe('진급 시험에서 이겨 대장이 됩니다.');
    expect(text('training-complete', 'hollow')).toBe('수련장에서 본능 수련을 완료합니다.');
    expect(text('hogyoku-complete', 'hollow')).toBe('붕옥 합체로 서로 다른 초월자 6명을 얻습니다.');
    expect(text('story-ch1', 'hollow')).toBe("스토리 모험 1챕터 '사막숲'의 보스(1-4 스테이지)를 일반 난이도로 이깁니다.");
    expect(text('boss-sand-maw', 'hollow')).toBe("모험에서 보스 '아레나 보라스'를 이깁니다.");
    expect(text('tower-20', 'hollow')).toBe('도전의 탑 20층을 클리어합니다.');
  });
});

describe('슈퍼 부대장 = 완장을 처음 얻는 순간', () => {
  it('만들지 않고 얻어도 열린다 · 없으면 안 열린다', () => {
    const s = newSaveData('hollow', 0);
    checkTitles(s, 'gear');
    expect(has(s)).toBe(false);
    give(s);
    checkTitles(s, 'gear');
    expect(has(s)).toBe(true);
  });
  it('이미 가진 세이브는 불러올 때, 팔아 버렸어도 얻은 기록이 있으면(다른 트랙 포함) 열린다', () => {
    const s = newSaveData('shinigami', 0);
    give(s);
    const st = mem();
    writeSave(st, s);
    expect(has(loadSave(st)!)).toBe(true);
    const sold = newSaveData('hollow', 0);
    sold.runLog.gear.push({ at: 1, factionId: 'hollow', kind: 'get', gearKind: 'accessory', grade: 'legendary', legend: ARMBAND, source: 'wanderer' });
    checkTitles(sold, 'room');
    expect(has(sold)).toBe(true);
  });
  it('테스트 모드에서 만든 완장은 테스트 칸에서만 열린다', () => {
    const base = mem();
    const real = newSaveData('hollow', 0);
    writeSave(base, real);
    const t = newTestSave('hollow');
    t.titles = t.titles.filter((x) => x.titleId !== 'super-captain');
    expect(createTestItem(t, { kind: 'gear', id: `legend:${ARMBAND}`, count: 1, grade: 'legendary', plus: 0 })).toBe(1);
    checkTitles(t, 'gear');
    expect(has(t)).toBe(true);
    const ts = testStorage(base);
    writeSave(ts, t);
    expect(has(loadSave(ts)!)).toBe(true);
    expect(has(loadSave(base)!)).toBe(false);
  });
});
