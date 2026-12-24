// C.803 (GDD 8-3 v6.527, 레이아웃 L5 B1 — 사용자 2026-12-10 "1번으로 하고, 연결되는 저 선은 필요 없음."): 가방 [슬롯] 탭 칸 배치
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { canPlace, traitsTab } from '../src/ui/buildPanel';
import { gainTrait, newBuild } from '../src/engine/absorb';
import { syncFormMain } from '../src/engine/evolution';

const read = (p: string) => readFileSync(p, 'utf8');

describe('B1 배치 · 메인 칸 강조', () => {
  it('윗줄 전체를 쓰는 큰 메인 칸 + 아래 한 줄에 같은 크기 서브 3칸 (C.982 — 서브는 늘 3개)', () => {
    const src = read('src/ui/buildPanel.ts');
    expect(src).toContain("const body = h('div', 'bha-sgrow bha-sgring');");
    expect(src).not.toContain('gridArea');
    expect(src).toContain("b.append(h('span', 'bha-sgcell__band', '메인'), lock);");
    const css = read('src/ui/bha/screens-lcd.css');
    expect(css).toMatch(/\.bha-sgcell--main\.is-locked \{ border: 5px double var\(--bha-text-1\); \}/);
    expect(css).toContain('.bha-chest-page .bha-sgring { grid-template-columns: repeat(3, minmax(0, 1fr));');
    expect(css).toContain('.bha-sgring > .bha-sgcell--main { grid-column: 1 / -1;');
    expect(css).not.toMatch(/bha-sgring[^{]*::(before|after)/); // 잇는 선 없음
  });
  it('메인 칸에는 놓을 수 없고, 둘레 칸은 그대로', () => {
    const b = newBuild();
    gainTrait(b, 't-water-a', 'owned');
    syncFormMain(b, 't4:fire:physical', 'hollow');
    expect(canPlace(b, { area: 'body', index: 0 })).toBe(false);
    expect(canPlace(b, { area: 'body', index: 1 })).toBe(true);
    const free = newBuild();
    expect(canPlace(free, { area: 'body', index: 0 })).toBe(true); // 메인 블록 없는 몸 = 전부 서브 칸 (가운데 잠금 칸은 칸 수에 없다)
  });
  it('traitsTab 은 종족 분기 없이 메인 칸 표시를 빌드에서만 읽는다', () => {
    const src = read('src/ui/buildPanel.ts');
    expect(src).not.toMatch(/faction(\.id)? === '(hollow|shinigami)'/);
    expect(typeof traitsTab).toBe('function');
  });
});
