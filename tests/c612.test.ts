// C.612 (GDD 14-4 v6.319 → v6.328, 사용자 2026-12-02 "그 어디 들어갈 떄마다, 오른쪽 위에 재화 위치 조금씩 바뀌는거 진짜 싫어. 이거 위치 무조건 고정시켜."):
// 오른쪽 위 재화 칩은 모든 화면에서 LCD 오른쪽 위 한 좌표·한 높이 상자. 머리 줄 안으로 안 들어가고, 머리 줄은 오른쪽 끝을 비운다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(p, 'utf8');
const css = read('src/ui/bha/market.css');
const corner = read('src/ui/bha/corner.ts');

describe('재화 칩 상자 = LCD 오른쪽 위 고정', () => {
  it('상자 하나·자리 하나: position fixed(LCD 기준) · 위 = 머리 줄 가운데 · 오른쪽 = 화면 오른쪽 여백 · 높이 = 칩 한 줄 · 오른쪽 끝 맞춤', () => {
    const rule = css.slice(css.indexOf('.bha-corner {'), css.indexOf('}', css.indexOf('.bha-corner {')));
    expect(rule).toContain('position: fixed; top: calc(var(--bha-sp-4) + var(--bha-sp-3)); right: var(--bha-sp-5);');
    expect(rule).toContain('height: var(--bha-sp-9);'); // 머리 줄(44) 가운데에 칩 줄(32) 가운데
    expect(rule).toContain('justify-content: flex-end;');
    expect(rule).not.toContain('margin-left: auto');
    expect(css).not.toContain('.bha-corner.is-float {'); // 떠 있음/머리 줄 안 두 갈래 없음
    // LCD 는 transform 이 있어 fixed 의 기준 상자 = LCD (스크롤·머리 줄과 무관)
    expect(read('src/ui/bha/device.css')).toMatch(/\.bha-lcd \{[^}]*transform: translateZ\(0\);/);
  });
  it('placeCorner 는 늘 화면(app) 바로 아래에 붙인다 — 머리 줄을 찾지 않는다', () => {
    expect(corner).not.toMatch(/querySelector<HTMLElement>\(':scope > header\.bha-/);
    expect(corner).toContain("if (box && box.parentElement !== app) (box.remove(), (box = null));");
    expect(corner).toContain('app.append(box);');
  });
  it('머리 줄(공용 두 가지)은 칩 상자 폭만큼 오른쪽을 비운다 — 한 곳·토큰만', () => {
    expect(css).toContain('.bha-lcd { --bha-corner-w: 176px; }');
    expect(css).toContain('.bha-app:has(> .bha-corner) header:is(.bha-lcdpage__head, .bha-exp__head) { padding-right: calc(var(--bha-corner-span, var(--bha-corner-w)) + var(--bha-sp-4)); }'); // C.648: 잰 칩 폭
  });
  it('재화 칩은 누름 통과(밑의 물건이 눌림), 우라하라 칩 버튼만 누름', () => {
    expect(css).toContain('pointer-events: none;');
    expect(css).toContain('.bha-corner > button { pointer-events: auto; }');
  });
  it('자동 점검 스크립트가 있다 (화면 훑기 ±0px + 기기 7종)', () => {
    const s = read('scripts/ui-audit/corner.cjs');
    expect(s).toContain('const TOL = 0.05;');
    expect(s).toContain("['iPad 7 가로', pick('iPad (gen 7) landscape')]");
    expect(read('package.json')).toContain('"ui-audit:corner": "node scripts/ui-audit/corner.cjs"');
  });
});
