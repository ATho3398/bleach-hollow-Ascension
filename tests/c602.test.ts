// C.602 (마스터AT 2026-12-01 — C.600 보고 '모험 준비 머리 줄 오른쪽을 재화 칩이 덮어 탭·도움말 가림'): 오른쪽 위 재화 칩(placeCorner)은
// header.bha-lcdpage__head · header.bha-exp__head 가 있으면 그 줄 안 끝자리에 들어가고, 없으면 화면 위에 떠서 겹친다.
// 모험 준비(planView) 머리 줄이 div 라 떠 있었다 → header. 머리 줄 class(bha-exp__head·bha-lcdpage__head)를 단 요소는 모두 header 여야 한다.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const UI = new URL('../src/ui/', import.meta.url);
const files = [...readdirSync(UI).filter((f) => f.endsWith('.ts')).map((f) => `src/ui/${f}`), ...readdirSync(new URL('bha/', UI)).filter((f) => f.endsWith('.ts')).map((f) => `src/ui/bha/${f}`)];
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('재화 칩이 들어갈 머리 줄 = header', () => {
  it('bha-exp__head · bha-lcdpage__head 를 단 요소는 모두 header (div 면 칩이 떠서 겹친다)', () => {
    const bad: string[] = [];
    for (const f of files) {
      const src = read(f);
      for (const m of src.matchAll(/\b(?:el|h)\('(\w+)',\s*[`'"][^`'"]*\bbha-(?:exp|lcdpage)__head\b/g)) if (m[1] !== 'header') bad.push(`${f}: ${m[0].slice(0, 60)}`);
    }
    expect(bad).toEqual([]);
  });
  it('모험 준비 머리 줄 = header · placeCorner 는 header 머리 줄을 찾는다', () => {
    expect(read('src/ui/planView.ts')).toMatch(/const head = el\('header', `bha-head bha-exp__head/);
    expect(read('src/ui/bha/corner.ts')).toContain(":scope > header.bha-lcdpage__head, :scope > header.bha-exp__head");
  });
});
