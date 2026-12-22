// C.826 (GDD 7절 v6.544, 사용자 2026-12-10 "번호쟁탈전도 복귀 없음. 모든 전투에 복귀 다넣어"): 모든 전투의 일시정지 창에 복귀([그만두기] 또는 [귀환])
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BATTLE_MODES } from '../src/ui/battleModes';
import { createCombat, forfeitCombat } from '../src/engine/combat';
import { canAbortBattle } from '../src/engine/expedition';
import { ENEMIES } from '../src/data/enemies';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const app = uiSource('app');

/** app.ts 함수 본문 (다음 같은 깊이 'function ' 까지) */
function fnBody(name: string): string {
  const i = app.indexOf(`  function ${name}(`);
  expect(i, `app.ts 에 function ${name} 없음`).toBeGreaterThan(-1);
  const j = app.indexOf('\n  function ', i + 10);
  return app.slice(i, j < 0 ? undefined : j);
}
/** 본문 안 battleView({...}) 호출들의 옵션 글 */
function battleCalls(body: string): string[] {
  const out: string[] = [];
  let k = body.indexOf('battleView(root');
  while (k >= 0) {
    const next = body.indexOf('battleView(root', k + 5);
    out.push(body.slice(k, next < 0 ? undefined : next));
    k = next;
  }
  return out;
}

describe('전투 종류 목록 전체: 일시정지 창에 복귀', () => {
  it.each(BATTLE_MODES.map((m) => [m.name, m] as const))('%s', (_n, m) => {
    const calls = battleCalls(fnBody(m.fn));
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      if (m.fn === 'beginBattle') {
        // 모험 전투: 모험 종류 데이터(canReturnMidway)로 [귀환] 또는 [포기](onGiveUp — 스토리·튜토리얼, C.862) — 둘 중 하나는 늘 있다
        expect(c).toMatch(/\.\.\.\(canReturnMidway\(exp\)\s*\?\s*\{ onReturn: /);
        expect(c).toContain(': { onGiveUp: () => {');
        continue;
      }
      const key = m.exit === 'quit' ? /\n\s+onQuit: / : /\n\s+onReturn: /;
      expect(c).toMatch(key); // 조건 없이 늘 (옛 '...(조건 ? { onReturn } : {})' 금지)
      expect(c).not.toMatch(/\.\.\.\([^\n]*\?\s*\{\s*on(Quit|Return)/);
    }
  });
  it('battleView 를 여는 곳 = 목록의 함수뿐 (새 전투가 목록에서 빠지지 않게)', () => {
    const fns = new Set(BATTLE_MODES.map((m) => m.fn));
    const opened: string[] = [];
    const re = /\n {2}function (\w+)\(/g;
    const starts: { name: string; at: number }[] = [];
    for (let m = re.exec(app); m; m = re.exec(app)) starts.push({ name: m[1]!, at: m.index });
    for (let k = app.indexOf('battleView(root'); k >= 0; k = app.indexOf('battleView(root', k + 5)) {
      const owner = [...starts].reverse().find((s) => s.at < k);
      opened.push(owner?.name ?? '?');
    }
    expect(opened.length).toBeGreaterThan(0);
    for (const o of opened) expect(fns.has(o), `${o} 가 BATTLE_MODES 에 없음`).toBe(true);
    // app.ts 밖에서 battleView 를 여는 화면 없음
    for (const f of (readdirSync('src/ui', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && f !== 'battleView.ts' && f !== 'app.ts' && !/^(app|battle)[\\/]/.test(f))) {
      expect(read(join('src/ui', f)), f).not.toMatch(/\bbattleView\(root/);
    }
  });
  it('타입으로 강제: BattleViewOptions = 기본 옵션 & (onQuit | onReturn)', () => {
    const bv = uiSource('battleView');
    expect(bv).toContain('export type BattleExit = { onQuit: () => void } | { onReturn: () => void } | { onGiveUp: () => void; giveUpCondition?: number };');
    expect(bv).toContain("if (opts.onGiveUp) actions.append(button({ label: '포기'"); // [귀환] 자리 = [포기] (C.862)
    expect(bv).toContain('export type BattleViewOptions = BattleViewBaseOptions & BattleExit;');
    expect(bv).toContain("if (opts.onQuit) actions.append(button({ label: '그만두기'");
    expect(bv).toContain("if (opts.onReturn) actions.append(button({ label: '귀환'");
  });
});

describe('새로 넣은 복귀', () => {
  it('번호 쟁탈전·아란칼화 = 패배와 같게 (provisional) — forfeitCombat 뒤 같은 결과 처리', () => {
    expect(fnBody('runRankBattle')).toContain('onQuit: () => { forfeitCombat(s); quit = true; onRankEnd(s); },');
    expect(fnBody('runAscensionBattle')).toContain('onQuit: () => { forfeitCombat(s); quit = true; onAscensionEnd(s); },');
    expect(BATTLE_MODES.filter((m) => m.provisional).map((m) => m.id)).toEqual(['rank', 'ascension']);
    const enemy = ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!;
    const s = createCombat(7, { enemy });
    const hp = s.player.hp;
    forfeitCombat(s);
    expect(s.status).toBe('lost');
    expect(s.lossReason).toBeNull();
    expect(s.player.hp).toBe(hp); // 체력은 그대로
    forfeitCombat(s); // 끝난 전투는 그대로
    expect(s.status).toBe('lost');
  });
  it('C.862: 첫 모험 튜토리얼·스토리 전투는 [귀환] 대신 [포기](같은 엔진 길) · 무한·그 밖은 [귀환] 그대로', () => {
    expect(canAbortBattle({ phase: 'battle', tutorial: true })).toBe(true);
    expect(canAbortBattle({ phase: 'battle', stage: { id: '1-1', diff: 'normal', run: 1 } })).toBe(true);
    expect(canAbortBattle({ phase: 'battle', stage: { id: '1-4', diff: 'normal', run: 1, mode: 'endless', level: 1 } })).toBe(true);
    expect(canAbortBattle({ phase: 'battle' })).toBe(true);
    expect(canAbortBattle({ phase: 'walk' as never })).toBe(false);
  });
});
