// C.765 (GDD 18절 v6.496, 사용자 2026-12-09 "지금 게임에 있는 임시 이거 왤케많아. 다 없애 이제."): 게임 화면에 '임시' 표시 없음
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(d: string): string[] {
  return readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
}
/** 주석을 뺀 TS 본문 */
const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

describe("C.765 화면 '임시' 표시 없음", () => {
  it('provisionalTag·v2TempChip 이 없다', () => {
    for (const f of walk('src').filter((f) => f.endsWith('.ts'))) {
      const t = readFileSync(f, 'utf8');
      expect(t, f).not.toContain('provisionalTag');
      expect(t, f).not.toContain('v2TempChip');
    }
  });
  it("데이터 문구 머리 '[임시]' 가 없다", () => {
    for (const f of walk('src/data').filter((f) => f.endsWith('.json'))) expect(readFileSync(f, 'utf8'), f).not.toContain('[임시]');
  });
  it("UI 코드 문자열에 '임시' 가 없다 (주석 제외)", () => {
    const hits: string[] = [];
    for (const f of walk('src/ui').filter((f) => f.endsWith('.ts'))) {
      code(readFileSync(f, 'utf8')).split('\n').forEach((l, i) => {
        if (/(['"`])[^'"`]*임시[^'"`]*\1/.test(l) && !/\[임시\]/.test(l)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
