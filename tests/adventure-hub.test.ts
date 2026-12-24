// 모험 첫 화면 = 카드 2장 (GDD 6-2·6-18, 사용자 2026-12-24 "그리고 모험 누르면 스토리 모험, 무한 모험 2개 카드식으로 띄우고 선택해서 들어가게 하자.")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS, getFaction } from '../src/data/factions';
import { sceneBg } from '../src/data/art/backgrounds';
import { getChapter } from '../src/data/adventure';
import { newSaveData } from '../src/game';
import { adventureHubCards, hubStartCard } from '../src/ui/adventureHubView';
import { ScreenStack } from '../src/ui/bha/select';
import { cornerKindOf } from '../src/ui/bha/corner';
import { uiSource } from './helpers/uiSource';

const O = { recommended: 4, lockText: '환생 1회 후 해금' };

describe('모험 카드 2장', () => {
  it('새 세이브: 스토리 = 1-1 · 챕터 이름, 무한 = 잠김 + 여는 조건 (모든 종족, 그림 있음)', () => {
    for (const f of FACTIONS) {
      const [story, endless] = adventureHubCards(f, newSaveData(f.id), O);
      expect([story!.id, story!.name, endless!.id, endless!.name]).toEqual(['story', '스토리 모험', 'endless', '무한 모험']);
      expect(story!.sub).toMatch(/^1-1 · .+/);
      expect(story!.lockText).toBeUndefined();
      expect(endless!.lockText).toBe(O.lockText);
      for (const c of [story!, endless!]) expect(sceneBg(c.art, '/')).not.toBeNull();
      expect(story!.art).not.toBe(endless!.art);
    }
  });
  it('환생 1회부터 열림: 깬 난이도가 없으면 추천, 있으면 최고 난이도', () => {
    const f = getFaction('hollow');
    const s = newSaveData('hollow');
    s.rebirth.count = 1;
    expect(adventureHubCards(f, s, O)[1]).toMatchObject({ sub: '추천 난이도 4' });
    expect(adventureHubCards(f, s, O)[1]!.lockText).toBeUndefined();
    s.endless.levels = { '3': { laps: 1, boss: 1 }, '12': { laps: 3, boss: 0 }, '15': { laps: 1, boss: 0 } };
    expect(adventureHubCards(f, s, O)[1]!.sub).toBe('최고 난이도 12'); // 15 는 '깸' 아님
  });
  it('스토리 상태 = 챕터 맵이 열리는 갈래의 지금 도전할 스테이지', () => {
    const f = getFaction('hollow');
    const s = newSaveData('hollow');
    for (const st of getChapter(1)!.stages) s.adventure.cleared[st.id] = 2;
    expect(adventureHubCards(f, s, O)[0]!.sub).toMatch(/^2-1 · /);
    s.adventure.last = { stage: '1-1', diff: 'hard' };
    expect(adventureHubCards(f, s, O)[0]!.sub).toMatch(/^어려움 1-1 · /);
  });
  it('처음 고른 카드 = 마지막에 출발한 쪽 (잠긴 무한이면 스토리)', () => {
    const s = newSaveData('hollow');
    expect(hubStartCard(s)).toBe('story');
    s.adventure.memory.mode = 'endless';
    expect(hubStartCard(s)).toBe('story');
    s.rebirth.count = 1;
    expect(hubStartCard(s)).toBe('endless');
  });
});

describe('들어가고 나가는 길', () => {
  it('뒤로 = 챕터 맵 → 카드 → 월드맵 · [월드맵으로] = 월드맵까지 바로(카드 화면을 그리지 않음)', () => {
    const drawn: string[] = [];
    const e = (id: string) => ({ id, render: () => void drawn.push(id) });
    const nav = new ScreenStack();
    for (const id of ['room', 'worldmap', 'adventure-hub', 'chapter-map']) nav.push(e(id));
    nav.back();
    expect(nav.top!.id).toBe('adventure-hub');
    nav.push(e('chapter-map'));
    drawn.length = 0;
    expect(nav.popTo('worldmap')).toBe(true);
    expect(nav.ids).toEqual(['room', 'worldmap']);
    expect(drawn).toEqual(['worldmap']);
    expect(nav.popTo('chapter-map')).toBe(false);
    expect(nav.popTo('worldmap')).toBe(false); // 이미 맨 위
  });
  it('첫 모험(튜토리얼)은 카드 없이 바로 출발 · 그 밖의 [모험] = 카드 · 재화 칩 없음(월드맵·챕터 맵과 같게)', () => {
    const app = uiSource('app');
    expect(app).toMatch(/if \(firstRunPending\(s\)\) return startTutorialRun\(faction\);\s*adventureHubScreen\(faction\);/);
    expect(app.match(/adventureHubScreen\(faction\);/g)).toHaveLength(1); // 이어하기·결과 화면에는 끼어들지 않는다
    expect(cornerKindOf('adventure-hub')).toBeNull();
  });
  it('종족 분기 없음', () => {
    for (const p of ['src/ui/adventureHubView.ts', 'src/ui/departWindow.ts', 'src/ui/bha/hubCard.ts']) expect(readFileSync(p, 'utf8')).not.toMatch(/'(hollow|shinigami)'/);
  });
});
