// C.805 (GDD 6절·7절 v6.528, 사용자 2026-12-10): A) 적 패턴 표시 이름 = 데이터 한 곳 · B) 특수던전 첫 화면 = 종류 카드 격자(수련장 카드 모양)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_PATTERN_NAMES, enemyPatternName } from '../src/data/enemies';
import { ENEMY_PATTERN_KINDS } from '../src/data/schema';
import { getFaction } from '../src/data/factions';
import { newSaveData } from '../src/game';
import { PATTERN_VIEW } from '../src/ui/bha/battle';
import { PATTERN_LABEL } from '../src/ui/practiceView';
import { specialHubCards } from '../src/ui/specialDungeonView';
import { specialDungeonLabels } from '../src/engine/faction';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('A) 적 패턴 표시 이름 = patternNames.json', () => {
  it('새 이름 6종 (provisional 표시)', () => {
    expect(ENEMY_PATTERN_NAMES).toEqual({ basic: '기본형', swift: '속공형', sturdy: '방어형', 'heavy-seal': '강공형', 'heavy-chain': '연타형', stance: '반격형' });
    expect(JSON.parse(read('src/data/enemies/patternNames.json')).provisional).toBe(true);
    for (const k of ENEMY_PATTERN_KINDS) expect(enemyPatternName(k)).toBe(ENEMY_PATTERN_NAMES[k]);
  });
  it('전투 칩·수련장 결과·도감·순위가 같은 데이터를 읽는다 (화면 하드코딩 없음)', () => {
    for (const k of ENEMY_PATTERN_KINDS) {
      expect(PATTERN_LABEL[k]).toBe(ENEMY_PATTERN_NAMES[k]);
      if (k !== 'basic') expect(PATTERN_VIEW[k]!.label).toBe(ENEMY_PATTERN_NAMES[k]);
    }
    expect(PATTERN_VIEW.basic).toBeNull();
    for (const f of ['src/ui/bha/battle.ts', 'src/ui/practiceView.ts', 'src/ui/enemyFaces.ts', 'src/ui/rankView.ts']) {
      expect(read(f)).not.toMatch(/'(단단형|방어형|강공형|연타형|반격형|속공형)'/);
    }
  });
});

describe('B) 특수던전 첫 화면 = 종류 카드 4장', () => {
  it('탑·요일던전·보스전·토벌전 순, 이름 = 종족 설정 탭 이름, 상태 한 줄', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const f = getFaction(fid);
      const s = newSaveData(fid);
      const cards = specialHubCards(f, s, Date.UTC(2026, 11, 10, 12));
      expect(cards.map((c) => c.tab)).toEqual(['tower', 'daily', 'boss', 'raid']);
      const L = specialDungeonLabels(f);
      expect(cards.map((c) => c.name)).toEqual([L.tabs.tower, L.tabs.daily, L.tabs.boss, L.tabs.raid]);
      for (const c of cards.slice(1)) expect(c.sub).toMatch(/^입장권 \d+\/\d+$/);
      for (const c of cards) expect(c.art).toBeTruthy();
    }
  });
  it('월드맵 → 카드 화면, 카드 → 옛 탭 화면(같은 nav id), 수련장 카드 모양 재사용', () => {
    const app = uiSource('app');
    expect(app).toContain("nav.push({ id: 'tower', locked: false, render: renderHub });");
    expect(app).toContain("specialTab = t; nav.push({ id: 'tower', locked: false, render: renderTab });");
    const v = read('src/ui/specialDungeonView.ts');
    expect(v).toContain("app.dataset.screen = 'special-hub';");
    expect(v).toContain("mountApp(root, { cls: 'bha-lcdpage bha-tower bha-thall bha-sdg-hub' }");
    expect(v).not.toMatch(/=== '(hollow|shinigami)'/);
  });
});
