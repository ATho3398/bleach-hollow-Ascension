// C.789 (GDD 14-8 v6.513): 적 도감 카드 테두리 = 티어별 (배치 그대로, 잡기 전도 같은 테두리, 티어 → 모양 표 한 곳, 기존 토큰만)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_CARDS } from '../src/engine/enemyDex';
import { ENEMY_KIND_FRAME } from '../src/ui/enemyDexView';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('적 도감 티어 테두리', () => {
  it('모든 티어가 표에 있다 (일반 thin · 강적 double · 보스 heavy)', () => {
    const kinds = new Set(ENEMY_CARDS.map((c) => c.kind));
    for (const k of kinds) expect(ENEMY_KIND_FRAME[k], k).toBeDefined();
    expect(ENEMY_KIND_FRAME).toEqual({ normal: 'thin', elite: 'double', boss: 'heavy' });
  });
  it('잡기 전·잡은 뒤 카드 모두 frameEnemyCard 를 거친다 (분기 없이 표로)', () => {
    const v = read('src/ui/enemyDexView.ts');
    expect(v.match(/return frameEnemyCard\(dexCard\(/g)?.length).toBe(2);
    expect(v).not.toMatch(/kind === 'boss'|kind === 'elite'/);
  });
  it('CSS: 모양마다 기존 토큰 색, 날 색 없음, 흐린 빛 없음', () => {
    const css = read('src/ui/bha/screens-lcd.css');
    const block = css.slice(css.indexOf('적 도감 카드 티어 테두리'));
    expect(block).toContain('.bha-dexframe--thin { --frame-c: var(--bha-line-2); }');
    expect(block).toMatch(/\.bha-dexframe--double \{[^}]*--frame-c: var\(--bha-chain3\)/);
    expect(block).toMatch(/\.bha-dexframe--heavy \{[^}]*--frame-c: var\(--bha-rare\)/);
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(block).not.toMatch(/(?<!repeating-)linear-gradient/);
    expect(block).not.toMatch(/blur\(|box-shadow:[^;]*\b0 0 [1-9]\d*px [0-9]/);
  });
});
