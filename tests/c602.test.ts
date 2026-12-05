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
  it('모험 준비 머리 줄 = header · 칩 상자가 있으면 머리 줄 오른쪽 끝을 비운다 (C.612 — 칩은 머리 줄 안으로 안 들어감)', () => {
    expect(read('src/ui/planView.ts')).toMatch(/const head = el\('header', `bha-head bha-exp__head/);
    expect(read('src/ui/bha/market.css')).toContain('.bha-app:has(> .bha-corner) header:is(.bha-lcdpage__head, .bha-exp__head) { padding-right: calc(var(--bha-corner-span, var(--bha-corner-w)) + var(--bha-sp-4)); }'); // C.648: 잰 칩 폭
  });
});
