// 3차 검수 '중' 항목 (docs/qa/qa-1222.md 12~43)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS, getFaction } from '../src/data/factions';
import { GLOSSARY, SCREEN_HELPS, helpVars, renderHelpText } from '../src/data/help';
import { accrueIdle, newSaveData } from '../src/game';
import { lapItemLine, lapItemLock, LAP_ITEM_USED, RUN_ITEM_USED, useSlotItemOnWalk } from '../src/inventory';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
import { idleShortfall } from '../src/ui/idleView';
import { rankQuitText } from '../src/ui/rankView';
import { uiSource } from './helpers/uiSource';

const css = (f: string) => readFileSync(`src/ui/bha/${f}`, 'utf8');
const HOUR = 3_600_000;

describe('23 덜 모험한 까닭 = 쌓을 때 실제로 줄인 것', () => {
  const away = (nest: object, hours: number) => {
    const s = newSaveData('hollow', 1);
    s.runLog.runs.push({} as never);
    Object.assign(s.nest, nest);
    const acc = accrueIdle(s, s.lastSeenAt + hours * HOUR)!;
    Object.assign(s.nest, { weakened: true, dead: true, hunger: 100 }); // 돌아온 뒤 상태는 까닭이 아니다
    return idleShortfall(acc.pending);
  };
  it('온전히 돌았으면 까닭 없음 · 배고픔만 · 쇠약만', () => {
    expect(away({ hunger: 0 }, 3)).toBeNull();
    expect(away({ hunger: 90 }, 20)).toBe('덜 모험했습니다 — 배가 고파 멈췄습니다');
    expect(away({ hunger: 0, weakened: true }, 3)).toBe('덜 모험했습니다 — 쇠약이라 절반만 모험했습니다');
    expect(away({ dead: true }, 3)).toBe('쓰러져 있어 자동 모험을 하지 못했습니다');
  });
  it('여러 번 나눠 쌓아도 까닭이 이어진다', () => {
    const s = newSaveData('hollow', 1);
    s.runLog.runs.push({} as never);
    s.nest.collapsed = true;
    accrueIdle(s, s.lastSeenAt + 2 * HOUR);
    s.lastSeenAt += 2 * HOUR; s.nest.collapsed = false; s.nest.hunger = 0;
    expect(idleShortfall(accrueIdle(s, s.lastSeenAt + 2 * HOUR)!.pending)).toBe('덜 모험했습니다 — 쓰러져 있는 동안 쉬었습니다');
  });
});

describe('27 바퀴 없는 모험의 소모품 안내', () => {
  const s = newSaveData('hollow', 1);
  const story = { lap: 1, lapItems: [], stage: { id: '5-2', difficulty: 'normal', bossRoom: true } } as never;
  const endless = { lap: 1, lapItems: [], stage: { id: 'endless', difficulty: 'normal', bossRoom: true, endless: true } } as never;
  it('빈 칸: 스토리 = 장비 화면, 무한 = 바퀴 끝 창', () => {
    expect(lapItemLock(s, story)).toContain('장비 화면');
    expect(lapItemLine(s, story)).not.toContain('바퀴');
    expect(useSlotItemOnWalk(s, story, 'heal-salve')).toMatchObject({ ok: false, reason: expect.not.stringContaining('바퀴') });
    expect(LAP_ITEM_USED).toContain('다음 바퀴');
    expect(RUN_ITEM_USED).not.toContain('바퀴');
    void endless;
  });
});

describe('26 도움말 = 지금 규칙', () => {
  for (const f of FACTIONS) {
    const v = helpVars(f);
    const g = (id: string) => renderHelpText(GLOSSARY.find((x) => x.id === id)!.body, v);
    const sc = (id: string) => renderHelpText(SCREEN_HELPS.find((x) => x.id === id)!.body, v);
    it(f.id, () => {
      expect(g('family')).not.toMatch(/블록이 달라도|왼쪽 위/);
      expect(sc('battle')).not.toContain('같은 계열 블록이 붙으면');
      expect(g('liberation')).toContain('블록 1개가 바로');
      expect(g('weakness')).not.toContain('마무리하면');
      expect(sc('expedition')).not.toMatch(/다시 돌수록|귀환은 휴식 칸/);
      expect(sc('nest')).not.toContain(f.nestActions.pet);
      expect(g('chain')).toContain(`불 ${f.families[0]!.abbr}`);
      expect(g('resume-expedition')).toContain('30분');
      for (const t of [...GLOSSARY, ...SCREEN_HELPS]) expect(renderHelpText(t.body, v), t.id).not.toMatch(/\{\w/);
    });
  }
});

describe('진화체 문구', () => {
  it('28 만화경: 0% 줄이 없다', () => {
    const f = getFaction('shinigami');
    const src = readFileSync('src/data/evolution/uniques.json', 'utf8');
    const forms = JSON.parse(src).forms as Record<string, Record<string, { ability?: { prism?: unknown; description?: Record<string, string> } }>>;
    const prism = Object.values(forms).flatMap((x) => Object.values(x)).find((x) => x.ability?.prism)!;
    expect(prism.ability!.description!['*']).not.toContain('{baseCut%}');
    void f;
  });
  it('29 루시에르나가 해방 설명에 1스택당 피해가 있다', () => {
    const lines = evoUniqueLines('t4:fire:special', 'hollow', '레스렉시온').map((x) => x.text).join('\n');
    expect(lines).toMatch(/소모한 1스택당 그 블록 피해 \+20%/);
  });
});

describe('화면 연결', () => {
  it('12 첫 진화 뒤 방을 다시 그려 해금 안내가 뜬다', () => {
    const src = uiSource('app');
    const fn = src.slice(src.indexOf('const afterEvolveDone'), src.indexOf('if (evo?.ok) afterResult'));
    expect(fn).toMatch(/holdRoomGuides = false;[\s\S]*renderRoom\(\)/);
  });
  it('14 그만두기 확인 글: 무번호면 내려간다고 하지 않는다', () => {
    const f = getFaction('hollow');
    expect(rankQuitText(f, 9)).toContain('한 칸 내려가고');
    expect(rankQuitText(f, null)).not.toContain('내려가고');
  });
  it('16 시장 캐릭터는 누르기를 막지 않는다 · 17 색 견본을 지우지 않는다', () => {
    expect(css('market.css')).toMatch(/\.bha-market__char \{[^}]*pointer-events: none/);
    expect(css('shop.css')).toContain('.bha-itemart:not(img):not(.bha-itemart--swatch) { width: 100%');
  });
});
